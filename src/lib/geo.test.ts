import { describe, expect, it } from 'vitest';
import { bearingDeg, directionArrow, haversineKm, type LatLon } from './geo';

const DELHI: LatLon = [28.6139, 77.209];
const MUMBAI: LatLon = [19.076, 72.8777];
const KOLKATA: LatLon = [22.5726, 88.3639];
const CHENNAI: LatLon = [13.0827, 80.2707];
const BENGALURU: LatLon = [12.9716, 77.5946];
const HYDERABAD: LatLon = [17.385, 78.4867];
const PUNE: LatLon = [18.5204, 73.8567];
const CHANDIGARH: LatLon = [30.7333, 76.7794];
const GUWAHATI: LatLon = [26.1445, 91.7362];

describe('haversineKm', () => {
  // Published great-circle distances between city centres, within 1%.
  it.each([
    ['Delhi', 'Mumbai', 1148, DELHI, MUMBAI],
    ['Delhi', 'Kolkata', 1305, DELHI, KOLKATA],
    ['Kolkata', 'Chennai', 1367, KOLKATA, CHENNAI],
    ['Bengaluru', 'Hyderabad', 500, BENGALURU, HYDERABAD],
    ['Mumbai', 'Pune', 120, MUMBAI, PUNE],
    ['Chennai', 'Bengaluru', 290, CHENNAI, BENGALURU],
  ] as [string, string, number, LatLon, LatLon][])('%s to %s is about %d km', (_a, _b, km, a, b) => {
    expect(Math.abs(haversineKm(a, b) - km) / km).toBeLessThan(0.01);
  });

  it('is symmetric and zero for the same point', () => {
    expect(haversineKm(DELHI, MUMBAI)).toBeCloseTo(haversineKm(MUMBAI, DELHI), 9);
    expect(haversineKm(DELHI, DELHI)).toBe(0);
  });
});

describe('bearing and arrow', () => {
  it('points along the axes', () => {
    expect(bearingDeg([0, 0], [1, 0])).toBeCloseTo(0, 6);
    expect(bearingDeg([0, 0], [0, 1])).toBeCloseTo(90, 6);
    expect(bearingDeg([0, 0], [-1, 0])).toBeCloseTo(180, 6);
    expect(bearingDeg([0, 0], [0, -1])).toBeCloseTo(270, 6);
    expect(directionArrow([0, 0], [1, 0])).toBe('⬆️');
    expect(directionArrow([0, 0], [0, 1])).toBe('➡️');
    expect(directionArrow([0, 0], [-1, 0])).toBe('⬇️');
    expect(directionArrow([0, 0], [0, -1])).toBe('⬅️');
    expect(directionArrow([0, 0], [1, 1])).toBe('↗️');
    expect(directionArrow([0, 0], [-1, -1])).toBe('↙️');
  });

  // The arrow points from the guess to the answer. Pairs are at least 6° from an arrow boundary.
  it.each([
    ['Delhi', 'Chandigarh', '⬆️', DELHI, CHANDIGARH],
    ['Bengaluru', 'Hyderabad', '⬆️', BENGALURU, HYDERABAD],
    ['Chennai', 'Kolkata', '↗️', CHENNAI, KOLKATA],
    ['Mumbai', 'Kolkata', '➡️', MUMBAI, KOLKATA],
    ['Delhi', 'Kolkata', '↘️', DELHI, KOLKATA],
    ['Mumbai', 'Pune', '↘️', MUMBAI, PUNE],
    ['Chandigarh', 'Delhi', '⬇️', CHANDIGARH, DELHI],
    ['Kolkata', 'Chennai', '↙️', KOLKATA, CHENNAI],
    ['Guwahati', 'Kolkata', '↙️', GUWAHATI, KOLKATA],
    ['Chennai', 'Bengaluru', '⬅️', CHENNAI, BENGALURU],
    ['Pune', 'Mumbai', '↖️', PUNE, MUMBAI],
  ] as [string, string, string, LatLon, LatLon][])('%s to %s is %s', (_a, _b, arrow, a, b) => {
    expect(directionArrow(a, b)).toBe(arrow);
  });
});
