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

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { photoCredit, type PhotoEntry } from './lib/photos.ts';
import { claimValues, createClient, credit, fileInfo, thumbUrl, unusable, type Claim, type FileInfo } from './lib/wikimedia.ts';
import { shapeToken, stateToken } from '../src/lib/token.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OVERRIDES = path.join(ROOT, 'data/photo-overrides.json');
const MANIFEST = path.join(ROOT, 'data/photos.json');
const OUT_DIR = path.join(ROOT, 'public/data/p');
const SHAPES = path.join(ROOT, 'public/data/s');
const W = 640;
const H = 480;

const client = createClient(path.join(ROOT, 'data/.cache/photos'), process.argv.includes('--refresh'));
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', f), 'utf8'));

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

interface Article { qid?: string; image?: string }
interface Entity { images: string[]; capitals: string[] }

/** Wikipedia title -> Wikidata id and lead image. */
const articles = (titles: string[]) =>
  client.cached<Article>('articles', titles, async (batch) => {
    const out = new Map<string, Article>();
    const r = await client.api('https://en.wikipedia.org/w/api.php', {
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

/** Wikidata id -> images (P18) and capital/headquarters ids (P36). */
const entities = (qids: string[]) =>
  client.cached<Entity>('entities', qids, async (batch) => {
    const out = new Map<string, Entity>();
    const r = await client.api('https://www.wikidata.org/w/api.php', { action: 'wbgetentities', ids: batch.join('|'), props: 'claims' });
    for (const [qid, e] of Object.entries(r.entities as Record<string, { claims?: Record<string, Claim[]>; missing?: string }>)) {
      if (e.missing !== undefined) continue;
      out.set(qid, {
        images: claimValues(e.claims, 'P18').map((v) => `File:${v as string}`),
        capitals: claimValues(e.claims, 'P36').map((v) => (v as { id: string }).id),
      });
    }
    return out;
  });

const BAD_NAME = /\bmaps?\b|locator|location|\bISS\d|nasa|\bsat\b|geocover|\boli\b|from space|landsat|sentinel|modis|\bLOC\b|administered|showing|satellite|topograph|\bflag\b|\bseal\b|emblem|logo|coat[ _]of[ _]arms|symbol|insignia|banner|sign[ _]?board|name[ _]?board|station|junction|\bstn\b|\bjn\b|screenshot/i;
const why = (f: FileInfo | undefined) => unusable(f, { minWidth: W * 0.75, badName: BAD_NAME });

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
  const infos = await fileInfo(client, 'files', [...candidates.values()].flat().map((c) => c.file.replace(/_/g, ' ')), 960);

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
        const raw = await client.get(thumbUrl(c.info.thumb), true);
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
    manifest[p.id] = { ...credit(info), from };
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
