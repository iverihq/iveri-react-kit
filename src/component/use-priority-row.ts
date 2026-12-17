import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { layOutPriorityRow, type PriorityLayout } from './priority-overflow.js';

interface PriorityRowOptions {
    count: number;
    /** The entry that must stay in the row; -1 for none. */
    activeIndex: number;
    /**
     * Changes whenever an entry's text does, so the row is laid out again: a new language, a new count on a badge. The
     * observers already catch a width that changes after a font arrives.
     */
    signature: string;
}

interface PriorityRow {
    /** The element whose width the row has to fit in. */
    rowRef: RefObject<HTMLDivElement | null>;
    /**
     * An invisible copy of every entry followed by a copy of More, in one line with the row's own gap. It is what is
     * measured, because an entry under More has no width of its own to read.
     */
    measureRef: RefObject<HTMLDivElement | null>;
    layout: PriorityLayout;
}

const same = (a: PriorityLayout, b: PriorityLayout): boolean =>
    a.visible.length === b.visible.length && a.visible.every((index, position) => b.visible[position] === index);

/**
 * Lays a row out as `layOutPriorityRow` says, again whenever the row or an entry changes size. Before the first layout
 * (and on a server) every entry is in the row; the first layout happens before the browser paints, so a row is never
 * seen overflowing.
 */
export function usePriorityRow({ count, activeIndex, signature }: PriorityRowOptions): PriorityRow {
    const rowRef = useRef<HTMLDivElement>(null);
    const measureRef = useRef<HTMLDivElement>(null);
    const [layout, setLayout] = useState<PriorityLayout>(() => ({
        visible: Array.from({ length: count }, (_, index) => index),
        hidden: [],
    }));

    useLayoutEffect(() => {
        const row = rowRef.current;
        const measure = measureRef.current;
        if (row === null || measure === null) return undefined;

        const update = (): void => {
            const copies = Array.from(measure.children) as HTMLElement[];
            const widths = copies.slice(0, count).map((copy) => copy.getBoundingClientRect().width);
            const moreWidth = copies[count]?.getBoundingClientRect().width ?? 0;
            const gap = Number.parseFloat(getComputedStyle(measure).columnGap) || 0;
            const next = layOutPriorityRow({ widths, gap, available: row.clientWidth, moreWidth, activeIndex });

            setLayout((current) => (same(current, next) ? current : next));
        };
        // Absent only outside a browser, where nothing is laid out to overflow.
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);

        observer?.observe(row);
        observer?.observe(measure);
        update();

        return (): void => {
            observer?.disconnect();
        };
    }, [count, activeIndex, signature]);

    return { rowRef, measureRef, layout };
}
