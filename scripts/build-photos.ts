// Picks one free-licensed photo per district and state from Wikimedia Commons.
//
//   npm run build-photos              # asks the APIs only about titles not in the cache
//   npm run build-photos -- --refresh # asks Wikipedia/Wikidata/Commons about everything again
//
// Behind an HTTPS proxy, run it with NODE_USE_ENV_PROXY=1 so Node's fetch uses the proxy.
//
// For each place it tries, in order: the photo on the place's own Wikidata item (P18), the
// photo of its headquarters or capital (P36), then the lead image of its Wikipedia article.
// It keeps the first JPEG under a free licence whose file name doesn't suggest a map, flag,
// logo or a station name board. data/photo-overrides.json can force a file, skip files, or
// turn the photo off for a place (see DATA.md).
//
// Output: public/data/p/<token>.webp  640 × 480, cropped and resized, no metadata
//         data/photos.json             the source and credit of each photo (committed)
//         public/data/s/<token>.json   gets a `ph` credit field (build-data.ts also adds it)

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { photoCredit, type PhotoEntry } from './lib/photos.ts';
import { shapeToken, stateToken } from '../src/lib/token.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'data/.cache/photos');
const OVERRIDES = path.join(ROOT, 'data/photo-overrides.json');
const MANIFEST = path.join(ROOT, 'data/photos.json');
const OUT_DIR = path.join(ROOT, 'public/data/p');
const SHAPES = path.join(ROOT, 'public/data/s');
const UA = 'ZillaDataBuild/1.0 (static site build; one-off batch)';
const W = 640;
const H = 480;
const refresh = process.argv.includes('--refresh');

const read = (f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', f), 'utf8'));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const chunks = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const hash = (s: string) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);

/** GET with polite pacing and retries on 429/5xx. Images are cached on disk. */
async function get(url: string, binary = false): Promise<Buffer> {
  const file = path.join(CACHE, 'img', hash(url) + '.bin');
  if (binary && fs.existsSync(file)) return fs.readFileSync(file);
  for (let attempt = 0; ; attempt++) {
    await sleep(binary ? 1000 : 600);
    let res: Response;
    try {
      res = await fetch(url, { headers: { 'user-agent': UA } });
    } catch (e) {
      if (attempt >= 5) throw e;
      await sleep(5000 * (attempt + 1));
      continue;
    }
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (binary) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, buf);
      }
      return buf;
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 12) {
      // Wikimedia rate-limits by IP; retrying before Retry-After only extends the block.
      const wait = Math.min(Number(res.headers.get('retry-after')) || 10 * 2 ** attempt, 1200) + 2;
      console.warn(`  HTTP ${res.status} from ${new URL(url).host}, waiting ${wait}s`);
      await sleep(wait * 1000);
      continue;
    }
    throw new Error(`${res.status} ${url}`);
  }
}
const api = async (base: string, params: Record<string, string>) =>
  JSON.parse((await get(`${base}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`)).toString('utf8'));

// --- Lookup cache ---------------------------------------------------------------------------
// One entry per title or id (null = doesn't exist), so a rerun only asks about what changed.

interface Article { qid?: string; image?: string }
interface Entity { images: string[]; capitals: string[] }
interface FileInfo { title: string; pageid: number; mime: string; width: number; height: number; thumb: string; meta: Record<string, { value: string }> }
interface Lookup { articles: Record<string, Article | null>; entities: Record<string, Entity | null>; files: Record<string, FileInfo | null> }

const LOOKUP = path.join(CACHE, 'lookup.json');
const lookup: Lookup = !refresh && fs.existsSync(LOOKUP) ? JSON.parse(fs.readFileSync(LOOKUP, 'utf8')) : { articles: {}, entities: {}, files: {} };

