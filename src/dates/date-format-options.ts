import type { DATE_SHAPES, DATE_STYLES, TIME_SHAPES, TIME_STYLES } from './date-shapes.js';

type PartName = 'weekday' | 'day' | 'month' | 'year' | 'hour' | 'minute' | 'second' | 'timeZoneName';
type DateName = 'weekday' | 'day' | 'month' | 'year';
type TimeName = 'hour' | 'minute' | 'second' | 'timeZoneName';

interface Shape {
    readonly always: Readonly<Partial<Record<PartName, readonly string[]>>>;
    readonly maybe: Readonly<Partial<Record<PartName, readonly string[]>>>;
}

type Values<T> = T extends readonly (infer Value)[] ? Value : never;

/** One row of a table as options: its parts, and every other part of the same half ruled out. */
type OptionsOf<TShape, TName extends PartName> = TShape extends Shape
    ? { [Name in keyof TShape['always']]: Values<TShape['always'][Name]> } & {
          [Name in keyof TShape['maybe']]?: Values<TShape['maybe'][Name]> | undefined;
      } & Partial<Record<Exclude<TName, keyof TShape['always'] | keyof TShape['maybe']>, undefined>>
    : never;

type DateParts = OptionsOf<(typeof DATE_SHAPES)[number], DateName>;
type TimeParts = OptionsOf<(typeof TIME_SHAPES)[number], TimeName>;
type NoDate = Partial<Record<DateName, undefined>>;
type NoTime = Partial<Record<TimeName, undefined>>;
type NoStyle = { dateStyle?: undefined; timeStyle?: undefined };

type DateStyle = (typeof DATE_STYLES)[number];
type TimeStyle = (typeof TIME_STYLES)[number];

interface CommonOptions {
    /** An IANA zone; without one, the reader's own. A calendar day (`2027-01-08`) is formatted in `'UTC'`. */
    timeZone?: string | undefined;
    /** A 24-hour clock in English too. Georgian and Russian are always written with one. */
    hourCycle?: 'h23' | undefined;
}

/**
 * What `formatDate` can write: the options of `Intl.DateTimeFormat` this package has a Georgian answer for. Any other is
 * a type error, and a `RangeError` in every language where the types were bypassed, so an English test finds it too.
 */
export type DateFormatOptions = CommonOptions &
    (
        | (NoDate & NoTime & { dateStyle: DateStyle; timeStyle?: TimeStyle | undefined })
        | (NoDate & NoTime & { dateStyle?: undefined; timeStyle: TimeStyle })
        | (NoStyle & DateParts & (NoTime | TimeParts))
        | (NoStyle & NoDate & TimeParts)
    );
