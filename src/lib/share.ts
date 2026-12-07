// The spoiler-free share text, and getting it to WhatsApp (or the clipboard).

import { MAX_GUESSES, SITE_URL } from '../config';
import type { Feedback } from './game';
import type { Kind } from './places';

export interface ShareInput {
  kind: Kind;
  puzzle: number;
  won: boolean;
  /** Hints used. */
  hints: number;
  rows: Pick<Feedback, 'proximity' | 'arrow' | 'correct'>[];
}

/** Five squares: one 🟩 per full 20% of proximity, 🟨 for a half step, ⬛ for the rest. */
export function squares(proximity: number): string {
  const green = Math.floor(proximity / 20);
  const yellow = proximity - green * 20 >= 10 ? 1 : 0;
  return '🟩'.repeat(green) + '🟨'.repeat(yellow) + '⬛'.repeat(5 - green - yellow);
}

const HASH: Record<Kind, string> = { district: '', state: '/#easy', monument: '/#monument' };
const TITLE: Record<Kind, string> = { district: 'Zilla', state: 'Zilla Easy', monument: 'Zilla Monument' };

/** "ryuk.live", or "ryuk.live/#easy" for easy mode, "ryuk.live/#monument" for monuments. */
export function shareLink(kind: Kind, site: string = SITE_URL): string {
  const host = site.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return host + HASH[kind];
}

export function shareText(r: ShareInput, site: string = SITE_URL): string {
  const title = `${TITLE[r.kind]} #${r.puzzle}`;
  const score = `${r.won ? r.rows.length : 'X'}/${MAX_GUESSES}${r.hints > 0 ? ' ' + '💡'.repeat(r.hints) : ''}`;
  const grid = r.rows.map((f) => squares(f.proximity) + (f.correct ? '🎉' : f.arrow));
  return [`${title} 🇮🇳 ${score}`, ...grid, shareLink(r.kind, site)].join('\n');
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

const prefersShareSheet = () =>
  typeof navigator.share === 'function' && window.matchMedia?.('(pointer: coarse)').matches === true;

/** Opens the phone's share sheet (WhatsApp is one tap away); on desktop, copies instead. */
export async function share(text: string): Promise<ShareOutcome> {
  if (prefersShareSheet()) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // Otherwise fall through to copying.
    }
  }
  return (await copy(text)) ? 'copied' : 'failed';
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or no permission: the textarea trick.
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