/** Fills `section` for every key it lacks, 50 at a time, and returns the entries for `keys`. */
async function cached<T>(section: Record<string, T | null>, keys: string[], fetchBatch: (batch: string[]) => Promise<Map<string, T>>) {
  const missing = [...new Set(keys)].filter((k) => !(k in section)).sort();
  for (const batch of chunks(missing, 50)) {
    const got = await fetchBatch(batch);
    for (const k of batch) section[k] = got.get(k) ?? null;
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(LOOKUP, JSON.stringify(lookup));
  }
  return new Map(keys.flatMap((k) => (section[k] ? [[k, section[k]!] as const] : [])));
}

// --- Places ---------------------------------------------------------------------------------

interface Place { id: string; token: string; name: string; wiki: string }
const places: Place[] = [
  ...read('districts.json').districts.map((d: { id: string; name: string; wiki: string }) => ({
    id: d.id, token: shapeToken(d.id), name: d.name, wiki: d.wiki,
  })),
  ...read('states.json').states.map((s: { id: string; name: string; wiki: string }) => ({
    id: s.id, token: stateToken(s.id), name: s.name, wiki: s.wiki,
  })),
];
/** id -> false (no photo), a Commons file to use, or files to skip (the next candidate is used). */
type Override = false | string | { skip: string[]; why?: string };
const overrides: Record<string, Override> = fs.existsSync(OVERRIDES) ? JSON.parse(fs.readFileSync(OVERRIDES, 'utf8')) : {};
const norm = (file: string) => (file.startsWith('File:') ? file : `File:${file}`).replace(/_/g, ' ');

// --- Candidates -----------------------------------------------------------------------------

/** Wikipedia title -> Wikidata id and lead image. */
const articles = (titles: string[]) =>
  cached(lookup.articles, titles, async (batch) => {
    const out = new Map<string, Article>();
    const r = await api('https://en.wikipedia.org/w/api.php', {
      action: 'query', titles: batch.join('|'), redirects: '1', prop: 'pageprops|pageimages', ppprop: 'wikibase_item', piprop: 'name',
    });
    const follow = new Map<string, string>();
    for (const n of [...(r.query.normalized ?? []), ...(r.query.redirects ?? [])]) follow.set(n.from, n.to);
    const pages = new Map<string, { pageprops?: { wikibase_item?: string }; pageimage?: string; missing?: boolean }>(
      r.query.pages.map((p: { title: string }) => [p.title, p]),
    );
    for (const t of batch) {
      let k = t;
      for (let i = 0; i < 3 && follow.has(k); i++) k = follow.get(k)!;
      const p = pages.get(k);
      if (p && !p.missing) out.set(t, { qid: p.pageprops?.wikibase_item, image: p.pageimage ? `File:${p.pageimage}` : undefined });
    }
    return out;
  });

interface Claim { mainsnak: { datavalue?: { value: unknown } }; rank: string }
const claimValues = (claims: Record<string, Claim[]> | undefined, prop: string) =>
  (claims?.[prop] ?? [])
    .filter((c) => c.rank !== 'deprecated' && c.mainsnak.datavalue)
    .sort((a, b) => Number(b.rank === 'preferred') - Number(a.rank === 'preferred'))
    .map((c) => c.mainsnak.datavalue!.value);

/** Wikidata id -> images (P18) and capital/headquarters ids (P36). */
const entities = (qids: string[]) =>
  cached(lookup.entities, qids, async (batch) => {
    const out = new Map<string, Entity>();
    const r = await api('https://www.wikidata.org/w/api.php', { action: 'wbgetentities', ids: batch.join('|'), props: 'claims' });
    for (const [qid, e] of Object.entries(r.entities as Record<string, { claims?: Record<string, Claim[]>; missing?: string }>)) {
      if (e.missing !== undefined) continue;
      out.set(qid, {
        images: claimValues(e.claims, 'P18').map((v) => `File:${v as string}`),
        capitals: claimValues(e.claims, 'P36').map((v) => (v as { id: string }).id),
      });
    }
    return out;
  });

