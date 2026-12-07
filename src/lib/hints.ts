// Hints, from vague to nearly giving it away. Each one used adds a 💡 to the score.

import type { Kind } from './places';

export type HintKind = 'region' | 'photo' | 'state' | 'district' | 'letter';

const LADDER: Record<Kind, HintKind[]> = {
  district: ['region', 'photo', 'state', 'letter'],
  state: ['region', 'photo', 'letter'],
  // The photo is the puzzle itself; the district narrows it down after the state.
  monument: ['region', 'state', 'district', 'letter'],
};

/** The hints on offer, in order. The photo is skipped when there isn't one. */
export function hintLadder(kind: Kind, hasPhoto: boolean): HintKind[] {
  return LADDER[kind].filter((h) => hasPhoto || h !== 'photo');
}

/** Most hints any game can have, for checking saved games. */
export const MAX_HINTS = Math.max(...Object.values(LADDER).map((l) => l.length));

/**
 * The first letter and a blank for every other letter or digit, words kept apart:
 * "Purnia" → "P _ _ _ _ _", "East Godavari" → "E _ _ _   _ _ _ _ _ _ _ _".
 * Other characters (hyphens, dots) are shown as they are.
 */
export function letterPattern(name: string): string {
  let first = true;
  return name
    .trim()
    .split(/\s+/)
    .map((word) =>
      [...word]
        .map((ch) => {
          if (!/[\p{L}\p{N}]/u.test(ch)) return ch;
          if (first) {
            first = false;
            return ch.toUpperCase();
          }
          return '_';
        })
        .join(' '),
    )
    .join('   ');
}
