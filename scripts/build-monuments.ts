// Builds the monument mode from the hand-made list in data/monuments.json.
//
//   npm run build-monuments              # asks the APIs only about what isn't cached yet
//   npm run build-monuments -- --refresh # asks Wikipedia/Wikidata/Commons about everything again
//
// Needs data/.cache/SOI_Districts.geojsonl and public/data/index.json: run `npm run build-data`
// first. Behind an HTTPS proxy, run it with NODE_USE_ENV_PROXY=1.
//
// For each monument: its Wikidata id comes from English Wikipedia; its location (P625), photo
// (P18) and how many Wikipedias have an article on it (a measure of how well known it is) from
// Wikidata; the photo's licence and author from Commons. Where Wikidata has no location, the
// article's coordinates are used; where neither Wikidata nor the article has a usable photo, the
// first usable result of a Commons search for the article's title.
// The state and district are where its location falls in the Survey of India boundaries.
//
// Input entries: { "t": Wikipedia title, "n"?: name to show, "alt"?: other names,
//   "pool"?: false to keep it out of the daily pool, "photo"?: Commons file to use,
//   "skip"?: Commons files not to use, "f"?: [x, y] focal point (0..1) to start zoomed in on,
//   "c"?: [lat, lon] if Wikidata's location is wrong }
//
// Output: public/data/monuments.json     names, alternatives, state, district, location
//         public/data/m/<token>.webp      1280 × 960, cropped and resized, no metadata
//         public/data/m/<token>.json      photo credit and focal point
//         data/monuments-built.json       source, credit, Wikipedia count and pool flag (committed;
//                                         build-schedule.ts reads the pool from it)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { photoCredit, type PhotoEntry } from './lib/photos.ts';
import { STATE_BY_SOI, DISPUTED_PREFIX } from './lib/states.ts';
import { toMultiPoly, type MultiPoly } from './lib/geo.ts';
import { claimValues, createClient, credit, FREE, fileInfo, thumbUrl, unusable, type Claim, type FileInfo } from './lib/wikimedia.ts';
import { haversineKm } from '../src/lib/geo.ts';
import { monumentToken } from '../src/lib/token.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIST = path.join(ROOT, 'data/monuments.json');
const SOI = path.join(ROOT, 'data/.cache/SOI_Districts.geojsonl');
const BUILT = path.join(ROOT, 'data/monuments-built.json');
const OUT = path.join(ROOT, 'public/data');
const W = 1280;
const H = 960;
/** The first view shows a quarter of the width; the focal point centres it. */
const ZOOM = 4;
/** Articles in fewer Wikipedias than this keep a monument out of the daily pool. */
const MIN_WIKIS = 8;

const client = createClient(path.join(ROOT, 'data/.cache/monuments'), process.argv.includes('--refresh'));

interface Entry { t: string; n?: string; alt?: string[]; pool?: false; photo?: string; skip?: string[]; f?: [number, number]; c?: [number, number] }
const list: Entry[] = JSON.parse(fs.readFileSync(LIST, 'utf8'));
const norm = (file: string) => (file.startsWith('File:') ? file : `File:${file}`).replace(/_/g, ' ');

// --- Lookups --------------------------------------------------------------------------------

interface Article { title: string; qid?: string; image?: string }
interface Entity { label?: string; aliases: string[]; images: string[]; coord?: [number, number]; wikis: number }

/** Wikipedia title -> the article it redirects to, its Wikidata id and lead image. */
const articles = (titles: string[]) =>
  client.cached<Article>('articles', titles, async (batch) => {
    const out = new Map<string, Article>();
    const r = await client.api('https://en.wikipedia.org/w/api.php', {
      action: 'query', titles: batch.join('|'), redirects: '1', prop: 'pageprops|pageimages', ppprop: 'wikibase_item', piprop: 'name',
    });
    const follow = new Map<string, string>();
    for (const n of [...(r.query.normalized ?? []), ...(r.query.redirects ?? [])]) follow.set(n.from, n.to);
    const pages = new Map<string, { title: string; pageprops?: { wikibase_item?: string }; pageimage?: string; missing?: boolean }>(
      r.query.pages.map((p: { title: string }) => [p.title, p]),
    );
    for (const t of batch) {
      let k = t;
      for (let i = 0; i < 3 && follow.has(k); i++) k = follow.get(k)!;
      const p = pages.get(k);
      if (p && !p.missing) out.set(t, { title: p.title, qid: p.pageprops?.wikibase_item, image: p.pageimage ? `File:${p.pageimage}` : undefined });
    }
    return out;
  });

