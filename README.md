# Zilla

A daily India geography puzzle. Everyone gets the same mystery district, shown only as a
silhouette, and has 6 guesses to name it.

Static site: Vite + React + TypeScript, no backend. Boundaries come from the Survey of India;
see [DATA.md](DATA.md).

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
| `npm test` | Run the tests (Vitest) |
| `npm run build-data` | Regenerate `public/data/` from the SoI file in `data/raw/` |
| `npm run build-schedule` | Regenerate the daily schedules in `src/data/schedule.ts` |

The generated data and schedule are committed, so a normal build needs neither script.

## Regenerating the data

See [DATA.md](DATA.md). In short: put the SoI file in `data/raw/`, run `npm run build-data`,
review the silhouettes, commit `public/data/`.

## Daily schedule

- Puzzle #1 is the launch date in `src/config.ts` (`LAUNCH_DATE`, currently a placeholder). The
  puzzle changes at 00:00 IST for everyone, whatever their phone's timezone.
- `src/data/schedule.ts` lists one answer per day for three years, for districts and for easy
  mode. Answers are stored as salted hashes, not names (`src/lib/token.ts`).
- Rules (checked by the tests): no district repeats until all 704 in the daily pool have been
  used; no state twice within 5 days; the same region rarely two days running; easy mode never
  has the same region two days running.
- After changing the data or `data/exclusions.json`, run `npm run build-data` then
  `npm run build-schedule`. Once the game has launched, the script keeps every puzzle up to
  tomorrow (IST) exactly as published and only regenerates later days. If nothing changed, the
  file stays the same.
- Set `LAUNCH_DATE` before launch and rebuild the schedule; changing it after launch renumbers
  every puzzle.
- The schedule runs out after 1,096 days, after which it starts again from the beginning. The
  script warns 120 days before; raise `DAYS` in `scripts/build-schedule.ts` and rebuild.

## Project brief

The original spec and the decisions made along the way are in [docs/HANDOFF.md](docs/HANDOFF.md).
