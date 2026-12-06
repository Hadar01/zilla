import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { areaKm2, centroidLatLon, encodePath, fmt, simplifyRing, type Ring } from './geo.ts';

/** Parse the subset of SVG path syntax that encodePath emits back into absolute rings. */
function decodePath(d: string): Ring[] {
  const rings: Ring[] = [];
  for (const part of d.split('z').filter(Boolean)) {
    const m = /^M(-?[\d.]+) (-?[\d.]+)l(.*)$/.exec(part);
    if (!m) throw new Error(`bad path part ${part}`);
    let x = Number(m[1]);
    let y = Number(m[2]);
    const ring: Ring = [[x, y]];
    const nums = (m[3].match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    for (let i = 0; i < nums.length; i += 2) {
      x += nums[i];
      y += nums[i + 1];
      ring.push([x, y]);
    }
    rings.push(ring);
  }
  return rings;
}

describe('fmt', () => {
  it('keeps integers intact', () => {
    expect(fmt(10, 0)).toBe('10');
    expect(fmt(100, 0)).toBe('100');
    expect(fmt(-20, 0)).toBe('-20');
    expect(fmt(0, 0)).toBe('0');
    expect(fmt(-0.2, 0)).toBe('0');
  });
  it('trims only fractional zeros', () => {
    expect(fmt(10, 1)).toBe('10');
    expect(fmt(10.5, 1)).toBe('10.5');
    expect(fmt(0.5, 1)).toBe('.5');
    expect(fmt(-0.5, 1)).toBe('-.5');
    expect(fmt(100.04, 1)).toBe('100');
  });
});

describe('encodePath', () => {
  const ring: Ring = [[10, 10], [100, 10], [100, 120], [55.4, 200.2], [10, 100]];
  for (const dec of [0, 1]) {
    it(`round-trips within rounding error (dec=${dec})`, () => {
      const decoded = decodePath(encodePath([ring], dec));
      expect(decoded[0].length).toBe(ring.length);
      decoded[0].forEach(([x, y], i) => {
        expect(Math.abs(x - ring[i][0])).toBeLessThanOrEqual(0.5 / 10 ** dec + 1e-9);
        expect(Math.abs(y - ring[i][1])).toBeLessThanOrEqual(0.5 / 10 ** dec + 1e-9);
      });
    });
  }
  it('does not drift over many small steps', () => {
    const wiggle: Ring = Array.from({ length: 500 }, (_, i) => [i * 0.37, 50 + Math.sin(i) * 3]);
    const decoded = decodePath(encodePath([wiggle], 0))[0];
    const last = decoded[decoded.length - 1];
    expect(Math.abs(last[0] - wiggle[499][0])).toBeLessThanOrEqual(0.5);
  });
});

describe('encodePath with tiny rings', () => {
  it('drops rings that round to fewer than 3 corners', () => {
    expect(encodePath([[[10.1, 10.1], [10.2, 10.3], [10.1, 10.2], [10.1, 10.1]]], 0)).toBe('');
    expect(encodePath([[[0, 0], [5, 0], [5, 5], [0, 0]]], 0)).toBe('M0 0l5 0 0 5z');
  });

  it('left no empty segments in the generated data', () => {
    const dir = path.resolve(__dirname, '../../public/data');
    // Every ring is "M<x> <y>l<numbers>z"; an `l` straight before `z` is the bug.
    const valid = (d: string) => d === '' || (d.startsWith('M') && d.endsWith('z') && !/l(?![-.\d])/.test(d) && !/[^-\d. Mlz]/.test(d));
    const map = JSON.parse(fs.readFileSync(path.join(dir, 'map.json'), 'utf8'));
    for (const p of [map.outline, map.disputed, ...map.states.map((s: { path: string }) => s.path)]) expect(valid(p)).toBe(true);
    for (const f of fs.readdirSync(path.join(dir, 's'))) {
      const { p } = JSON.parse(fs.readFileSync(path.join(dir, 's', f), 'utf8'));
      expect(valid(p), f).toBe(true);
    }
  });
});

describe('simplifyRing', () => {
  it('removes collinear points and keeps corners', () => {
    const square: Ring = [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10], [5, 10], [0, 10], [0, 5]];
    const s = simplifyRing(square, 0.1);
    expect(s).toHaveLength(4);
  });
});

describe('areaKm2 and centroidLatLon', () => {
  // 1° x 1° cell at the equator is about 12,364 km².
  const cell = [[[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]] as [number, number][][][];
  it('computes spherical area', () => {
    expect(areaKm2(cell)).toBeGreaterThan(12300);
    expect(areaKm2(cell)).toBeLessThan(12400);
  });
  it('subtracts holes', () => {
    const withHole = [[cell[0][0], [[0.25, 0.25], [0.75, 0.25], [0.75, 0.75], [0.25, 0.75], [0.25, 0.25]]]] as [number, number][][][];
    expect(areaKm2(withHole)).toBeCloseTo(areaKm2(cell) * 0.75, -1);
  });
  it('finds the centre of a square', () => {
    const [lat, lon] = centroidLatLon(cell);
    expect(lat).toBeCloseTo(0.5, 3);
    expect(lon).toBeCloseTo(0.5, 3);
  });
});
