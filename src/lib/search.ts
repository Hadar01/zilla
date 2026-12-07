// Fuzzy autocomplete over district (or state) names and their alternative names.
//
// Indian place names have many spellings in English (Thiruvananthapuram / Tiruvananthapuram,
// Hooghly / Hugli, Vishakhapatnam / Visakhapatnam). `squash` folds the usual variations
// (aspirated consonants, doubled letters, ee/i, oo/u, w/v, y/i) into one key, and a small
// edit distance on top catches ordinary typos.

import type { Place } from './places';

export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function squash(s: string): string {
  let t = normalize(s)
    .replace(/ /g, '')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/y/g, 'i');
  // Drop the h of aspirated consonants (bh, chh, dh, gh, jh, kh, sh, th...).
  for (let i = 0; i < 2; i++) t = t.replace(/([bcdgjkpstr])h/g, '$1');
  return t.replace(/(.)\1+/g, '$1');
}

/** Optimal string alignment distance (Levenshtein plus adjacent swaps). */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

interface Key {
  text: string;
  sq: string;
  /** The alternative name this key came from, if any (shown next to the suggestion). */
  alt?: string;
}

export interface Suggestion {
  place: Place;
  /** Set when the match was on an alternative name, e.g. "Gurgaon" for Gurugram. */
  matched?: string;
}

/** A state's districts, for a query that names the state. */
export interface Browse {
  group: Place;
  places: Place[];
}

export interface Searcher {
  suggest(query: string, limit?: number): Suggestion[];
  /** The place a typed name means: a Place, 'ambiguous' if several match, or null. */
  resolve(input: string): Place | 'ambiguous' | null;
  /**
   * "Bihar" lists Bihar's districts A to Z and "Bihar pat" narrows them to the ones that match
   * "pat". Null when the query doesn't start with a group's name (or with no groups).
   */
  browse(query: string): Browse | null;
}

function scoreKey(k: Key, qn: string, qs: string): number {
  if (k.text === qn) return 100;
  if (qs && k.sq === qs) return 96;
  if (k.text.startsWith(qn)) return 90;
  if (k.text.includes(` ${qn}`)) return 80;
  if (qs.length >= 2 && k.sq.startsWith(qs)) return 75;
  if (qn.length >= 3 && k.text.includes(qn)) return 60;
  if (qs.length >= 3) {
    const allowed = qs.length >= 8 ? 2 : qs.length >= 4 ? 1 : 0;
    if (allowed === 0) return 0;
    // A typo in the whole name beats a typo in the start of a longer one.
    const whole = Math.abs(k.sq.length - qs.length) <= allowed ? editDistance(qs, k.sq) : Infinity;
    if (whole <= allowed) return 55 - 10 * whole;
    let best = Infinity;
    for (let len = qs.length - 1; len <= qs.length + 1; len++) best = Math.min(best, editDistance(qs, k.sq.slice(0, len)));
    if (best <= allowed) return 50 - 10 * best;
  }
  return 0;
}

/** Longest-key match: "Andaman and Nicobar Islands" wins over its alternative "Andaman". */
function findGroup(groups: { place: Place; keys: Key[] }[], qn: string, qs: string): { group: Place; rest: string } | null {
  let best: { group: Place; rest: string; len: number } | null = null;
  for (const { place, keys } of groups) {
    for (const k of keys) {
      let rest: string | null = null;
      if (k.text === qn || k.sq === qs) rest = '';
      else if (qn.startsWith(`${k.text} `)) rest = qn.slice(k.text.length + 1);
      // One slip in a long name: "Maharashtr", "Utarakhand".
      else if (qs.length >= 7 && Math.abs(k.sq.length - qs.length) <= 1 && editDistance(qs, k.sq) <= 1) rest = '';
      if (rest !== null && (!best || k.text.length > best.len)) best = { group: place, rest, len: k.text.length };
    }
  }
  return best && { group: best.group, rest: best.rest };
}

export function createSearcher(places: Place[], groups: Place[] = []): Searcher {
  const key = (text: string, alt?: string): Key => ({ text: normalize(text), sq: squash(text), ...(alt && { alt }) });
  const entries = places.map((place) => {
    const keys = [key(place.name), key(place.label)];
    // Lets "Bilaspur Himachal Pradesh" work as well as "Bilaspur (HP)".
    if (place.label !== place.name) keys.push(key(`${place.name} ${place.groupName}`));
    for (const a of place.alt) keys.push(key(a, a));
    return { place, keys, label: normalize(place.label) };
  });
  const groupKeys = groups.map((place) => ({ place, keys: [place.name, ...place.alt].map((n) => key(n)) }));
  const members = new Map(groups.map((g) => [g.id, entries.filter((e) => e.place.group === g.id)]));
  const byLabel = (a: Place, b: Place) => a.label.localeCompare(b.label);

  return {
    suggest(query, limit = 8) {
      const qn = normalize(query);
      if (!qn) return [];
      const qs = squash(query);
      const scored: { s: Suggestion; score: number }[] = [];
      for (const { place, keys } of entries) {
        let best = 0;
        let matched: string | undefined;
        for (const k of keys) {
          const raw = scoreKey(k, qn, qs);
          // The real name wins over an alternative that matches as well.
          const sc = raw && raw + (k.alt ? 0 : 3);
          if (sc > best) {
            best = sc;
            matched = k.alt;
          }
        }
        if (best > 0) scored.push({ s: { place, ...(matched && { matched }) }, score: best });
      }
      scored.sort((a, b) => b.score - a.score || a.s.place.label.localeCompare(b.s.place.label));
      return scored.slice(0, limit).map((x) => x.s);
    },

    resolve(input) {
      const qn = normalize(input);
      if (!qn) return null;
      const byLabel = entries.find((e) => e.label === qn);
      if (byLabel) return byLabel.place;
      for (const [field, q] of [['text', qn], ['sq', squash(input)]] as const) {
        const hits = new Set(entries.filter((e) => e.keys.some((k) => k[field] === q)).map((e) => e.place));
        if (hits.size === 1) return [...hits][0];
        if (hits.size > 1) return 'ambiguous';
      }
      return null;
    },

    browse(query) {
      const qn = normalize(query);
      if (!qn || !groupKeys.length) return null;
      const hit = findGroup(groupKeys, qn, squash(query));
      if (!hit) return null;
      const all = members.get(hit.group.id) ?? [];
      if (!hit.rest) {
        // A district with the state's own name ("Puducherry", "Daman") goes first.
        const own = all.filter((e) => e.keys.some((k) => k.text === qn)).map((e) => e.place);
        const others = all.map((e) => e.place).filter((p) => !own.includes(p)).sort(byLabel);
        return { group: hit.group, places: [...own, ...others] };
      }
      const rs = squash(hit.rest);
      const scored = all
        .map((e) => ({ place: e.place, score: Math.max(...e.keys.map((k) => scoreKey(k, hit.rest, rs))) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || byLabel(a.place, b.place));
      return { group: hit.group, places: scored.map((x) => x.place) };
    },
  };
}
