/** Which entries of a row stay in it and which go under More, by their index in the row. */
export interface PriorityLayout {
    visible: number[];
    hidden: number[];
}

interface PriorityInput {
    /** Each entry's width as drawn in the row. */
    widths: readonly number[];
    /** The space between two entries, and between the last entry and More. */
    gap: number;
    /** The width the row has. */
    available: number;
    /** More's own width, which only counts once something has to go under it. */
    moreWidth: number;
    /** The entry for the page or the section being shown, which never goes under More. -1 for none. */
    activeIndex: number;
}

const range = (count: number): number[] => Array.from({ length: count }, (_, index) => index);

/**
 * The "priority+" row: entries keep their order and stay in the row while they fit, and the rest go under More at its
 * end. The active entry is never hidden: when it would be, it takes the place of the last entries that fit, so where a
 * person is always shows. Nothing here scrolls.
 */
export function layOutPriorityRow({ widths, gap, available, moreWidth, activeIndex }: PriorityInput): PriorityLayout {
    const count = widths.length;
    const everything = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, count - 1);

    if (everything <= available) return { visible: range(count), hidden: [] };

    const budget = available - moreWidth - gap;
    const kept: number[] = [];
    let used = 0;

    for (let index = 0; index < count; index += 1) {
        const next = used + (kept.length > 0 ? gap : 0) + (widths[index] ?? 0);
        if (next > budget) break;
        kept.push(index);
        used = next;
    }

    if (activeIndex >= 0 && activeIndex < count && !kept.includes(activeIndex)) {
        const activeWidth = widths[activeIndex] ?? 0;
        const widthOf = (indexes: number[]): number =>
            indexes.reduce((sum, index) => sum + (widths[index] ?? 0), 0) + gap * Math.max(0, indexes.length - 1);

        // The entries just before More give way, last first, until the active one fits beside the rest.
        while (kept.length > 0 && widthOf(kept) + gap + activeWidth > budget) kept.pop();
        kept.push(activeIndex);
        kept.sort((a, b) => a - b);
    }

    return { visible: kept, hidden: range(count).filter((index) => !kept.includes(index)) };
}
