// Shape files and the schedule use a salted hash of the district or state id, so the daily
// answer is not sitting in the bundle or in a URL as a plain name. Light obfuscation only:
// anyone who reads the code can undo it, as with Wordle.

import { fnv1a } from './random';

const SALT = 'zilla-v1';

/** Token for a district id (LGD code). */
export const shapeToken = (id: string): string => fnv1a(`${SALT}:${id}`).toString(36);

/** Token for a state/UT code (easy mode). */
export const stateToken = (code: string): string => shapeToken(`state:${code}`);

/** Token for a monument's Wikidata id (monument mode). */
export const monumentToken = (qid: string): string => shapeToken(`monument:${qid}`);
