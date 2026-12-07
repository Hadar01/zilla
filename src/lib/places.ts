// Turns public/data/index.json into the lists the game searches and scores.

import type { LatLon } from './geo';
import { monumentToken, shapeToken, stateToken } from './token';

export type Kind = 'district' | 'state' | 'monument';

export interface Place {
  id: string;
  name: string;
  /** Unique display name: "Bilaspur (HP)" where another district has the same name. */
  label: string;
  alt: string[];
  /** What the badge compares: state code for districts, region for states. */
  group: string;
  /** State name for districts, region for states. */
  groupName: string;
  /** "Northeast India": the first hint. */
  region: string;
  c: LatLon;
  wiki: string;
  /** Name of the shape file (or monument photo), and what the schedule stores. */
  token: string;
  /** Monuments: the district they stand in. */
  district?: { id: string; name: string };
}

export interface Catalog {
  kind: Kind;
  places: Place[];
  /** States, for districts: typing a state's name lists its districts. */
  groups: Place[];
  byId: Map<string, Place>;
  byToken: Map<string, Place>;
  maxDistKm: number;
}

export interface IndexFile {
  maxDistKm: number;
  maxStateDistKm: number;
  states: { id: string; name: string; short: string; region: string; c: LatLon; w?: string }[];
  districts: { id: string; name: string; st: string; c: LatLon; alt?: string[]; w?: string }[];
}

export interface MonumentFile {
  maxDistKm: number;
  /** id is the Wikidata id; d is the district id; w the Wikipedia title where it isn't the name. */
  monuments: { id: string; name: string; alt?: string[]; st: string; d: string; c: LatLon; w?: string }[];
}

/** Other names people use for states/UTs. Misspellings are left to the fuzzy search. */
const STATE_ALTS: Record<string, string[]> = {
  AN: ['Andaman', 'Nicobar', 'A&N'],
  DH: ['Dadra and Nagar Haveli', 'Daman and Diu', 'Daman', 'Diu', 'DNH'],
  DL: ['NCT of Delhi'],
  JK: ['Jammu & Kashmir', 'Kashmir'],
  LD: ['Laccadives'],
  OR: ['Orissa'],
  PY: ['Pondicherry'],
  UK: ['Uttaranchal'],
};

const REGION_NAMES: Record<string, string> = {
  North: 'North India',
  Central: 'Central India',
  East: 'East India',
  Northeast: 'Northeast India',
  West: 'West India',
  South: 'South India',
};

function catalog(kind: Kind, places: Place[], maxDistKm: number, groups: Place[] = []): Catalog {
  return {
    kind,
    places,
    groups,
    byId: new Map(places.map((p) => [p.id, p])),
    byToken: new Map(places.map((p) => [p.token, p])),
    maxDistKm,
  };
}

export function buildCatalogs(ix: IndexFile, mon: MonumentFile | null = null): Record<Kind, Catalog> {
  const stateInfo = new Map(ix.states.map((s) => [s.id, s]));

  // A name is shared if it is the name or an alternative name of more than one district.
  const nameCount = new Map<string, number>();
  for (const d of ix.districts)
    for (const n of [d.name, ...(d.alt ?? [])]) nameCount.set(n.toLowerCase(), (nameCount.get(n.toLowerCase()) ?? 0) + 1);

  const districts = ix.districts.map((d): Place => {
    const st = stateInfo.get(d.st)!;
    return {
      id: d.id,
      name: d.name,
      label: nameCount.get(d.name.toLowerCase())! > 1 ? `${d.name} (${st.short})` : d.name,
      alt: d.alt ?? [],
      group: d.st,
      groupName: st.name,
      region: REGION_NAMES[st.region] ?? st.region,
      c: d.c,
      wiki: d.w ?? `${d.name} district`,
      token: shapeToken(d.id),
    };
  });

  const states = ix.states.map((s): Place => ({
    id: s.id,
    name: s.name,
    label: s.name,
    alt: [...(s.short !== s.name ? [s.short] : []), ...(STATE_ALTS[s.id] ?? [])],
    group: s.region,
    groupName: REGION_NAMES[s.region] ?? s.region,
    region: REGION_NAMES[s.region] ?? s.region,
    c: s.c,
    wiki: s.w ?? s.name,
    token: stateToken(s.id),
  }));

  const districtById = new Map(districts.map((d) => [d.id, d]));
  const monuments = (mon?.monuments ?? []).map((m): Place => {
    const st = stateInfo.get(m.st);
    return {
      id: m.id,
      name: m.name,
      label: m.name,
      alt: m.alt ?? [],
      group: m.st,
      groupName: st?.name ?? m.st,
      region: st ? REGION_NAMES[st.region] ?? st.region : '',
      c: m.c,
      wiki: m.w ?? m.name,
      token: monumentToken(m.id),
      district: { id: m.d, name: districtById.get(m.d)?.name ?? '' },
    };
  });

  return {
    district: catalog('district', districts, ix.maxDistKm, states),
    state: catalog('state', states, ix.maxStateDistKm),
    // Typing a state lists its monuments, as it lists its districts.
    monument: catalog('monument', monuments, mon?.maxDistKm ?? ix.maxDistKm, states),
  };
}

export const wikiUrl = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
