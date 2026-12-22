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
        } as typeof Intl.NumberFormat);

        const orders = '{count, plural, one {# შეკვეთა} other {# შეკვეთა}} / {count, number}';

        expect(formatMessage('ka', orders, { count: 12_345 })).toBe('12\u00a0345 შეკვეთა / 12\u00a0345');
        expect(asked).toEqual(['en-US', 'en-US']);
    });

    it('go to the runtime in a style the table does not write, rather than taking the sentence down', () => {
        expect(formatMessage('ka', '{total, number, ::currency/GEL}', { total: 5 })).toBe('5,00\u00a0₾');
    });
});
