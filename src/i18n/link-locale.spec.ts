import { describe, expect, it } from 'vitest';

import { linkLocale, withoutLinkLocale } from './link-locale.js';

const KNOWN = ['ka', 'ru', 'en'] as const;

describe('linkLocale', () => {
    it.each([
        ['?workspace=atlas&token=one&lang=ru', 'ru'],
        ['?lang=ka', 'ka'],
        ['?lang=EN', 'en'],
    ])('is the language %s names', (search, expected) => {
        expect(linkLocale(search, KNOWN)).toBe(expected);
    });

    it.each([
        '',
        '?token=one',
        '?lang=',
        '?lang=de',
        '?lang=ru-RU',
        '?language=ru',
        '?lang=ru&lang=ka',
        '?lang=ru&lang=ru',
    ])('is nothing for %j', (search) => {
        expect(linkLocale(search, KNOWN)).toBeNull();
    });
});

describe('withoutLinkLocale', () => {
    it('takes the language out and leaves the rest as it was written', () => {
        expect(withoutLinkLocale('?workspace=atlas&lang=ru&token=a%2Bb+c~')).toBe('?workspace=atlas&token=a%2Bb+c~');
    });

    it('is empty when nothing else was asked', () => {
        expect(withoutLinkLocale('?lang=ru')).toBe('');
        expect(withoutLinkLocale('')).toBe('');
    });
});
