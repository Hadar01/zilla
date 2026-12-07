// All short UI text in one place.
//
// Phase 2 hook (Hindi toggle): add `export const hi: Strings = { ... }` with the same keys,
// store the choice with writeJSON('lang', ...) and pick the object in `S`. The How to play text
// is one component (HowToPlay.tsx); translate it as a whole. Place names come from the data
// and stay in English until a Hindi name list is added there.

import type { HintKind } from './lib/hints';
import type { Kind } from './lib/places';

const noun = (kind: Kind) => ({ district: 'district', state: 'state or UT', monument: 'monument' })[kind];

export const en = {
  tabs: { daily: 'Daily', easy: 'Easy', monument: 'Monument', practice: 'Practice' },
  subtitle: {
    daily: (n: number) => `#${n} · Guess the district`,
    easy: (n: number) => `Easy #${n} · Guess the state or UT`,
    monument: (n: number) => `Monument #${n} · Where is this?`,
    practice: 'Practice · Guess the district',
  },
  credit: 'District boundaries: Survey of India',
  photoCredit: 'Photos: Wikimedia Commons',
  help: 'How to play',
  stats: 'Statistics',
  close: 'Close',
  loadFailed: "Couldn't load the district list.",
  shapeFailed: (kind: Kind) =>
    `Today's ${kind === 'monument' ? 'photo' : 'shape'} didn't load. Check your connection and reload the page.`,
  retry: 'Try again',
  notToScale: 'Not to scale',
  outline: (kind: Kind) => `Outline of the mystery ${noun(kind)}`,
  guessesLabel: 'Your guesses',
  badge: (kind: Kind) => (kind === 'state' ? 'Same region' : 'Same state'),
  go: (direction: string) => `go ${direction}`,
  correct: 'correct',
  directions: {
    '⬆️': 'north', '↗️': 'north-east', '➡️': 'east', '↘️': 'south-east',
    '⬇️': 'south', '↙️': 'south-west', '⬅️': 'west', '↖️': 'north-west',
  } as Record<string, string>,
  placeholder: (kind: Kind) => (kind === 'state' ? 'Type a state…' : `Type a ${noun(kind)} or state…`),
  loadingNames: 'Loading names…',
  inputLabel: (kind: Kind) => `Your guess: a ${noun(kind)}`,
  suggestions: 'Suggestions',
  guess: 'Guess',
  ambiguous: 'More than one has that name. Pick one from the list.',
  notInList: (kind: Kind) => `Not in the list. Pick a ${noun(kind)} from the suggestions.`,
  typeFirst: (kind: Kind) => `Type a ${noun(kind)} first.`,
  inState: (kind: Kind, state: string, n: number) =>
    `${kind === 'monument' ? 'Monument' : 'District'}${n === 1 ? '' : 's'} in ${state} (${n})`,
  pickInState: (kind: Kind, state: string) => `${state} is a state. Pick one of its ${noun(kind)}s from the list.`,
  alreadyGuessed: 'Already guessed',
  hintButton: (next: HintKind, n: number, total: number) =>
    `💡 Hint ${n} of ${total}: ${{ region: 'the region', photo: 'a photo', state: 'the state', district: 'the district', letter: 'the first letter' }[next]}`,
  hintLabel: { region: 'Region', state: 'State', district: 'District', letter: 'Name' },
  letterLabel: (name: string) =>
    `Starts with ${name.trim()[0].toUpperCase()}, ${name.replace(/[^\p{L}\p{N}]/gu, '').length} letters`,
  photoAlt: (kind: Kind) => `Photo hint: a place in the mystery ${noun(kind)}`,
  photoOf: (name: string) => `A photo from ${name}`,
  photoBy: 'Photo:',
  cropped: 'cropped',
  photoSource: 'source',
  photoFailed: "The photo didn't load.",
  zoomAlt: 'A close-up from a photo of the mystery monument',
  zoomFull: (name: string) => `A photo of ${name}`,
  zoomLevel: (scale: number) => (scale > 1 ? `Zoomed in ${scale}×. Each wrong guess zooms out.` : 'The whole photo'),
  winLines: ['Ek dum perfect!', 'Shabash!', 'Bahut badhiya!', 'Well played!', 'Phew, got it!', 'Just made it!'],
  lost: 'Arre! Not this time.',
  wiki: (name: string) => `About ${name} on Wikipedia ↗`,
  next: (kind: Kind) => `Next ${noun(kind)}`,
  mapLabel: (name: string) => `Map of India with ${name} highlighted`,
  nextIn: 'Next one in',
  seeYou: 'Kal phir milte hain!',
  share: 'Share',
  shareLabel: 'Your result to share',
  copied: 'Copied! Paste it in WhatsApp',
  copyFailed: "Couldn't copy. Long-press the grid to copy it.",
  solved: (pct: number) => `${pct}% of players got it today`,
  statsTitle: (kind: Kind) => `Statistics · ${{ district: 'Daily', state: 'Easy', monument: 'Monument' }[kind]}`,
  played: 'Played',
  winPct: 'Win %',
  streak: 'Streak',
  maxStreak: 'Best streak',
  distribution: 'Guess distribution',
  noGames: 'No games yet. Your daily results will show here.',
  practiceNote: 'Practice games are not counted.',
};

export type Strings = typeof en;

export const S: Strings = en;
