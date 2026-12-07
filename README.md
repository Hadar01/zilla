# Zilla

A daily India geography puzzle. Everyone gets the same mystery district, shown only as a
silhouette, and has 6 guesses to name it. Then they share a spoiler-free emoji grid.

Also: **Easy** (a separate daily puzzle with states and UTs), **Monument** (a daily photo of a
famous monument, zoomed right in, that zooms out with each wrong guess) and **Practice**
(unlimited random districts, not counted in stats).

Stuck players can take up to four hints, each costing a 💡 in the share grid: the region, a
photo from the district, the state, then the first letter.

Static site: Vite + React + TypeScript, plain CSS, no backend, no cookies, no tracking.
Boundaries come from the Survey of India and photos from Wikimedia Commons; see [DATA.md](DATA.md).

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
| `npm run build-photos` | Pick and download a Commons photo per district and state (see DATA.md) |
| `npx tsx scripts/photo-sheet.ts` | Contact sheet of every photo, for review |
| `npm run build-monuments` | Monument list → locations, photos and credits from Wikidata/Commons (see DATA.md) |
| `npx tsx scripts/monument-sheet.ts` | Contact sheet of every monument: first view and whole photo |
| `npm run deploy` | Test, build and publish to the live site (see Hosting) |
| `node scripts/build-images.mjs` | Redraw the link-preview image and home-screen icon (needs Playwright) |

Generated data, schedule and images are committed, so a normal build needs none of the
generator scripts.

## Hosting

Live at **https://ryuk.live**, served by GitHub Pages from the `gh-pages` branch of this repo.
Puzzle #1 was Monday 7 December 2026 (`LAUNCH_DATE` in `src/config.ts`).

**Publishing a change**: commit it, then `npm run deploy`. That runs the tests, builds, and
force-pushes `dist/` to `gh-pages`; the site updates a minute or two later. The `gh-pages`
branch only ever holds the latest build.

**Settings that make it work**

- `public/CNAME` holds `ryuk.live`; `.env` has `VITE_SITE_URL=https://ryuk.live` (used in the share
  text and link previews).
- Repo Settings → Pages: source "Deploy from a branch", branch `gh-pages`, folder `/`, custom
  domain `ryuk.live`, Enforce HTTPS on.
- DNS for ryuk.live, at the domain's registrar:

  | Type | Name | Value |
  |---|---|---|
  | A | `@` | `185.199.108.153` |
  | A | `@` | `185.199.109.153` |
  | A | `@` | `185.199.110.153` |
  | A | `@` | `185.199.111.153` |
  | AAAA | `@` | `2606:50c0:8000::153` |
  | AAAA | `@` | `2606:50c0:8001::153` |
  | AAAA | `@` | `2606:50c0:8002::153` |
  | AAAA | `@` | `2606:50c0:8003::153` |
  | CNAME | `www` | `hadar01.github.io` |

**Moving to another host** (Cloudflare Pages, Netlify or any static host): build command
`npm run build`, output directory `dist`, Node 20. `public/_headers` sets cache rules on
Cloudflare Pages and Netlify; GitHub Pages ignores it. For a sub-path (e.g.
`user.github.io/zilla/`), build with `npx vite build --base=/zilla/` and set `VITE_SITE_URL` to
the full URL including the path.

## Daily schedule

- Puzzle #1 is `LAUNCH_DATE`. The puzzle changes at 00:00 IST for everyone, whatever their
  phone's timezone.
- `src/data/schedule.ts` lists one answer per day for three years, for districts, easy mode and
  monuments. Answers are stored as salted hashes, not names (`src/lib/token.ts`).
- Rules (checked by the tests): no district repeats until all 704 in the daily pool have been
  used; no state twice within 5 days; the same region rarely two days running; easy mode never
  has the same region two days running. Monuments: no state twice within 3 days, and the same
  monument not again within 60 days across cycles.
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
run `npm run build-schedule`. Photos: `npm run build-photos`, then review them with
`npx tsx scripts/photo-sheet.ts`. Monuments: edit `data/monuments.json`, run
`npm run build-monuments`, review with `npx tsx scripts/monument-sheet.ts`, then
`npm run build-schedule`.

## How it loads fast

- First load is about 85 KB of gzipped JavaScript (React is most of it), a 7 KB page and 2 KB
  of CSS.
- The page itself works out today's answer and starts downloading its silhouette (about 1 KB)
  in parallel with the JavaScript. The name list for the guess box (16 KB) is preloaded too. The
  347 KB file with every district is never loaded by the game.
- Measured with Chrome's "Slow 4G" throttling (562 ms per request, 1.5 Mbps) and gzip: the
  silhouette appears after about 1.9 s.
- Today's photo (about 35 KB) is fetched 1.5 s after the silhouette has loaded, so the photo hint
  shows at once without slowing the first load.
- On `#monument` the page preloads today's monument photo (about 140 KB) and its credit the same
  way. The monument list (about 30 KB) loads with the district list.

## Code map

| Path | What |
|---|---|
| `src/App.tsx` | Header, tabs, modals, stats recording |
| `src/components/Game.tsx` | One game: silhouette, guesses, hints, result |
| `src/lib/hints.ts` | Which hints are offered, in what order; the first-letter pattern |
| `src/components/Photo.tsx` | A Commons photo with its credit |
| `src/components/ZoomPhoto.tsx` | Monument mode: the zoomed photo, zooming out with each wrong guess |
| `src/lib/search.ts` | Fuzzy autocomplete (spelling variants, typos, alternative names); typing a state lists its districts |
| `src/lib/game.ts` | Distance, direction, proximity, same-state check |
| `src/lib/share.ts` | Share text, share sheet / clipboard |
| `src/lib/stats.ts` | Played, win %, streaks, distribution |
| `src/lib/time.ts` | IST puzzle numbering and countdown |
| `src/lib/schedule.ts` | The schedule generator |
| `src/lib/storage.ts` | localStorage that never throws |
| `src/strings.ts` | All short UI text |
| `scripts/build-data.ts` | SoI file → `public/data/` |
| `scripts/build-photos.ts` | Wikidata/Commons → `public/data/p/` and `data/photos.json` |
| `scripts/build-monuments.ts` | `data/monuments.json` → `public/data/monuments.json`, `public/data/m/` |
| `scripts/lib/wikimedia.ts` | Rate-limited, cached access to the Wikipedia, Wikidata and Commons APIs |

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
