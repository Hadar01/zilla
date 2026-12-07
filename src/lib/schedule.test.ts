import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DAILY, EASY, MONUMENT } from '../data/schedule';
import { answerToken, scheduleFor } from './daily';
import { generateSchedule, type PoolItem } from './schedule';
import { monumentToken, shapeToken, stateToken } from './token';

// ---------- the generator, on small synthetic pools ----------

/** `groups` groups with the given sizes; ids "g0-0", "g0-1", ... */
const makePool = (sizes: number[], regions = 1): PoolItem[] =>
  sizes.flatMap((n, g) => Array.from({ length: n }, (_, i) => ({ id: `g${g}-${i}`, group: `g${g}`, region: `r${g % regions}` })));

const groupOf = (pool: PoolItem[]) => new Map(pool.map((p) => [p.id, p.group]));

function expectWindow(schedule: string[], groups: Map<string, string>, window: number) {
  for (let i = 0; i < schedule.length; i++) {
    const seen = new Set<string>();
    for (const id of schedule.slice(i, i + window)) {
      const g = groups.get(id)!;
      expect(seen.has(g), `group ${g} twice in days ${i + 1}-${i + window}`).toBe(false);
      seen.add(g);
    }
  }
}

/** No item comes back until every item of the pool has been used since its last use. */
function expectCycles(schedule: string[], poolIds: Set<string>, from = 0) {
  let cycle = new Set<string>();
  schedule.slice(from).forEach((id, i) => {
    if (!poolIds.has(id)) return;
    if (cycle.has(id)) {
      expect(cycle.size, `${id} repeated on day ${from + i + 1} before the pool was used up`).toBe(poolIds.size);
      cycle = new Set();
    }
    cycle.add(id);
  });
}

const ids = (items: { id: string }[]) => new Set(items.map((i) => i.id));

describe('generateSchedule', () => {
  const pool = makePool([10, 8, 8, 7, 6, 6, 5, 5, 4, 3, 2], 3); // 64 items, largest group 10
  const opts = { seed: 'test', days: 64 * 5, window: 5 };

  it('uses every item once per cycle and keeps groups `window` days apart, across cycles', () => {
    const s = generateSchedule(pool, opts);
    expect(s).toHaveLength(opts.days);
    expect(new Set(s.slice(0, pool.length))).toEqual(new Set(pool.map((p) => p.id)));
    expectCycles(s, ids(pool));
    expectWindow(s, groupOf(pool), 5);
  });

  it('is deterministic and independent of input order', () => {
    const a = generateSchedule(pool, opts);
    expect(generateSchedule([...pool].reverse(), opts)).toEqual(a);
    expect(generateSchedule(pool, { ...opts, seed: 'other' })).not.toEqual(a);
  });

  it('gives the same early days when the schedule is made longer', () => {
    const short = generateSchedule(pool, { ...opts, days: 100 });
    expect(generateSchedule(pool, opts).slice(0, 100)).toEqual(short);
  });

  it('keeps a published prefix when the pool changes', () => {
    const before = generateSchedule(pool, opts);
    const kept = 90; // mid-way through the second cycle
    const newPool = [...pool.filter((p) => p.id !== 'g0-3'), { id: 'new-1', group: 'g9', region: 'r0' }];
    const prefix = before.slice(0, kept).map((id) => pool.find((p) => p.id === id)!);
    const after = generateSchedule(newPool, { ...opts, prefix });

    expect(after.slice(0, kept)).toEqual(before.slice(0, kept));
    const groups = new Map([...groupOf(pool), ...groupOf(newPool)]);
    expectWindow(after, groups, 5);
    // The interrupted second cycle is completed from the new pool (new item included, removed
    // item gone), then cycles carry on as normal.
    const cycleStart = pool.length;
    const cycle2 = after.slice(cycleStart).filter((id) => ids(newPool).has(id)).slice(0, newPool.length);
    expect(new Set(cycle2)).toEqual(ids(newPool));
    expect(after.slice(kept)).not.toContain('g0-3');
    expectCycles(after, ids(newPool), cycleStart);
  });

  it('respects the minimum gap between uses of the same item', () => {
    const s = generateSchedule(pool, { ...opts, itemGap: 30 });
    const last = new Map<string, number>();
    s.forEach((id, i) => {
      if (last.has(id)) expect(i - last.get(id)!).toBeGreaterThanOrEqual(30);
      last.set(id, i);
    });
  });

  it('reports a pool that cannot meet the rule', () => {
    // One group holding half the pool cannot be kept 5 days apart.
    expect(() => generateSchedule(makePool([10, 5, 5]), { seed: 'x', days: 20, window: 5 })).toThrow(/Could not build/);
  });
});

