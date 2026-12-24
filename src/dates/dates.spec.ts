import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatCount } from '../format/index.js';

import { DATE_SHAPES, DATE_STYLES, TIME_SHAPES, TIME_STYLES } from './date-shapes.js';
import {
    formatDate,
    formatDateRange,
    formatList,
    formatMoney,
    formatNumber,
    formatRelativeTime,
    formatUnit,
    formatZoneName,
    type DateFormatOptions,
    type DateRangeOptions,
    type MeasureUnit,
    type RelativeTimeUnit,
} from './index.js';

type Choices = Readonly<Record<string, readonly (string | undefined)[]>>;
type Shapes = readonly { readonly always: Choices; readonly maybe: Choices }[];

/** Every way to choose one value per name. */
function combinations(choices: Choices): Record<string, string | undefined>[] {
    return Object.entries(choices).reduce<Record<string, string | undefined>[]>(
        (chosen, [name, values]) => chosen.flatMap((rest) => values.map((value) => ({ ...rest, [name]: value }))),
        [{}],
    );
}

const everyOf = (shapes: Shapes): Record<string, string | undefined>[] =>
    shapes.flatMap(({ always, maybe }) =>
        combinations({
            ...always,
            ...Object.fromEntries(Object.entries(maybe).map(([name, values]) => [name, [undefined, ...values]])),
        }),
    );

const dates = everyOf(DATE_SHAPES);
const times = everyOf(TIME_SHAPES);
/** Everything the tables allow, which is what the types allow: the types are derived from the same tables. */
const everyOption = Object.entries({
    'a date or a time alone': [...dates, ...times],
    ...Object.fromEntries(
        times.map((time) => [`a date with ${JSON.stringify(time)}`, dates.map((date) => ({ ...date, ...time }))]),
    ),
    'a named style': [
        ...combinations({ dateStyle: DATE_STYLES, timeStyle: [undefined, ...TIME_STYLES] }),
        ...TIME_STYLES.map((timeStyle) => ({ timeStyle })),
    ],
}) as [kind: string, asked: DateFormatOptions[]][];

/** Each month and weekday, one- and two-digit days, midnight, and a day that differs between the zones. */
const instants = [
    ...Array.from({ length: 12 }, (_, month) => new Date(Date.UTC(2026, month, 3 + month * 2, month * 2, month, 9))),
    ...Array.from({ length: 7 }, (_, day) => new Date(Date.UTC(2027, 0, 1 + day, 21, 30, 59))),
    new Date('2026-12-31T20:00:00Z'),
    new Date('2000-02-29T00:00:00Z'),
    new Date('1999-12-31T23:59:59Z'),
];
const zones = ['UTC', 'Asia/Tbilisi', 'America/New_York', 'Asia/Kolkata'];

/** Each case once per zone, as the rows `it.each` takes. */
const inEveryZone = <T>(cases: readonly (readonly [kind: string, asked: T])[]): [string, string, T][] =>
    zones.flatMap((timeZone) => cases.map(([kind, asked]): [string, string, T] => [kind, timeZone, asked]));

const units: RelativeTimeUnit[] = ['second', 'minute', 'hour', 'day', 'week', 'month', 'year'];

const measures: MeasureUnit[] = [
    'byte',
    'kilobyte',
    'megabyte',
    'gigabyte',
    'terabyte',
    'millisecond',
    'second',
    'minute',
    'hour',
    'day',
    'meter',
    'kilometer',
    'kilogram',
];
const numbers = [0, 1, 7, -7, 0.256, 2.5, 1234.567, 9999, 9999.96, 10_000, -12_345.6, 1_234_567];
const fractions = [
    {},
    { maximumFractionDigits: 0 },
    { maximumFractionDigits: 1 },
    { minimumFractionDigits: 1, maximumFractionDigits: 1 },
    { minimumFractionDigits: 2, maximumFractionDigits: 2 },
    { minimumFractionDigits: 5, maximumFractionDigits: 5 },
];

afterEach(() => vi.restoreAllMocks());

