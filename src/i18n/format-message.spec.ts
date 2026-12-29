import { IntlMessageFormat } from 'intl-messageformat';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatMessage } from './format-message.js';

const SENTENCES = [
    '{count, plural, one {# order} other {# orders}}',
    '{count, plural, offset:1 one {you and # more} other {you and # more}}',
    'From {count, number} to {count, number, integer}',
    '{count, number, percent}',
    '{count, number, ::.00}',
];
const COUNTS = [0, 1, 2, 5, 21, 999, 1000, 1234.5, 9999, 10_000, 1_234_567];

afterEach(() => vi.restoreAllMocks());

describe('the numbers inside a sentence', () => {
    it('are written in every language as CLDR writes them', () => {
        for (const locale of ['ka', 'ka-GE', 'ru', 'en']) {
            for (const sentence of SENTENCES) {
                for (const count of COUNTS) {
                    expect(formatMessage(locale, sentence, { count })).toBe(
                        new IntlMessageFormat(sentence, locale).format({ count }),
                    );
                }
            }
        }
    });

    it('are never asked of the runtime in Georgian, which Chrome writes as English', () => {
        const asked: unknown[] = [];
        const Original = Intl.NumberFormat;
        vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (...input: Parameters<typeof Intl.NumberFormat>) {
            asked.push(input[0]);
            return new Original(...input);
        });

        const orders = '{count, plural, one {# შეკვეთა} other {# შეკვეთა}} / {count, number}';

        expect(formatMessage('ka', orders, { count: 12_345 })).toBe('12\u00a0345 შეკვეთა / 12\u00a0345');
        expect(asked).toEqual(['en-US', 'en-US']);
    });

    it('go to the runtime in a style the table does not write, rather than taking the sentence down', () => {
        expect(formatMessage('ka', '{total, number, ::currency/GEL}', { total: 5 })).toBe('5,00\u00a0₾');
    });
});

describe('a value that ends with a full stop', () => {
    it('ends the sentence by itself', () => {
        expect(formatMessage('ru', 'Запись до {date}.', { date: '24 дек.' })).toBe('Запись до 24 дек.');
        expect(formatMessage('ru', 'До {date}. Потом {next}.', { date: '24 дек.', next: '3 янв.' })).toBe(
            'До 24 дек. Потом 3 янв.',
        );
        expect(
            formatMessage('en', '{count, plural, one {# car for {who}} other {# cars for {who}}}.', {
                count: 2,
                who: 'Rioni Ltd.',
            }),
        ).toBe('2 cars for Rioni Ltd.');
    });

    it('stays as it is in the middle of a sentence and before three points', () => {
        expect(formatMessage('ru', 'С {from} по {to}, «{from}».', { from: '24 дек.', to: '3 янв.' })).toBe(
            'С 24 дек. по 3 янв., «24 дек.».',
        );
        expect(formatMessage('en', 'Calling {who}...', { who: 'Rioni Ltd.' })).toBe('Calling Rioni Ltd....');
        expect(formatMessage('en', '{said}.', { said: 'Well..' })).toBe('Well...');
    });
});