// ---------- the schedule that ships ----------

const DATA = path.resolve(__dirname, '../../public/data');
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));

interface District { id: string; name: string; stateCode: string; daily: boolean }
interface State { id: string; region: string; daily: boolean }
const districts: District[] = read('districts.json').districts;
const states: State[] = read('states.json').states;
const byToken = new Map(districts.map((d) => [shapeToken(d.id), d]));
const stateByToken = new Map(states.map((s) => [stateToken(s.id), s]));

describe('shipped district schedule', () => {
  const days = DAILY.split(' ').map((t) => byToken.get(t)!);
  const pool = districts.filter((d) => d.daily);

  it('covers at least three years and every token is a known district with a shape file', () => {
    expect(days.length).toBeGreaterThanOrEqual(1096);
    expect(days.every(Boolean)).toBe(true);
    for (const t of new Set(DAILY.split(' '))) expect(fs.existsSync(path.join(DATA, 's', `${t}.json`))).toBe(true);
  });

  it('uses every daily district once before any repeats', () => {
    expect(new Set(days.slice(0, pool.length).map((d) => d.id))).toEqual(new Set(pool.map((d) => d.id)));
    expectCycles(days.map((d) => d.id), ids(pool));
  });

  it('never has the same state twice within 5 days', () => {
    expectWindow(days.map((d) => d.id), new Map(districts.map((d) => [d.id, d.stateCode])), 5);
  });

  it('never picks a tiny urban or excluded district', () => {
    expect(days.every((d) => d.daily)).toBe(true);
    const names = new Set(days.map((d) => d.name));
    for (const n of ['New Delhi', 'Central Delhi', 'Mumbai City', 'Mumbai Suburban', 'Kolkata', 'Chennai', 'Hyderabad', 'Chandigarh', 'Leh', 'Mirpur', 'Muzaffarabad']) {
      expect(names.has(n), n).toBe(false);
    }
  });
});

describe('shipped easy-mode schedule', () => {
  const days = EASY.split(' ').map((t) => stateByToken.get(t)!);
  const pool = states.filter((s) => s.daily);

  it('uses every daily state/UT once per cycle, never two of a region in a row, never Ladakh', () => {
    expect(days.length).toBeGreaterThanOrEqual(1096);
    expect(new Set(days.slice(0, pool.length).map((s) => s.id))).toEqual(new Set(pool.map((s) => s.id)));
    expectCycles(days.map((s) => s.id), ids(pool));
    expectWindow(days.map((s) => s.id), new Map(states.map((s) => [s.id, s.region])), 2);
    expect(days.some((s) => s.id === 'LA')).toBe(false);
  });
});

describe('shipped monument schedule', () => {
  const built: Record<string, { daily: boolean }> = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../data/monuments-built.json'), 'utf8'));
  const monuments: { id: string; st: string }[] = read('monuments.json').monuments;
  const byMonToken = new Map(monuments.map((m) => [monumentToken(m.id), m]));
  const days = MONUMENT.split(' ').map((t) => byMonToken.get(t)!);
  const pool = monuments.filter((m) => built[m.id].daily);

  it('covers three years with known monuments that have a photo and a clue file', () => {
    expect(days.length).toBeGreaterThanOrEqual(1096);
    expect(days.every(Boolean)).toBe(true);
    for (const t of new Set(MONUMENT.split(' '))) {
      expect(fs.existsSync(path.join(DATA, 'm', `${t}.webp`))).toBe(true);
      expect(fs.existsSync(path.join(DATA, 'm', `${t}.json`))).toBe(true);
    }
  });

  it('uses every daily monument once per cycle, never one out of the pool, never a state twice in 3 days', () => {
    expect(new Set(days.slice(0, pool.length).map((m) => m.id))).toEqual(ids(pool));
    expectCycles(days.map((m) => m.id), ids(pool));
    expect(days.every((m) => built[m.id].daily)).toBe(true);
    expectWindow(days.map((m) => m.id), new Map(monuments.map((m) => [m.id, m.st])), 3);
  });
});

describe('answerToken', () => {
  it('maps puzzle numbers to schedule days and wraps if the schedule runs out', () => {
    const list = scheduleFor('district');
    expect(answerToken('district', 1)).toBe(list[0]);
    expect(answerToken('district', 2)).toBe(list[1]);
    expect(answerToken('district', list.length + 1)).toBe(list[0]);
    expect(answerToken('state', 1)).toBe(EASY.split(' ')[0]);
  });
});
