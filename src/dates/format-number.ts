import { georgianNumber } from './georgian-number.js';
import { isGeorgian } from './is-georgian.js';
import type { NumberFormatOptions } from './number-format-options.js';

/**
 * A number or a percentage in the reader's language, Georgian in every browser. Money is `formatMoney`, a measure is
 * `formatUnit`. Throws a `RangeError` for another style, whatever the locale.
 */
export function formatNumber(
    value: number,
    locale: string,
    { style = 'decimal', minimumFractionDigits, maximumFractionDigits }: NumberFormatOptions = {},
): string {
    if (!['decimal', 'percent'].includes(style)) throw new RangeError(`formatNumber cannot write the "${style}" style`);

    const options = { style, minimumFractionDigits, maximumFractionDigits };

    return isGeorgian(locale) ? georgianNumber(value, options) : new Intl.NumberFormat(locale, options).format(value);
}
