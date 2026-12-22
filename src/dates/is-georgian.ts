/** Whether a locale tag is Georgian, with or without a region: `ka`, `ka-GE`. */
export function isGeorgian(locale: string): boolean {
    return /^ka(-|$)/iu.test(locale);
}
