import {describe, expect, it} from 'vitest';
import {searchEntries} from './demonstrationSearch';

const titles = [
    'Bézierjeve krivulje: oblikovanje krivulje s kontrolnimi točkami',
    'Širjenje krivulje',
    'Racionalne krivulje in uteži',
    'Ekstrapolacija',
];
const find = (query: string) => searchEntries(titles, query, title => title);

describe('searchEntries', () => {
    it('returns everything for an empty query', () => expect(find('  ')).toEqual(titles));
    it('ignores case and diacritics', () => {
        expect(find('sirjenje')).toEqual([titles[1]]);
        expect(find('TOCKAMI')).toEqual([titles[0]]);
    });
    it('keeps prefix matching', () => expect(find('bezier')).toEqual([titles[0]]));
    it('tolerates a transposition', () => expect(find('bezeir')).toEqual([titles[0]]));
    it('tolerates a dropped letter', () => expect(find('ekstrapolcija')).toEqual([titles[3]]));
    it('tolerates a wrong letter', () => expect(find('sirjenke')).toEqual([titles[1]]));
    it('matches a typo in a word prefix', () => expect(find('ekstrapoalc')).toEqual([titles[3]]));
    it('allows two typos only for terms of 8+ letters', () => {
        expect(find('ekstrapoalcja')).toEqual([titles[3]]);
        expect(find('bezier')).toHaveLength(1);
        expect(find('bzeier')).toEqual([titles[0]]);
        expect(find('bzeeir')).toEqual([]);
    });
    it('keeps short terms exact', () => {
        expect(find('krx')).toEqual([]);
        expect(find('uzt')).toEqual([]);
    });
    it('requires every term to match', () => expect(find('bezeir uzeti')).toEqual([]));
    it('sorts exact matches before fuzzy ones, keeping order within groups', () => {
        const items = ['krivulaj', 'krivulja', 'krivuljam', 'krivlja'];
        expect(searchEntries(items, 'krivulja', t => t)).toEqual(['krivulja', 'krivuljam', 'krivulaj', 'krivlja']);
    });
    it('returns nothing when no word is close', () => expect(find('zzzzzz')).toEqual([]));
});
