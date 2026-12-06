import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { Kind, Place } from '../lib/places';
import type { Searcher, Suggestion } from '../lib/search';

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
  const noun = kind === 'district' ? 'district' : 'state or UT';

  const suggestions = useMemo(() => (searcher && open ? searcher.suggest(text, 6) : []), [searcher, text, open]);
  const showList = open && suggestions.length > 0;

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
    // A partial name that fits only one place counts as that place ("Luckn" → Lucknow).
    const only = r === null ? searcher.suggest(text, 2) : [];
    if (r === 'ambiguous') onError('More than one has that name. Pick one from the list.');
    else if (r) guess(r);
    else if (only.length === 1) guess(only[0].place);
    else onError(text.trim() ? `Not in the list. Pick a ${noun} from the suggestions.` : `Type a ${noun} first.`);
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
        <ul className="suggestions" id={listId} role="listbox" aria-label="Suggestions">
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
              <small>{[s.matched, kind === 'district' && s.place.label === s.place.name ? s.place.groupName : null].filter(Boolean).join(' · ')}</small>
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
        aria-label={`Your guess: a ${noun}`}
        placeholder={searcher ? `Type a ${noun}…` : 'Loading names…'}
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
        Guess
      </button>
    </form>
  );
}
