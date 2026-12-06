import { describe, expect, it } from 'vitest';
import { emptyStats, liveStreak, recordGame, sanitizeStats, winPercent } from './stats';

const play = (games: [number, boolean, number][]) => games.reduce((s, [p, w, g]) => recordGame(s, p, w, g), emptyStats());

describe('stats', () => {
  it('counts games, wins and the distribution', () => {
    const s = play([[1, true, 3], [2, true, 3], [3, false, 6], [4, true, 1]]);
    expect(s.played).toBe(4);
    expect(s.won).toBe(3);
    expect(s.dist).toEqual([1, 0, 2, 0, 0, 0]);
    expect(winPercent(s)).toBe(75);
  });

  it('builds streaks on consecutive days and resets them on a loss or a gap', () => {
    let s = play([[1, true, 2], [2, true, 2], [3, true, 2]]);
    expect([s.streak, s.maxStreak]).toEqual([3, 3]);
    s = recordGame(s, 4, false, 6);
    expect([s.streak, s.maxStreak]).toEqual([0, 3]);
    s = play([[1, true, 2], [2, true, 2], [5, true, 2]]);
    expect([s.streak, s.maxStreak]).toEqual([1, 2]);
  });

  it('never counts the same puzzle twice', () => {
    const s = play([[7, true, 2], [7, true, 2], [6, false, 6]]);
    expect(s.played).toBe(1);
  });

  it('shows a streak as broken once a day is missed', () => {
    const s = play([[1, true, 2], [2, true, 2]]);
    expect(liveStreak(s, 2)).toBe(2);
    expect(liveStreak(s, 3)).toBe(2);
    expect(liveStreak(s, 4)).toBe(0);
  });

  it('survives junk in storage', () => {
    expect(sanitizeStats('nonsense')).toEqual(emptyStats());
    expect(sanitizeStats({ played: -3, won: 9, dist: [1, 'x'], streak: 2, maxStreak: 1 })).toMatchObject({
      played: 0,
      won: 0,
      dist: [1, 0, 0, 0, 0, 0],
      streak: 2,
      maxStreak: 2,
    });
  });
});