/** Commons file metadata, with a thumbnail URL about 960 px wide. */
const fileInfo = (titles: string[]) =>
  cached(lookup.files, titles, async (batch) => {
    const out = new Map<string, FileInfo>();
    const r = await api('https://commons.wikimedia.org/w/api.php', {
      action: 'query', titles: batch.join('|'), prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '960',
      iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|Credit|Restrictions|AttributionRequired', iiextmetadatalanguage: 'en',
    });
    const follow = new Map<string, string>();
    for (const n of r.query.normalized ?? []) follow.set(n.from, n.to);
    const pages = new Map<string, { pageid?: number; missing?: boolean; imageinfo?: { mime: string; width: number; height: number; thumburl?: string; url: string; extmetadata?: FileInfo['meta'] }[] }>(
      r.query.pages.map((p: { title: string }) => [p.title, p]),
    );
    for (const t of batch) {
      const p = pages.get(follow.get(t) ?? t);
      const ii = p?.imageinfo?.[0];
      if (!p || p.missing || !ii || !p.pageid) continue;
      out.set(t, { title: follow.get(t) ?? t, pageid: p.pageid, mime: ii.mime, width: ii.width, height: ii.height, thumb: ii.thumburl ?? ii.url, meta: ii.extmetadata ?? {} });
    }
    return out;
  });

/**
 * For files under 960 px the API gives the original on upload.wikimedia.org, which rate-limits
 * scripts hard. Ask the thumbnail server for the standard 500 px size instead (it only serves
 * standard widths: 500, 960, ...).
 */
function thumbUrl(url: string): string {
  const u = new URL(url);
  if (u.host !== 'upload.wikimedia.org') return url;
  const m = u.pathname.match(/^\/wikipedia\/commons\/(\w\/\w\w)\/([^/]+)$/);
  return m ? `https://thumb.wikimedia.org/wikipedia/commons/thumb/${m[1]}/${m[2]}/500px-${m[2]}` : url;
}

const BAD_NAME = /\bmaps?\b|locator|location|\bISS\d|nasa|\bsat\b|geocover|\boli\b|from space|landsat|sentinel|modis|\bLOC\b|administered|showing|satellite|topograph|\bflag\b|\bseal\b|emblem|logo|coat[ _]of[ _]arms|symbol|insignia|banner|sign[ _]?board|name[ _]?board|station|junction|\bstn\b|\bjn\b|screenshot/i;
const FREE = /^(cc0|cc[ -]by(-sa)?[ -]\d|public domain|pd\b|pd-)/i;

function why(f: FileInfo | undefined): string | null {
  if (!f) return 'not on Commons';
  if (f.mime !== 'image/jpeg') return f.mime;
  if (BAD_NAME.test(f.title)) return 'name';
  const lic = f.meta.LicenseShortName?.value ?? '';
  if (!FREE.test(lic)) return `licence ${lic || '?'}`;
  if (/insignia|trademark/i.test(f.meta.Restrictions?.value ?? '')) return 'restricted';
  const ratio = f.width / f.height;
  if (ratio > 2.2 || ratio < 0.6) return 'shape';
  if (Math.min(f.width, (f.height * 4) / 3) < W * 0.75) return 'small';
  return null;
}

const text = (html = '') =>
  html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const shorten = (s: string, n = 70) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

// --- Main -----------------------------------------------------------------------------------