/** Article title -> its coordinates on Wikipedia, for items without a location on Wikidata. */
const articleCoords = (titles: string[]) =>
  client.cached<[number, number]>('coords', titles, async (batch) => {
    const out = new Map<string, [number, number]>();
    const r = await client.api('https://en.wikipedia.org/w/api.php', { action: 'query', titles: batch.join('|'), prop: 'coordinates', colimit: 'max' });
    for (const p of r.query.pages as { title: string; coordinates?: { lat: number; lon: number }[] }[]) {
      if (p.coordinates?.[0]) out.set(p.title, [p.coordinates[0].lat, p.coordinates[0].lon]);
    }
    return out;
  });

/** Article title -> Commons files a search for it finds, best match first. One query each. */
const commonsSearch = async (titles: string[]) => {
  const out = new Map<string, string[]>();
  for (const t of titles) {
    const got = await client.cached<string[]>('search', [t], async () => {
      const r = await client.api('https://commons.wikimedia.org/w/api.php', {
        action: 'query', list: 'search', srsearch: `${t} filetype:bitmap`, srnamespace: '6', srlimit: '20',
      });
      return new Map([[t, (r.query.search as { title: string }[]).map((x) => x.title)]]);
    });
    out.set(t, got.get(t) ?? []);
  }
  return out;
};

/** Wikidata id -> English label and aliases, photos (P18), coordinates (P625), Wikipedia count. */
const entities = (qids: string[]) =>
  client.cached<Entity>('entities', qids, async (batch) => {
    const out = new Map<string, Entity>();
    const r = await client.api('https://www.wikidata.org/w/api.php', {
      action: 'wbgetentities', ids: batch.join('|'), props: 'claims|labels|aliases|sitelinks', languages: 'en',
    });
    type Raw = {
      claims?: Record<string, Claim[]>; labels?: { en?: { value: string } }; aliases?: { en?: { value: string }[] };
      sitelinks?: Record<string, unknown>; missing?: string;
    };
    for (const [qid, e] of Object.entries(r.entities as Record<string, Raw>)) {
      if (e.missing !== undefined) continue;
      const c = claimValues(e.claims, 'P625')[0] as { latitude: number; longitude: number } | undefined;
      out.set(qid, {
        label: e.labels?.en?.value,
        aliases: (e.aliases?.en ?? []).map((a) => a.value),
        images: claimValues(e.claims, 'P18').map((v) => `File:${v as string}`),
        coord: c ? [c.latitude, c.longitude] : undefined,
        // Wikipedias only: not Commons, Wikivoyage, Wikiquote...
        wikis: Object.keys(e.sitelinks ?? {}).filter((k) => /^[a-z_]+wiki$/.test(k) && !/^(commons|species|meta|wikidata)wiki$/.test(k)).length,
      });
    }
    return out;
  });

// Maps, plans, paintings, old prints and interiors don't make a fair zoom puzzle.
const BAD_NAME = /\bmaps?\b|\bplan\b|locator|satellite|\bflag\b|logo|emblem|\bseal\b|stamp|screenshot|painting|engraving|lithograph|watercolou?r|drawing|sketch|aquatint|postcard|interior|inside|ceiling|\b1[5-8]\d\d\b|\b19[0-4]\d\b/i;
// Also the Free Art Licence and India's Government Open Data Licence: both only ask for credit and
// a link, like CC BY-SA. Photos of 1000 px and up are enlarged to 1280; wide shots are cropped.
const why = (f: FileInfo | undefined) =>
  unusable(f, { minWidth: 1000, badName: BAD_NAME, free: new RegExp(`${FREE.source}|^fal\\b|^free art|^godl`, 'i'), maxRatio: 2.8 });

// --- Where each monument is -----------------------------------------------------------------

interface District { id: string; st: string; name: string; c: [number, number]; mp: MultiPoly; bb: [number, number, number, number] }

