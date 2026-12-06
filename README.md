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
| `npm run build-data` | Regenerate `public/data/*.json` from the SoI file in `data/raw/` |

The generated data is committed, so a normal build does not need to run `build-data`.

## Regenerating the data

See [DATA.md](DATA.md). In short: put the SoI file in `data/raw/`, run `npm run build-data`,
review the silhouettes, commit `public/data/`.

## Project brief

The original spec and the decisions made along the way are in [docs/HANDOFF.md](docs/HANDOFF.md).
