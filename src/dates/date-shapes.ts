const TEXT_MONTH = ['long', 'short'] as const;
const DIGIT_MONTH = ['numeric', '2-digit'] as const;
const ANY_YEAR = ['numeric', '2-digit'] as const;
const WEEKDAY = ['long', 'short'] as const;

/**
 * Every arrangement of a date's parts that `formatDate` writes. One table on purpose: the option types are derived from
 * it, the runtime check reads it, and a spec walks all of it against CLDR, so the three cannot disagree.
 *
 * What is missing is missing because CLDR has no arrangement of its own for it and glues one together ("2026 5", "დეკ. 2026
 * შაბათი") or punctuates it by accident ("5 დეკემბერი. 2026" after a short weekday). No screen should show those.
 */
export const DATE_SHAPES = [
    { always: { weekday: ['long', 'short', 'narrow'] }, maybe: {} },
    { always: { day: ['numeric', '2-digit'] }, maybe: { weekday: WEEKDAY } },
    { always: { year: ANY_YEAR }, maybe: {} },
    { always: { month: [...TEXT_MONTH, ...DIGIT_MONTH] }, maybe: { year: ANY_YEAR } },
    { always: { day: ['numeric'], month: ['short'] }, maybe: { weekday: WEEKDAY, year: ANY_YEAR } },
    { always: { day: ['numeric'], month: ['long'] }, maybe: { weekday: ['long'], year: ANY_YEAR } },
    { always: { day: ['numeric'], month: ['long'], weekday: ['short'] }, maybe: {} },
    { always: { day: ['2-digit'], month: TEXT_MONTH }, maybe: { year: ANY_YEAR } },
    { always: { day: ['numeric', '2-digit'], month: DIGIT_MONTH }, maybe: { weekday: WEEKDAY, year: ANY_YEAR } },
] as const;

/** Every arrangement of a time's parts. An hour alone is always two digits: CLDR writes `5` as `05` there. */
export const TIME_SHAPES = [
    { always: { hour: ['2-digit'] }, maybe: {} },
    { always: { hour: ['numeric', '2-digit'], minute: ['2-digit'] }, maybe: { second: ['2-digit'] } },
    { always: { hour: ['numeric', '2-digit'], minute: ['2-digit'], timeZoneName: ['short'] }, maybe: {} },
] as const;

export const DATE_STYLES = ['full', 'long', 'medium', 'short'] as const;
export const TIME_STYLES = ['medium', 'short'] as const;
