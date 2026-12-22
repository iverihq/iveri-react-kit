/** The parts of a date and a time that a text names, already checked against the tables in `date-shapes.ts`. */
export interface DateParts {
    readonly weekday?: 'long' | 'short' | 'narrow' | undefined;
    readonly day?: 'numeric' | '2-digit' | undefined;
    readonly month?: 'long' | 'short' | 'numeric' | '2-digit' | undefined;
    readonly year?: 'numeric' | '2-digit' | undefined;
    readonly hour?: 'numeric' | '2-digit' | undefined;
    readonly minute?: '2-digit' | undefined;
    readonly second?: '2-digit' | undefined;
    readonly timeZoneName?: 'short' | undefined;
}
