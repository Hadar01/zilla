// Polite access to the Wikipedia, Wikidata and Commons APIs, shared by build-photos.ts and
// build-monuments.ts. Behind an HTTPS proxy, run the scripts with NODE_USE_ENV_PROXY=1.
//
// Wikimedia rate-limits by IP and answers 429 with a Retry-After of up to ten minutes. So every
// request is paced, images are cached on disk, and API answers are cached per title or id in a
// lookup file: a rerun only asks about what it hasn't seen.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const UA = 'ZillaDataBuild/1.0 (static site build; one-off batch)';

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const chunks = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const hash = (s: string) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);

export interface Client {
  /** GET with pacing and retries on 429/5xx. Binary responses (images) are cached on disk. */
  get(url: string, binary?: boolean): Promise<Buffer>;
  /** A MediaWiki API call (JSON, formatversion 2). */
  api(base: string, params: Record<string, string>): Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  /**
   * Fills lookup section `name` for every key it lacks, 50 at a time, saving after each batch,
   * and returns the entries for `keys` (keys that don't exist are cached as null).
   */
  cached<T>(name: string, keys: string[], fetchBatch: (batch: string[]) => Promise<Map<string, T>>): Promise<Map<string, T>>;
}

/** `cacheDir` holds lookup.json and img/. With `refresh`, lookup.json is ignored (images are kept). */
export function createClient(cacheDir: string, refresh = false): Client {
  const lookupFile = path.join(cacheDir, 'lookup.json');
  const lookup: Record<string, Record<string, unknown>> =
    !refresh && fs.existsSync(lookupFile) ? JSON.parse(fs.readFileSync(lookupFile, 'utf8')) : {};

  async function get(url: string, binary = false): Promise<Buffer> {
    const file = path.join(cacheDir, 'img', hash(url) + '.bin');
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
        // Retrying before Retry-After only extends the block.
        const wait = Math.min(Number(res.headers.get('retry-after')) || 10 * 2 ** attempt, 1200) + 2;
        console.warn(`  HTTP ${res.status} from ${new URL(url).host}, waiting ${wait}s`);
        await sleep(wait * 1000);
        continue;
      }
      throw new Error(`${res.status} ${url}`);
    }
  }

  return {
    get,
    api: async (base, params) =>
      JSON.parse((await get(`${base}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`)).toString('utf8')),
    async cached<T>(name: string, keys: string[], fetchBatch: (batch: string[]) => Promise<Map<string, T>>) {
      const section = (lookup[name] ??= {}) as Record<string, T | null>;
      const missing = [...new Set(keys)].filter((k) => !(k in section)).sort();
      for (const batch of chunks(missing, 50)) {
        const got = await fetchBatch(batch);
        for (const k of batch) section[k] = got.get(k) ?? null;
        fs.mkdirSync(cacheDir, { recursive: true });
        fs.writeFileSync(lookupFile, JSON.stringify(lookup));
      }
      return new Map(keys.flatMap((k) => (section[k] ? [[k, section[k]!] as const] : [])));
    },
  };
}

// --- Wikidata -------------------------------------------------------------------------------

export interface Claim { mainsnak: { datavalue?: { value: unknown } }; rank: string }

/** Values of a property, preferred rank first, deprecated ones dropped. */
export const claimValues = (claims: Record<string, Claim[]> | undefined, prop: string) =>
  (claims?.[prop] ?? [])
    .filter((c) => c.rank !== 'deprecated' && c.mainsnak.datavalue)
    .sort((a, b) => Number(b.rank === 'preferred') - Number(a.rank === 'preferred'))
    .map((c) => c.mainsnak.datavalue!.value);

// --- Commons --------------------------------------------------------------------------------

export interface FileInfo { title: string; pageid: number; mime: string; width: number; height: number; thumb: string; meta: Record<string, { value: string }> }

/** Commons file metadata for `titles`, with a thumbnail URL about `width` px wide. */
export function fileInfo(client: Client, section: string, titles: string[], width: number) {
  return client.cached<FileInfo>(section, titles, async (batch) => {
    const out = new Map<string, FileInfo>();
    const r = await client.api('https://commons.wikimedia.org/w/api.php', {
      action: 'query', titles: batch.join('|'), prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(width),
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
}

/** Standard thumbnail widths; the thumbnail server refuses others. */
const THUMB_WIDTHS = [500, 960, 1280, 1920];

/**
 * When a file is smaller than the width asked for, the API gives the original on
 * upload.wikimedia.org, which rate-limits scripts hard. Ask the thumbnail server for the
 * largest standard width the file has instead (at least 500 px).
 */
export function thumbUrl(url: string, fileWidth = 0): string {
  const u = new URL(url);
  if (u.host !== 'upload.wikimedia.org') return url;
  const m = u.pathname.match(/^\/wikipedia\/commons\/(\w\/\w\w)\/([^/]+)$/);
  const w = THUMB_WIDTHS.filter((x) => x <= fileWidth).pop() ?? 500;
  return m ? `https://thumb.wikimedia.org/wikipedia/commons/thumb/${m[1]}/${m[2]}/${w}px-${m[2]}` : url;
}

export const FREE = /^(cc0|cc[ -]by(-sa)?[ -]\d|public domain|pd\b|pd-)/i;

export interface Requirements {
  /** Least width of the 4:3 crop, in px. */
  minWidth: number;
  /** File names to pass over (maps, logos, old prints...). */
  badName: RegExp;
  /** Licences accepted, by Commons' short name. Default: CC0, CC BY, CC BY-SA, public domain. */
  free?: RegExp;
  /** Widest width:height accepted (panoramas lose too much when cropped to 4:3). Default 2.2. */
  maxRatio?: number;
}

/** Why a file can't be used (or null if it can): not a JPEG, not free, restricted, odd shape, too small. */
export function unusable(f: FileInfo | undefined, { minWidth, badName, free = FREE, maxRatio = 2.2 }: Requirements): string | null {
  if (!f) return 'not on Commons';
  if (f.mime !== 'image/jpeg') return f.mime;
  if (badName.test(f.title)) return 'name';
  const lic = f.meta.LicenseShortName?.value ?? '';
  if (!free.test(lic)) return `licence ${lic || '?'}`;
  if (/insignia|trademark/i.test(f.meta.Restrictions?.value ?? '')) return 'restricted';
  const ratio = f.width / f.height;
  if (ratio > maxRatio || ratio < 0.6) return 'shape';
  if (Math.min(f.width, (f.height * 4) / 3) < minWidth) return 'small';
  return null;
}

const text = (html = '') =>
  html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const shorten = (s: string, n = 70) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

/** Author, licence and licence URL of a file, as the photo credit shows them. */
export function credit(info: FileInfo) {
  return {
    file: info.title,
    pageid: info.pageid,
    author: shorten(text(info.meta.Artist?.value) || text(info.meta.Credit?.value) || 'Unknown author'),
    license: info.meta.LicenseShortName?.value ?? '',
    licenseUrl: info.meta.LicenseUrl?.value ?? '',
  };
}
