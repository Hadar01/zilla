import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCatalogs, type IndexFile } from './places';
import { createSearcher, editDistance, squash } from './search';

const ix: IndexFile = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../public/data/index.json'), 'utf8'));
const { district, state } = buildCatalogs(ix);
const search = createSearcher(district.places);
const states = createSearcher(state.places);

const labels = (q: string, n = 8) => search.suggest(q, n).map((s) => s.place.label);
const top = (q: string) => search.suggest(q)[0]?.place.label;
const resolved = (q: string) => {
  const r = search.resolve(q);
  return r && r !== 'ambiguous' ? r.label : r;
};

describe('squash and editDistance', () => {
  it('folds common spelling variants together', () => {
    expect(squash('Thiruvananthapuram')).toBe(squash('Tiruvananthapuram'));
    expect(squash('Hooghly')).toBe(squash('Hugli'));
    expect(squash('Vishakhapatnam')).toBe(squash('Visakapatnam'));
    expect(squash('Chhattisgarh')).toBe(squash('Chattisgarh'));
    expect(squash('Warangal')).toBe(squash('Varangal'));
  });
  it('counts swaps as one edit', () => {
    expect(editDistance('ptana', 'patna')).toBe(1);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
});

describe('suggestions', () => {
  it('match the start of a name', () => {
    expect(top('Luckn')).toBe('Lucknow');
    expect(top('nag')).toBe('Nagaon');
    expect(labels('nag')).toContain('Nagpur');
  });

  it('accept alternative names and say which one matched', () => {
    expect(top('Gurgaon')).toBe('Gurugram');
    expect(search.suggest('Gurgaon')[0].matched).toBe('Gurgaon');
    expect(top('Allahabad')).toBe('Prayagraj');
    expect(top('Trivandrum')).toBe('Thiruvananthapuram');
    expect(top('Calcutta')).toBe('Kolkata');
    expect(top('Bombay')).toBe('Mumbai City');
    expect(top('Vizag')).toBe('Visakhapatnam');
    expect(top('Hoshangabad')).toBe('Narmadapuram');
  });

  it('forgive misspellings', () => {
    expect(top('Tiruvanantapuram')).toBe('Thiruvananthapuram');
    expect(top('Hoogly')).toBe('Hooghly');
    expect(top('Visakapatnam')).toBe('Visakhapatnam');
    expect(labels('Ptana', 3)).toContain('Patna');
    expect(top('Ahmadabad')).toBe('Ahmedabad');
    expect(top('Bengalore')).toBe('Bengaluru Urban');
    expect(top('Mumbai Subarban')).toBe('Mumbai Suburban');
    expect(top('Darjiling')).toBe('Darjeeling');
  });

  it('show both districts when a name is shared, labelled with the state', () => {
    expect(labels('Aurangabad', 2).sort()).toEqual(['Aurangabad (Bihar)', 'Chhatrapati Sambhajinagar']);
    expect(labels('Bilaspur', 2).sort()).toEqual(['Bilaspur (Chhattisgarh)', 'Bilaspur (HP)']);
    expect(labels('Hamirpur', 2).sort()).toEqual(['Hamirpur (HP)', 'Hamirpur (UP)']);
    expect(labels('Pratapgarh', 2).sort()).toEqual(['Pratapgarh (Rajasthan)', 'Pratapgarh (UP)']);
    expect(top('Bilaspur Himachal')).toBe('Bilaspur (HP)');
  });

  it('return nothing for an empty query', () => {
    expect(search.suggest('  ')).toEqual([]);
  });
});

describe('resolving a typed guess', () => {
  it('takes an exact name, label or alternative name', () => {
    expect(resolved('lucknow')).toBe('Lucknow');
    expect(resolved('Gurgaon')).toBe('Gurugram');
    expect(resolved('Bilaspur (HP)')).toBe('Bilaspur (HP)');
    expect(resolved('Hamirpur (UP)')).toBe('Hamirpur (UP)');
    expect(resolved('Hugli')).toBe('Hooghly');
    expect(resolved('Tiruvananthapuram')).toBe('Thiruvananthapuram');
  });

  it('refuses a name shared by two districts', () => {
    expect(resolved('Bilaspur')).toBe('ambiguous');
    expect(resolved('Aurangabad')).toBe('ambiguous');
  });

  it('refuses anything that is not a district', () => {
    expect(resolved('Atlantis')).toBeNull();
    expect(resolved('Luckn')).toBeNull();
    expect(resolved('')).toBeNull();
  });
});

describe('easy mode (states)', () => {
  it('matches names, short names and old names', () => {
    expect(states.suggest('UP')[0].place.name).toBe('Uttar Pradesh');
    expect(states.suggest('Orissa')[0].place.name).toBe('Odisha');
    expect(states.suggest('Pondicherry')[0].place.name).toBe('Puducherry');
    expect(states.suggest('Chattisgarh')[0].place.name).toBe('Chhattisgarh');
    const r = states.resolve('J&K');
    expect(r !== 'ambiguous' && r?.name).toBe('Jammu and Kashmir');
  });
});
