// Shape files are named by a salted hash of the district or state id, so the daily
// answer is not sitting in the bundle or in a URL as a plain name. Light obfuscation
// only: anyone who reads the code can undo it, as with Wordle.

const SALT = 'zilla-v1';

/** FNV-1a 32-bit hash of the salted id, in base 36. */
export function shapeToken(id: string): string {
  const s = `${SALT}:${id}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Token for an easy-mode state/UT outline. */
export const stateToken = (code: string) => shapeToken(`state:${code}`);
