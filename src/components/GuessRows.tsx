import type { Feedback } from '../lib/game';
import { formatKm } from '../lib/game';
import type { Kind } from '../lib/places';
import { S } from '../strings';

export function GuessRow({ f, kind }: { f: Feedback; kind: Kind }) {
  return (
    <li className={f.correct ? 'row correct' : 'row'}>
      <span className="name">
        {f.place.label}
        {f.sameGroup && !f.correct && <span className="badge">{S.badge(kind)}</span>}
      </span>
      <span className="km">{f.correct ? '' : formatKm(f.distanceKm)}</span>
      <span className="arrow" role="img" aria-label={f.correct ? S.correct : S.go(S.directions[f.arrow])}>
        {f.arrow}
      </span>
      <span className="pct">{f.proximity}%</span>
    </li>
  );
}

export function GuessRows({ rows, max, kind }: { rows: Feedback[]; max: number; kind: Kind }) {
  return (
    <ol className="rows" aria-label={S.guessesLabel}>
      {Array.from({ length: max }, (_, i) =>
        rows[i] ? <GuessRow key={i} f={rows[i]} kind={kind} /> : <li key={i} className="row empty" aria-hidden="true" />,
      )}
    </ol>
  );
}
