// Deterministic daily schedule.
//
// Rules, for any pool of items that each belong to a group (a state, or a region in easy mode):
//   - no item repeats until every item in the pool has been used (one "cycle");
//   - no group appears twice within any `window` consecutive days, across cycle boundaries too;
//   - an item used at the end of one cycle is not reused within `itemGap` days in the next;
//   - days already published (`prefix`) are kept exactly as they are.
//
// Each cycle is filled day by day: the next group is drawn at random, weighted by how many of
// its items are left, so big states are spread evenly through the cycle. A group whose items
// would no longer fit before the cycle ends is forced. If a cycle still gets stuck, it is
// redrawn from the same seeded generator, so the result stays deterministic.

import { fnv1a, mulberry32, shuffle } from './random';

export interface PoolItem {
  id: string;
  group: string;
  /** Optional coarser grouping; see `regionPenalty`. */
  region?: string;
}

export interface ScheduleOptions {
  seed: string;
  /** Length of the returned schedule, prefix included. */
  days: number;
  /** No group twice within any `window` consecutive days (5 = at least 4 days between). */
  window: number;
  /** Days already published, kept unchanged. May contain items no longer in the pool. */
  prefix?: readonly PoolItem[];
  /** Weight multiplier (0..1) for drawing the same region as the day before. 1 = no effect. */
  regionPenalty?: number;
  /** Minimum days between two uses of the same item, across cycles. Keep well under the pool size. */
  itemGap?: number;
}

const MAX_ATTEMPTS = 200;
const byId = (a: PoolItem, b: PoolItem) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function generateSchedule(pool: readonly PoolItem[], opts: ScheduleOptions): string[] {
  const { seed, days, window, prefix = [], regionPenalty = 1, itemGap = 0 } = opts;
  const items = [...pool].sort(byId);
  const inPool = new Set(items.map((i) => i.id));
  if (inPool.size !== items.length) throw new Error('Pool has duplicate ids');
  if (items.length === 0) throw new Error('Pool is empty');

  const out: PoolItem[] = [];
  const lastSeen = new Map<string, number>();
  const lastUsed = new Map<string, number>();
  let used = new Set<string>();
  const place = (it: PoolItem) => {
    lastSeen.set(it.group, out.length);
    lastUsed.set(it.id, out.length);
    out.push(it);
    if (inPool.has(it.id)) {
      // A repeat means a new cycle began (only seen when replaying a prefix made from an older pool).
      if (used.has(it.id)) used = new Set();
      used.add(it.id);
      if (used.size === items.length) used = new Set();
    }
  };

  for (const it of prefix.slice(0, days)) place(it);
  const rand = mulberry32(fnv1a(`${seed}:${prefix.length}`));

  while (out.length < days) {
    const remaining = items.filter((i) => !used.has(i.id));
    const ctx = { lastSeen, lastUsed, region: out[out.length - 1]?.region, window, itemGap, regionPenalty, rand };
    for (const it of fillCycle(remaining, out.length, ctx)) {
      place(it);
    }
  }
  return out.slice(0, days).map((i) => i.id);
}

/** Order `remaining` (the rest of the current cycle) starting at day `start`. */
interface CycleContext {
  lastSeen: ReadonlyMap<string, number>;
  lastUsed: ReadonlyMap<string, number>;
  region: string | undefined;
  window: number;
  itemGap: number;
  regionPenalty: number;
  rand: () => number;
}

function fillCycle(remaining: PoolItem[], start: number, ctx: CycleContext): PoolItem[] {
  const { lastUsed, window, itemGap, regionPenalty, rand } = ctx;
  const ready = (it: PoolItem, day: number) => day - (lastUsed.get(it.id) ?? -Infinity) >= itemGap;
  const end = start + remaining.length - 1;
  const groupNames = [...new Set(remaining.map((i) => i.group))].sort();

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const left = new Map(groupNames.map((g) => [g, shuffle(remaining.filter((i) => i.group === g), rand)]));
    const lastSeen = new Map(ctx.lastSeen);
    const picks: PoolItem[] = [];
    let region = ctx.region;
    let stuck = false;

    for (let day = start; day <= end && !stuck; day++) {
      // Slack: how many days a group can still wait and fit its remaining items before `end`.
      let forced: string | undefined;
      let forcedSlack = Infinity;
      const eligible: string[] = [];
      for (const g of groupNames) {
        const n = left.get(g)!.length;
        if (n === 0) continue;
        const earliest = Math.max(day, (lastSeen.get(g) ?? -Infinity) + window);
        const slack = end - (earliest + (n - 1) * window);
        if (slack < 0) {
          stuck = true;
          break;
        }
        if (earliest === day && left.get(g)!.some((it) => ready(it, day))) {
          eligible.push(g);
          if (slack < forcedSlack && slack === 0) {
            forced = g;
            forcedSlack = slack;
          }
        }
      }
      if (stuck || eligible.length === 0) {
        stuck = true;
        break;
      }

      let g = forced;
      if (!g) {
        const weights = eligible.map((e) => {
          const list = left.get(e)!;
          return list.length * (region !== undefined && list[list.length - 1].region === region ? regionPenalty : 1);
        });
        let r = rand() * weights.reduce((a, b) => a + b, 0);
        g = eligible[eligible.length - 1];
        for (let k = 0; k < eligible.length; k++) {
          r -= weights[k];
          if (r < 0) {
            g = eligible[k];
            break;
          }
        }
      }
      const list = left.get(g)!;
      let k = list.length - 1;
      while (!ready(list[k], day)) k--;
      const it = list.splice(k, 1)[0];
      picks.push(it);
      lastSeen.set(g, day);
      region = it.region;
    }
    if (!stuck) return picks;
  }
  throw new Error(`Could not build a schedule cycle in ${MAX_ATTEMPTS} attempts; the pool may be too unbalanced for window ${window}`);
}
