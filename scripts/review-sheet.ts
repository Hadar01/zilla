// Renders silhouettes from public/data into a static HTML page for review.
//
//   npx tsx scripts/review-sheet.ts                  # J&K, Ladakh and other external-border districts
//   npx tsx scripts/review-sheet.ts --all            # every district, small (for spotting broken shapes)
//
// Writes data/.cache/review.html (or review-all.html). Each card shows the silhouette as a
// player sees it, and the district on the India map.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', f), 'utf8'));
const { districts } = read('districts.json');
const { states } = read('states.json');
const map = read('map.json');

interface Item { id: string; name: string; state?: string; areaKm2: number; path: string; m: [number, number, number]; daily?: boolean }

const all = process.argv.includes('--all');

const silhouette = (d: Item, size: number) =>
  `<svg viewBox="0 0 300 300" width="${size}" height="${size}"><path d="${d.path}" fill="currentColor" fill-rule="evenodd"/></svg>`;

const locator = (d: Item, size: number) => {
  const [tx, ty, s] = d.m;
  return `<svg viewBox="0 0 ${map.w} ${map.h}" width="${size}" height="${Math.round((size * map.h) / map.w)}">
    <path d="${map.outline}" fill="#e8e6df" stroke="#888" stroke-width="1"/>
    ${map.states.map((st: { path: string }) => `<path d="${st.path}" fill="none" stroke="#aaa" stroke-width="0.8"/>`).join('')}
    <path d="${d.path}" transform="matrix(${s} 0 0 ${s} ${tx} ${ty})" fill="#d9480f" fill-rule="evenodd"/>
  </svg>`;
};

const card = (d: Item, big: boolean) => `
  <figure class="card">
    ${silhouette(d, big ? 220 : 90)}
    ${big ? locator(d, 120) : ''}
    <figcaption><b>${d.name}</b>${d.state ? `<br>${d.state}` : ''}<br>${d.areaKm2.toLocaleString('en-IN')} km²${d.daily === false ? '<br><i>not in daily pool</i>' : ''}<br><code>${d.id}</code></figcaption>
  </figure>`;

/** Map of a few states' districts, cropped to their extent, with labels. */
const regionMap = (items: Item[], width: number) => {
  const boxes = items.map((d) => {
    const [tx, ty, s] = d.m;
    return [tx, ty, tx + 300 * s, ty + 300 * s];
  });
  const pad = 4;
  const x0 = Math.min(...boxes.map((b) => b[0])) - pad;
  const y0 = Math.min(...boxes.map((b) => b[1])) - pad;
  const x1 = Math.max(...boxes.map((b) => b[2])) + pad;
  const y1 = Math.max(...boxes.map((b) => b[3])) + pad;
  const k = (x1 - x0) / width;
  return `<svg viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" width="${width}" height="${Math.round((y1 - y0) / k)}" class="region">
    <path d="${map.outline}" fill="#f3f2ee" stroke="#999" stroke-width="${0.6 * k}"/>
    ${items.map((d) => {
      const [tx, ty, s] = d.m;
      return `<path d="${d.path}" transform="matrix(${s} 0 0 ${s} ${tx} ${ty})" fill="${d.daily === false ? '#c9c3b8' : '#e8a87c'}" stroke="#fff" stroke-width="${(1.2 * k) / s}" fill-rule="evenodd"/>`;
    }).join('')}
    ${map.states.map((st: { path: string }) => `<path d="${st.path}" fill="none" stroke="#555" stroke-width="${1.2 * k}"/>`).join('')}
    ${items.map((d) => {
      const [tx, ty, s] = d.m;
      return `<text x="${tx + 150 * s}" y="${ty + 150 * s}" font-size="${11 * k}" text-anchor="middle" fill="#222">${d.name}</text>`;
    }).join('')}
  </svg>`;
};

let body: string;
if (all) {
  body = `<h1>All ${districts.length} districts</h1><div class="grid small">${districts.map((d: Item) => card(d, false)).join('')}</div>`;
} else {
  const pick = (codes: string[]) => districts.filter((d: { stateCode: string }) => codes.includes(d.stateCode));
  const border = ['Kutch', 'Pithoragarh', 'Lahaul and Spiti', 'Kinnaur', 'Tawang', 'Anjaw', 'Upper Siang'];
  body = `
    <h1>Zilla: J&amp;K and Ladakh silhouettes (Survey of India shapes, unedited)</h1>
    <div class="top">
      <div>${regionMap(pick(['JK', 'LA']), 520)}<p class="note">Grey: not in the daily pool now (Mirpur, Muzaffarabad: no LGD code; Srinagar: under 300 km²).</p></div>
      <div><h2>As players see them</h2><div class="grid">${pick(['LA', 'JK']).map((d: Item) => card(d, false)).join('')}</div>
      <h2>State outlines (easy mode)</h2><div class="grid">${states.filter((s: { id: string }) => ['JK', 'LA'].includes(s.id)).map((s: Item) => card(s, false)).join('')}</div>
      <h2>Other districts on India's external boundary, for comparison</h2>
      <div class="grid">${districts.filter((d: Item) => border.includes(d.name)).map((d: Item) => card(d, false)).join('')}</div></div>
    </div>`;
}

const html = `<!doctype html><html><head><meta charset="utf-8"><title>Zilla silhouette review</title><style>
  body { font: 14px/1.4 system-ui, sans-serif; margin: 24px; color: #222; background: #fff; }
  h1 { font-size: 20px; } h2 { font-size: 16px; margin-top: 28px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
  .grid { display: flex; flex-wrap: wrap; gap: 12px; }
  .card { margin: 0; padding: 10px; border: 1px solid #ddd; border-radius: 8px; display: grid; grid-template-columns: auto auto; gap: 8px; align-items: start; color: #1f2937; }
  .card figcaption { grid-column: 1 / -1; font-size: 12px; }
  .small .card, .top .card { grid-template-columns: auto; padding: 4px; width: 100px; }
  .small .card figcaption, .top .card figcaption { font-size: 10px; }
  .top { display: grid; grid-template-columns: 540px 1fr; gap: 20px; align-items: start; }
  .top h2 { margin-top: 0; } .top h2 ~ h2 { margin-top: 16px; }
  .note { font-size: 12px; color: #555; }
  code { color: #666; }
</style></head><body>${body}</body></html>`;

const out = path.join(ROOT, 'data/.cache', all ? 'review-all.html' : 'review.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(out);
