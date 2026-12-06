// Per-mode statistics, kept in localStorage. Pure functions here; App does the storage.

import { MAX_GUESSES } from '../config';

export interface Stats {
  played: number;
  won: number;
  /** Streak as of `lastWon`; see `liveStreak` for today's value. */
  streak: number;
  maxStreak: number;
  /** Wins by number of guesses: index 0 = won in 1. */
  dist: number[];
  /** Last puzzle recorded, won or lost. Stops a game being counted twice. */
  last: number | null;
  /** Last puzzle won. */
  lastWon: number | null;
}

export const emptyStats = (): Stats => ({
  played: 0,
  won: 0,
  streak: 0,
  maxStreak: 0,
  dist: Array<number>(MAX_GUESSES).fill(0),
  last: null,
  lastWon: null,
});

/** Accepts whatever came out of storage; anything malformed starts again from zero. */
export function sanitizeStats(raw: unknown): Stats {
  const s = emptyStats();
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const nOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : null);
  s.played = n(r.played);
  s.won = Math.min(n(r.won), s.played);
  s.streak = n(r.streak);
  s.maxStreak = Math.max(n(r.maxStreak), s.streak);
  if (Array.isArray(r.dist)) s.dist = s.dist.map((_, i) => n((r.dist as unknown[])[i]));
  s.last = nOrNull(r.last);
  s.lastWon = nOrNull(r.lastWon);
  return s;
}

export function recordGame(s: Stats, puzzle: number, won: boolean, guesses: number): Stats {
  if (s.last !== null && puzzle <= s.last) return s;
  const streak = won ? (s.lastWon === puzzle - 1 ? s.streak + 1 : 1) : 0;
  const dist = [...s.dist];
  if (won && guesses >= 1 && guesses <= dist.length) dist[guesses - 1]++;
  return {
    played: s.played + 1,
    won: s.won + (won ? 1 : 0),
    streak,
    maxStreak: Math.max(s.maxStreak, streak),
    dist,
    last: puzzle,
    lastWon: won ? puzzle : s.lastWon,
  };
}

/** The current streak today: it is broken once a day passes without a win. */
export function liveStreak(s: Stats, today: number): number {
  return s.lastWon !== null && s.lastWon >= today - 1 ? s.streak : 0;
}

export const winPercent = (s: Stats) => (s.played ? Math.round((100 * s.won) / s.played) : 0);
