# Zilla data

All boundaries in Zilla come from one source: the **Survey of India (SoI) district boundaries**.
No other boundary data is used, and no boundary is edited, moved or re-drawn. The only
geometric change is simplification for display.

The photo hints are photos from Wikimedia Commons; see [Photos](#photos) at the end.

## Source

| | |
|---|---|
| Dataset | SoI district boundaries, from SoI's online maps portal (<https://onlinemaps.surveyofindia.gov.in/Digital_Product_Show.aspx>) |
| File used | `data/raw/SOI_Districts.geojsonl.7z` |
| Obtained from | The `districts` release of [ramSeraph/indian_admin_boundaries](https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/districts), which mirrors the SoI data |
| Vintage | Downloaded from SoI by the mirror on **11 Dec 2023** (timestamp inside the archive). The district set itself is older than that; see below |
| SHA-256 | `d160bc8cab093d58ba7f400a4ae44bd3d0ff521b7955bedfb0ff5dc5e8cc72ba` |
| Contents | 742 polygons: 731 districts with LGD codes, 2 districts without LGD codes (Mirpur and Muzaffarabad, shown by SoI as part of Jammu and Kashmir), and 9 small inter-state disputed areas |

## Licence and terms

- The mirror publishes the file under **CC0 1.0** and asks users to credit DataMeet and the original
  government source where possible.
- The Department of Science and Technology's *Guidelines for acquiring and producing Geospatial
  Data* (2021), clause xiii: "For political Maps of India of any scale including national, state and
  other boundaries, SoI published maps or SoI digital boundary data are the standard to be used,
  which shall be made easily downloadable for free and their digital display and printing shall be
  permissible."
- Zilla is free and non-commercial. **Re-check SoI's current terms before any monetisation.**
- Credit shown in the app: "District boundaries: Survey of India".

## Boundary compliance

- SoI is the authority for India's external and internal boundaries, so the depiction is correct by
  definition. Zilla uses SoI's polygons as published.
- Checked after processing: the merged SoI districts were compared with SoI's own India outline
  (DataMeet's copy of `IndiaBoundary`, downloaded from SoI's indiamaps.gov.in in 2018). Inside the
  Jammu and Kashmir / Ladakh box the two cover 244,194 km² and 243,807 km² (0.16% apart); the
  differences are thin digitising slivers under 70 km² each. Gilgit, Skardu, Hunza, Aksai Chin,
  the Shaksgam valley, Muzaffarabad, Mirpur, Tawang and Kalapani all fall inside India, in the
  districts SoI assigns them to.
- As SoI shows them:
  - **Leh** covers 154,029 km², including Gilgit-Baltistan and Aksai Chin.
  - **Mirpur** and **Muzaffarabad** are districts of Jammu and Kashmir. They have no LGD code, so
    they are kept out of the daily pool, but they are drawn on the map and are part of the J&K outline.
  - The 9 inter-state disputed areas (on the MP/Gujarat/Rajasthan and WB/Bihar/Jharkhand borders) are
    drawn as part of India's outline but not assigned to any state. They are not puzzle answers.
  - 34 districts in Assam, Arunachal Pradesh, Manipur and West Bengal carry SoI's remark
    "Not Verified on Ground". They are shown as published.
- Silhouettes of the J&K and Ladakh districts were reviewed by the owner before the daily pool was
  fixed. The owner's exclusions are in `data/exclusions.json`; excluded districts stay on the map,
  are accepted as guesses and appear in practice mode:
  - **Leh** is not a daily answer: SoI's shape (with Gilgit-Baltistan and Aksai Chin) does not look
    like the district players know. For the same reason **Ladakh** is not an easy-mode daily answer.
  - **Mirpur** and **Muzaffarabad** are accepted as guesses and appear in practice mode, but are not
    daily answers.

## How current the district set is

SoI's file has **731 administered districts**. By 2025 India had roughly 780 to 790 (per LGD).
SoI's boundary database lags behind district changes, so some newer districts are missing and
appear as part of their parent district. Examples:

- Andhra Pradesh: SoI still has the 13 districts from before the April 2022 reorganisation into 26.
- Newer districts such as Vijayanagara (Karnataka), Malerkotla (Punjab) and Mayiladuthurai
  (Tamil Nadu), and those created in Chhattisgarh (2022), Madhya Pradesh (2023) and Rajasthan (2023)
  are not in the file.
- Sikkim has the four districts from before its 2021 reorganisation (East, North, South, West Sikkim).

Pure renames, where the area did not change, use the current name (for example Mewat is shown as
**Nuh**, Hoshangabad as **Narmadapuram**, Aurangabad in Maharashtra as **Chhatrapati Sambhajinagar**).
Where a later reorganisation changed the area, the SoI-era name is kept and the newer name is only
accepted as an alternative guess, so the name always matches the shape. All names and alternatives
are in `scripts/lib/names.ts`.

When SoI publishes an updated district file, drop it into `data/raw/`, update the file name in
`scripts/build-data.ts` if it changed, and rebuild. District ids are LGD codes, so they stay stable
across releases.

## Processing (`scripts/build-data.ts`)

1. Extract the `.7z` (via the `7zip-bin` package) into `data/.cache/`.
2. Area: spherical polygon area in km², holes subtracted.
3. Centroid: area-weighted centroid in a local equirectangular frame, as `[lat, lon]`.
4. Projection: Lambert conformal conic for India (standard parallels 12°28′N and 35°10′N, origin
   24°N 80°E). It is conformal, so district shapes are not distorted.
5. Silhouettes: each district is scaled to fill a 300 × 300 box (10 px margin), simplified with
   Ramer–Douglas–Peucker at a 0.5 px tolerance, and stored as integer coordinates. Islands and
   holes smaller than 2 px² at that scale are dropped.
6. Reveal map: districts merged by state with mapshaper, simplified at 1.5 km, then projected into
   a 1000-unit-wide map. Each district also stores a transform `m = [tx, ty, s]` that places its
   silhouette on this map (`map = t + s × silhouette`), so no second copy of the geometry is needed.
7. Easy mode: state and UT silhouettes come from the same merged districts.
8. Difficulty (rough): districts with a capital, major city or landmark (`WELL_KNOWN` in
   `scripts/lib/names.ts`) or over 10,000 km² are "easy"; under 2,500 km² "hard"; the rest "medium".
9. Daily pool (704 districts): excludes the tiny urban districts listed in `scripts/lib/names.ts`
   (Delhi's 11, Mumbai City and Suburban, Kolkata, Chennai, Hyderabad, Chandigarh, Puducherry's
   four, Daman, Diu, Lakshadweep), anything under 300 km² (Srinagar, Jiribam), the two districts
   without LGD codes, and the owner's exclusions (Leh).
10. Easy-mode daily pool (31 states/UTs): excludes Ladakh, and Chandigarh, Lakshadweep, Puducherry
    and Dadra and Nagar Haveli and Daman and Diu, whose outlines are specks or scattered enclaves at
    state scale. All 36 are still accepted as guesses and appear in practice.
11. Fast daily load: `index.json` holds everything the game needs except geometry, and each
    silhouette is also written to its own small file, `s/<token>.json`, where the token is a salted
    FNV-1a hash of the id (`src/lib/token.ts`). The daily game loads the index and one ~1 KB shape
    file instead of the whole `districts.json`, and no file name gives away the answer.

## Output

| File | Contents | Size (gzip) |
|---|---|---|
| `public/data/districts.json` | 733 districts: `id` (LGD code), `name`, `state`, `stateCode`, `altNames`, `centroid` [lat, lon], `path` (SVG, 300 × 300), `areaKm2`, `difficulty`, `daily`, `m`, `wiki`; plus `maxDistKm` (largest centroid-to-centroid distance, 3,620 km) | ~347 KB |
| `public/data/states.json` | 36 state/UT silhouettes for easy mode, same fields plus `region`, `ut` | ~21 KB |
| `public/data/map.json` | India outline, state borders and disputed areas for the reveal map | ~17 KB |
| `public/data/index.json` | Names, alternative names, state codes, centroids and Wikipedia titles (where not the default) of all districts and states; `maxDistKm`, `maxStateDistKm` | ~16 KB |
| `public/data/s/<token>.json` | One file per district or state: `p` (silhouette path) and `m` (map transform) | ~1 KB each |

The build fails if `districts.json` goes over 400 KB gzipped.

## Regenerating

```bash
npm install
npm run build-data
```

To review silhouettes after a change:

```bash
npx tsx scripts/review-sheet.ts          # J&K, Ladakh and other border districts
npx tsx scripts/review-sheet.ts --all    # every district
```

Both write an HTML page to `data/.cache/`.

## Photos

One photo per district and per state/UT, used as a hint and shown after the game.

| | |
|---|---|
| Source | Wikimedia Commons, found through Wikidata and English Wikipedia |
| Script | `scripts/build-photos.ts` (`npm run build-photos`) |
| Record | `data/photos.json`: for each id, the Commons file, its page id, author, licence and where it was found |
| Output | `public/data/p/<token>.webp`, 640 × 480, and a `ph` credit in `public/data/s/<token>.json` |

How a photo is chosen, for each place in order:

1. the image (P18) on the place's Wikidata item;
2. the image of its headquarters or capital (P36), usually the city the district is named after;
3. the lead image of its Wikipedia article.

The first candidate that passes is used. A candidate is skipped if it is not a JPEG (maps, flags
and logos are almost always SVG or PNG), its file name mentions a map, locator, flag, seal,
emblem, logo, station, junction or name board, or marks it as a view from space (ISS, NASA,
Landsat: these show a coastline or a state's shape), its licence is not CC0, CC BY, CC BY-SA or public
domain, Commons marks it as an insignia or trademark, or it is a narrow panorama or smaller
than 480 px.

Each photo is cropped to 4:3 around its most detailed area, resized to 640 × 480 and saved as
WebP without metadata (the EXIF description often names the place). The file is named by the
same token as the silhouette, so the network log doesn't give the answer away.

**Credit and licence.** Every photo keeps its Commons licence. The app shows the author, the
licence (linked) and "cropped" under the photo. After the game it adds a link to the file's Commons page
(`commons.wikimedia.org/?curid=<page id>`); during the game that link is left out because the
page title names the place. Photos licensed CC BY-SA stay CC BY-SA in their cropped form.

**Overrides.** `data/photo-overrides.json` maps an id (LGD code, or state code) to one of:
`false` for no photo; a Commons file name to use instead; or `{ "skip": [files], "why": "..." }`
to pass over particular files and take the next candidate. For example:

```json
{
  "214": "File:Purnia Kali Mandir.jpg",
  "AN": false,
  "653": { "skip": ["File:Lohit view.jpg"], "why": "sign names the district" }
}
```

Every photo was looked at before launch. 22 were passed over for the next candidate, mostly
because a sign, station board or arch in the photo names the district (in English, Hindi,
Gujarati, Telugu or Assamese); one was a map and one an unrecognisable aerial view. The reason
for each is in the file. Hyderabad and Telangana use a Charminar photo chosen by hand. 72 places
have no photo, usually because Wikidata has none or only a map or a PNG collage; their games
simply skip the photo hint.

Then run `npm run build-photos` again. API answers and downloads are cached in
`data/.cache/photos/`; `--refresh` asks the APIs again. Behind an HTTPS proxy, run it with
`NODE_USE_ENV_PROXY=1`. Review every photo with `npx tsx scripts/photo-sheet.ts`, which writes
`data/.cache/photos.html`.

`build-data.ts` copies the credits from `data/photos.json` into the shape files it writes, so
rebuilding the boundaries keeps the photos.

## Monuments

The Monument tab shows a photo of a well-known monument, zoomed in four times, and zooms out
with each wrong guess.

| | |
|---|---|
| List | `data/monuments.json`, made by hand: one entry per monument, by English Wikipedia title |
| Script | `scripts/build-monuments.ts` (`npm run build-monuments`) |
| Record | `data/monuments-built.json`: for each Wikidata id, the Commons file, author, licence, where the photo was found, how many Wikipedias have an article, and whether it is in the daily pool |
| Output | `public/data/monuments.json` (names, other names, state, district, location), `public/data/m/<token>.webp` (1280 × 960) and `public/data/m/<token>.json` (credit and focal point) |

For each entry the script looks up:

- **Location**: the Wikidata item's coordinates (P625), or the Wikipedia article's if Wikidata has
  none, or `"c": [lat, lon]` in the entry.
- **State and district**: the Survey of India district the location falls in, using the same
  boundaries as the rest of the game. Some monuments stand just off the coast, outside every
  district polygon (Gateway of India, Vivekananda Rock Memorial). They get the district with the
  nearest boundary point, if it is within 10 km.
- **Photo**: the Wikidata image (P18), then the article's lead image, then the first usable result
  of a Commons search for the title. A photo must be a JPEG at least 1000 px wide once cropped
  to 4:3, at most 2.8 times as wide as it is tall, and under CC0, CC BY, CC BY-SA, public domain,
  the Free Art Licence or India's Government Open Data Licence (the last two only ask for credit
  and a link). File names that suggest a map, plan, painting, drawing, old print or interior are
  passed over.
- **How well known it is**: the number of Wikipedias with an article on it. Monuments with
  fewer than 8 stay guessable but never come up as the daily answer; so do entries marked
  `"pool": false`.
- **Other names**: the entry's `alt`, the article title and Wikidata's English aliases (never
  another monument's name), so the guess box finds "Amber Fort", "Harmandir Sahib" or "CST".

Each photo is cropped to 4:3 around its most striking area and saved without metadata. The first,
zoomed-in view (a quarter of the width) is centred on the window with the most fine detail that
isn't leaves, grass or sky, leaning towards the middle of the photo, where the subject usually is.
Name boards are fine detail too, so check the contact sheet for them; `"f": [x, y]` in an entry
sets the focal point by hand. Credit works as for the
district photos: author, licence and "cropped" under the photo, and the link to the Commons page
only after the game.

Entries can also force a photo (`"photo": "File:..."`) or pass over files (`"skip": [...]`).
Review the result with `npx tsx scripts/monument-sheet.ts`, which writes
`data/.cache/monuments.html` with each first view next to its whole photo, then run
`npm run build-schedule`.

### Review (December 2026)

313 monuments built, 259 in the daily pool (34 states and UTs; Tamil Nadu 30, Maharashtra 28,
Rajasthan 27 at the top). Every photo was checked on the contact sheet:

- **Replaced** (`skip`, or `photo` where a Commons search kept finding the wrong thing): photos
  showing the name (Brahma Temple, Pushkar; Jallianwala Bagh; Vitthal Temple, Pandharpur),
  another place (a Bengal temple for Raghunath Temple, Jammu; a Khajuraho shrine for Bull Temple,
  Bengaluru), the view from the monument rather than the monument (Murudeshwar, Bekal Fort,
  Purana Qila), an annotated layout (Badami), an old print or stereo card (Chitradurga, Dilwara),
  a date stamp (Forest Research Institute), or hardly anything of it (Qutb Minar, Hauz Khas,
  Akshardham, Sindhudurg, Sinhagad, Warangal Fort, Namgyal Monastery, Paradesi Synagogue).
- **Out of the daily pool**: Raghunath Temple, Jammu (no usable photo of it on Commons).
- **Focal point set by hand**: Aga Khan Palace, Akshardham, Bekal Fort, Buddha Statue (Hussain
  Sagar), Cellular Jail (its first view landed on the name board), Shaniwar Wada,
  Vadakkunnathan Temple (a Malayalam board) and Vitthal Temple.
