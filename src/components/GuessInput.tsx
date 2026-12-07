import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { Kind, Place } from '../lib/places';
import type { Searcher, Suggestion } from '../lib/search';
import { S } from '../strings';

interface Props {
  searcher: Searcher | null;
  kind: Kind;
  /** Returns false if the guess was refused (already guessed). */
  onGuess: (place: Place) => boolean;
  onError: (message: string) => void;
}

export function GuessInput({ searcher, kind, onGuess, onError }: Props) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  // Typing a state's name lists its districts; anything else gets the usual top matches.
  const { suggestions, group } = useMemo(() => {
    if (!searcher || !open) return { suggestions: [] as Suggestion[], group: null };
    const b = searcher.browse(text);
    if (b?.places.length) return { suggestions: b.places.map((place): Suggestion => ({ place })), group: b.group };
    return { suggestions: searcher.suggest(text, 6), group: null };
  }, [searcher, text, open]);
  const showList = open && suggestions.length > 0;

  // Keep the highlighted option in view when the state list scrolls.
  useEffect(() => {
    if (active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);

  const guess = (place: Place) => {
    if (onGuess(place)) {
      setText('');
      setOpen(false);
      setActive(-1);
    }
  };

  const choose = (s: Suggestion) => {
    setText(s.place.label);
    setOpen(false);
    setActive(-1);
    input.current?.focus();
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!searcher) return;
    const r = searcher.resolve(text);
    if (r === 'ambiguous') return onError(S.ambiguous);
    if (r) return guess(r);
    // A partial name that fits only one place counts as that place ("Luckn" → Lucknow, "Bihar pat" → Patna).
    const b = searcher.browse(text);
    const only = b?.places.length ? b.places : searcher.suggest(text, 2).map((s) => s.place);
    if (only.length === 1) guess(only[0]);
    else if (b?.places.length) onError(S.pickInState(kind, b.group.name));
    else onError(text.trim() ? S.notInList(kind) : S.typeFirst(kind));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, -1));
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    } else if (e.key === 'Enter' && showList && active >= 0) {
      e.preventDefault();
      guess(suggestions[active].place);
    }
  };

  return (
    <form className="guess" onSubmit={submit} autoComplete="off">
      {showList && (
        <ul className="suggestions" id={listId} role="listbox" aria-label={group ? S.inState(kind, group.name, suggestions.length) : S.suggestions}>
          {group && (
            <li className="group-head" aria-hidden="true">
              {S.inState(kind, group.name, suggestions.length)}
            </li>
          )}
          {suggestions.map((s, i) => (
            <li
              key={s.place.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : undefined}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s)}
            >
              <span>{s.place.label}</span>
              <small>{[s.matched, !group && kind !== 'state' && s.place.label === s.place.name ? s.place.groupName : null].filter(Boolean).join(' · ')}</small>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={S.inputLabel(kind)}
        placeholder={searcher ? S.placeholder(kind) : S.loadingNames}
        disabled={!searcher}
        value={text}
        autoCapitalize="words"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <button type="submit" className="primary" disabled={!searcher}>
        {S.guess}
      </button>
    </form>
  );
}
