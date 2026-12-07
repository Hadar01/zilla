// Loads the generated files in public/data. Each is fetched once and cached.

import { buildCatalogs, type Catalog, type IndexFile, type Kind, type MonumentFile } from './places';

export interface Shape {
  /** SVG path in a 300 × 300 box. */
  p: string;
  /** Places the shape on the reveal map: map = (tx, ty) + s × shape. */
  m: [number, number, number];
  /** Credit for the photo at p/<token>.webp; absent when there is no photo. */
  ph?: PhotoCredit;
}

/** Credit for a Wikimedia Commons photo. */
export interface PhotoCredit {
  /** Author. */
  a: string;
  /** Licence short name, e.g. "CC BY-SA 4.0". */
  l: string;
  /** Licence URL. */
  u?: string;
  /** Commons page id of the file (a link that doesn't name the place). */
  s: number;
}

/** Monument mode: the photo's credit, and where the first, zoomed-in view is centred. */
export interface MonumentClue {
  ph: PhotoCredit;
  /** Focal point as fractions of the photo's width and height. */
  f: [number, number];
}

export interface MapFile {
  w: number;
  h: number;
  outline: string;
  states: { id: string; name: string; path: string }[];
  disputed: string;
}

const url = (file: string) => `${import.meta.env.BASE_URL}data/${file}`;

async function fetchJSON<T>(file: string): Promise<T> {
  const res = await fetch(url(file));
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Fetch once; forget a failure so the next call retries. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | undefined;
  return () =>
    (p ??= load().catch((e: unknown) => {
      p = undefined;
      throw e;
    }));
}

// Without monuments.json the district and state modes still work; the monument tab says so.
export const loadCatalogs: () => Promise<Record<Kind, Catalog>> = once(() =>
  Promise.all([fetchJSON<IndexFile>('index.json'), fetchJSON<MonumentFile>('monuments.json').catch(() => null)]).then(([ix, mon]) =>
    buildCatalogs(ix, mon),
  ),
);
export const loadMap: () => Promise<MapFile> = once(() => fetchJSON<MapFile>('map.json'));

/** URL of the photo for a token (only when its shape has `ph`). */
export const photoUrl = (token: string) => url(`p/${token}.webp`);
export const photoSource = (pageid: number) => `https://commons.wikimedia.org/w/index.php?curid=${pageid}`;

/** A monument's photo (1280 × 960). */
export const monumentPhotoUrl = (token: string) => url(`m/${token}.webp`);

const shapes = new Map<string, () => Promise<Shape>>();
export function loadShape(token: string): Promise<Shape> {
  if (!shapes.has(token)) shapes.set(token, once(() => fetchJSON<Shape>(`s/${token}.json`)));
  return shapes.get(token)!();
}

const clues = new Map<string, () => Promise<MonumentClue>>();
export function loadMonumentClue(token: string): Promise<MonumentClue> {
  if (!clues.has(token)) clues.set(token, once(() => fetchJSON<MonumentClue>(`m/${token}.json`)));
  return clues.get(token)!();
}
