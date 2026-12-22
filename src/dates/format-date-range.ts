import { calendarFields, type CalendarFields } from './calendar-fields.js';
import { GEORGIAN_MONTHS } from './georgian-names.js';
import { isGeorgian } from './is-georgian.js';

/** The two arrangements a range is written in: with its year (`dateStyle: 'medium'`), or a day and a short month. */
export type DateRangeOptions = { timeZone?: string | undefined } & (
    | { dateStyle: 'medium'; day?: undefined; month?: undefined }
    | { dateStyle?: undefined; day: 'numeric'; month: 'short' }
);

const month = (fields: CalendarFields): string => GEORGIAN_MONTHS.short[fields.month - 1] ?? '';
const pad = (value: number): string => String(value).padStart(2, '0');

/** As CLDR 48 arranges them, the zero before a day in the ranges that name two months and a year included. */
function georgianRange(start: CalendarFields, end: CalendarFields, hasYear: boolean): string {
    // Across a year both say theirs, also where the caller asked for none: "31 დეკ – 2 იან" would leave it to be guessed.
    if (start.year !== end.year) {
        return `${pad(start.day)} ${month(start)}. ${start.year} – ${end.day} ${month(end)}. ${end.year}`;
    }

    if (start.month !== end.month) {
        return hasYear
            ? `${pad(start.day)} ${month(start)}. – ${pad(end.day)} ${month(end)}. ${end.year}`
            : `${start.day} ${month(start)} – ${end.day} ${month(end)}`;
    }

    if (start.day !== end.day) return `${start.day}–${end.day} ${month(start)}${hasYear ? `, ${start.year}` : ''}`;

    return hasYear ? `${start.day} ${month(start)}. ${start.year}` : `${start.day} ${month(start)}`;
}

function isSupported(options: object): boolean {
    const { dateStyle, day, month: monthStyle, timeZone: _timeZone, ...others } = options as Record<string, unknown>;

    return (
        Object.values(others).every((value) => value === undefined) &&
        (dateStyle === undefined
            ? day === 'numeric' && monthStyle === 'short'
            : dateStyle === 'medium' && day === undefined && monthStyle === undefined)
    );
}

/**
 * From one day to another in the reader's language, saying what the two share once: `1–2 იან, 2027`. One day reads as that
 * day. Calendar days (`2027-01-01`) are formatted in `'UTC'`. Georgian in every browser, like `formatDate`.
 *
 * Throws a `RangeError` for an invalid date, and for other options, whatever the locale.
 */
export function formatDateRange(
    start: Date | string | number,
    end: Date | string | number,
    locale: string,
    options: DateRangeOptions,
): string {
    if (!isSupported(options)) throw new RangeError(`formatDateRange cannot write ${JSON.stringify(options)}`);

    const from = new Date(start);
    const to = new Date(end);

    if (!isGeorgian(locale)) return new Intl.DateTimeFormat(locale, options).formatRange(from, to);

    return georgianRange(
        calendarFields(from, options.timeZone),
        calendarFields(to, options.timeZone),
        options.dateStyle !== undefined,
    );
}
