// Puzzle days follow the IST calendar (UTC+5:30, no daylight saving), whatever the device's
// timezone. Everything works on epoch milliseconds, so local time never enters.

import { LAUNCH_DATE } from '../config';

export const DAY_MS = 86_400_000;
export const IST_OFFSET_MS = 19_800_000;

/** Days since 1 Jan 1970 on the IST calendar. */
export function istDayIndex(ms: number): number {
  return Math.floor((ms + IST_OFFSET_MS) / DAY_MS);
}

/** Day index of an IST calendar date written as YYYY-MM-DD. */
export function dayIndexOfDate(date: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error(`Bad date ${date}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS;
}

/** Puzzle number for a moment: 1 on the launch day, 2 the day after. Never below 1. */
export function puzzleNumber(ms: number = Date.now(), launchDate: string = LAUNCH_DATE): number {
  return Math.max(1, istDayIndex(ms) - dayIndexOfDate(launchDate) + 1);
}

/** Milliseconds until the next 00:00 IST. */
export function msUntilNextPuzzle(ms: number = Date.now()): number {
  const into = (((ms + IST_OFFSET_MS) % DAY_MS) + DAY_MS) % DAY_MS;
  return DAY_MS - into;
}

/** "HH:MM:SS" for a countdown. */
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
