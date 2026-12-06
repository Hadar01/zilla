// Loads the generated files in public/data. Each is fetched once and cached.

import { buildCatalogs, type Catalog, type IndexFile, type Kind } from './places';

export interface Shape {
  /** SVG path in a 300 × 300 box. */
  p: string;
  /** Places the shape on the reveal map: map = (tx, ty) + s × shape. */
  m: [number, number, number];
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

export const loadCatalogs: () => Promise<Record<Kind, Catalog>> = once(() => fetchJSON<IndexFile>('index.json').then(buildCatalogs));
export const loadMap: () => Promise<MapFile> = once(() => fetchJSON<MapFile>('map.json'));

const shapes = new Map<string, () => Promise<Shape>>();
export function loadShape(token: string): Promise<Shape> {
  if (!shapes.has(token)) shapes.set(token, once(() => fetchJSON<Shape>(`s/${token}.json`)));
  return shapes.get(token)!();
}
