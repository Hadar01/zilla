# Zilla

A daily India geography puzzle. Everyone gets the same mystery district, shown only as a
silhouette, and has 6 guesses to name it. Then they share a spoiler-free emoji grid.

Also: **Easy** (a separate daily puzzle with states and UTs) and **Practice** (unlimited random
districts, not counted in stats).

Static site: Vite + React + TypeScript, plain CSS, no backend, no cookies, no tracking.
Boundaries come from the Survey of India; see [DATA.md](DATA.md).

## Local setup

Needs Node 20 or later.

```bash
npm install
npm run dev
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm test` | Run the tests (Vitest) |
| `npm run build-data` | Regenerate `public/data/` from the SoI file in `data/raw/` |
| `npm run build-schedule` | Regenerate the daily schedules in `src/data/schedule.ts` |
| `node scripts/build-images.mjs` | Redraw the link-preview image and home-screen icon (needs Playwright) |

Generated data, schedule and images are committed, so a normal build needs none of the
generator scripts.

## Before launch

1. Set `LAUNCH_DATE` in `src/config.ts` (the IST date of puzzle #1), then run
   `npm run build-schedule`. A test fails if the two disagree.
2. Set `VITE_SITE_URL` in `.env` to the real address (no trailing slash). It is used in the
   share text and the link-preview tags.
3. `npm test && npm run build`.

## Deploy

The build output in `dist/` is plain static files. Any static host works; it must serve the
site from the domain root (or see "Sub-path" below).

**Cloudflare Pages** (recommended: free, fast in India, reads `public/_headers`):

1. Push the repo to GitHub.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → connect the repo.
3. Build command `npm run build`, output directory `dist`, environment variable
   `NODE_VERSION=20`.
4. Add the custom domain, and make sure it matches `VITE_SITE_URL`.

**Netlify**: same build command and output directory; `public/_headers` is read there too.

**Any other host**: run `npm run build` and upload `dist/`. Set long caching on `/assets/*`
(file names are hashed) and short caching on `index.html` and `/data/*`.

**Sub-path** (e.g. GitHub Pages at `user.github.io/zilla/`): build with
`npx vite build --base=/zilla/` and set `VITE_SITE_URL` to the full URL including the path.

## Daily schedule

- Puzzle #1 is `LAUNCH_DATE`. The puzzle changes at 00:00 IST for everyone, whatever their
  phone's timezone.
- `src/data/schedule.ts` lists one answer per day for three years, for districts and for easy
  mode. Answers are stored as salted hashes, not names (`src/lib/token.ts`).
- Rules (checked by the tests): no district repeats until all 704 in the daily pool have been
  used; no state twice within 5 days; the same region rarely two days running; easy mode never
  has the same region two days running.
- After changing the data or `data/exclusions.json`, run `npm run build-data` then
  `npm run build-schedule`. Once the game has launched, the script keeps every puzzle up to
  tomorrow (IST) exactly as published and only regenerates later days. If nothing changed, the
  file stays the same.
- Changing `LAUNCH_DATE` after launch renumbers every puzzle.
- The schedule runs out after 1,096 days, after which it starts again from the beginning. The
  script warns 120 days before; raise `DAYS` in `scripts/build-schedule.ts` and rebuild.

## Regenerating the data

See [DATA.md](DATA.md). In short: put the SoI file in `data/raw/`, run `npm run build-data`,
review the silhouettes (`npx tsx scripts/review-sheet.ts --all`), commit `public/data/`, then
run `npm run build-schedule`.

## How it loads fast

- First load is about 85 KB of gzipped JavaScript (React is most of it), a 7 KB page and 2 KB
  of CSS.
- The page itself works out today's answer and starts downloading its silhouette (about 1 KB)
  in parallel with the JavaScript. The name list for the guess box (16 KB) is preloaded too. The
  347 KB file with every district is never loaded by the game.
- Measured with Chrome's "Slow 4G" throttling (562 ms per request, 1.5 Mbps) and gzip: the
  silhouette appears after about 1.9 s.

## Code map

| Path | What |
|---|---|
| `src/App.tsx` | Header, tabs, modals, stats recording |
| `src/components/Game.tsx` | One game: silhouette, guesses, hint, result |
| `src/lib/search.ts` | Fuzzy autocomplete (spelling variants, typos, alternative names) |
| `src/lib/game.ts` | Distance, direction, proximity, same-state check |
| `src/lib/share.ts` | Share text, share sheet / clipboard |
| `src/lib/stats.ts` | Played, win %, streaks, distribution |
| `src/lib/time.ts` | IST puzzle numbering and countdown |
| `src/lib/schedule.ts` | The schedule generator |
| `src/lib/storage.ts` | localStorage that never throws |
| `src/strings.ts` | All short UI text |
| `scripts/build-data.ts` | SoI file → `public/data/` |

## Phase 2 hooks (not built)

- **"X% of players got today's district"** and **per-state averages**: `src/lib/community.ts`
  defines the anonymous report and the summary it expects back. Set `VITE_COMMUNITY_API` in
  `.env` once a counter exists (Cloudflare Workers KV or Supabase); until then nothing is sent.
  Results are reported from `onFinish` in `App.tsx` and shown by `components/Community.tsx`.
- **Hindi toggle**: all short UI text is in `src/strings.ts`; add a `hi` object with the same keys
  and a setting to pick it. `HowToPlay.tsx` is translated as a whole. Hindi place names would
  need a name list in the data.

## Project brief

The original spec and the decisions made along the way are in [docs/HANDOFF.md](docs/HANDOFF.md).
Open questions are in [docs/OPEN-QUESTIONS.md](docs/OPEN-QUESTIONS.md).
