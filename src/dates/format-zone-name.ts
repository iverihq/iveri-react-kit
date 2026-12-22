import { isGeorgian } from './is-georgian.js';
import { zoneOffset } from './zone-offset.js';

/**
 * A time zone as a reader names it, for "times are in …": `Georgia Standard Time`.
 *
 * In Georgian only Georgia's own zone has its name and every other says its offset (`GMT+1`). CLDR names some four hundred
 * more, which is a lot of table for a line few people see, and an offset is true where an English name would be a fault.
 */
export function formatZoneName(timeZone: string, locale: string, at: Date | string | number = Date.now()): string {
    const moment = new Date(at);

    if (isGeorgian(locale)) {
        return timeZone === 'Asia/Tbilisi' ? 'საქართველოს სტანდარტული დრო' : zoneOffset(moment, timeZone);
    }

    return (
        new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'longGeneric' })
            .formatToParts(moment)
            .find(({ type }) => type === 'timeZoneName')?.value ?? timeZone
    );
}
