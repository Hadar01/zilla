// Contact sheet of every monument photo, for spotting bad picks: the first, zoomed-in view next
// to the whole photo. Look for name boards or text in either, interiors, old prints, and first
// views that show only sky or a blur. Fix one in data/monuments.json ("photo", "skip" or "f"),
// then run build-monuments again.
//
//   npx tsx scripts/monument-sheet.ts      # writes data/.cache/monuments.html

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BuiltEntry } from './build-monuments.ts';
import { monumentToken } from '../src/lib/token.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const built: Record<string, BuiltEntry> = read('data/monuments-built.json');
const { monuments }: { monuments: { id: string; name: string; st: string }[] } = read('public/data/monuments.json');
const ZOOM = 4;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const cards = monuments.map((m) => {
  const t = monumentToken(m.id);
  const { f } = read(`public/data/m/${t}.json`) as { f: [number, number] };
  const span = 1 / ZOOM;
  const left = Math.min(Math.max(f[0] - span / 2, 0), 1 - span);
  const top = Math.min(Math.max(f[1] - span / 2, 0), 1 - span);
  const b = built[m.id];
  const src = `../../public/data/m/${t}.webp`;
  return `<figure${b.daily ? '' : ' class="out"'}><div class="pair">
<div class="frame"><img src="${src}" style="transform:scale(${ZOOM}) translate(${-left * 100}%,${-top * 100}%)"></div>
<div class="frame"><img src="${src}" loading="lazy"></div></div>
<figcaption><b>${esc(m.name)}</b> ${m.st} · ${b.wikis} wikis${b.daily ? '' : ' · not daily'} <code>${m.id}</code><br><small>${esc(b.file.slice(5))}</small></figcaption></figure>`;
});

const html = `<!doctype html><meta charset="utf-8"><title>Zilla monuments</title>
<style>
body { font: 12px system-ui, sans-serif; margin: 12px; }
main { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 12px; }
figure { margin: 0; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
.frame { overflow: hidden; aspect-ratio: 4/3; background: #eee; }
.frame img { display: block; width: 100%; height: 100%; transform-origin: 0 0; }
.out { opacity: 0.55; }
small { color: #666; word-break: break-all; }
</style>
<p>${monuments.length} monuments, ${Object.values(built).filter((b) => b.daily).length} in the daily pool (faded: not daily)</p>
<main>${cards.join('')}</main>`;

const out = path.join(ROOT, 'data/.cache/monuments.html');
fs.writeFileSync(out, html);
console.log(path.relative(ROOT, out));
