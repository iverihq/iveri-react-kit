const formats = new Map<string, Intl.DateTimeFormat>();

function zonePart(at: Date, timeZone: string | undefined, timeZoneName: 'short' | 'shortOffset'): string {
    const key = `${timeZone ?? ''} ${timeZoneName}`;
    const format = formats.get(key) ?? new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName });
    if (timeZone !== undefined) formats.set(key, format);

    return format.formatToParts(at).find(({ type }) => type === 'timeZoneName')?.value ?? '';
}

/** A zone as its distance from Greenwich at that moment, `GMT+4`, which is also how Georgian abbreviates every zone. */
export function zoneOffset(at: Date, timeZone: string | undefined): string {
    return zonePart(at, timeZone, 'short') === 'UTC' ? 'UTC' : zonePart(at, timeZone, 'shortOffset');
}
