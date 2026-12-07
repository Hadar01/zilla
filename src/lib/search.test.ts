import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCatalogs, type IndexFile, type MonumentFile } from './places';
import { createSearcher, editDistance, squash } from './search';

const ix: IndexFile = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../public/data/index.json'), 'utf8'));
const mon: MonumentFile = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../public/data/monuments.json'), 'utf8'));
const { district, state, monument } = buildCatalogs(ix, mon);
const search = createSearcher(district.places, district.groups);
const states = createSearcher(state.places);
const monuments = createSearcher(monument.places, monument.groups);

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

describe('browsing a state', () => {
  const browse = (q: string) => {
    const b = search.browse(q);
    return b && { state: b.group.name, labels: b.places.map((p) => p.label) };
  };

  it('lists all of a state\'s districts, A to Z', () => {
    const b = browse('Bihar')!;
    expect(b.state).toBe('Bihar');
    expect(b.labels).toHaveLength(district.places.filter((p) => p.group === 'BR').length);
    expect(b.labels).toEqual([...b.labels].sort((x, y) => x.localeCompare(y)));
  });

  it('knows short names, old names and small slips', () => {
    expect(browse('UP')?.state).toBe('Uttar Pradesh');
    expect(browse('J&K')?.state).toBe('Jammu and Kashmir');
    expect(browse('Orissa')?.state).toBe('Odisha');
    expect(browse('Maharastra')?.state).toBe('Maharashtra');
    expect(browse('Chhatisgarh')?.state).toBe('Chhattisgarh');
  });

  it('narrows the list with whatever follows the state', () => {
    expect(browse('bihar pat')?.labels).toEqual(['Patna']);
    expect(browse('MP ind')?.labels[0]).toBe('Indore');
  });

  it('puts a district named after its state first', () => {
    expect(browse('Puducherry')?.labels[0]).toBe('Puducherry');
    expect(browse('Daman')?.labels[0]).toBe('Daman');
  });

  it('leaves district names and half-typed states alone', () => {
    expect(browse('Patna')).toBeNull();
    expect(browse('New Delhi')).toBeNull();
    expect(browse('Tamil')).toBeNull();
    expect(browse('')).toBeNull();
    // No state list in easy mode.
    expect(states.browse('Bihar')).toBeNull();
  });

  it('never hides a district outside the state it opens', () => {
    for (const p of district.places)
      for (const n of [p.name, ...p.alt]) {
        const b = search.browse(n);
        if (b) expect(b.places).toContain(p);
      }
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

describe('monument mode', () => {
  const name = (q: string) => monuments.suggest(q)[0]?.place.name;

  it('matches names, other names and slips', () => {
    expect(name('Taj')).toBe('Taj Mahal');
    expect(name('Qutub Minar')).toBe('Qutb Minar');
    expect(name('Kala Pani')).toBe('Cellular Jail');
    expect(name('Charminar')).toBe('Charminar');
    expect(name('Hawa Mahel')).toBe('Hawa Mahal');
  });

  it('lists a state\'s monuments and knows where each is', () => {
    const b = monuments.browse('Rajasthan')!;
    expect(b.group.name).toBe('Rajasthan');
    expect(b.places.map((p) => p.name)).toContain('Hawa Mahal');
    expect(b.places.every((p) => p.group === 'RJ')).toBe(true);
    const taj = monument.places.find((p) => p.name === 'Taj Mahal')!;
    expect(taj.groupName).toBe('Uttar Pradesh');
    expect(taj.district?.name).toBe('Agra');
  });

  it('gives every monument a district and a distinct name', () => {
    expect(monument.places.length).toBe(mon.monuments.length);
    expect(monument.places.every((p) => p.district)).toBe(true);
    expect(new Set(monument.places.map((p) => p.name.toLowerCase())).size).toBe(monument.places.length);
  });
});
