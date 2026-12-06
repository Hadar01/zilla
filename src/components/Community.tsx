import { useEffect, useState } from 'react';
import { fetchSummary, type PuzzleSummary } from '../lib/community';
import type { Kind } from '../lib/places';
import { S } from '../strings';

/** "62% of players got it today". Renders nothing until the Phase 2 counter exists. */
export function Community({ kind, puzzle }: { kind: Kind; puzzle: number }) {
  const [summary, setSummary] = useState<PuzzleSummary | null>(null);
  useEffect(() => {
    let live = true;
    fetchSummary(kind, puzzle).then((s) => live && setSummary(s));
    return () => {
      live = false;
    };
  }, [kind, puzzle]);
  if (!summary || summary.players < 20) return null;
  return <p className="muted small">{S.solved(Math.round(summary.solvedPercent))}</p>;
}
