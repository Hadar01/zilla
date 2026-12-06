import type { Feedback } from '../lib/game';
import { formatKm } from '../lib/game';
import type { Kind } from '../lib/places';

const DIRECTION: Record<string, string> = {
  '⬆️': 'north', '↗️': 'north-east', '➡️': 'east', '↘️': 'south-east',
  '⬇️': 'south', '↙️': 'south-west', '⬅️': 'west', '↖️': 'north-west',
};

export function badgeText(kind: Kind) {
  return kind === 'district' ? 'Same state' : 'Same region';
}

export function GuessRow({ f, kind }: { f: Feedback; kind: Kind }) {
  return (
    <li className={f.correct ? 'row correct' : 'row'}>
      <span className="name">
        {f.place.label}
        {f.sameGroup && !f.correct && <span className="badge">{badgeText(kind)}</span>}
      </span>
      <span className="km">{f.correct ? '' : formatKm(f.distanceKm)}</span>
      <span className="arrow" role="img" aria-label={f.correct ? 'correct' : `go ${DIRECTION[f.arrow]}`}>
        {f.arrow}
      </span>
      <span className="pct">{f.proximity}%</span>
    </li>
  );
}

export function GuessRows({ rows, max, kind }: { rows: Feedback[]; max: number; kind: Kind }) {
  return (
    <ol className="rows" aria-label="Your guesses">
      {Array.from({ length: max }, (_, i) =>
        rows[i] ? <GuessRow key={i} f={rows[i]} kind={kind} /> : <li key={i} className="row empty" aria-hidden="true" />,
      )}
    </ol>
  );
}
