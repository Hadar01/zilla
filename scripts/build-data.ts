// Builds the game data from the Survey of India district boundaries.
//
//   npm run build-data
//
// Input:  data/raw/SOI_Districts.geojsonl.7z  (see DATA.md)
//         data/exclusions.json                 (owner's daily-pool exclusions)
// Output: public/data/districts.json  district silhouettes + metadata
//         public/data/states.json     state/UT silhouettes (easy mode)
//         public/data/map.json        India outline + state borders (reveal map)
//         public/data/index.json      names, alternatives and centroids only (autocomplete, hints)
//         public/data/s/<token>.json  one silhouette per district/state, for a fast daily load
//                                     (with the photo credit from data/photos.json, if any)
//
// Boundaries are used exactly as SoI publishes them. The only geometric change is
// simplification for display; no boundary is edited, moved or re-drawn.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sevenZip from '7zip-bin';
import mapshaper from 'mapshaper';
import {
  areaKm2, bounds, centroidLatLon, encodePath, lcc, planarRingArea, projectMulti, simplifyRing, toMultiPoly,
  type MultiPoly, type Pos, type Ring,
} from './lib/geo.ts';
import { DISPUTED_PREFIX, STATE_BY_SOI, STATES, type StateInfo } from './lib/states.ts';
import { MICRO_AREA_KM2, MICRO_DISTRICTS, NAME_OVERRIDES, WELL_KNOWN } from './lib/names.ts';
import { photoCredit, type PhotoEntry } from './lib/photos.ts';
import { haversineKm } from '../src/lib/geo.ts';
import { shapeToken, stateToken } from '../src/lib/token.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(ROOT, 'data/raw/SOI_Districts.geojsonl.7z');
const RAW_NAME = 'SOI_Districts.geojsonl';
const CACHE = path.join(ROOT, 'data/.cache');
const EXCLUSIONS = path.join(ROOT, 'data/exclusions.json');
const PHOTOS = path.join(ROOT, 'data/photos.json'); // written by build-photos.ts
const OUT = path.join(ROOT, 'public/data');

const BOX = 300; // silhouette viewBox is 0 0 BOX BOX
const BOX_PAD = 10;
// Silhouettes are simplified with a 0.5 px tolerance and stored as integer coordinates.
// That keeps districts.json near 335 KB gzipped; 1-decimal coordinates doubled it.
const SIL_TOL = 0.5; // simplification tolerance in silhouette pixels
const MIN_RING_PX2 = 2; // drop islands/holes smaller than this (silhouette px²)
const DEC = 0; // decimal places in silhouette and map paths
const MAP_W = 1000; // reveal map width in map units
const MAP_PAD = 10;
const MAP_SIMPLIFY_M = 1500; // reveal map simplification interval, metres
const GZ_BUDGET = 400 * 1024;

export type Difficulty = 'easy' | 'medium' | 'hard';

interface SoiProps {
  District: string;
  STATE: string;
  REMARKS: string | null;
  State_LGD: number | null;
  DISTRICT_L: string | null;
  STATE_C: string;
  District_C: string;
}

