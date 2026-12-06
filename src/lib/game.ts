// Scoring a guess, and the state of one game.

import { directionArrow, haversineKm, type Arrow } from './geo';
import type { Place } from './places';

export interface Feedback {
  place: Place;
  distanceKm: number;
  /** From the guess towards the answer; 🎉 when correct. */
  arrow: Arrow | '🎉';
  /** 100 × (1 − distance / largest distance between any two centroids). 100 only when correct. */
  proximity: number;
  /** Same state (districts) or same region (easy mode). */
  sameGroup: boolean;
  correct: boolean;
}

export function feedback(guess: Place, answer: Place, maxDistKm: number): Feedback {
  if (guess.id === answer.id) {
    return { place: guess, distanceKm: 0, arrow: '🎉', proximity: 100, sameGroup: true, correct: true };
  }
  const d = haversineKm(guess.c, answer.c);
  return {
    place: guess,
    distanceKm: Math.round(d),
    arrow: directionArrow(guess.c, answer.c),
    // Floored, so a near miss never shows 100%.
    proximity: Math.min(99, Math.max(0, Math.floor(100 * (1 - d / maxDistKm)))),
    sameGroup: guess.group === answer.group,
    correct: false,
  };
}

export type Status = 'playing' | 'won' | 'lost';

export function gameStatus(guessIds: readonly string[], answerId: string, maxGuesses: number): Status {
  if (guessIds.includes(answerId)) return 'won';
  return guessIds.length >= maxGuesses ? 'lost' : 'playing';
}

export const formatKm = (km: number) => `${km.toLocaleString('en-IN')} km`;
