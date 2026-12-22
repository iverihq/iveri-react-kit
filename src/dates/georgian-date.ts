import type { CalendarFields } from './calendar-fields.js';
import type { DateParts } from './date-parts.js';
import { GEORGIAN_MONTHS, GEORGIAN_WEEKDAYS } from './georgian-names.js';

const pad = (value: number): string => String(value).padStart(2, '0');

function georgianDay({ weekday, day, month, year }: DateParts, fields: CalendarFields): string {
    const dayText = day === undefined ? '' : day === '2-digit' ? pad(fields.day) : String(fields.day);
    const yearText = year === undefined ? '' : year === '2-digit' ? pad(fields.year % 100) : String(fields.year);
    const weekdayText = weekday === undefined ? '' : (GEORGIAN_WEEKDAYS[weekday][fields.weekday] ?? '');

    // "5 შაბ": without a month the day comes first.
    if (month === undefined && yearText === '') return [dayText, weekdayText].filter(Boolean).join(' ');

    let date: string;
    if (month === 'long' || month === 'short') {
        const name = GEORGIAN_MONTHS[month][fields.month - 1] ?? '';
        // Before a year a short month takes its full stop and a long one a comma; alone neither has one.
        const mark = yearText === '' ? '' : month === 'short' ? '.' : ',';
        date = [dayText, `${name}${mark}`, yearText].filter(Boolean).join(' ');
    } else {
        const monthText = month === undefined ? '' : month === '2-digit' ? pad(fields.month) : String(fields.month);
        date = [dayText, monthText, yearText].filter(Boolean).join('.');
    }

    return [weekdayText, date].filter(Boolean).join(', ');
}

function georgianTime(parts: DateParts, fields: CalendarFields): string {
    const { hour, minute, second } = parts;
    if (hour === undefined) return '';

    // "შაბ, 04:00", "04:00 GMT+4": after a weekday alone, and before a zone, CLDR writes two digits whichever were asked for.
    const isAlwaysPadded = (parts.weekday !== undefined && parts.day === undefined) || parts.timeZoneName !== undefined;

    return [
        hour === '2-digit' || isAlwaysPadded ? pad(fields.hour) : String(fields.hour),
        ...(minute === undefined ? [] : [pad(fields.minute)]),
        ...(second === undefined ? [] : [pad(fields.second)]),
    ].join(':');
}

/** The parts asked for, in Georgian, arranged and punctuated as CLDR does. */
export function georgianDate(parts: DateParts, fields: CalendarFields): string {
    return [georgianDay(parts, fields), georgianTime(parts, fields)].filter(Boolean).join(', ');
}
