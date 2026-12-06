// Renders the link-preview image (public/og.png, 1200 × 630) and the home-screen icon
// (public/icon-180.png). Neither shows a puzzle answer: the preview has the India map and a
// made-up result grid.
//
//   node scripts/build-images.mjs
//
// Needs Playwright with Chromium (not a project dependency: `npx playwright install chromium`
// if you don't have it). Only needed when the design changes; the images are committed.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/map.json'), 'utf8'));

const INK = '#1e1c17';
const PAPER = '#f7f4ec';
const ACCENT = '#c2410c';

const indiaSvg = (w) => `<svg viewBox="0 0 ${map.w} ${map.h}" width="${w}" height="${Math.round((w * map.h) / map.w)}">
  <path d="${map.outline}" fill="${INK}"/>
  <path d="${map.states.map((s) => s.path).join('')}" fill="none" stroke="${PAPER}" stroke-opacity=".35" stroke-width="2"/>
</svg>`;

const grid = ['🟩🟩⬛⬛⬛↘️', '🟩🟩🟩⬛⬛⬇️', '🟩🟩🟩🟩🟨⬅️', '🟩🟩🟩🟩🟩🎉'];

const og = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; width: 1200px; height: 630px; background: ${PAPER}; color: ${INK};
         font-family: system-ui, 'Noto Sans', sans-serif; display: flex; align-items: center; overflow: hidden; }
  .text { flex: 1; padding-left: 80px; }
  h1 { margin: 0; font-size: 150px; font-weight: 800; letter-spacing: 2px; line-height: 1; }
  p { margin: 18px 0 0; font-size: 40px; line-height: 1.25; }
  .sub { color: #6d675b; font-size: 30px; }
  .grid { margin-top: 34px; font-size: 34px; line-height: 1.25; font-family: 'Noto Color Emoji'; }
  .map { position: relative; padding-right: 70px; }
  .q { position: absolute; left: 150px; top: 230px; width: 120px; height: 120px; border-radius: 50%;
       background: ${ACCENT}; color: #fff; font-size: 84px; font-weight: 800; display: grid; place-items: center; }
</style></head><body>
  <div class="text">
    <h1>Zilla</h1>
    <p>Guess the district<br>from its shape.</p>
    <p class="sub">6 tries · a new one every day</p>
    <div class="grid">${grid.join('<br>')}</div>
  </div>
  <div class="map">${indiaSvg(470)}<div class="q">?</div></div>
</body></html>`;

const icon = `<!doctype html><html><body style="margin:0">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="180" height="180">
    ${fs.readFileSync(path.join(ROOT, 'public/favicon.svg'), 'utf8').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '').replace('rx="14"', 'rx="0"')}
  </svg></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(og);
await page.screenshot({ path: path.join(ROOT, 'public/og.png') });
await page.setViewportSize({ width: 180, height: 180 });
await page.setContent(icon);
await page.screenshot({ path: path.join(ROOT, 'public/icon-180.png') });
await browser.close();
console.log('public/og.png, public/icon-180.png');
