import { describe, expect, it } from 'vitest';
import { DAILY, EASY, START } from '../data/schedule';
import { LAUNCH_DATE } from '../config';
import { answerToken } from './daily';
import { shapePreloadScript } from './preload';
import { dayIndexOfDate, puzzleNumber } from './time';

/** Runs the inline script against a fake page and returns the URL it preloads. */
function preloaded(hash: string, now: number): string | null {
  let href: string | null = null;
  const link: Record<string, string> = {};
  const document = { createElement: () => link, head: { appendChild: () => (href = link.href) } };
  const FakeDate = { now: () => now };
  const code = shapePreloadScript({ daily: DAILY, easy: EASY, startDay: dayIndexOfDate(START), base: '/' });
  new Function('location', 'document', 'Date', code)({ hash }, document, FakeDate);
  return href;
}

describe('shape preload script', () => {
  it('is generated for the same launch date the app uses', () => {
    expect(START).toBe(LAUNCH_DATE);
  });

  it.each(['2026-12-01T10:00:00+05:30', '2026-12-15T23:59:00+05:30', '2026-12-16T00:01:00+05:30', '2027-08-09T05:00:00+05:30'])(
    'preloads the same shape the app asks for at %s',
    (t) => {
      const ms = Date.parse(t);
      const n = puzzleNumber(ms);
      expect(preloaded('', ms)).toBe(`/data/s/${answerToken('district', n)}.json`);
      expect(preloaded('#easy', ms)).toBe(`/data/s/${answerToken('state', n)}.json`);
    },
  );

  it('does nothing in practice mode', () => {
    expect(preloaded('#practice', Date.now())).toBeNull();
  });
});
