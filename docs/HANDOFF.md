# Zilla: project brief and decisions

The owner's original spec and the decisions made so far. Read this before changing the data
pipeline or the daily pool.

## Decisions so far (Step 1, boundary data)

- **Source: Survey of India district boundaries**, `SOI_Districts.geojsonl.7z` from
  https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/districts
  (file dated 11 Dec 2023; mirror states CC0 1.0, asks to credit DataMeet and the
  original government source). Original source: SoI online maps portal,
  https://onlinemaps.surveyofindia.gov.in/Digital_Product_Show.aspx
- Basis for use: DST Geospatial Guidelines 2021, clause xiii: "For political Maps of India of any
  scale including national, state and other boundaries, SoI published maps or SoI digital boundary
  data are the standard to be used, which shall be made easily downloadable for free and their
  digital display and printing shall be permissible."
  Free, non-commercial game for now. **Re-check SoI terms before any monetisation.**
- **Use SoI shapes exactly as they are. Never edit, patch or re-draw any boundary.**
  Simplification for file size is fine; changing where a boundary runs is not.
- India outline and state outlines for the reveal map: derive by dissolving the SoI districts,
  so they stay consistent with the silhouettes.
- **Odd silhouettes (Leh, Kupwara and others along the J&K / Ladakh external boundary):**
  once the file is processed, send the owner screenshots of these silhouettes. The owner decides
  which ones to leave out of the daily pool (same mechanism as the micro-district exclusion).
  Excluded districts still show, correctly, on the reveal map and can stay in practice mode.
- Do not use OSM-derived data (vardhan-maps), GADM or geoBoundaries for any boundary.
- Two actions stay blocked: attaching ramSeraph's repo with credentials, and running
  third-party package code to export geometry. Neither is needed.

## Findings from the first session (for DATA.md)

| Source | Districts / vintage | Licence | Verdict |
|---|---|---|---|
| SoI via ramSeraph `SOI_Districts` | scraped Dec 2023 | CC0 per mirror; SoI data free to display per 2021 guidelines | **Chosen** |
| ramSeraph `LGD_Districts` (Bharatmaps / NIC) | current | CC0 per mirror | Optional: LGD codes and names to cross-check |
| vardhan-maps (npm) | 787, Nov 2026 | ODbL (OSM-derived) | Rejected: "best-effort" GoI patches, self-described as not official |
| guneetnarula/indian-district-boundaries | 733, 2019 | MIT | Rejected: outdated, provenance unclear |
| DataMeet Census 2011 | 641, 2011 | CC BY 2.5 IN | Rejected: outdated |
| GADM / geoBoundaries | n/a | GADM bars redistribution | Rejected: don't show India's official boundary |

- Reference for sanity checks: DataMeet's copy of SoI's India outline,
  `Survey-of-India-Index-Maps/IndiaBoundary/IndiaBoundary.shp` in https://github.com/datameet/maps
  (downloaded from indiamaps.gov.in/soiapp, 2018, Web Mercator; reaches 37.09°N). Useful as a
  check that the dissolved SoI districts cover the same external outline.
- Sandbox notes: github.com release downloads and the SoI portal are blocked in cloud sessions;
  `git clone` of public repos, raw.githubusercontent.com and npm work. Git LFS objects may not
  be fetchable, so a plain commit (< 100 MB) or a release asset in this repo is safer.

## Open questions to resolve once the file is here

- How SoI's file assigns PoK, Gilgit-Baltistan and Aksai Chin to districts (affects Leh,
  Kupwara, Baramulla, Poonch, Kargil silhouettes). Screenshot them for the owner.
- Exact vintage and district count of the SoI file; record both in DATA.md.

---

## Original spec (verbatim from the owner)

Build "Zilla", a daily India geography puzzle in the style of Wordle/Worldle: each day everyone in India gets the same mystery DISTRICT, shown only as a silhouette, and has 6 guesses to name it. Then they share a spoiler-free emoji grid, mostly on WhatsApp.

### Goal
A fast, mobile-first static web app that someone on a cheap Android phone can open from a WhatsApp link, play in 2 minutes, and share. No login, no ads, no tracking cookies.

### Stack
- Vite + React + TypeScript, plain CSS (no heavy UI libraries)
- No backend for the MVP; deploy as a static site (Vercel, Netlify or Cloudflare Pages)
- Node scripts for data preprocessing, with Vitest for tests

### Step 1: Boundary data (do this first and report before building the UI)
- Find district-level boundary data for India (GeoJSON or shapefile) with a license that allows public use. Record the source, the license and the data vintage in DATA.md.
- India's external boundaries, especially Jammu & Kashmir and Ladakh, must match the official Government of India / Survey of India map. If you can't confirm that a source complies, STOP and tell me the options. Don't silently pick one.
- Preprocessing script (scripts/build-data.ts) outputs public/districts.json with, for each district:
  id, name, state, altNames[] (old/alternate spellings, e.g. Gurgaon/Gurugram, Allahabad/Prayagraj, Aurangabad/Chhatrapati Sambhajinagar), centroid [lat, lon], simplified SVG path (fit to a 300x300 box, no labels), areaKm2, difficulty ("easy" | "medium" | "hard")
