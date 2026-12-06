import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatCountdown, msUntilNextPuzzle, puzzleNumber } from './time';

const LAUNCH = '2026-12-15';
const ist = (s: string) => Date.parse(`${s}+05:30`);

// Expected getTimezoneOffset() in December, to prove the zone really changed.
const ZONES: [string, number][] = [
  ['UTC', 0],
  ['Asia/Kolkata', -330],
  ['America/New_York', 300],
  ['America/Los_Angeles', 480],
];
const originalTz = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTz;
  vi.useRealTimers();
});

describe.each(ZONES)('puzzle number with the device in %s', (zone, offset) => {
  const setZone = () => {
    process.env.TZ = zone;
    expect(new Date(ist('2026-12-15T12:00:00')).getTimezoneOffset()).toBe(offset);
  };

  it('is 1 all through launch day, IST', () => {
    setZone();
    expect(puzzleNumber(ist('2026-12-15T00:01:00'), LAUNCH)).toBe(1);
    expect(puzzleNumber(ist('2026-12-15T23:59:00'), LAUNCH)).toBe(1);
  });

  it('rolls over at 00:00 IST, not local midnight', () => {
    setZone();
    expect(puzzleNumber(ist('2026-12-15T23:59:59.999'), LAUNCH)).toBe(1);
    expect(puzzleNumber(ist('2026-12-16T00:00:00'), LAUNCH)).toBe(2);
    expect(puzzleNumber(ist('2026-12-16T00:01:00'), LAUNCH)).toBe(2);
    expect(puzzleNumber(ist('2026-12-16T23:59:00'), LAUNCH)).toBe(2);
    expect(puzzleNumber(ist('2026-12-17T00:01:00'), LAUNCH)).toBe(3);
  });

  it('uses the current time when called without arguments', () => {
    setZone();
    vi.useFakeTimers();
    vi.setSystemTime(ist('2027-01-14T23:59:00'));
    expect(puzzleNumber(undefined, LAUNCH)).toBe(31);
    vi.setSystemTime(ist('2027-01-15T00:01:00'));
    expect(puzzleNumber(undefined, LAUNCH)).toBe(32);
  });

  it('counts down to 00:00 IST', () => {
    setZone();
    expect(msUntilNextPuzzle(ist('2026-12-15T23:59:00'))).toBe(60_000);
    expect(msUntilNextPuzzle(ist('2026-12-16T00:01:00'))).toBe(86_400_000 - 60_000);
    expect(msUntilNextPuzzle(ist('2026-12-16T00:00:00'))).toBe(86_400_000);
  });
});

describe('puzzle number edge cases', () => {
  it('ignores US daylight saving (July)', () => {
    process.env.TZ = 'America/New_York';
    expect(puzzleNumber(ist('2027-07-01T23:59:00'), LAUNCH)).toBe(199);
    expect(puzzleNumber(ist('2027-07-02T00:01:00'), LAUNCH)).toBe(200);
  });

  it('never goes below 1 before launch', () => {
    expect(puzzleNumber(ist('2026-12-01T10:00:00'), LAUNCH)).toBe(1);
  });

  it('formats the countdown', () => {
    expect(formatCountdown(60_000)).toBe('00:01:00');
    expect(formatCountdown(86_400_000 - 1)).toBe('23:59:59');
    expect(formatCountdown(5 * 3_600_000 + 7 * 60_000 + 9_000)).toBe('05:07:09');
    expect(formatCountdown(-5)).toBe('00:00:00');
  });
});
