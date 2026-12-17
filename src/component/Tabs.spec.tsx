import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LocaleProvider } from '../i18n/LocaleProvider.js';

import { fakeLayout, textWidth } from './layout.spec-support.js';
import { Tabs } from './Tabs.js';

/** Labels ten characters long, so each tab is a hundred pixels wide under `fakeLayout`. */
const TABS = ['goals_____', 'reviews___', 'one-to-one', 'learning__'].map((value) => ({ value, label: value }));

/** A row of the given width, each tab a hundred wide and More forty (`More` and its chevron). */
function layOut(rowWidth: number): void {
    fakeLayout({ widthOf: textWidth, clientWidthOf: () => rowWidth });
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('Tabs', () => {
    it('marks the selected tab and reports a choice', () => {
        let chosen = '';

        render(<Tabs label="Growth" tabs={TABS} value="goals_____" onChange={(next) => (chosen = next)} />);
        fireEvent.click(screen.getByRole('tab', { name: 'reviews___' }));

        expect(screen.getByRole('tab', { name: 'goals_____' }).getAttribute('aria-selected')).toBe('true');
        expect(chosen).toBe('reviews___');
    });

    it('keeps every tab in the row, and offers no More, while they fit', () => {
        layOut(1000);
        render(<Tabs label="Growth" tabs={TABS} value="goals_____" onChange={() => undefined} />);

        expect(screen.getAllByRole('tab')).toHaveLength(4);
        expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
    });

    it('puts the tabs that do not fit under More, and never scrolls', () => {
        layOut(200);
        render(<Tabs label="Growth" tabs={TABS} value="goals_____" onChange={() => undefined} />);

        expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['goals_____']);
        expect(screen.getByRole('tablist').className).not.toContain('overflow-x-auto');

        fireEvent.click(screen.getByRole('button', { name: 'More' }));

        expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
            'reviews___',
            'one-to-one',
            'learning__',
        ]);
    });

    it('keeps the selected tab in the row in place of the last one that fits', () => {
        layOut(200);
        render(<Tabs label="Growth" tabs={TABS} value="learning__" onChange={() => undefined} />);

        expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['learning__']);
        expect(screen.getByRole('tab', { name: 'learning__' }).getAttribute('aria-selected')).toBe('true');
    });

    it('opens More from the keyboard at its first entry, and gives focus back on Escape', () => {
        layOut(200);
        render(<Tabs label="Growth" tabs={TABS} value="goals_____" onChange={() => undefined} />);
        const more = screen.getByRole('button', { name: 'More' });

        expect(more.getAttribute('aria-haspopup')).toBe('menu');
        expect(more.getAttribute('aria-expanded')).toBe('false');

        more.focus();
        fireEvent.keyDown(more, { key: 'ArrowDown' });

        expect(more.getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement?.textContent).toBe('reviews___');

        fireEvent.keyDown(document.activeElement!, { key: 'End' });
        expect(document.activeElement?.textContent).toBe('learning__');

        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        expect(screen.queryByRole('menu')).toBeNull();
        expect(document.activeElement).toBe(more);
    });

    it('reports a tab chosen under More, which then takes a place in the row', () => {
        layOut(200);
        const onChange = vi.fn();
        const { rerender } = render(<Tabs label="Growth" tabs={TABS} value="goals_____" onChange={onChange} />);

        fireEvent.click(screen.getByRole('button', { name: 'More' }));
        fireEvent.click(screen.getByRole('menuitem', { name: 'one-to-one' }));
        expect(onChange).toHaveBeenCalledWith('one-to-one');
        expect(screen.queryByRole('menu')).toBeNull();

        rerender(<Tabs label="Growth" tabs={TABS} value="one-to-one" onChange={onChange} />);
        expect(screen.getByRole('tab', { name: 'one-to-one' }).getAttribute('aria-selected')).toBe('true');
    });

    it('moves between the tabs and More with the arrow keys, Home and End', () => {
        layOut(1000);
        render(<Tabs label="Growth" tabs={TABS} value="reviews___" onChange={() => undefined} />);
        const tabs = screen.getAllByRole('tab');

        // One stop for the row: Tab reaches the selected tab only.
        expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, 0, -1, -1]);

        act(() => tabs[1]?.focus());
        fireEvent.keyDown(tabs[1], { key: 'ArrowRight' });
        expect(document.activeElement).toBe(tabs[2]);
        fireEvent.keyDown(tabs[2], { key: 'End' });
        expect(document.activeElement).toBe(tabs[3]);
        fireEvent.keyDown(tabs[3], { key: 'ArrowRight' });
        expect(document.activeElement).toBe(tabs[0]);
        fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(tabs[3]);
    });

    it('reaches More with the arrow keys from the last tab in the row', () => {
        layOut(350);
        render(<Tabs label="Growth" tabs={TABS} value="goals_____" onChange={() => undefined} />);
        const inRow = screen.getAllByRole('tab');
        const last = inRow.at(-1)!;

        act(() => last.focus());
        fireEvent.keyDown(last, { key: 'ArrowRight' });

        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'More' }));
    });

    it('says More in the page’s language under a LocaleProvider, and in the one a page passes', () => {
        layOut(200);
        const catalog = {
            generatedAt: '2026-12-17T00:00:00.000Z',
            sourceLocale: 'ka',
            versions: {},
            locales: [{ code: 'ka', englishName: 'Georgian', nativeName: 'ქართული' }],
            messages: { ka: { 'shell.more': 'მეტი' } },
        };
        const { unmount } = render(
            <LocaleProvider catalog={catalog}>
                <Tabs label="Growth" tabs={TABS} value="goals_____" onChange={() => undefined} />
            </LocaleProvider>,
        );

        expect(screen.getByRole('button', { name: 'მეტი' })).toBeTruthy();
        unmount();

        render(<Tabs label="Growth" tabs={TABS} value="goals_____" onChange={() => undefined} moreLabel="Ещё" />);
        expect(screen.getByRole('button', { name: 'Ещё' })).toBeTruthy();
    });
});
