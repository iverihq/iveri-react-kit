import { describe, expect, it } from 'vitest';

import { layOutPriorityRow } from './priority-overflow.js';

const row = (available: number, activeIndex = -1): ReturnType<typeof layOutPriorityRow> =>
    layOutPriorityRow({ widths: [100, 100, 100, 100], gap: 10, available, moreWidth: 60, activeIndex });

describe('layOutPriorityRow', () => {
    it('keeps every entry, and no More, while all of them fit', () => {
        expect(row(430)).toEqual({ visible: [0, 1, 2, 3], hidden: [] });
    });

    it('keeps the entries that fit beside More, in their order', () => {
        // 100 + 10 + 100 = 210, then 10 and More's 60: 280 fits 300; a third entry would not.
        expect(row(300)).toEqual({ visible: [0, 1], hidden: [2, 3] });
    });

    it('puts the active entry in place of the last that fits, never under More', () => {
        expect(row(300, 3)).toEqual({ visible: [0, 3], hidden: [1, 2] });
    });

    it('leaves the row alone when the active entry already fits', () => {
        expect(row(300, 1)).toEqual({ visible: [0, 1], hidden: [2, 3] });
    });

    it('keeps the active entry even when it alone barely fits beside More', () => {
        expect(row(120, 2)).toEqual({ visible: [2], hidden: [0, 1, 3] });
    });

    it('puts everything under More when nothing fits and nothing is active', () => {
        expect(row(80)).toEqual({ visible: [], hidden: [0, 1, 2, 3] });
    });
});
