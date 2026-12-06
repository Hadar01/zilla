import { useCallback, useEffect, useState } from 'react';
import { Game } from './components/Game';
import { HowToPlay } from './components/HowToPlay';
import { Modal } from './components/Modal';
import { ShareButton } from './components/ShareButton';
import { answerToken } from './lib/daily';
import { loadCatalogs } from './lib/data';
import type { Catalog, Kind } from './lib/places';
import { readJSON, writeJSON } from './lib/storage';
import { puzzleNumber } from './lib/time';

type Tab = 'daily' | 'easy' | 'practice';
const TABS: { id: Tab; label: string; hash: string }[] = [
  { id: 'daily', label: 'Daily', hash: '' },
  { id: 'easy', label: 'Easy', hash: '#easy' },
  { id: 'practice', label: 'Practice', hash: '#practice' },
];
const tabFromHash = (): Tab => TABS.find((t) => t.hash && t.hash === window.location.hash)?.id ?? 'daily';

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [catalogs, setCatalogs] = useState<Record<Kind, Catalog> | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [today, setToday] = useState(() => puzzleNumber());
  const [practiceToken, setPracticeToken] = useState<string | null>(null);
  const [practiceRound, setPracticeRound] = useState(0);
  const [modal, setModal] = useState<'help' | null>(() => (readJSON('seenHelp', false) ? null : 'help'));
  const [toastText, setToastText] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const load = useCallback(() => {
    setLoadFailed(false);
    loadCatalogs().then(setCatalogs, () => setLoadFailed(true));
  }, []);
  useEffect(load, [load]);

  // New puzzle at 00:00 IST, also when the phone wakes up the next day.
  useEffect(() => {
    const check = () => setToday(puzzleNumber());
    const t = window.setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  const toast = useCallback((text: string) => setToastText(text), []);
  useEffect(() => {
    if (!toastText) return;
    const t = window.setTimeout(() => setToastText(null), 2200);
    return () => window.clearTimeout(t);
  }, [toastText]);

  const nextPractice = useCallback(() => {
    if (!catalogs) return;
    const all = catalogs.district.places;
    setPracticeToken((prev) => {
      let token = prev;
      while (token === prev) token = all[Math.floor(Math.random() * all.length)].token;
      return token;
    });
    setPracticeRound((r) => r + 1);
  }, [catalogs]);
  useEffect(() => {
    if (tab === 'practice' && !practiceToken) nextPractice();
  }, [tab, practiceToken, nextPractice]);

  const closeModal = useCallback(() => {
    if (modal === 'help') writeJSON('seenHelp', true);
    setModal(null);
  }, [modal]);

  let game = null;
  if (tab === 'practice') {
    game = practiceToken && (
      <Game key={`p${practiceRound}`} kind="district" catalog={catalogs?.district ?? null} answerToken={practiceToken} puzzle={null} saveKey={null} toast={toast} onNext={nextPractice} />
    );
  } else {
    const kind: Kind = tab === 'easy' ? 'state' : 'district';
    game = (
      <Game key={`${tab}${today}`} kind={kind} catalog={catalogs?.[kind] ?? null} answerToken={answerToken(kind, today)} puzzle={today} saveKey={`game:${kind}`} toast={toast}
        renderShare={(r) => <ShareButton result={{ ...r, puzzle: today }} toast={toast} />} />
    );
  }

  const subtitle =
    tab === 'daily' ? `#${today} · Guess the district` : tab === 'easy' ? `Easy #${today} · Guess the state or UT` : 'Practice · Guess the district';

  return (
    <>
      <header className="top">
        <button className="icon" aria-label="How to play" onClick={() => setModal('help')}>
          ?
        </button>
        <h1>Zilla</h1>
        <span className="icon" aria-hidden="true" />
      </header>
      <nav className="tabs" aria-label="Game mode">
        {TABS.map((t) => (
          <a key={t.id} href={t.hash || '#'} aria-current={t.id === tab ? 'page' : undefined} onClick={() => setTab(t.id)}>
            {t.label}
          </a>
        ))}
      </nav>
      <main>
        <p className="subtitle">{subtitle}</p>
        {loadFailed ? (
          <p className="error">
            Couldn't load the district list. <button className="link" onClick={load}>Try again</button>
          </p>
        ) : (
          game
        )}
      </main>
      <footer>District boundaries: Survey of India</footer>
      {modal === 'help' && (
        <Modal title="How to play" onClose={closeModal}>
          <HowToPlay />
        </Modal>
      )}
      <div className="toast" role="status" aria-live="polite">
        {toastText && <span>{toastText}</span>}
      </div>
    </>
  );
}
