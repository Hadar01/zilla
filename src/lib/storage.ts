// localStorage that never throws. Private mode, full storage or a blocked origin just means
// nothing is remembered; the game still works.

const PREFIX = 'zilla:';

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const s = window.localStorage.getItem(PREFIX + key);
    return s == null ? fallback : (JSON.parse(s) as T);
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Not saved; nothing else to do.
  }
}
