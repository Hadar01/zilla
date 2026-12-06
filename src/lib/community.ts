// Phase 2 hooks, switched off until VITE_COMMUNITY_API is set in .env.
//
// - "62% of players got today's district": a tiny serverless counter (Cloudflare Workers KV
//   or Supabase) that receives one anonymous report per finished daily game.
// - Per-state averages ("Bihar players solved it in 3.2 guesses"): the same report can carry
//   a home state, only if the player chooses to give one (no UI for that yet).
//
// A report holds no personal data: no id, no cookie, no device details.
//
// Expected endpoints (to build in Phase 2):
//   POST {api}/result               body: ResultReport
//   GET  {api}/summary/{kind}/{n}   → PuzzleSummary

import { COMMUNITY_API } from '../config';
import type { Kind } from './places';

export interface ResultReport {
  kind: Kind;
  puzzle: number;
  won: boolean;
  guesses: number;
  hint: boolean;
  /** State code the player says they're from. Optional, never inferred. */
  homeState?: string;
}

export interface PuzzleSummary {
  players: number;
  solvedPercent: number;
  byState?: Record<string, { players: number; avgGuesses: number }>;
}

export async function reportResult(report: ResultReport): Promise<void> {
  if (!COMMUNITY_API) return;
  try {
    await fetch(`${COMMUNITY_API}/result`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(report),
      keepalive: true,
    });
  } catch {
    // The counter is optional; the game doesn't care if it is down.
  }
}

export async function fetchSummary(kind: Kind, puzzle: number): Promise<PuzzleSummary | null> {
  if (!COMMUNITY_API) return null;
  try {
    const res = await fetch(`${COMMUNITY_API}/summary/${kind}/${puzzle}`);
    return res.ok ? ((await res.json()) as PuzzleSummary) : null;
  } catch {
    return null;
  }
}