/**
 * Node carries the whole of CLDR, so its `ka` is what the tables are checked against. A failure after a Node upgrade means
 * CLDR changed a word: change the table, not the spec.
 */
describe('Georgian is what CLDR writes', () => {
    it('is asked about every option a date or a time takes', () => {
        expect(everyOption.flatMap(([, asked]) => asked).length).toBeGreaterThan(400);
    });

    /** One test per zone and kind: all of them in one took longer than a test may on a busy machine. */
    it.each(inEveryZone(everyOption))('for %s, in %s', (_kind, timeZone, asked) => {
        const differences = asked.flatMap((option) => {
            const options: DateFormatOptions = { ...option, timeZone };
            const cldr = new Intl.DateTimeFormat('ka', options);

            return instants
                .filter((at) => formatDate(at, 'ka', options) !== cldr.format(at))
                .map((at) => `${JSON.stringify(options)}: ${formatDate(at, 'ka', options)} / ${cldr.format(at)}`);
        });

        expect(differences).toEqual([]);
    });

    it('for every unit, distance and style of a relative time', () => {
        for (const unit of units) {
            for (const style of ['long', 'short'] as const) {
                for (const numeric of ['auto', 'always'] as const) {
                    const cldr = new Intl.RelativeTimeFormat('ka', { numeric, style });
                    for (const value of [-12_345, -30, -3, -2, -1.5, -1, -0, 0, 1, 1.5, 2, 3, 30, 12_345]) {
                        expect(formatRelativeTime(value, unit, 'ka', { numeric, style })).toBe(
                            cldr.format(value, unit),
                        );
                    }
                }
            }
        }
    });

    it('for every currency, whatever its minor unit, and for plain numbers', () => {
        for (const currency of Intl.supportedValuesOf('currency')) {
            const cldr = new Intl.NumberFormat('ka', { style: 'currency', currency });
            const digits = cldr.resolvedOptions().maximumFractionDigits ?? 2;
            for (const minor of [0, 5, -550, 123_450, 999_999, 1_234_560, -123_456_789]) {
                expect(formatMoney(minor, currency, 'ka')).toBe(cldr.format(minor / 10 ** digits));
            }
        }
        for (const value of [0, 7, -7, 1234.567, 9999, 10_000, -12_345.6, 1_234_567]) {
            expect(formatCount(value, 'ka')).toBe(new Intl.NumberFormat('ka').format(value));
        }
    });

    it('for a number, a percentage and a measure, with every count of decimals the clients ask for', () => {
        for (const digits of fractions) {
            for (const value of numbers) {
                for (const style of ['decimal', 'percent'] as const) {
                    expect(formatNumber(value, 'ka', { style, ...digits })).toBe(
                        new Intl.NumberFormat('ka', { style, ...digits }).format(value),
                    );
                }
                for (const unit of measures) {
                    for (const unitDisplay of ['short', 'long'] as const) {
                        expect(formatUnit(value, unit, 'ka', { unitDisplay, ...digits })).toBe(
                            new Intl.NumberFormat('ka', { style: 'unit', unit, unitDisplay, ...digits }).format(value),
                        );
                    }
                }
            }
        }
    });

    it.each(
        inEveryZone<{ dateStyle: 'medium' } | { day: 'numeric'; month: 'short' }>([
            ['a medium date', { dateStyle: 'medium' }],
            ['a day and a month', { day: 'numeric', month: 'short' }],
        ]),
    )(
        'for every range of days written as %s, in %s, within a month, across one and across a year',
        (_kind, timeZone, option) => {
            const days = Array.from({ length: 60 }, (_, step) => new Date(Date.UTC(2026, 10, 1 + step * 7, 21, 30)));
            const pairs = days.flatMap((from, index) => days.slice(index).map((to) => [from, to] as const));
            const near = days.map((from) => [from, new Date(from.getTime() + 86_400_000)] as const);
            const options: DateRangeOptions = { ...option, timeZone };
            const cldr = new Intl.DateTimeFormat('ka', options);

            const differences = [...pairs, ...near]
                .map(([from, to]) => [formatDateRange(from, to, 'ka', options), cldr.formatRange(from, to)] as const)
                .filter(([ours, theirs]) => ours !== theirs);

            expect(differences).toEqual([]);
        },
    );

    it('for a list of any length, one name and none included', () => {
        const cldr = new Intl.ListFormat('ka', { type: 'conjunction' });
        const names = ['ნინო', 'გიორგი', 'ანა', 'Alexander'];

        for (let count = 0; count <= names.length; count += 1) {
            const some = names.slice(0, count);
            expect(formatList(some, 'ka')).toBe(cldr.format(some));
        }
    });

    it("for the zone's own name in Georgia, and for the offset elsewhere", () => {
        const at = new Date('2026-07-01T00:00:00Z');
        const cldr = (timeZone: string, timeZoneName: 'longGeneric' | 'shortOffset'): string | undefined =>
            new Intl.DateTimeFormat('ka', { timeZone, timeZoneName })
                .formatToParts(at)
                .find(({ type }) => type === 'timeZoneName')?.value;

        expect(formatZoneName('Asia/Tbilisi', 'ka')).toBe(cldr('Asia/Tbilisi', 'longGeneric'));
        for (const zone of Intl.supportedValuesOf('timeZone').filter(
            (name) => name !== 'Asia/Tbilisi' && name !== 'UTC',
        )) {
            expect(formatZoneName(zone, 'ka', at)).toBe(cldr(zone, 'shortOffset'));
        }
    });
});

