import { describe, expect, it } from 'vitest';

import { findByName, matchName, sounds } from './index.js';

const KHINKALI = ['ხინკალი', 'Хинкали', 'Khinkali'];
const KHACHAPURI = ['აჭარული ხაჭაპური', 'Хачапури по-аджарски', 'Adjarian khachapuri'];
const CHAKAPULI = ['ჩაქაფული', 'Чакапули', 'Chakapuli'];
const WINE = ['ღვინო „საფერავი“', 'Вино «Саперави»', 'Saperavi wine'];
const TEA = ['ჩაი', 'Чай', 'Tea'];
const MENU = [KHACHAPURI, CHAKAPULI, KHINKALI, WINE, TEA];

const find = (search: string): string[][] => findByName(MENU, search, (names) => names);

describe('finding a name in any letters', () => {
    it.each(['ხინკ', 'хинк', 'khink', 'xink', 'HINK'])('finds khinkali by "%s"', (typed) => {
        expect(find(typed)).toEqual([KHINKALI]);
    });

    it.each(['ხაჭა', 'хача', 'khacha', 'xawa', 'hacha'])('finds a word inside a name by "%s"', (typed) => {
        expect(find(typed)).toEqual([KHACHAPURI]);
    });

    it('finds a name written in one language only, typed on another keyboard', () => {
        expect(matchName(['ხაჭაპური'], 'hachapuri')).toBe('start');
        expect(matchName(['Чакапули'], 'ჩაქა')).toBe('start');
    });

    it('puts the names that start so before the ones that only hold it', () => {
        const soup = ['სუპი ჩაით', 'Суп', 'Soup'];

        expect(findByName([['კაჩა', 'Кача', 'Kacha'], soup, TEA], 'ჩა', (names) => names)[0]).toBe(soup);
        expect(matchName(['Kacha'], 'cha')).toBe('inside');
    });

    it('keeps everything in its order while nothing is typed, and finds nothing by a stray sign', () => {
        expect(find('  ')).toEqual(MENU);
        expect(find('%')).toEqual([]);
        expect(find('ь')).toEqual([]);
    });

    it('hears one sound where Russian writes two letters, as in every surname on -ძე', () => {
        expect(matchName(['ლევან ნისლაძე'], 'нисладзе')).toBe('start');
        expect(sounds('Нисладзе')).toBe(sounds('Nisladze'));
    });

    it('hears a doubled letter once', () => {
        expect(sounds('Lobbio')).toBe(sounds('ლობიო'));
    });
});