interface Feature {
  type: 'Feature';
  properties: SoiProps;
  geometry: { type: string; coordinates: unknown };
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

export function titleCase(s: string): string {
  return clean(s)
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/(^|[\s\-(])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase())
    .replace(/\bAnd\b/g, 'and');
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function extract(): string {
  const file = path.join(CACHE, RAW_NAME);
  if (fs.existsSync(file) && fs.statSync(file).mtimeMs >= fs.statSync(RAW).mtimeMs) return file;
  fs.mkdirSync(CACHE, { recursive: true });
  try {
    fs.chmodSync(sevenZip.path7za, 0o755);
  } catch {
    /* read-only install; try anyway */
  }
  execFileSync(sevenZip.path7za, ['x', '-y', `-o${CACHE}`, RAW], { stdio: 'ignore' });
  return file;
}

function readFeatures(file: string): Feature[] {
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as Feature);
}

/** Fit projected rings into the BOX, simplify in pixel space, drop specks. */
function silhouette(proj: MultiPoly): { rings: Ring[]; bb: [number, number, number, number]; scale: number; off: Pos } {
  const bb = bounds(proj);
  const w = bb[2] - bb[0];
  const h = bb[3] - bb[1];
  const scale = (BOX - 2 * BOX_PAD) / Math.max(w, h);
  const off: Pos = [(BOX - w * scale) / 2, (BOX - h * scale) / 2];
  const toBox = ([x, y]: Pos): Pos => [(x - bb[0]) * scale + off[0], (y - bb[1]) * scale + off[1]];
  const rings: Ring[] = [];
  let largest: Ring | null = null;
  let largestArea = 0;
  for (const poly of proj) {
    poly.forEach((ring, i) => {
      const r = simplifyRing(ring.map(toBox), SIL_TOL);
      const a = planarRingArea(r);
      if (i === 0 && a > largestArea) { largestArea = a; largest = r; }
      if (r.length >= 3 && a >= MIN_RING_PX2) rings.push(r);
    });
  }
  if (!rings.length && largest) rings.push(largest);
  return { rings, bb, scale, off };
}

/**
 * Rough difficulty: well-known districts and very large shapes are easy, small
 * districts are hard. Gives about 17% easy, 54% medium, 29% hard in the daily pool.
 */
function difficultyFor(key: string, area: number): Difficulty {
  if (WELL_KNOWN.has(key) || area >= 10000) return 'easy';
  if (area >= 2500) return 'medium';
  return 'hard';
}

function round(v: number, dec: number) {
  return Math.round(v * 10 ** dec) / 10 ** dec;
}

async function main() {
  const t0 = Date.now();
  const features = readFeatures(extract());
  const exclusions: { daily?: Record<string, string>; easyDaily?: Record<string, string> } = JSON.parse(
    fs.readFileSync(EXCLUSIONS, 'utf8'),
  );
  const ownerExcluded = exclusions.daily ?? {};
  const easyExcluded = exclusions.easyDaily ?? {};

  const districtFeatures: Feature[] = [];
  const disputed: Feature[] = [];
  for (const f of features) {
    const p = f.properties;
    if (p.STATE_C.startsWith(DISPUTED_PREFIX) || p.District_C.startsWith(DISPUTED_PREFIX)) disputed.push(f);
    else districtFeatures.push(f);
  }

  // India-wide LCC frame for the reveal map, from every polygon in the file.
  const allProj = features.map((f) => projectMulti(toMultiPoly(f.geometry), lcc));
  const ib = bounds(allProj.flat());
  const sm = (MAP_W - 2 * MAP_PAD) / (ib[2] - ib[0]);
  const MAP_H = Math.ceil((ib[3] - ib[1]) * sm + 2 * MAP_PAD);
  const toMap = ([x, y]: Pos): Pos => [(x - ib[0]) * sm + MAP_PAD, (y - ib[1]) * sm + MAP_PAD];

  /** Transform [tx, ty, s] that maps silhouette coords to map coords: m = t + s * b. */
  const boxToMap = (bb: number[], scale: number, off: Pos): [number, number, number] => [
    round((bb[0] - ib[0] - off[0] / scale) * sm + MAP_PAD, 2),
    round((bb[1] - ib[1] - off[1] / scale) * sm + MAP_PAD, 2),
    Number((sm / scale).toPrecision(5)),
  ];

  // How many districts each lower-cased name or alternative name points at.
  const nameCount = new Map<string, number>();
  const countName = (n: string) => nameCount.set(n.toLowerCase(), (nameCount.get(n.toLowerCase()) ?? 0) + 1);
  const districts = districtFeatures.map((f) => {
    const p = f.properties;
    const st = STATE_BY_SOI.get(p.STATE_C);
    if (!st) throw new Error(`Unknown state "${p.STATE_C}" for ${p.District_C}`);
    const soiName = clean(p.District_C);
    const key = `${st.code}|${soiName}`;
    const o = NAME_OVERRIDES[key] ?? {};
    const name = o.name ?? titleCase(soiName);
    const altSet = new Set<string>(o.alt ?? []);
    const soiTitle = titleCase(soiName);
    if (soiTitle !== name) altSet.add(soiTitle);
    altSet.delete(name);
    const mp = toMultiPoly(f.geometry);
    const area = areaKm2(mp);
    const [lat, lon] = centroidLatLon(mp);
    const sil = silhouette(projectMulti(mp, lcc));
    const id = p.DISTRICT_L ? String(p.DISTRICT_L) : `x-${slug(soiName)}`;
    const reasons: string[] = [];
    if (!p.DISTRICT_L) reasons.push('no LGD code (outside Indian administration)');
    if (MICRO_DISTRICTS.has(key)) reasons.push('tiny urban district');
    else if (area < MICRO_AREA_KM2) reasons.push(`area under ${MICRO_AREA_KM2} km²`);
    if (ownerExcluded[id]) reasons.push(`owner: ${ownerExcluded[id]}`);
    countName(name);
    altSet.forEach(countName);
    return {
      id,
      name,
      state: st.name,
      stateCode: st.code,
      altNames: [...altSet],
      centroid: [round(lat, 4), round(lon, 4)] as [number, number],
      path: encodePath(sil.rings, DEC),
      areaKm2: Math.round(area),
      difficulty: difficultyFor(key, area),
      daily: reasons.length === 0,
      m: boxToMap(sil.bb, sil.scale, sil.off),
      // Build-only fields, removed before writing:
      _wiki: o.wiki,
      _key: key,
      _st: st,
      _reasons: reasons,
      _remarks: p.REMARKS,
      _soiName: soiName,
    };
  });

  // Wikipedia: "<Name> district", qualified by state when another district shares the name.
  const out = districts
    .sort((a, b) => a.stateCode.localeCompare(b.stateCode) || a.name.localeCompare(b.name))
    .map(({ _wiki, _key, _st, _reasons, _remarks, _soiName, ...d }) => ({
      ...d,
      wiki: _wiki ?? (nameCount.get(d.name.toLowerCase())! > 1 ? `${d.name} district, ${d.state}` : `${d.name} district`),
    }));

  let maxDistKm = 0;
  for (let i = 0; i < out.length; i++)
    for (let j = i + 1; j < out.length; j++) maxDistKm = Math.max(maxDistKm, haversineKm(out[i].centroid, out[j].centroid));

  // States: dissolve SoI districts (full resolution for silhouettes, simplified for the map).
  const tagged = {
    type: 'FeatureCollection',
    features: features.map((f) => ({
      type: 'Feature',
      geometry: f.geometry,
      properties: {
        S: f.properties.STATE_C.startsWith(DISPUTED_PREFIX) || f.properties.District_C.startsWith(DISPUTED_PREFIX)
          ? DISPUTED_PREFIX
          : f.properties.STATE_C,
      },
    })),
  };
  const ms = await mapshaper.applyCommands(
    [
      '-i in.json',
      '-dissolve S',
      '-o states_full.json format=geojson geojson-type=FeatureCollection',
      `-simplify dp interval=${MAP_SIMPLIFY_M} keep-shapes`,
      '-o states_map.json format=geojson geojson-type=FeatureCollection',
      '-dissolve',
      '-o india_map.json format=geojson geojson-type=FeatureCollection',
    ].join(' '),
    { 'in.json': tagged },
  );
  const parse = (k: string) => {
    const v = ms[k];
    return JSON.parse(typeof v === 'string' ? v : Buffer.from(v).toString('utf8')) as {
      features: { properties: { S?: string }; geometry: { type: string; coordinates: unknown } }[];
    };
  };
  const statesFull = parse('states_full.json');
  const statesMap = parse('states_map.json');
  const indiaMap = parse('india_map.json');

  const mapPath = (g: { type: string; coordinates: unknown }) =>
    encodePath(projectMulti(toMultiPoly(g), (p) => toMap(lcc(p))).flat(), DEC);

  const stateFeature = (fc: typeof statesFull, soi: string) => fc.features.find((f) => f.properties.S === soi);

  // Wikipedia titles where the plain state name is ambiguous.
  const STATE_WIKI: Record<string, string> = {
    PB: 'Punjab, India',
    JK: 'Jammu and Kashmir (union territory)',
    PY: 'Puducherry (union territory)',
  };
  const stateOut = STATES.map((st: StateInfo) => {
    const full = stateFeature(statesFull, st.soi);
    if (!full) throw new Error(`State ${st.soi} missing after dissolve`);
    const mp = toMultiPoly(full.geometry);
    const [lat, lon] = centroidLatLon(mp);
    const sil = silhouette(projectMulti(mp, lcc));
    return {
      id: st.code,
      name: st.name,
      short: st.short,
      region: st.region,
      ut: st.ut,
      centroid: [round(lat, 4), round(lon, 4)] as [number, number],
      path: encodePath(sil.rings, DEC),
      areaKm2: Math.round(areaKm2(mp)),
      daily: !easyExcluded[st.code],
      m: boxToMap(sil.bb, sil.scale, sil.off),
      wiki: STATE_WIKI[st.code] ?? st.name,
    };
  });
  let maxStateDistKm = 0;
  for (let i = 0; i < stateOut.length; i++)
    for (let j = i + 1; j < stateOut.length; j++)
      maxStateDistKm = Math.max(maxStateDistKm, haversineKm(stateOut[i].centroid, stateOut[j].centroid));

  const disputedMap = stateFeature(statesMap, DISPUTED_PREFIX);
  const map = {
    w: MAP_W,
    h: MAP_H,
    outline: mapPath(indiaMap.features[0].geometry),
    states: STATES.map((st) => ({ id: st.code, name: st.name, path: mapPath(stateFeature(statesMap, st.soi)!.geometry) })),
    disputed: disputedMap ? mapPath(disputedMap.geometry) : '',
  };

  const meta = {
    source: 'Survey of India district boundaries (SoI online maps portal, mirrored by ramSeraph/indian_admin_boundaries)',
    vintage: 'Downloaded from SoI by the mirror on 2023-12-11',
    box: BOX,
  };
  fs.mkdirSync(OUT, { recursive: true });
  const write = (name: string, obj: unknown) => {
    const json = JSON.stringify(obj);
    fs.writeFileSync(path.join(OUT, name), json);
    const gz = zlib.gzipSync(json, { level: 9 }).length;
    console.log(`${name.padEnd(16)} ${(json.length / 1024).toFixed(0).padStart(5)} KB raw ${(gz / 1024).toFixed(0).padStart(5)} KB gzip`);
    return gz;
  };
  const gz = write('districts.json', { ...meta, maxDistKm: round(maxDistKm, 1), map: { w: MAP_W, h: MAP_H }, districts: out });
  write('states.json', { ...meta, maxDistKm: round(maxStateDistKm, 1), states: stateOut });
  write('map.json', map);

  // Light index for the game: everything except geometry. `w` (Wikipedia title) is only
  // stored where it differs from "<name> district" (districts) or "<name>" (states).
  write('index.json', {
    maxDistKm: round(maxDistKm, 1),
    maxStateDistKm: round(maxStateDistKm, 1),
    states: stateOut.map(({ id, name, short, region, centroid, wiki }) => ({
      id, name, short, region, c: centroid, ...(wiki !== name && { w: wiki }),
    })),
    districts: out.map((d) => ({
      id: d.id, name: d.name, st: d.stateCode, c: d.centroid,
      ...(d.altNames.length > 0 && { alt: d.altNames }),
      ...(d.wiki !== `${d.name} district` && { w: d.wiki }),
    })),
  });

  // One small file per silhouette, named by token.
  const sDir = path.join(OUT, 's');
  fs.rmSync(sDir, { recursive: true, force: true });
  fs.mkdirSync(sDir);
  const seen = new Map<string, string>();
  const photos: Record<string, PhotoEntry> = fs.existsSync(PHOTOS) ? JSON.parse(fs.readFileSync(PHOTOS, 'utf8')) : {};
  const writeShape = (token: string, id: string, body: object) => {
    if (seen.has(token)) throw new Error(`Token collision: ${id} and ${seen.get(token)}`);
    seen.set(token, id);
    // No id in the file: the client finds it by hashing the ids in index.json.
    const ph = photos[id] && fs.existsSync(path.join(OUT, 'p', `${token}.webp`)) ? photoCredit(photos[id]) : undefined;
    fs.writeFileSync(path.join(sDir, `${token}.json`), JSON.stringify(ph ? { ...body, ph } : body));
  };
  for (const d of out) writeShape(shapeToken(d.id), d.id, { p: d.path, m: d.m });
  for (const st of stateOut) writeShape(stateToken(st.id), st.id, { p: st.path, m: st.m });
  console.log(`s/<token>.json    ${seen.size} silhouette files`);

  // Report.
  const byDiff = { easy: 0, medium: 0, hard: 0 };
  for (const d of out) byDiff[d.difficulty]++;
  const excluded = districts.filter((d) => d._reasons.length);
  console.log(`\n${out.length} districts (${disputed.length} disputed inter-state patches kept on the map only)`);
  console.log(`difficulty: ${JSON.stringify(byDiff)}  max centroid distance: ${maxDistKm.toFixed(0)} km`);
  console.log(`easy-mode daily pool: ${stateOut.filter((s) => s.daily).map((s) => s.id).join(' ')}`);
  console.log(`daily pool: ${out.filter((d) => d.daily).length}; excluded ${excluded.length}:`);
  for (const d of excluded) console.log(`  ${d.id.padEnd(18)} ${d.name} (${d.stateCode}) ${d.areaKm2} km² - ${d._reasons.join('; ')}`);
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (gz > GZ_BUDGET) {
    console.error(`districts.json is ${(gz / 1024).toFixed(0)} KB gzipped, over the ${GZ_BUDGET / 1024} KB budget`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
