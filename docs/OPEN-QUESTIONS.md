# Open questions

Things I decided without being sure. Each is easy to change.

## Settled

1. **Launch date**: puzzle #1 is Monday 7 December 2026 (owner's choice). Changing
   `LAUNCH_DATE` now would renumber every puzzle.
2. **Domain**: https://ryuk.live, on GitHub Pages.

## Game rules

3. **Puzzle #1 is launch day.** "Days since launch" would make it #0, as Wordle's was.
4. **Easy mode badge**: "same state" means nothing when the answer is a state, so easy mode shows
   **Same region** (North, Central, East, Northeast, West, South). Region assignments are in
   `scripts/lib/states.ts`.
5. **Easy-mode daily pool** leaves out Ladakh (your call) and also Chandigarh, Lakshadweep,
   Puducherry and Dadra and Nagar Haveli and Daman and Diu (mine: specks or scattered pieces at
   state scale). All can still be guessed.
6. **Practice** is districts only, from all 733, including the tiny urban ones, Leh, Mirpur and
   Muzaffarabad. There is no easy-mode practice.
7. **Proximity is rounded down**, so a wrong guess never shows 100% (a neighbour can show 99%).
8. **Hints**, one at a time, vaguest first: region → photo → state → first letter (easy mode:
   region → photo → first letter). The photo comes before the state because a photo only helps
   if you know the place, while the state narrows 733 districts to a few dozen. Each hint used
   adds a 💡 to the share grid; wins with hints still count as wins in stats and streaks. The order
   is one array in `src/lib/hints.ts`.
8a. **The photo is also shown after every game**, under the map, with a link to its Commons page.
   During the game the credit names the author and licence but has no link, because the Commons
   page title names the place.
8b. **Photos may give the answer away** when they show a sign or a name board. File names with
   "station", "junction" or "board" are skipped, but text inside a photo can't be checked
   automatically. Fix any you spot with `data/photo-overrides.json` (see DATA.md).
9. **At 00:00 IST** an unfinished game is replaced by the new puzzle and isn't counted as played.
10. **Typing a partial name and pressing Guess** accepts it only if exactly one district matches
    ("Luckn" → Lucknow). Otherwise the player must pick from the list.
11. **Districts newer than the SoI file** (Vijayanagara, Malerkotla, the 13 new Andhra districts,
    ...) can't be guessed. A player who types one sees "Not in the list". They could be added as
    alternative names of their parent districts, but then the distance shown would be from the
    parent's centre.
12. **Difficulty** is stored for each district but the schedule ignores it: days are random, not
    easier early in the week.

## Names

13. Renamed districts use the current name where the area didn't change, and the SoI-era name
    where it did, with the new name accepted as a guess (`scripts/lib/names.ts`). Borderline:
    Ahmednagar is shown as **Ahilyanagar** and Aurangabad (Maharashtra) as **Chhatrapati
    Sambhajinagar**.

## Technical

14. **Light obfuscation only**: answers are hashed ids, so anyone reading the code can find
    today's answer, as with Wordle.
15. **The schedule is in the page twice** (7 KB in the HTML, also in the JS) so the silhouette
    can start loading before the JavaScript. That is what gets it under 2 s on slow 4G.
16. **Hosting**: GitHub Pages, because it needed no new account or key. It ignores the cache
    rules in `public/_headers` (every file is cached for 10 minutes), which is fine at this size.
    Cloudflare Pages would be a little faster in India and honours those rules.
