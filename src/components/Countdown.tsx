import { useEffect, useState } from 'react';
import { formatCountdown, msUntilNextPuzzle } from '../lib/time';
import { S } from '../strings';

export function Countdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <p className="countdown">
      {S.nextIn} <time>{formatCountdown(msUntilNextPuzzle(now))}</time>
      <br />
      <span className="muted">{S.seeYou}</span>
    </p>
  );
}
