import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MAX_GUESSES } from '../config';
import { loadMonumentClue, loadShape, photoUrl, type MonumentClue, type Shape } from '../lib/data';
import { feedback, gameStatus, type Feedback, type Status } from '../lib/game';
import { hintLadder, letterPattern, MAX_HINTS, type HintKind } from '../lib/hints';
import { wikiUrl, type Catalog, type Kind, type Place } from '../lib/places';
import { createSearcher } from '../lib/search';
import { shapeToken } from '../lib/token';
import { readJSON, writeJSON } from '../lib/storage';
import { Countdown } from './Countdown';
import { GuessInput } from './GuessInput';
import { GuessRows } from './GuessRows';
import { Photo } from './Photo';
import { RevealMap } from './RevealMap';
import { Silhouette } from './Silhouette';
import { ZoomPhoto } from './ZoomPhoto';
import { S } from '../strings';

export interface GameResult {
  kind: Kind;
  /** null in practice. */
  puzzle: number | null;
  won: boolean;
  rows: Feedback[];
  /** Hints used. */
  hints: number;
}

interface Saved {
  n: number;
  guesses: string[];
  hints: number;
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

function restore(saveKey: string | null, puzzle: number | null): Saved {
  const empty = { n: puzzle ?? 0, guesses: [], hints: 0 };
  if (!saveKey || puzzle === null) return empty;
  // `hint: true` is how the first version saved its single hint.
  const s = readJSON<(Partial<Saved> & { hint?: unknown }) | null>(saveKey, null);
  if (!s || s.n !== puzzle || !Array.isArray(s.guesses)) return empty;
  const hints = typeof s.hints === 'number' ? Math.min(Math.max(Math.floor(s.hints), 0), MAX_HINTS) : s.hint === true ? 1 : 0;
  return { n: puzzle, guesses: s.guesses.filter((g) => typeof g === 'string').slice(0, MAX_GUESSES), hints };
}

export function Game({ kind, catalog, answerToken, puzzle, saveKey, toast, onFinish, onNext, renderShare }: Props) {
  const [initial] = useState(() => restore(saveKey, puzzle));
  const [guesses, setGuesses] = useState<string[]>(initial.guesses);
  const [hints, setHints] = useState(initial.hints);
  const [shape, setShape] = useState<Shape | null>(null);
  /** Monument mode: the photo's credit and focal point (there is no shape). */
  const [clue, setClue] = useState<MonumentClue | null>(null);
  const [shapeFailed, setShapeFailed] = useState(false);
  /** Monument mode: the district's outline, for the map after the game. */
  const [revealShape, setRevealShape] = useState<Shape | null>(null);
  const [justFinished, setJustFinished] = useState(false);
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let live = true;
    const fail = () => live && setShapeFailed(true);
    if (kind === 'monument') loadMonumentClue(answerToken).then((c) => live && setClue(c), fail);
    else loadShape(answerToken).then((s) => live && setShape(s), fail);
    return () => {
      live = false;
    };
  }, [kind, answerToken]);

  // Fetch the photo once the page has settled, so the photo hint shows at once.
  useEffect(() => {
    if (!shape?.ph) return;
    const t = window.setTimeout(() => {
      new Image().src = photoUrl(answerToken);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [shape, answerToken]);

  useEffect(() => {
    if (saveKey && puzzle !== null) writeJSON(saveKey, { n: puzzle, guesses, hints } satisfies Saved);
  }, [saveKey, puzzle, guesses, hints]);

  const searcher = useMemo(() => (catalog ? createSearcher(catalog.places, catalog.groups) : null), [catalog]);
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
  const result: GameResult = { kind, puzzle, won: status === 'won', rows, hints };
  // Known once the shape has loaded: it says whether there is a photo.
  const ready = kind === 'monument' ? clue !== null : shape !== null;
  const ladder = ready ? hintLadder(kind, shape?.ph !== undefined) : [];

  // The monument's district on the map, once the game is over.
  const revealDistrict = status !== 'playing' ? answer?.district?.id : undefined;
  useEffect(() => {
    if (!revealDistrict) return;
    let live = true;
    loadShape(shapeToken(revealDistrict)).then(
      (s) => live && setRevealShape(s),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [revealDistrict]);
  const nextHint: HintKind | undefined = ladder[hints];

  const onGuess = (place: Place): boolean => {
    if (!answer || !catalog || status !== 'playing') return false;
    if (guesses.includes(place.id)) {
      toast(S.alreadyGuessed);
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
        hints,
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
    return <p className="error">{S.shapeFailed(kind)}</p>;
  }

  return (
    <div className="game">
      {kind === 'monument' ? (
        clue && answer ? (
          <ZoomPhoto token={answerToken} clue={clue} step={guesses.length} done={status !== 'playing'} name={answer.name} />
        ) : (
          <div className="zoom loading" />
        )
      ) : (
        <Silhouette path={shape?.p ?? null} label={S.outline(kind)} />
      )}
      <GuessRows rows={rows} max={MAX_GUESSES} kind={kind} />

      {status === 'playing' ? (
        <div className="controls">
          <GuessInput searcher={searcher} kind={kind} onGuess={onGuess} onError={toast} />
          {answer && hints > 0 && ladder.length > 0 && (
            <ul className="hints" aria-live="polite">
              {ladder.slice(0, hints).map((h) => (
                <li key={h} className={h}>
                  {h === 'photo' ? (
                    <Photo token={answerToken} credit={shape!.ph!} alt={S.photoAlt(kind)} />
                  ) : (
                    <>
                      <span className="label">{S.hintLabel[h]}</span>{' '}
                      {h === 'region' && <b>{answer.region}</b>}
                      {h === 'state' && <b>{answer.groupName}</b>}
                      {h === 'district' && <b>{answer.district?.name}</b>}
                      {h === 'letter' && (
                        <b className="letters" aria-label={S.letterLabel(answer.name)}>
                          {letterPattern(answer.name)
                            .split('   ')
                            .map((w, i) => (
                              <span key={i}>{w}</span>
                            ))}
                        </b>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          {answer && nextHint && (
            <button className="link" onClick={() => setHints(hints + 1)}>
              {S.hintButton(nextHint, hints + 1, ladder.length)}
            </button>
          )}
        </div>
      ) : (
        answer && (
          <section className="result" aria-live="polite" ref={resultRef}>
            <p className="verdict">{status === 'won' ? S.winLines[rows.length - 1] : S.lost}</p>
            <h2>
              {answer.name}
              {kind === 'district' && <span className="muted">, {answer.groupName}</span>}
              {kind === 'monument' && (
                <span className="muted">
                  , {answer.district?.name}, {answer.groupName}
                </span>
              )}
            </h2>
            {renderShare?.(result)}
            {puzzle === null && (
              <button className="primary" onClick={onNext}>
                {S.next(kind)}
              </button>
            )}
            {shape && <RevealMap shape={shape} stateId={kind === 'district' ? answer.group : answer.id} label={answer.name} />}
            {revealShape && <RevealMap shape={revealShape} stateId={answer.group} label={answer.district?.name ?? answer.name} />}
            {shape?.ph && <Photo token={answerToken} credit={shape.ph} alt={S.photoOf(answer.name)} showSource />}
            <a href={wikiUrl(answer.wiki)} target="_blank" rel="noopener noreferrer">
              {S.wiki(answer.name)}
            </a>
            {puzzle !== null && <Countdown />}
          </section>
        )
      )}
    </div>
  );
}
