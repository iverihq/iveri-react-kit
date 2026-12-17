/** The shapes a `Table` takes, fullest first. */
export type TableLayout = 'table' | 'compact' | 'cards';

interface LayoutInput {
    /** The width the table's container gives it. */
    available: number;
    /** The narrowest the whole table can be, its text wrapped between words. */
    full: number;
    /** The narrowest it can be without its low-priority columns; `null` when it has none. */
    compact: number | null;
    /** Below this container width the table is always cards; `null` for no such width. */
    stackBelow: number | null;
    /** The shape on screen now. */
    current: TableLayout;
}

/**
 * How much more room a fuller shape needs than it measures before the table goes back to it. Without it, a table at the
 * edge of fitting can flip between shapes forever: cards are taller, a scrollbar appears, the container narrows by its
 * width, and the table no longer fits.
 */
export const LAYOUT_HYSTERESIS = 16;

const RANK: Readonly<Record<TableLayout, number>> = { table: 0, compact: 1, cards: 2 };

/**
 * The fullest shape that fits: the whole table, then the table without its low-priority columns, then cards. Never a
 * shape wider than the container, so nothing scrolls sideways.
 */
export function chooseTableLayout({ available, full, compact, stackBelow, current }: LayoutInput): TableLayout {
    if (stackBelow !== null && available < stackBelow) return 'cards';

    const fits = (shape: TableLayout, needed: number): boolean =>
        needed + (RANK[shape] < RANK[current] ? LAYOUT_HYSTERESIS : 0) <= available;

    if (fits('table', full)) return 'table';
    if (compact !== null && fits('compact', compact)) return 'compact';

    return 'cards';
}

/** A width written as a CSS length (`40rem`, `640px`) or a number of pixels, in pixels. */
export function cssLength(value: number | string, rootFontSize: number): number {
    if (typeof value === 'number') return value;

    const amount = Number.parseFloat(value);

    return value.trim().endsWith('rem') ? amount * rootFontSize : amount;
}
