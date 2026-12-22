/** How many decimals a number keeps; `Intl` decides where one is left out. */
export interface FractionDigitOptions {
    minimumFractionDigits?: number | undefined;
    maximumFractionDigits?: number | undefined;
}

export interface NumberFormatOptions extends FractionDigitOptions {
    /** `percent` takes a share: `0.25` reads `25%`. */
    style?: 'decimal' | 'percent' | undefined;
}
