import { useEffect, useState } from 'react';
import { formatCountdown, msUntilNextPuzzle } from '../lib/time';

export function Countdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <p className="countdown">
      Next one in <time>{formatCountdown(msUntilNextPuzzle(now))}</time>
      <br />
      <span className="muted">Kal phir milte hain!</span>
    </p>
  );
}
