import { georgianNumber } from './georgian-number.js';
import { isGeorgian } from './is-georgian.js';
import type { FractionDigitOptions } from './number-format-options.js';

/** As CLDR 48 writes them. Georgian does not change the word with the number: one hour and five hours are both `სთ`. */
const GEORGIAN_UNITS = {
    byte: { short: 'ბაიტი', long: 'ბაიტი' },
    kilobyte: { short: 'კბაიტი', long: 'კილობაიტი' },
    megabyte: { short: 'მეგაბაიტი', long: 'მეგაბაიტი' },
    gigabyte: { short: 'გიგაბაიტი', long: 'გიგაბაიტი' },
    terabyte: { short: 'ტბაიტი', long: 'ტერაბაიტი' },
    millisecond: { short: 'მწმ', long: 'მილიწამი' },
    second: { short: 'წმ', long: 'წამი' },
    minute: { short: 'წთ', long: 'წუთი' },
    hour: { short: 'სთ', long: 'საათი' },
    day: { short: 'დღე', long: 'დღე' },
    meter: { short: 'მ', long: 'მეტრი' },
    kilometer: { short: 'კმ', long: 'კილომეტრი' },
    kilogram: { short: 'კგ', long: 'კილოგრამი' },
} as const;

export type MeasureUnit = keyof typeof GEORGIAN_UNITS;

export interface UnitFormatOptions extends FractionDigitOptions {
    /** `short`, the default, is `5 სთ`; `long` is `5 საათი`. */
    unitDisplay?: 'short' | 'long' | undefined;
}

/**
 * A number with its unit in the reader's language: `formatUnit(1.5, 'kilometer', locale)`. Georgian in every browser.
 *
 * Throws a `RangeError` for a unit or a display it has no Georgian for, whatever the locale.
 */
export function formatUnit(
    value: number,
    unit: MeasureUnit,
    locale: string,
    { unitDisplay = 'short', minimumFractionDigits, maximumFractionDigits }: UnitFormatOptions = {},
): string {
    if (!Object.hasOwn(GEORGIAN_UNITS, unit) || !['short', 'long'].includes(unitDisplay)) {
        throw new RangeError(`formatUnit cannot write "${unit}" in the "${unitDisplay}" display`);
    }

    const digits = { minimumFractionDigits, maximumFractionDigits };

    return isGeorgian(locale)
        ? `${georgianNumber(value, digits)} ${GEORGIAN_UNITS[unit][unitDisplay]}`
        : new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay, ...digits }).format(value);
}
