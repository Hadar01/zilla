import { describe, expect, it } from 'vitest';
import { feedback, gameStatus } from './game';
import type { Place } from './places';

const place = (id: string, group: string, c: [number, number]): Place => ({
  id, name: id, label: id, alt: [], group, groupName: group, region: group, c, wiki: id, token: id,
});
const NAGPUR = place('Nagpur', 'MH', [21.1458, 79.0882]);
const WARDHA = place('Wardha', 'MH', [20.7453, 78.6022]);
const INDORE = place('Indore', 'MP', [22.7196, 75.8577]);
const MAX = 3619.8;

describe('feedback', () => {
  it('scores a wrong guess', () => {
    const f = feedback(INDORE, NAGPUR, MAX);
    expect(f.correct).toBe(false);
    expect(f.arrow).toBe('↘️');
    expect(f.sameGroup).toBe(false);
    expect(f.distanceKm).toBeGreaterThan(360);
    expect(f.distanceKm).toBeLessThan(400);
    expect(f.proximity).toBe(Math.floor(100 * (1 - f.distanceKm / MAX)));
  });

  it('flags the same state', () => {
    expect(feedback(WARDHA, NAGPUR, MAX).sameGroup).toBe(true);
  });

  it('gives 100% and 🎉 only for the answer', () => {
    expect(feedback(NAGPUR, NAGPUR, MAX)).toMatchObject({ correct: true, proximity: 100, arrow: '🎉', distanceKm: 0 });
    const nextDoor = place('X', 'MH', [21.15, 79.09]);
    expect(feedback(nextDoor, NAGPUR, MAX).proximity).toBe(99);
  });
});

describe('gameStatus', () => {
  it('is won, lost or still playing', () => {
    expect(gameStatus([], 'a', 6)).toBe('playing');
    expect(gameStatus(['b', 'a'], 'a', 6)).toBe('won');
    expect(gameStatus(['b', 'c', 'd', 'e', 'f'], 'a', 6)).toBe('playing');
    expect(gameStatus(['b', 'c', 'd', 'e', 'f', 'g'], 'a', 6)).toBe('lost');
    expect(gameStatus(['b', 'c', 'd', 'e', 'f', 'a'], 'a', 6)).toBe('won');
  });
});
