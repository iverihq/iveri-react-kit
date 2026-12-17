import { describe, expect, it } from 'vitest';

import { chooseTableLayout, cssLength, LAYOUT_HYSTERESIS } from './table-layout.js';

const base = { full: 800, compact: 500, stackBelow: null, current: 'table' } as const;

describe('chooseTableLayout', () => {
    it('is a table while the whole table fits', () => {
        expect(chooseTableLayout({ ...base, available: 800 })).toBe('table');
    });

    it('hides the low-priority columns before it turns to cards', () => {
        expect(chooseTableLayout({ ...base, available: 600 })).toBe('compact');
    });

    it('turns to cards when even that does not fit', () => {
        expect(chooseTableLayout({ ...base, available: 499 })).toBe('cards');
    });

    it('goes straight to cards when no column is low priority', () => {
        expect(chooseTableLayout({ ...base, compact: null, available: 600 })).toBe('cards');
    });

    it('is cards below the width a page asks for, even where the table would fit', () => {
        expect(chooseTableLayout({ ...base, stackBelow: 900, available: 850 })).toBe('cards');
    });

    it('needs some room to spare before it goes back to a fuller shape', () => {
        expect(chooseTableLayout({ ...base, current: 'cards', available: 500 })).toBe('cards');
        expect(chooseTableLayout({ ...base, current: 'cards', available: 500 + LAYOUT_HYSTERESIS })).toBe('compact');
        expect(chooseTableLayout({ ...base, current: 'compact', available: 800 })).toBe('compact');
        expect(chooseTableLayout({ ...base, current: 'compact', available: 800 + LAYOUT_HYSTERESIS })).toBe('table');
    });
});

describe('cssLength', () => {
    it('reads rem against the root font size, and px and numbers as pixels', () => {
        expect(cssLength('40rem', 16)).toBe(640);
        expect(cssLength('600px', 16)).toBe(600);
        expect(cssLength(512, 16)).toBe(512);
    });
});
