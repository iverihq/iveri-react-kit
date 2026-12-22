/**
 * Georgian calendar words as CLDR 48 writes them. Chrome ships none of them: asked for `ka`, its `Intl` answers in
 * American English. Copied here rather than translated in the localization service, because a calendar is not a
 * product's wording and has to be there before a catalogue loads.
 */
export const GEORGIAN_MONTHS = {
    long: [
        'იანვარი',
        'თებერვალი',
        'მარტი',
        'აპრილი',
        'მაისი',
        'ივნისი',
        'ივლისი',
        'აგვისტო',
        'სექტემბერი',
        'ოქტომბერი',
        'ნოემბერი',
        'დეკემბერი',
    ],
    short: ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'],
} as const;

/** Sunday first, as `Date.prototype.getUTCDay` counts. */
export const GEORGIAN_WEEKDAYS = {
    long: ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი'],
    short: ['კვი', 'ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ'],
    narrow: ['კ', 'ო', 'ს', 'ო', 'ხ', 'პ', 'შ'],
} as const;
