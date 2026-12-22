import { calendarFields } from './calendar-fields.js';
import type { DateFormatOptions } from './date-format-options.js';
import type { DateParts } from './date-parts.js';
import { DATE_SHAPES, DATE_STYLES, TIME_SHAPES, TIME_STYLES } from './date-shapes.js';
import { georgianDate } from './georgian-date.js';
import { isGeorgian } from './is-georgian.js';
import { zoneOffset } from './zone-offset.js';

type Allowed = Readonly<Record<string, readonly string[] | undefined>>;
type Entry = readonly [name: string, value: unknown];

const DATE_NAMES = ['weekday', 'day', 'month', 'year'];
const TIME_NAMES = ['hour', 'minute', 'second', 'timeZoneName'];
const COMMON_NAMES = ['timeZone', 'hourCycle'];

const DATE_STYLE_PARTS: Record<(typeof DATE_STYLES)[number], DateParts> = {
    full: { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' },
    long: { day: 'numeric', month: 'long', year: 'numeric' },
    medium: { day: 'numeric', month: 'short', year: 'numeric' },
    short: { day: '2-digit', month: '2-digit', year: '2-digit' },
};
const TIME_STYLE_PARTS: Record<(typeof TIME_STYLES)[number], DateParts> = {
    medium: { hour: '2-digit', minute: '2-digit', second: '2-digit' },
    short: { hour: '2-digit', minute: '2-digit' },
};

function fits(entries: readonly Entry[], shapes: readonly { always: Allowed; maybe: Allowed }[]): boolean {
    return shapes.some(({ always, maybe }) => {
        const allowed: Allowed = { ...always, ...maybe };

        return (
            Object.keys(always).every((name) => entries.some(([given]) => given === name)) &&
            entries.every(([name, value]) => allowed[name]?.includes(String(value)) ?? false)
        );
    });
}

/** The types refuse the same options; this is for a caller that got round them, so it trusts none of them. */
function isSupported(options: object): boolean {
    const entries = Object.entries<unknown>({ ...options }).filter(([, value]) => value !== undefined);
    const own = entries.filter(([name]) => !COMMON_NAMES.includes(name));
    const date = own.filter(([name]) => DATE_NAMES.includes(name));
    const time = own.filter(([name]) => TIME_NAMES.includes(name));
    const styles = own.filter(([name]) => name === 'dateStyle' || name === 'timeStyle');

    if (own.length === 0 || own.length !== date.length + time.length + styles.length) return false;
    if (entries.some(([name, value]) => name === 'hourCycle' && value !== 'h23')) return false;
    if (styles.length > 0) {
        const allowed: Allowed = { dateStyle: DATE_STYLES, timeStyle: TIME_STYLES };

        return (
            styles.length === own.length &&
            styles.every(([name, value]) => allowed[name]?.includes(String(value)) ?? false)
        );
    }

    return (date.length === 0 || fits(date, DATE_SHAPES)) && (time.length === 0 || fits(time, TIME_SHAPES));
}

const formats = new Map<string, Intl.DateTimeFormat>();

/** A list draws every row again on each poll, so a formatter is built once. One with no zone follows the reader's. */
function intlFormat(locale: string, options: DateFormatOptions): Intl.DateTimeFormat {
    if (options.timeZone === undefined) return new Intl.DateTimeFormat(locale, options);

    const key = `${locale} ${JSON.stringify(options)}`;
    const format = formats.get(key) ?? new Intl.DateTimeFormat(locale, options);
    formats.set(key, format);

    return format;
}

/**
 * A date, a time or both in the reader's language. Takes the options of `Intl.DateTimeFormat`, so a call swaps in place.
 *
 * Georgian is always written from this package's own table, also where the runtime has Georgian data. Chrome has none and
 * answers in English; Node has it, so a page built by one and opened in the other would otherwise hold two texts.
 *
 * Throws a `RangeError` for an invalid date, and for options it has no Georgian for, whatever the locale.
 */
export function formatDate(value: Date | string | number, locale: string, options: DateFormatOptions): string {
    if (!isSupported(options)) {
        throw new RangeError(`formatDate cannot write ${JSON.stringify(options)}; see DATE_SHAPES and TIME_SHAPES`);
    }

    const at = new Date(value);

    if (!isGeorgian(locale)) return intlFormat(locale, options).format(at);

    const { dateStyle, timeStyle, timeZone } = options;
    const parts: DateParts =
        dateStyle === undefined && timeStyle === undefined
            ? options
            : {
                  ...(dateStyle === undefined ? {} : DATE_STYLE_PARTS[dateStyle]),
                  ...(timeStyle === undefined ? {} : TIME_STYLE_PARTS[timeStyle]),
              };

    const text = georgianDate(parts, calendarFields(at, timeZone));

    return parts.timeZoneName === undefined ? text : `${text} ${zoneOffset(at, timeZone)}`;
}