function readDistricts(): District[] {
  if (!fs.existsSync(SOI)) throw new Error(`${path.relative(ROOT, SOI)} is missing: run npm run build-data first`);
  const index: { districts: { id: string; name: string; st: string; c: [number, number] }[] } = JSON.parse(
    fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'),
  );
  const byId = new Map(index.districts.map((d) => [d.id, d]));
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const out: District[] = [];
  for (const line of fs.readFileSync(SOI, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const f = JSON.parse(line) as { properties: { STATE_C: string; District_C: string; DISTRICT_L: string | null }; geometry: { type: string; coordinates: unknown } };
    const p = f.properties;
    if (p.STATE_C.startsWith(DISPUTED_PREFIX) || p.District_C.startsWith(DISPUTED_PREFIX) || !STATE_BY_SOI.has(p.STATE_C)) continue;
    // The same id build-data.ts gives the district.
    const id = p.DISTRICT_L ? String(p.DISTRICT_L) : `x-${slug(p.District_C.replace(/\s+/g, ' ').trim())}`;
    const d = byId.get(id);
    if (!d) continue;
    const mp = toMultiPoly(f.geometry);
    const pts = mp.flat(2);
    const lons = pts.map((q) => q[0]);
    const lats = pts.map((q) => q[1]);
    out.push({ id, st: d.st, name: d.name, c: d.c, mp, bb: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] });
  }
  return out;
}

