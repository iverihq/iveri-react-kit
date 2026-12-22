import { georgianNumber } from './georgian-number.js';
import { isGeorgian } from './is-georgian.js';

export type RelativeTimeUnit = 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';

export interface RelativeTimeOptions {
    /** `auto`, the default, says "yesterday" where the language has the word; `always` keeps to figures. */
    numeric?: 'auto' | 'always' | undefined;
    style?: 'long' | 'short' | undefined;
}

interface GeorgianUnit {
    readonly past: string;
    readonly pastShort: string;
    readonly future: string;
    readonly futureShort?: string;
    /** The words `auto` uses, by how many units away. */
    readonly words: Readonly<Record<number, string>>;
}

/** As CLDR 48 writes them. */
const GEORGIAN_UNITS: Record<RelativeTimeUnit, GeorgianUnit> = {
    second: { past: 'წამის წინ', pastShort: 'წმ წინ', future: 'წამში', words: { 0: 'ახლა' } },
    minute: { past: 'წუთის წინ', pastShort: 'წთ წინ', future: 'წუთში', words: { 0: 'ამ წუთში' } },
    hour: { past: 'საათის წინ', pastShort: 'სთ წინ', future: 'საათში', words: { 0: 'ამ საათში' } },
    day: {
        past: 'დღის წინ',
        pastShort: 'დღის წინ',
        future: 'დღეში',
        words: { [-2]: 'გუშინწინ', [-1]: 'გუშინ', 0: 'დღეს', 1: 'ხვალ', 2: 'ზეგ' },
    },
    week: {
        past: 'კვირის წინ',
        pastShort: 'კვ. წინ',
        future: 'კვირაში',
        words: { [-1]: 'გასულ კვირაში', 0: 'ამ კვირაში', 1: 'მომავალ კვირაში' },
    },
    month: {
        past: 'თვის წინ',
        pastShort: 'თვის წინ',
        future: 'თვეში',
        words: { [-1]: 'გასულ თვეს', 0: 'ამ თვეში', 1: 'მომავალ თვეს' },
    },
    year: {
        past: 'წლის წინ',
        pastShort: 'წლის წინ',
        future: 'წელიწადში',
        futureShort: 'წელში',
        words: { [-1]: 'გასულ წელს', 0: 'ამ წელს', 1: 'მომავალ წელს' },
    },
};

/**
 * How long ago or how soon, in the reader's language: `formatRelativeTime(-3, 'hour', locale)`. The caller picks the unit,
 * as with `Intl.RelativeTimeFormat`. Georgian comes from this package's own table everywhere, like `formatDate`'s.
 *
 * Throws a `RangeError` for a unit or a style it has no Georgian for, whatever the locale.
 */
export function formatRelativeTime(
    value: number,
    unit: RelativeTimeUnit,
    locale: string,
    { numeric = 'auto', style = 'long' }: RelativeTimeOptions = {},
): string {
    if (!Object.hasOwn(GEORGIAN_UNITS, unit) || !['long', 'short'].includes(style)) {
        throw new RangeError(`formatRelativeTime cannot write "${unit}" in the "${style}" style`);
    }
    if (!Number.isFinite(value)) throw new RangeError('formatRelativeTime needs a finite number');
    if (!isGeorgian(locale)) return new Intl.RelativeTimeFormat(locale, { numeric, style }).format(value, unit);

    const georgian = GEORGIAN_UNITS[unit];
    const word = numeric === 'auto' ? georgian.words[value] : undefined;
    if (word !== undefined) return word;

    const isPast = value < 0 || Object.is(value, -0);
    const past = style === 'short' ? georgian.pastShort : georgian.past;
    const future = style === 'short' ? (georgian.futureShort ?? georgian.future) : georgian.future;

    return `${georgianNumber(Math.abs(value))} ${isPast ? past : future}`;
}