it('never asks the runtime for Georgian, which Chrome answers in English', () => {
    const asked: unknown[] = [];
    for (const name of ['DateTimeFormat', 'ListFormat', 'NumberFormat', 'RelativeTimeFormat'] as const) {
        const Original = Intl[name] as unknown as new (...input: unknown[]) => object;
        vi.spyOn(Intl, name).mockImplementation(function (...input: unknown[]) {
            asked.push(input[0]);
            return new Original(...input);
        });
    }

    for (const locale of ['ka', 'ka-GE']) {
        expect(formatDate('2026-12-22T15:04:00Z', locale, { dateStyle: 'long', timeZone: 'Europe/Paris' })).toBe(
            '22 დეკემბერი, 2026',
        );
        expect(formatRelativeTime(-3, 'hour', locale)).toBe('3 საათის წინ');
        expect(formatMoney(1_234_560, 'GEL', locale)).toBe('12\u00a0345,60\u00a0₾');
        expect(formatNumber(0.125, locale, { style: 'percent', maximumFractionDigits: 1 })).toBe('12,5%');
        expect(formatUnit(12_345.6, 'kilometer', locale)).toBe('12\u00a0345,6 კმ');
        expect(formatDateRange('2027-01-01', '2027-01-02', locale, { dateStyle: 'medium', timeZone: 'UTC' })).toBe(
            '1–2 იან, 2027',
        );
        expect(
            formatDate(0, locale, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short', timeZone: 'UTC' }),
        ).toBe('00:00 UTC');
        expect(formatZoneName('Europe/Berlin', locale, '2026-12-22')).toBe('GMT+1');
        expect(formatList(['ნინო', 'გიორგი', 'ანა'], locale)).toBe('ნინო, გიორგი და ანა');
        expect(formatZoneName('Asia/Tbilisi', locale)).toBe('საქართველოს სტანდარტული დრო');
    }

    expect(asked).toContain('en-US');
    expect(asked.filter((locale) => String(locale).startsWith('ka'))).toEqual([]);
});

it('leaves every other language to the runtime', () => {
    const at = '2026-12-22T15:04:00Z';
    const options = { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tbilisi' } as const;

    for (const locale of ['en', 'ru']) {
        expect(formatDate(at, locale, options)).toBe(new Intl.DateTimeFormat(locale, options).format(new Date(at)));
    }
    expect(formatDate(at, 'en', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' })).toBe(
        '15:04',
    );
    expect(formatRelativeTime(-1, 'day', 'ru')).toBe('вчера');
    expect(formatMoney(550, 'GEL', 'en')).toBe('GEL\u00a05.50');
    expect(formatNumber(1234.5, 'en', { minimumFractionDigits: 2 })).toBe('1,234.50');
    expect(formatUnit(1.5, 'hour', 'en', { unitDisplay: 'long' })).toBe('1.5 hours');
    expect(formatUnit(5, 'hour', 'ru', { unitDisplay: 'long' })).toBe('5 часов');
    expect(formatDateRange('2027-01-01', '2027-01-02', 'en', { dateStyle: 'medium', timeZone: 'UTC' })).toBe(
        new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).formatRange(
            new Date('2027-01-01'),
            new Date('2027-01-02'),
        ),
    );
    expect(formatList(['Nino', 'Giorgi', 'Ana'], 'en')).toBe('Nino, Giorgi, and Ana');
    expect(formatList(new Set(['Нино', 'Георгий', 'Анна']), 'ru')).toBe('Нино, Георгий и Анна');
    expect(formatZoneName('Asia/Tbilisi', 'en')).toBe('Georgia Standard Time');
});

describe('what it has no Georgian for', () => {
    it('is a type error, and refused in every language', () => {
        for (const locale of ['ka', 'en']) {
            const refused = [
                // @ts-expect-error nothing asked for
                () => formatDate(0, locale, {}),
                // @ts-expect-error a clock with am and pm
                () => formatDate(0, locale, { hour: 'numeric', minute: '2-digit', hour12: true }),
                // @ts-expect-error a style and the zone's name, which Intl refuses too
                () => formatDate(0, locale, { timeStyle: 'short', timeZoneName: 'short' }),
                // @ts-expect-error the zone's name in full, which is formatZoneName
                () => formatDate(0, locale, { hour: '2-digit', minute: '2-digit', timeZoneName: 'long' }),
                // @ts-expect-error hourCycle: 'h23' says the same, and one spelling is enough
                () => formatDate(0, locale, { hour: '2-digit', minute: '2-digit', hour12: false }),
                // @ts-expect-error a longer style
                () => formatDate(0, locale, { timeStyle: 'long' }),
                // @ts-expect-error a day of a year without its month
                () => formatDate(0, locale, { day: 'numeric', year: 'numeric' }),
                // @ts-expect-error CLDR glues these: "დეკ. 2026 შაბათი"
                () => formatDate(0, locale, { weekday: 'long', month: 'short', year: 'numeric' }),
                // @ts-expect-error a style and a part
                () => formatDate(0, locale, { dateStyle: 'medium', hour: '2-digit' }),
                // @ts-expect-error minutes of no hour
                () => formatDate(0, locale, { minute: '2-digit' }),
                // @ts-expect-error a unit no screen uses
                () => formatRelativeTime(1, 'quarter', locale),
                // @ts-expect-error likewise a style
                () => formatRelativeTime(1, 'day', locale, { style: 'narrow' }),
                // @ts-expect-error money is formatMoney
                () => formatNumber(1, locale, { style: 'currency' }),
                // @ts-expect-error a unit no screen uses
                () => formatUnit(1, 'gallon', locale),
                // @ts-expect-error likewise a display
                () => formatUnit(1, 'hour', locale, { unitDisplay: 'narrow' }),
                // @ts-expect-error CLDR punctuates a range of long months by accident: "28 იანვარი. – 02 თებერვალი. 2027"
                () => formatDateRange(0, 1, locale, { dateStyle: 'long' }),
                // @ts-expect-error a range of times
                () => formatDateRange(0, 1, locale, { timeStyle: 'short' }),
            ];
            for (const call of refused) expect(call).toThrow(RangeError);
        }
    });

    it('includes an invalid date', () => {
        expect(() => formatDate('not a date', 'ka', { dateStyle: 'medium' })).toThrow(RangeError);
        expect(() => formatDate('not a date', 'en', { dateStyle: 'medium' })).toThrow(RangeError);
        for (const locale of ['ka', 'en']) {
            expect(() => formatDateRange('not a date', 0, locale, { dateStyle: 'medium' })).toThrow(RangeError);
        }
    });
});
