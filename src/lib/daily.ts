// Today's answer, as a token (see token.ts). The client resolves the token to a district by
// hashing the ids in index.json, and loads the silhouette from public/data/s/<token>.json.

import { DAILY, EASY } from '../data/schedule';

export type Mode = 'district' | 'state';

const lists: Partial<Record<Mode, string[]>> = {};

export function scheduleFor(mode: Mode): string[] {
  return (lists[mode] ??= (mode === 'district' ? DAILY : EASY).split(' '));
}

/** Answer token for puzzle `n` (1-based). If the schedule ever runs out it starts again. */
export function answerToken(mode: Mode, n: number): string {
  const list = scheduleFor(mode);
  return list[(Math.max(1, Math.floor(n)) - 1) % list.length];
}
