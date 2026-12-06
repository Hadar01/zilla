import { liveStreak, winPercent, type Stats } from '../lib/stats';
import { S } from '../strings';

interface Props {
  stats: Stats;
  today: number;
  /** Bar to highlight: guesses in today's win, if today was won. */
  todayGuesses: number | null;
  practice: boolean;
}

export function StatsView({ stats, today, todayGuesses, practice }: Props) {
  const max = Math.max(1, ...stats.dist);
  const numbers: [string, number][] = [
    [S.played, stats.played],
    [S.winPct, winPercent(stats)],
    [S.streak, liveStreak(stats, today)],
    [S.maxStreak, stats.maxStreak],
  ];
  return (
    <div className="stats">
      {practice && <p className="muted small">{S.practiceNote}</p>}
      <dl className="numbers">
        {numbers.map(([label, n]) => (
          <div key={label}>
            <dd>{n}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
      <h3>{S.distribution}</h3>
      {stats.played === 0 ? (
        <p className="muted">{S.noGames}</p>
      ) : (
        <ol className="bars">
          {stats.dist.map((n, i) => (
            <li key={i}>
              <span className="label">{i + 1}</span>
              <span className={i + 1 === todayGuesses ? 'bar today' : 'bar'} style={{ width: `${Math.max(8, (100 * n) / max)}%` }}>
                {n}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
