import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MAX_GUESSES } from '../config';
import { loadShape, type Shape } from '../lib/data';
import { feedback, gameStatus, type Feedback, type Status } from '../lib/game';
import { wikiUrl, type Catalog, type Kind, type Place } from '../lib/places';
import { createSearcher } from '../lib/search';
import { readJSON, writeJSON } from '../lib/storage';
import { Countdown } from './Countdown';
import { GuessInput } from './GuessInput';
import { GuessRows } from './GuessRows';
import { RevealMap } from './RevealMap';
import { Silhouette } from './Silhouette';

export interface GameResult {
  kind: Kind;
  /** null in practice. */
  puzzle: number | null;
  won: boolean;
  rows: Feedback[];
  hint: boolean;
}

interface Saved {
  n: number;
  guesses: string[];
  hint: boolean;
}

interface Props {
  kind: Kind;
  catalog: Catalog | null;
  answerToken: string;
  /** Daily puzzle number, or null in practice. */
  puzzle: number | null;
  /** localStorage key for the game in progress; null to keep nothing. */
  saveKey: string | null;
  toast: (message: string) => void;
  /** Called once when a game ends by a guess (not when a finished game is reloaded). */
  onFinish?: (result: GameResult) => void;
  /** Practice: start another. */
  onNext?: () => void;
  /** Rendered in the result panel, e.g. the share button. */
  renderShare?: (result: GameResult) => ReactNode;
}

const WIN_LINES = ['Ek dum perfect!', 'Shabash!', 'Bahut badhiya!', 'Well played!', 'Phew, got it!', 'Just made it!'];

function restore(saveKey: string | null, puzzle: number | null): Saved {
  const empty = { n: puzzle ?? 0, guesses: [], hint: false };
  if (!saveKey || puzzle === null) return empty;
  const s = readJSON<Partial<Saved> | null>(saveKey, null);
  if (!s || s.n !== puzzle || !Array.isArray(s.guesses)) return empty;
  return { n: puzzle, guesses: s.guesses.filter((g) => typeof g === 'string').slice(0, MAX_GUESSES), hint: s.hint === true };
}

export function Game({ kind, catalog, answerToken, puzzle, saveKey, toast, onFinish, onNext, renderShare }: Props) {
  const [initial] = useState(() => restore(saveKey, puzzle));
  const [guesses, setGuesses] = useState<string[]>(initial.guesses);
  const [hint, setHint] = useState(initial.hint);
  const [shape, setShape] = useState<Shape | null>(null);
  const [shapeFailed, setShapeFailed] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let live = true;
    loadShape(answerToken).then(
      (s) => live && setShape(s),
      () => live && setShapeFailed(true),
    );
    return () => {
      live = false;
    };
  }, [answerToken]);

  useEffect(() => {
    if (saveKey && puzzle !== null) writeJSON(saveKey, { n: puzzle, guesses, hint } satisfies Saved);
  }, [saveKey, puzzle, guesses, hint]);

  const searcher = useMemo(() => (catalog ? createSearcher(catalog.places) : null), [catalog]);
  const answer = catalog?.byToken.get(answerToken) ?? null;
  const rows = useMemo(
    () =>
      catalog && answer
        ? guesses.flatMap((id) => {
            const p = catalog.byId.get(id);
            return p ? [feedback(p, answer, catalog.maxDistKm)] : [];
          })
        : [],
    [catalog, answer, guesses],
  );
  const status: Status = answer ? gameStatus(guesses, answer.id, MAX_GUESSES) : 'playing';
  const result: GameResult = { kind, puzzle, won: status === 'won', rows, hint };

  const onGuess = (place: Place): boolean => {
    if (!answer || !catalog || status !== 'playing') return false;
    if (guesses.includes(place.id)) {
      toast('Already guessed');
      return false;
    }
    const next = [...guesses, place.id];
    setGuesses(next);
    const nextStatus = gameStatus(next, answer.id, MAX_GUESSES);
    if (nextStatus !== 'playing') {
      setJustFinished(true);
      onFinish?.({
        kind,
        puzzle,
        won: nextStatus === 'won',
        hint,
        rows: next.map((id) => feedback(catalog.byId.get(id)!, answer, catalog.maxDistKm)),
      });
    }
    return true;
  };

  // Bring the result (and the Share button) into view when the last guess goes in.
  useEffect(() => {
    if (justFinished) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [justFinished]);

  if (shapeFailed || (catalog && !answer)) {
    return <p className="error">Today's shape didn't load. Check your connection and reload the page.</p>;
  }

  const thing = kind === 'district' ? 'district' : 'state or UT';
  return (
    <div className="game">
      <Silhouette path={shape?.p ?? null} label={`Outline of the mystery ${thing}`} />
      <GuessRows rows={rows} max={MAX_GUESSES} kind={kind} />

      {status === 'playing' ? (
        <div className="controls">
          <GuessInput searcher={searcher} kind={kind} onGuess={onGuess} onError={toast} />
          {hint && answer ? (
            <p className="hint-text">
              Hint: it's in <b>{answer.groupName}</b>
            </p>
          ) : (
            <button className="link" onClick={() => setHint(true)} disabled={!answer}>
              💡 Hint: show the {kind === 'district' ? 'state' : 'region'}
            </button>
          )}
        </div>
      ) : (
        answer && (
          <section className="result" aria-live="polite" ref={resultRef}>
            <p className="verdict">{status === 'won' ? WIN_LINES[rows.length - 1] : 'Arre! Not this time.'}</p>
            <h2>
              {answer.name}
              {kind === 'district' && <span className="muted">, {answer.groupName}</span>}
            </h2>
            {renderShare?.(result)}
            {puzzle === null && (
              <button className="primary" onClick={onNext}>
                Next {thing}
              </button>
            )}
            {shape && <RevealMap shape={shape} stateId={kind === 'district' ? answer.group : answer.id} label={answer.name} />}
            <a href={wikiUrl(answer.wiki)} target="_blank" rel="noopener noreferrer">
              About {answer.name} on Wikipedia ↗
            </a>
            {puzzle !== null && <Countdown />}
          </section>
        )
      )}
    </div>
  );
}
