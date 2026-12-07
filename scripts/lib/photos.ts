// Photo credits, shared by build-photos.ts (which writes data/photos.json) and build-data.ts
// (which copies the credit into each shape file).

import type { PhotoCredit } from '../../src/lib/data.ts';

export interface PhotoEntry {
  /** Commons file title, "File:…". */
  file: string;
  /** Commons page id; the source link is commons.wikimedia.org/?curid=<pageid>, which doesn't name the place. */
  pageid: number;
  author: string;
  license: string;
  licenseUrl: string;
  /** Where the file was found: the place's own Wikidata item, its headquarters', its article, a Commons search, or an override. */
  from: 'place' | 'hq' | 'article' | 'search' | 'override';
}

export const photoCredit = (e: PhotoEntry): PhotoCredit => ({
  a: e.author,
  l: e.license,
  ...(e.licenseUrl && { u: e.licenseUrl }),
  s: e.pageid,
});
