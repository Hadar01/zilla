import { describe, expect, it } from 'vitest';
import { hintLadder, letterPattern, MAX_HINTS } from './hints';

describe('hintLadder', () => {
  it('goes region, photo, state, first letter for districts', () => {
    expect(hintLadder('district', true)).toEqual(['region', 'photo', 'state', 'letter']);
  });

  it('has no state hint in easy mode', () => {
    expect(hintLadder('state', true)).toEqual(['region', 'photo', 'letter']);
  });

  it('gives the district instead of a photo for monuments', () => {
    expect(hintLadder('monument', false)).toEqual(['region', 'state', 'district', 'letter']);
  });

  it('skips the photo when there is none', () => {
    expect(hintLadder('district', false)).toEqual(['region', 'state', 'letter']);
    expect(hintLadder('state', false)).toEqual(['region', 'letter']);
  });

  it('MAX_HINTS covers the longest ladder', () => {
    expect(MAX_HINTS).toBe(4);
  });
});

describe('letterPattern', () => {
  it('shows the first letter and blanks the rest', () => {
    expect(letterPattern('Purnia')).toBe('P _ _ _ _ _');
  });

  it('keeps words apart', () => {
    expect(letterPattern('East Godavari')).toBe('E _ _ _   _ _ _ _ _ _ _ _');
  });

  it('blanks digits and keeps punctuation', () => {
    expect(letterPattern('North 24 Parganas')).toBe('N _ _ _ _   _ _   _ _ _ _ _ _ _ _');
    expect(letterPattern('Y.S.R.')).toBe('Y . _ . _ .');
    expect(letterPattern('Sri Potti Sriramulu-Nellore').split('   ')[2]).toBe('_ _ _ _ _ _ _ _ _ - _ _ _ _ _ _ _');
  });

  it('upper-cases the first letter', () => {
    expect(letterPattern('  delhi ')).toBe('D _ _ _ _');
  });
});