function inRing(ring: [number, number][], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * The district a point falls in. A point just off the coast (Gateway of India, Vivekananda Rock)
 * falls in none: then the district with the nearest boundary point, and how far that is.
 */
function locate(districts: District[], [lat, lon]: [number, number]): { d: District; offKm?: number } {
  for (const d of districts) {
    if (lon < d.bb[0] || lon > d.bb[2] || lat < d.bb[1] || lat > d.bb[3]) continue;
    for (const poly of d.mp) {
      if (inRing(poly[0] as [number, number][], lon, lat) && !poly.slice(1).some((h) => inRing(h as [number, number][], lon, lat))) return { d };
    }
  }
  let best = { d: districts[0], km: Infinity };
  for (const d of districts) {
    if (lon < d.bb[0] - 1 || lon > d.bb[2] + 1 || lat < d.bb[1] - 1 || lat > d.bb[3] + 1) continue;
    for (const [x, y] of d.mp.flat(2)) {
      const km = haversineKm([y, x], [lat, lon]);
      if (km < best.km) best = { d, km };
    }
  }
  return { d: best.d, offKm: Math.round(best.km * 10) / 10 };
}

// --- Main -----------------------------------------------------------------------------------

/**
 * Centre of the first, quarter-width view, as fractions of the width and height: the window with
 * the most fine detail that isn't foliage or sky, leaning towards the middle of the photo, where
 * the subject usually is. (sharp's attention strategy kept picking palm trees and sky.) Name
 * boards are detail too: check the contact sheet and pin those with "f".
 */
async function focalPoint(img: Buffer): Promise<[number, number]> {
  const GW = 64; // scored on a 64 × 48 grid of 20 px cells, sampled at 10 px
  const GH = 48;
  const SW = GW * 2;
  const SH = GH * 2;
  const px = await sharp(img).resize(SW, SH, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const lum = new Float64Array(SW * SH);
  for (let i = 0; i < SW * SH; i++) lum[i] = 0.299 * px[i * 3] + 0.587 * px[i * 3 + 1] + 0.114 * px[i * 3 + 2];

  const cell = new Float64Array(GW * GH);
  for (let y = 0; y < SH - 1; y++) {
    for (let x = 0; x < SW - 1; x++) {
      const i = y * SW + x;
      const [r, g, b] = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
      const l = lum[i];
      const spread = Math.max(r, g, b) - Math.min(r, g, b);
      let e = Math.abs(lum[i + 1] - l) + Math.abs(lum[i + SW] - l);
      if (g > r + 4 && g >= b - 4 && spread > 12) e *= 0.15; // leaves, grass
      else if ((b > r + 12 && b >= g - 2 && l > 90) || (l > 215 && spread < 22)) e *= 0.2; // sky, haze
      else if (l < 30) e *= 0.4; // branches against the sky, deep shade
      cell[(y >> 1) * GW + (x >> 1)] += e;
    }
  }

  // Sums over windows from an integral image, weighted by closeness to the middle.
  const S = new Float64Array((GW + 1) * (GH + 1));
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++)
      S[(y + 1) * (GW + 1) + x + 1] = cell[y * GW + x] + S[y * (GW + 1) + x + 1] + S[(y + 1) * (GW + 1) + x] - S[y * (GW + 1) + x];
  const w = GW / ZOOM;
  const h = GH / ZOOM;
  let best = -1;
  let at: [number, number] = [0.5, 0.5];
  for (let y = 0; y <= GH - h; y++) {
    for (let x = 0; x <= GW - w; x++) {
      const sum = S[(y + h) * (GW + 1) + x + w] - S[y * (GW + 1) + x + w] - S[(y + h) * (GW + 1) + x] + S[y * (GW + 1) + x];
      const cx = (x + w / 2) / GW - 0.5;
      const cy = (y + h / 2) / GH - 0.5;
      const score = sum * (0.35 + 0.65 * Math.exp(-(cx * cx + cy * cy) / (2 * 0.22 * 0.22)));
      if (score > best) {
        best = score;
        at = [Math.round((1000 * (x + w / 2)) / GW) / 1000, Math.round((1000 * (y + h / 2)) / GH) / 1000];
      }
    }
  }
  return at;
}

export interface BuiltEntry extends PhotoEntry {
  name: string;
  title: string;
  wikis: number;
  daily: boolean;
}

async function main() {
  const districts = readDistricts();
  const titles = list.map((e) => e.t);
  if (new Set(titles).size !== titles.length) throw new Error('Duplicate title in data/monuments.json');

  const arts = await articles(titles);
  const missing = titles.filter((t) => !arts.get(t)?.qid);
  const found = list.filter((e) => arts.get(e.t)?.qid);
  const ents = await entities(found.map((e) => arts.get(e.t)!.qid!));
  const coords = await articleCoords(found.filter((e) => !e.c && !ents.get(arts.get(e.t)!.qid!)?.coord).map((e) => arts.get(e.t)!.title));

  const candidates = new Map<string, { file: string; from: PhotoEntry['from'] }[]>();
  for (const e of found) {
    const a = arts.get(e.t)!;
    const ent = ents.get(a.qid!);
    const skip = new Set((e.skip ?? []).map(norm));
    candidates.set(
      e.t,
      e.photo
        ? [{ file: norm(e.photo), from: 'override' }]
        : [
            ...(ent?.images ?? []).map((file) => ({ file, from: 'place' as const })),
            ...(a.image ? [{ file: a.image, from: 'article' as const }] : []),
          ].filter((c) => !skip.has(norm(c.file))),
    );
  }
  let infos = await fileInfo(client, 'files', [...candidates.values()].flat().map((c) => norm(c.file)), 1920);
  // No usable photo on Wikidata or the article: search Commons.
  const stuck = found.filter((e) => !e.photo && !(candidates.get(e.t) ?? []).some((c) => !why(infos.get(norm(c.file)))));
  const searched = await commonsSearch(stuck.map((e) => arts.get(e.t)!.title));
  for (const e of stuck) {
    const skip = new Set((e.skip ?? []).map(norm));
    const more = (searched.get(arts.get(e.t)!.title) ?? []).filter((f) => !skip.has(norm(f)));
    candidates.get(e.t)!.push(...more.map((file) => ({ file, from: 'search' as const })));
  }
  infos = await fileInfo(client, 'files', [...candidates.values()].flat().map((c) => norm(c.file)), 1920);

  const mDir = path.join(OUT, 'm');
  fs.rmSync(mDir, { recursive: true, force: true });
  fs.mkdirSync(mDir, { recursive: true });

  const built: Record<string, BuiltEntry> = {};
  const monuments: { id: string; name: string; alt?: string[]; st: string; d: string; c: [number, number]; w?: string }[] = [];
  const problems: string[] = missing.map((t) => `${t}: no Wikipedia article with a Wikidata item`);
  const seenQid = new Map<string, string>();
  const allNames = new Set(list.map((e) => (e.n ?? e.t).toLowerCase()));

  for (const e of found) {
    const a = arts.get(e.t)!;
    const qid = a.qid!;
    const name = e.n ?? e.t;
    if (seenQid.has(qid)) {
      problems.push(`${name}: same Wikidata item as ${seenQid.get(qid)}`);
      continue;
    }
    seenQid.set(qid, name);
    const ent = ents.get(qid);
    const coord = e.c ?? ent?.coord ?? coords.get(a.title);
    if (!ent || !coord) {
      problems.push(`${name} (${qid}): no coordinates on Wikidata or Wikipedia`);
      continue;
    }
    const { d, offKm } = locate(districts, coord);
    if (offKm !== undefined) {
      problems.push(`${name} (${qid}): ${coord.join(', ')} is in no district; ${offKm} km off ${d.name}`);
      if (offKm > 10) continue;
    }

    let picked: { info: FileInfo; from: PhotoEntry['from']; f: [number, number] } | undefined;
    const rejected: string[] = [];
    for (const c of candidates.get(e.t) ?? []) {
      const info = infos.get(norm(c.file));
      const bad = c.from === 'override' ? (info ? null : 'not on Commons') : why(info);
      if (bad) {
        rejected.push(`${c.file.slice(5, 45)}: ${bad}`);
        continue;
      }
      try {
        const raw = await client.get(thumbUrl(info!.thumb, info!.width), true);
        const img = await sharp(raw).rotate().resize(W, H, { fit: 'cover', position: sharp.strategy.attention }).toBuffer();
        await sharp(img).webp({ quality: 55, effort: 6 }).toFile(path.join(mDir, `${monumentToken(qid)}.webp`));
        picked = { info: info!, from: c.from, f: e.f ?? (await focalPoint(img)) };
        break;
      } catch (err) {
        const x = err as Error & { cause?: { code?: string } };
        rejected.push(`${c.file.slice(5, 45)}: ${x.message} ${x.cause?.code ?? ''}`);
      }
    }
    if (!picked) {
      problems.push(`${name}: no usable photo (${rejected.join('; ') || 'none on Wikidata'})`);
      continue;
    }

    const entry: BuiltEntry = {
      name, title: a.title, ...credit(picked.info), from: picked.from, wikis: ent.wikis, daily: e.pool !== false && ent.wikis >= MIN_WIKIS,
    };
    built[qid] = entry;
    fs.writeFileSync(path.join(mDir, `${monumentToken(qid)}.json`), JSON.stringify({ ph: photoCredit(entry), f: picked.f }));

    // Other names: from the list, the article title and Wikidata. Never another monument's name.
    const alt = new Map<string, string>();
    for (const n of [...(e.alt ?? []), a.title, ent.label ?? '', ...ent.aliases]) {
      const k = n.toLowerCase();
      if (!n || n.length > 40 || k === name.toLowerCase() || (allNames.has(k) && !(e.alt ?? []).includes(n)) || alt.has(k)) continue;
      alt.set(k, n);
    }
    monuments.push({
      id: qid,
      name,
      ...(alt.size > 0 && { alt: [...alt.values()].slice(0, 8) }),
      st: d.st,
      d: d.id,
      c: [Math.round(coord[0] * 1e4) / 1e4, Math.round(coord[1] * 1e4) / 1e4],
      ...(a.title !== name && { w: a.title }),
    });
  }

  let maxDistKm = 0;
  for (const x of monuments) for (const y of monuments) maxDistKm = Math.max(maxDistKm, haversineKm(x.c, y.c));
  monuments.sort((x, y) => x.name.localeCompare(y.name));
  fs.writeFileSync(path.join(OUT, 'monuments.json'), JSON.stringify({ maxDistKm: Math.round(maxDistKm * 10) / 10, monuments }));
  fs.writeFileSync(BUILT, JSON.stringify(Object.fromEntries(Object.entries(built).sort(([x], [y]) => x.localeCompare(y))), null, 1) + '\n');

  // Report.
  const size = fs.readdirSync(mDir).filter((f) => f.endsWith('.webp')).reduce((n, f) => n + fs.statSync(path.join(mDir, f)).size, 0);
  const daily = Object.values(built).filter((b) => b.daily).length;
  const byState = monuments.reduce<Record<string, number>>((n, m) => ((n[m.st] = (n[m.st] ?? 0) + 1), n), {});
  console.log(`${monuments.length} of ${list.length} monuments (${(size / 1024 / 1024).toFixed(1)} MB of photos, ${(size / 1024 / monuments.length).toFixed(0)} KB each)`);
  console.log(`daily pool: ${daily}; by state: ${JSON.stringify(byState)}`);
  console.log(`max distance ${maxDistKm.toFixed(0)} km`);
  console.log(`\nleast known (number of Wikipedias; x = not in the daily pool):`);
  for (const b of Object.values(built).sort((x, y) => x.wikis - y.wikis).slice(0, 60)) console.log(`  ${String(b.wikis).padStart(4)} ${b.daily ? ' ' : 'x'} ${b.name}`);
  if (problems.length) console.log(`\nproblems (${problems.length}):\n  ${problems.join('\n  ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
