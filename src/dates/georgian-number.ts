import type { NumberFormatOptions } from './number-format-options.js';

/**
 * A number as Georgian writes it: a decimal comma, and thousands apart by a no-break space from five digits up (`1234,5`
 * but `12 345,6`). Rounded by `Intl` in one fixed locale, then punctuated here, because Chrome has no Georgian numbers.
 */
export function georgianNumber(value: number, options: NumberFormatOptions = {}): string {
    const text = new Intl.NumberFormat('en-US', options).format(value);
    const [whole = '', fraction = ''] = text.split('.');
    const separator = whole.replace(/\D/gu, '').length > 4 ? '\u00a0' : '';

    return whole.replaceAll(',', separator) + (fraction === '' ? '' : `,${fraction}`);
}
