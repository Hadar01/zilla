import { useCallback, useEffect, useState } from 'react';
import { Community } from './components/Community';
import { Game, type GameResult } from './components/Game';
import { HowToPlay } from './components/HowToPlay';
import { Modal } from './components/Modal';
import { ShareButton } from './components/ShareButton';
import { StatsView } from './components/StatsView';
import { reportResult } from './lib/community';
import { answerToken } from './lib/daily';
import { loadCatalogs } from './lib/data';
import type { Catalog, Kind } from './lib/places';
import { recordGame, sanitizeStats, type Stats } from './lib/stats';
import { readJSON, writeJSON } from './lib/storage';
import { puzzleNumber } from './lib/time';
import { S } from './strings';

type Tab = 'daily' | 'easy' | 'monument' | 'practice';
const TABS: { id: Tab; hash: string }[] = [
  { id: 'daily', hash: '' },
  { id: 'easy', hash: '#easy' },
  { id: 'monument', hash: '#monument' },
  { id: 'practice', hash: '#practice' },
];
const KIND: Record<Tab, Kind> = { daily: 'district', easy: 'state', monument: 'monument', practice: 'district' };
const tabFromHash = (): Tab => TABS.find((t) => t.hash && t.hash === window.location.hash)?.id ?? 'daily';

const loadStats = (kind: Kind) => sanitizeStats(readJSON<unknown>(`stats:${kind}`, null));

/** Guesses in today's saved game, if it was won (to highlight that bar). */
function todayWinGuesses(kind: Kind, today: number, token: string, catalog: Catalog | null): number | null {
  const saved = readJSON<{ n?: number; guesses?: string[] } | null>(`game:${kind}`, null);
  const answer = catalog?.byToken.get(token);
  if (!saved || saved.n !== today || !Array.isArray(saved.guesses) || !answer) return null;
  const i = saved.guesses.indexOf(answer.id);
  return i >= 0 ? i + 1 : null;
}

function StatsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor">
      <rect x="3" y="12" width="4" height="9" rx="1" />
      <rect x="10" y="4" width="4" height="17" rx="1" />
      <rect x="17" y="9" width="4" height="12" rx="1" />
    </svg>
  );
}

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [catalogs, setCatalogs] = useState<Record<Kind, Catalog> | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [today, setToday] = useState(() => puzzleNumber());
  const [practiceToken, setPracticeToken] = useState<string | null>(null);
  const [practiceRound, setPracticeRound] = useState(0);
  const [stats, setStats] = useState<Record<Kind, Stats>>(() => ({
    district: loadStats('district'),
    state: loadStats('state'),
    monument: loadStats('monument'),
  }));
  const [modal, setModal] = useState<'help' | 'stats' | null>(() => (readJSON('seenHelp', false) ? null : 'help'));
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

  const onFinish = useCallback((r: GameResult) => {
    if (r.puzzle === null) return;
    // Read storage again in case another tab recorded a game meanwhile.
    const next = recordGame(loadStats(r.kind), r.puzzle, r.won, r.rows.length);
    writeJSON(`stats:${r.kind}`, next);
    setStats((all) => ({ ...all, [r.kind]: next }));
    void reportResult({ kind: r.kind, puzzle: r.puzzle, won: r.won, guesses: r.rows.length, hints: r.hints });
  }, []);

  const closeModal = useCallback(() => {
    if (modal === 'help') writeJSON('seenHelp', true);
    setModal(null);
  }, [modal]);

  const kind = KIND[tab];
  const dailyToken = answerToken(kind, today);

  let game = null;
  if (tab === 'practice') {
    game = practiceToken && (
      <Game
        key={`p${practiceRound}`}
        kind="district"
        catalog={catalogs?.district ?? null}
        answerToken={practiceToken}
        puzzle={null}
        saveKey={null}
        toast={toast}
        onNext={nextPractice}
      />
    );
  } else {
    game = (
      <Game
        key={`${tab}${today}`}
        kind={kind}
        catalog={catalogs?.[kind] ?? null}
        answerToken={dailyToken}
        puzzle={today}
        saveKey={`game:${kind}`}
        toast={toast}
        onFinish={onFinish}
        renderShare={(r) => (
          <>
            <Community kind={kind} puzzle={today} />
            <ShareButton result={{ ...r, puzzle: today }} toast={toast} />
          </>
        )}
      />
    );
  }

  const subtitle = tab === 'practice' ? S.subtitle.practice : S.subtitle[tab](today);

  return (
    <>
      <header className="top">
        <button className="icon" aria-label={S.help} onClick={() => setModal('help')}>
          ?
        </button>
        <h1>Zilla</h1>
        <button className="icon" aria-label={S.stats} onClick={() => setModal('stats')}>
          <StatsIcon />
        </button>
      </header>
      <nav className="tabs" aria-label="Game mode">
        {TABS.map((t) => (
          <a key={t.id} href={t.hash || '#'} aria-current={t.id === tab ? 'page' : undefined} onClick={() => setTab(t.id)}>
            {S.tabs[t.id]}
          </a>
        ))}
      </nav>
      <main>
        <p className="subtitle">{subtitle}</p>
        {loadFailed ? (
          <p className="error">
            {S.loadFailed}{' '}
            <button className="link" onClick={load}>
              {S.retry}
            </button>
          </p>
        ) : (
          game
        )}
      </main>
      <footer>{tab === 'monument' ? S.photoCredit : S.credit}</footer>
      {modal === 'help' && (
        <Modal title={S.help} onClose={closeModal}>
          <HowToPlay />
        </Modal>
      )}
      {modal === 'stats' && (
        <Modal title={S.statsTitle(kind)} onClose={closeModal}>
          <StatsView
            stats={stats[kind]}
            today={today}
            todayGuesses={todayWinGuesses(kind, today, dailyToken, catalogs?.[kind] ?? null)}
            practice={tab === 'practice'}
          />
        </Modal>
      )}
      <div className="toast" role="status" aria-live="polite">
        {toastText && <span>{toastText}</span>}
      </div>
    </>
  );
}
