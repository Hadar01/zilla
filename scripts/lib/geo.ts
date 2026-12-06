// Geometry helpers for the data build. Pure functions, no I/O.

export type Pos = [number, number]; // [lon, lat] or [x, y]
export type Ring = Pos[];
export type Poly = Ring[]; // outer ring first, then holes
export type MultiPoly = Poly[];

const R_KM = 6371.0088;
const RAD = Math.PI / 180;

/** Normalise a GeoJSON Polygon / MultiPolygon geometry to MultiPoly. */
export function toMultiPoly(geom: { type: string; coordinates: unknown }): MultiPoly {
  if (geom.type === 'Polygon') return [geom.coordinates as Poly];
  if (geom.type === 'MultiPolygon') return geom.coordinates as MultiPoly;
  throw new Error(`Unsupported geometry type ${geom.type}`);
}

/** Signed spherical area of a lon/lat ring in km² (positive for clockwise rings in GeoJSON order is not assumed; use abs). */
function ringAreaKm2(ring: Ring): number {
  let sum = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [l1, p1] = ring[i];
    const [l2, p2] = ring[(i + 1) % n];
    sum += (l2 - l1) * RAD * (2 + Math.sin(p1 * RAD) + Math.sin(p2 * RAD));
  }
  return (sum * R_KM * R_KM) / 2;
}

/** Area of a lon/lat MultiPoly on the sphere, in km². Holes are subtracted. */
export function areaKm2(mp: MultiPoly): number {
  let total = 0;
  for (const poly of mp) {
    poly.forEach((ring, i) => {
      const a = Math.abs(ringAreaKm2(ring));
      total += i === 0 ? a : -a;
    });
  }
  return total;
}

/**
 * Area-weighted centroid of a lon/lat MultiPoly, returned as [lat, lon].
 * Uses a local equirectangular frame (x scaled by cos of the mid latitude),
 * which is accurate to well under a kilometre at district scale.
 */
export function centroidLatLon(mp: MultiPoly): [number, number] {
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const poly of mp) for (const [, lat] of poly[0]) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  const k = Math.cos(((minLat + maxLat) / 2) * RAD);
  let A = 0;
  let cx = 0;
  let cy = 0;
  for (const poly of mp) {
    poly.forEach((ring, idx) => {
      let a = 0;
      let x = 0;
      let y = 0;
      for (let i = 0, n = ring.length; i < n; i++) {
        const x1 = ring[i][0] * k;
        const y1 = ring[i][1];
        const x2 = ring[(i + 1) % n][0] * k;
        const y2 = ring[(i + 1) % n][1];
        const f = x1 * y2 - x2 * y1;
        a += f;
        x += (x1 + x2) * f;
        y += (y1 + y2) * f;
      }
      a /= 2;
      if (a === 0) return;
      // Outer rings add, holes subtract, whatever their winding.
      const sign = idx === 0 ? Math.sign(a) : -Math.sign(a);
      A += sign * a;
      cx += (sign * x) / 6;
      cy += (sign * y) / 6;
    });
  }
  // cx, cy accumulated signed a*centroid; divide by signed total.
  const lon = cx / A / k;
  const lat = cy / A;
  return [lat, lon];
}

// Lambert conformal conic on the sphere, with the standard parallels and origin
// used for India-wide mapping (12°28′N, 35°10′N; origin 24°N 80°E).
const PHI1 = 12.472944 * RAD;
const PHI2 = 35.172806 * RAD;
const PHI0 = 24 * RAD;
const LAM0 = 80 * RAD;
const t = (phi: number) => Math.tan(Math.PI / 4 + phi / 2);
const N = Math.log(Math.cos(PHI1) / Math.cos(PHI2)) / Math.log(t(PHI2) / t(PHI1));
const F = (Math.cos(PHI1) * Math.pow(t(PHI1), N)) / N;
const RHO0 = F / Math.pow(t(PHI0), N);

/** Project lon/lat to India LCC. Output is in earth radii, y pointing down (SVG order). */
export function lcc([lon, lat]: Pos): Pos {
  const rho = F / Math.pow(t(lat * RAD), N);
  const theta = N * (lon * RAD - LAM0);
  return [rho * Math.sin(theta), -(RHO0 - rho * Math.cos(theta))];
}

export function projectMulti(mp: MultiPoly, f: (p: Pos) => Pos): MultiPoly {
  return mp.map((poly) => poly.map((ring) => ring.map(f)));
}

export function bounds(mp: MultiPoly): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const poly of mp) for (const ring of poly) for (const [x, y] of ring) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

/** Planar shoelace area (absolute) of a ring. */
export function planarRingArea(ring: Ring): number {
  let s = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % n];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s / 2);
}

/** Ramer–Douglas–Peucker on a closed ring (first point need not repeat at the end). */
export function simplifyRing(ring: Ring, tol: number): Ring {
  const pts = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring.slice(0, -1)
    : ring.slice();
  if (pts.length <= 4) return pts;
  // Split the ring at the point farthest from pts[0] so both halves are open polylines.
  let far = 0;
  let farD = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2;
    if (d > farD) { farD = d; far = i; }
  }
  const a = dp(pts.slice(0, far + 1), tol);
  const b = dp([...pts.slice(far), pts[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

function dp(line: Ring, tol: number): Ring {
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const stack: [number, number][] = [[0, line.length - 1]];
  const tol2 = tol * tol;
  while (stack.length) {
    const [s, e] = stack.pop()!;
    const [ax, ay] = line[s];
    const [bx, by] = line[e];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let maxD = -1;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const [px, py] = line[i];
      let d: number;
      if (len2 === 0) d = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        const cross = dx * (py - ay) - dy * (px - ax);
        d = (cross * cross) / len2;
      }
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol2 && idx > 0) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

/** Shortest decimal form: trailing fractional zeros and a leading "0." dropped. */
export const fmt = (v: number, dec: number) => {
  let s = (Math.round(v * 10 ** dec) / 10 ** dec).toFixed(dec);
  if (dec > 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s.replace(/^(-?)0\./, '$1.');
};

/**
 * Encode rings as a compact SVG path: absolute move-to, then relative line-tos.
 * Deltas are taken between rounded absolute points so rounding never drifts.
 */
export function encodePath(rings: Ring[], dec = 1): string {
  const q = 10 ** dec;
  let out = '';
  for (const ring of rings) {
    const r: Pos[] = [];
    for (const [x, y] of ring) {
      const p: Pos = [Math.round(x * q), Math.round(y * q)];
      const last = r[r.length - 1];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) r.push(p);
    }
    if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop();
    // Fewer than 3 distinct corners after rounding draws nothing, and an `l` with no numbers
    // would make the browser drop the rest of the path.
    if (r.length < 3) continue;
    out += `M${fmt(r[0][0] / q, dec)} ${fmt(r[0][1] / q, dec)}l`;
    let prev = r[0];
    let first = true;
    for (let i = 1; i < r.length; i++) {
      const dx = (r[i][0] - prev[0]) / q;
      const dy = (r[i][1] - prev[1]) / q;
      if (dx === 0 && dy === 0) continue;
      const sx = fmt(dx, dec);
      const sy = fmt(dy, dec);
      out += (first || sx.startsWith('-') ? '' : ' ') + sx + (sy.startsWith('-') ? '' : ' ') + sy;
      first = false;
      prev = r[i];
    }
    out += 'z';
  }
  return out;
}
