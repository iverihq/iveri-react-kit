/** An instant's calendar fields in one time zone. The weekday counts from Sunday, the month from 1. */
export interface CalendarFields {
    readonly weekday: number;
    readonly day: number;
    readonly month: number;
    readonly year: number;
    readonly hour: number;
    readonly minute: number;
    readonly second: number;
}

const formats = new Map<string | undefined, Intl.DateTimeFormat>();

/** Asked of `Intl` in one fixed locale every runtime has: the zone rules are its own, and only digits are read back. */
export function calendarFields(at: Date, timeZone: string | undefined): CalendarFields {
    let format = formats.get(timeZone);

    if (format === undefined) {
        format = new Intl.DateTimeFormat('en-US', {
            timeZone,
            hourCycle: 'h23',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
        });
        // Without a zone the format keeps the one it was built in, and a reader can travel with the page open.
        if (timeZone !== undefined) formats.set(timeZone, format);
    }

    const read = Object.fromEntries(format.formatToParts(at).map(({ type, value }) => [type, Number(value)]));
    const { day = 0, month = 0, year = 0, hour = 0, minute = 0, second = 0 } = read;

    return { weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(), day, month, year, hour, minute, second };
}
