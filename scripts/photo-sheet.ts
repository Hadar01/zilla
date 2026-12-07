// Contact sheet of every photo, for spotting bad picks (maps, name boards, text that gives the
// answer away). Fix one by adding its id to data/photo-overrides.json: false for no photo, or a
// Commons file name to use instead. Then run build-photos again.
//
//   npx tsx scripts/photo-sheet.ts      # writes data/.cache/photos.html

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PhotoEntry } from './lib/photos.ts';
import { shapeToken, stateToken } from '../src/lib/token.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const photos: Record<string, PhotoEntry> = read('data/photos.json');
const { districts } = read('public/data/districts.json');
const { states } = read('public/data/states.json');

const places: { id: string; name: string; sub: string; token: string }[] = [
  ...states.map((s: { id: string; name: string }) => ({ id: s.id, name: s.name, sub: 'state/UT', token: stateToken(s.id) })),
  ...districts.map((d: { id: string; name: string; stateCode: string }) => ({ id: d.id, name: d.name, sub: d.stateCode, token: shapeToken(d.id) })),
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const cards = places.map((p) => {
  const e = photos[p.id];
  const img = e ? `<img src="../../public/data/p/${p.token}.webp" loading="lazy">` : '<div class="none">no photo</div>';
  return `<figure>${img}<figcaption><b>${esc(p.name)}</b> ${p.sub} <code>${p.id}</code>${e ? `<br><small>${e.from}: ${esc(e.file.slice(5))}</small>` : ''}</figcaption></figure>`;
});

const html = `<!doctype html><meta charset="utf-8"><title>Zilla photos</title>
<style>
body { font: 12px system-ui, sans-serif; margin: 12px; }
main { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
figure { margin: 0; }
img, .none { width: 100%; aspect-ratio: 4/3; object-fit: cover; display: block; background: #eee; }
.none { display: grid; place-items: center; color: #999; }
small { color: #666; word-break: break-all; }
</style>
<p>${Object.keys(photos).length} photos for ${places.length} places</p>
<main>${cards.join('')}</main>`;

const out = path.join(ROOT, 'data/.cache/photos.html');
fs.writeFileSync(out, html);
console.log(path.relative(ROOT, out));