async function main() {
  console.log(`${places.length} places`);
  const arts = await articles(places.map((p) => p.wiki));
  const ents = await entities([...arts.values()].flatMap((a) => (a.qid ? [a.qid] : [])));
  const capitals = await entities([...ents.values()].flatMap((e) => e.capitals.slice(0, 1)));

  const candidates = new Map<string, { file: string; from: PhotoEntry['from'] }[]>();
  for (const p of places) {
    const o = overrides[p.id];
    if (o === false) continue;
    if (typeof o === 'string') {
      candidates.set(p.id, [{ file: norm(o), from: 'override' }]);
      continue;
    }
    const skip = new Set(o?.skip.map(norm));
    const a = arts.get(p.wiki);
    const e = a?.qid ? ents.get(a.qid) : undefined;
    const cap = e?.capitals[0] ? capitals.get(e.capitals[0]) : undefined;
    candidates.set(
      p.id,
      [
        ...(e?.images ?? []).map((file) => ({ file, from: 'place' as const })),
        ...(cap?.images ?? []).map((file) => ({ file, from: 'hq' as const })),
        ...(a?.image ? [{ file: a.image, from: 'article' as const }] : []),
      ].filter((c) => !skip.has(norm(c.file))),
    );
  }
  const infos = await fileInfo([...candidates.values()].flat().map((c) => c.file.replace(/_/g, ' ')));

  const manifest: Record<string, PhotoEntry> = {};
  const rejected = new Map<string, number>();
  const none: string[] = [];
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  // Candidates that pass, per place.
  const usable = new Map<string, { info: FileInfo; from: PhotoEntry['from'] }[]>();
  for (const p of places) {
    const ok: { info: FileInfo; from: PhotoEntry['from'] }[] = [];
    for (const c of candidates.get(p.id) ?? []) {
      const info = infos.get(c.file.replace(/_/g, ' '));
      const bad = c.from === 'override' ? (info ? null : 'not on Commons') : why(info);
      if (bad) {
        const k = bad.split(' ')[0];
        rejected.set(k, (rejected.get(k) ?? 0) + 1);
      } else ok.push({ info: info!, from: c.from });
    }
    usable.set(p.id, ok);
  }
  let done = 0;
  for (const p of places) {
    let picked: { info: FileInfo; from: PhotoEntry['from'] } | undefined;
    for (const c of usable.get(p.id)!) {
      try {
        const raw = await get(thumbUrl(c.info.thumb), true);
        await sharp(raw)
          .rotate()
          .resize(W, H, { fit: 'cover', position: sharp.strategy.attention })
          .webp({ quality: 60, effort: 6 })
          .toFile(path.join(OUT_DIR, `${p.token}.webp`));
        picked = c;
        break;
      } catch (err) {
        const e = err as Error & { cause?: { code?: string; message?: string } };
        console.warn(`  ${p.id} ${p.name}: ${e.message} ${e.cause?.code ?? e.cause?.message ?? ''}`);
      }
    }
    if (!picked) {
      none.push(`${p.id} ${p.name}`);
      continue;
    }
    const { info, from } = picked;
    manifest[p.id] = {
      file: info.title,
      pageid: info.pageid,
      author: shorten(text(info.meta.Artist?.value) || text(info.meta.Credit?.value) || 'Unknown author'),
      license: info.meta.LicenseShortName?.value ?? '',
      licenseUrl: info.meta.LicenseUrl?.value ?? '',
      from,
    };
    if (++done % 50 === 0) console.log(`  ${done} photos`);
  }

  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + '\n');

  // Add the credit to each shape file.
  for (const p of places) {
    const file = path.join(SHAPES, `${p.token}.json`);
    const shape = JSON.parse(fs.readFileSync(file, 'utf8'));
    delete shape.ph;
    if (manifest[p.id]) shape.ph = photoCredit(manifest[p.id]);
    fs.writeFileSync(file, JSON.stringify(shape));
  }

  const size = fs.readdirSync(OUT_DIR).reduce((n, f) => n + fs.statSync(path.join(OUT_DIR, f)).size, 0);
  const from = Object.values(manifest).reduce<Record<string, number>>((n, e) => ((n[e.from] = (n[e.from] ?? 0) + 1), n), {});
  console.log(`\n${done} of ${places.length} places have a photo (${(size / 1024 / 1024).toFixed(1)} MB, ${(size / 1024 / done).toFixed(0)} KB each)`);
  console.log(`source: ${JSON.stringify(from)}  rejected candidates: ${JSON.stringify(Object.fromEntries(rejected))}`);
  console.log(`no photo (${none.length}): ${none.join(', ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
