// Distance and direction between points on the earth. Shared by the app and the data build.

const R_KM = 6371.0088;
const RAD = Math.PI / 180;

export type LatLon = [number, number];

/** Great-circle distance in km between two [lat, lon] points. */
export function haversineKm([lat1, lon1]: LatLon, [lat2, lon2]: LatLon): number {
  const dLat = (lat2 - lat1) * RAD;
  const dLon = (lon2 - lon1) * RAD;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Initial bearing in degrees (0 = north, 90 = east) from a to b. */
export function bearingDeg([lat1, lon1]: LatLon, [lat2, lon2]: LatLon): number {
  const p1 = lat1 * RAD;
  const p2 = lat2 * RAD;
  const dl = (lon2 - lon1) * RAD;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

export const ARROWS = ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'] as const;
export type Arrow = (typeof ARROWS)[number];

/** 8-way arrow pointing from a towards b. */
export function directionArrow(a: LatLon, b: LatLon): Arrow {
  const idx = Math.round(bearingDeg(a, b) / 45) % 8;
  return ARROWS[idx];
}