- Simplify geometries (mapshaper or turf) so the whole file stays under ~400 KB gzipped. Lazy-load it after first paint.
- Also output a simplified India outline plus state outlines for the reveal map.

### Step 2: Daily puzzle logic
- Puzzle number = days since launch date, rolling over at 00:00 IST (Asia/Kolkata). It must not depend on the user's device timezone.
- Pre-generate a schedule (seeded shuffle, deterministic) so that:
  - no district repeats until all have been used
  - no state appears twice within any 5-day window (Uttar Pradesh alone has 75 districts, so balance regions)
  - tiny urban districts (Delhi's districts, Mumbai City, Kolkata, etc.) are excluded from the daily pool but allowed in practice mode
- The answer living in client JS is acceptable (Wordle did this). Don't put the plain district name directly in the bundle; light obfuscation is enough.

### Step 3: Gameplay
- Show the silhouette, scaled to fill the frame (shape, not size), plus a small note: "Not to scale".
- Input with autocomplete:
  - fuzzy matching, accepting altNames and common misspellings
  - names shared across states must be disambiguated as "Name (State)", e.g. Aurangabad (Bihar) vs Aurangabad (Maharashtra), Bilaspur (HP) vs Bilaspur (Chhattisgarh), Hamirpur (HP) vs Hamirpur (UP), Pratapgarh (UP) vs Pratapgarh (Rajasthan)
  - only valid districts can be submitted
- After each wrong guess, show:
  - distance in km (haversine between centroids)
  - a direction arrow from guess to answer (8-way: ⬆️↗️➡️↘️⬇️↙️⬅️↖️)
  - proximity % = 100 × (1 − distance / maxPairwiseCentroidDistance), computed from the data
  - a "same state" badge if the guess is in the right state. This is the India-specific twist and the most useful hint.
- Optional hint button: reveals the state, and marks the share grid with 💡 to show a hint was used.
- Win or lose: show the answer highlighted on an India map with state borders, the district and state name, and a link to its Wikipedia page.
- Practice mode: unlimited random districts. Doesn't affect stats.
- Easy mode (separate daily): guess the STATE/UT from its outline, same mechanics.

### Step 4: Sharing (the most important feature)
- The share text must contain no spoilers. Format:

    Zilla #123 🇮🇳 4/6
    🟩🟩⬛⬛⬛↘️
    🟩🟩🟩⬛⬛⬇️
    🟩🟩🟩🟩🟨⬅️
    🟩🟩🟩🟩🟩🎉
    zilla.example.com

  (5 squares = proximity in 20% steps, 🟨 = partial step, then the arrow; 🎉 on the correct row. Add 💡 after the score if a hint was used. Show X/6 on a loss.)
- Use the Web Share API on mobile (opens WhatsApp directly), and fall back to copy-to-clipboard with a toast.
- Add Open Graph tags so the link previews nicely in WhatsApp and on X: title, short description, and an image that doesn't reveal the answer.

### Step 5: Stats and persistence
- localStorage: played, win %, current streak, max streak, guess distribution, today's in-progress game (survives a refresh). Wrap every read and write in try/catch, and the game must still work if storage is unavailable.
- Stats modal with a guess-distribution bar chart (plain CSS, no chart library).

### UX requirements
- Mobile-first, one-hand use, readable on a 360px-wide screen
- Light and dark mode following the system setting
- First load under 150 KB JS gzipped; the silhouette appears in under 2 seconds on a slow 4G connection
- "How to play" modal on first visit, with an animated example of the hints
- A countdown to the next puzzle (IST)
- English UI. The share text and small touches can use light Hinglish ("Kal phir milte hain")

### Tests (must pass)
- haversine distance and 8-way bearing (with known city pairs)
- puzzle number at 23:59 and 00:01 IST, including when the device timezone is set to UTC and to US time
- schedule rules: no repeats, no same state within 5 days, micro-districts excluded
- autocomplete: alt names, misspellings, duplicate names across states
- exact share-string output for win, loss and hint-used games

### Phase 2 (don't build yet; leave clean hooks)
- "X% of players got today's district" via a tiny serverless counter (Cloudflare Workers KV or Supabase), with no personal data
- per-state leaderboards ("Bihar players solved it in 3.2 guesses")
- Hindi UI toggle

### Deliverables
- Working app plus the build-data script
- README covering local setup, deploy steps, and how to regenerate data
- DATA.md with source, license, vintage, and boundary-compliance notes
- A short list of anything you weren't sure about, so I can decide

Work in this order: data (report back) → puzzle logic + tests → gameplay → sharing → stats → polish. Commit after each step.
