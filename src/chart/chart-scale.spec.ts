import { describe, expect, it } from 'vitest';

import { axisTop, labelledIndexes, niceMax } from './chart-scale.js';

describe('niceMax', () => {
    it.each([
        [0, 1],
        [1, 1],
        [3, 5],
        [17, 20],
        [2317, 2500],
        [9500, 10000],
    ])('rounds %d up to %d', (value, expected) => {
        expect(niceMax(value)).toBe(expected);
    });

    it('survives a fractional maximum without float dust', () => {
        expect(niceMax(0.3)).toBe(0.5);
    });
});

describe('axisTop', () => {
    it.each([
        [[], 2],
        [[0, 1], 2],
        [[3], 4],
        [[5, 2], 6],
        [[7], 10],
        [[23], 30],
        [[2317], 2500],
        [[9999], 10000],
    ])('ends an axis of the whole values %j on %d, whose half is whole', (values, expected) => {
        expect(axisTop(values)).toBe(expected);
        expect(Number.isInteger(axisTop(values) / 2)).toBe(true);
    });

    it('keeps the clean end of values that are not whole', () => {
        expect(axisTop([4.3, 0.5])).toBe(5);
        expect(axisTop([0.3])).toBe(0.5);
    });
});

describe('labelledIndexes', () => {
    it('labels everything when there is room', () => {
        expect([...labelledIndexes(4, 8)].sort()).toEqual([0, 1, 2, 3]);
    });

    it('thins the labels out while always keeping the last', () => {
        const indexes = labelledIndexes(30, 8);

        expect(indexes.has(29)).toBe(true);
        expect(indexes.size).toBeLessThanOrEqual(8);
    });
});
