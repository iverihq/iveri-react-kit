interface FractionDigits {
    readonly minimumFractionDigits?: number;
    readonly maximumFractionDigits?: number;
}

/**
 * A number as Georgian writes it: a decimal comma, and thousands apart by a no-break space from five digits up (`1234,5`
 * but `12 345,6`). Rounded by `Intl` in one fixed locale, then punctuated here, because Chrome has no Georgian numbers.
 */
export function georgianNumber(value: number, digits: FractionDigits = {}): string {
    const text = new Intl.NumberFormat('en-US', digits).format(value);
    const [whole = '', fraction = ''] = text.split('.');
    const separator = whole.replace(/\D/gu, '').length > 4 ? '\u00a0' : '';

    return whole.replaceAll(',', separator) + (fraction === '' ? '' : `,${fraction}`);
}
