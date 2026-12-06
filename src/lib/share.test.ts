import { describe, expect, it } from 'vitest';
import type { Arrow } from './geo';
import { shareText, squares } from './share';

const row = (proximity: number, arrow: Arrow) => ({ proximity, arrow, correct: false });
const win = { proximity: 100, arrow: '🎉' as const, correct: true };
const SITE = 'https://zilla.example.com';

describe('squares', () => {
  it.each([
    [0, '⬛⬛⬛⬛⬛'],
    [9, '⬛⬛⬛⬛⬛'],
    [10, '🟨⬛⬛⬛⬛'],
    [40, '🟩🟩⬛⬛⬛'],
    [49, '🟩🟩⬛⬛⬛'],
    [50, '🟩🟩🟨⬛⬛'],
    [79, '🟩🟩🟩🟨⬛'],
    [99, '🟩🟩🟩🟩🟨'],
    [100, '🟩🟩🟩🟩🟩'],
  ])('%i%% is %s', (p, s) => {
    expect(squares(p)).toBe(s);
  });
});

describe('shareText', () => {
  it('formats a win exactly like the spec', () => {
    const text = shareText(
      { kind: 'district', puzzle: 123, won: true, hint: false, rows: [row(45, '↘️'), row(65, '⬇️'), row(91, '⬅️'), win] },
      SITE,
    );
    expect(text).toBe(
      ['Zilla #123 🇮🇳 4/6', '🟩🟩⬛⬛⬛↘️', '🟩🟩🟩⬛⬛⬇️', '🟩🟩🟩🟩🟨⬅️', '🟩🟩🟩🟩🟩🎉', 'zilla.example.com'].join('\n'),
    );
  });

  it('shows X/6 and no 🎉 on a loss', () => {
    const rows = [row(12, '⬆️'), row(25, '↗️'), row(55, '➡️'), row(65, '➡️'), row(88, '↘️'), row(97, '⬇️')];
    expect(shareText({ kind: 'district', puzzle: 7, won: false, hint: false, rows }, SITE)).toBe(
      ['Zilla #7 🇮🇳 X/6', '🟨⬛⬛⬛⬛⬆️', '🟩⬛⬛⬛⬛↗️', '🟩🟩🟨⬛⬛➡️', '🟩🟩🟩⬛⬛➡️', '🟩🟩🟩🟩⬛↘️', '🟩🟩🟩🟩🟨⬇️', 'zilla.example.com'].join(
        '\n',
      ),
    );
  });

  it('adds 💡 after the score when the hint was used', () => {
    const text = shareText({ kind: 'district', puzzle: 42, won: true, hint: true, rows: [row(80, '↖️'), win] }, SITE);
    expect(text).toBe(['Zilla #42 🇮🇳 2/6 💡', '🟩🟩🟩🟩⬛↖️', '🟩🟩🟩🟩🟩🎉', 'zilla.example.com'].join('\n'));
  });

  it('marks easy mode and links to it', () => {
    const text = shareText({ kind: 'state', puzzle: 5, won: false, hint: true, rows: Array(6).fill(row(60, '⬇️')) }, SITE);
    expect(text.split('\n')[0]).toBe('Zilla Easy #5 🇮🇳 X/6 💡');
    expect(text.split('\n').at(-1)).toBe('zilla.example.com/#easy');
  });
});
