import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { LocaleProvider } from '../i18n/LocaleProvider.js';

import { AdminShell } from './AdminShell.js';
import { fakeMatchMedia } from './match-media.spec-support.js';

const CATALOG = {
    generatedAt: '2026-11-10T00:00:00.000Z',
    sourceLocale: 'en',
    versions: {},
    locales: [{ code: 'en', englishName: 'English', nativeName: 'English' }],
    messages: { en: {} },
};

beforeAll(() => {
    // jsdom lays nothing out, so it has no scrolling to offer.
    Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

function renderShell(path = '/orders'): void {
    render(
        <LocaleProvider catalog={CATALOG} storageKey="shell-spec">
            <MemoryRouter initialEntries={[path]}>
                <AdminShell
                    productName="Commerce"
                    user={{ name: 'Nino Beridze', detail: 'demo' }}
                    onSignOut={() => undefined}
                    commands={[{ to: '/products/new', label: 'New product' }]}
                    sections={[
                        {
                            label: 'Sales',
                            items: [
                                { to: '/orders', label: 'Orders', icon: null, badge: 3 },
                                { to: '/customers', label: 'Customers', icon: null },
                            ],
                        },
                    ]}
                >
                    <p>Page body</p>
                </AdminShell>
            </MemoryRouter>
        </LocaleProvider>,
    );
}

describe('AdminShell', () => {
    it('renders the page and says where it is', () => {
        renderShell();

        expect(screen.getByText('Page body')).toBeTruthy();
        expect(screen.getAllByText('Orders').length).toBeGreaterThan(1);
        expect(screen.getByText('3')).toBeTruthy();
    });

    it('wraps a long label rather than cutting it off with an ellipsis', () => {
        // jsdom measures nothing, so this pins the rule rather than the pixels: a Georgian word cut short is a
        // different word, and the sidebar, the header and the account button are where long names land.
        renderShell();
        fireEvent.click(screen.getByRole('button', { name: /shell\.account/u }));

        expect(document.querySelector('.truncate')).toBeNull();
        expect(document.querySelector('[class*="text-ellipsis"]')).toBeNull();
        expect(screen.getAllByTitle('Nino Beridze').length).toBeGreaterThan(0);
        expect(screen.getByTitle('Commerce')).toBeTruthy();
    });

    it("hides the page's name in the top bar, rather than break a word, while its longest word does not fit", () => {
        const sizes = { scroll: 120, client: 96 };
        const scrollWidth = vi
            .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
            .mockImplementation(() => sizes.scroll);
        const clientWidth = vi
            .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
            .mockImplementation(() => sizes.client);
        const resizes: (() => void)[] = [];

        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(callback: () => void) {
                    resizes.push(callback);
                }

                observe = vi.fn();

                disconnect = vi.fn();
            },
        );

        try {
            renderShell();

            const title = document.querySelector('header [title="Orders"]');
            expect(title?.className).toContain('[overflow-wrap:normal]');
            expect(title?.className).toContain('invisible');
            expect(title?.getAttribute('aria-hidden')).toBe('true');

            // The bar widens (a phone turned on its side), and the name comes back.
            sizes.client = 160;
            act(() => {
                for (const resize of resizes) resize();
            });
            expect(title?.className).not.toContain('invisible');
            expect(title?.hasAttribute('aria-hidden')).toBe(false);
        } finally {
            scrollWidth.mockRestore();
            clientWidth.mockRestore();
            vi.unstubAllGlobals();
        }
    });

    it('drops the section before the page name when both do not fit', () => {
        // The section ("Sales") has lost its room; the page's name still fits.
        const tight = (element: HTMLElement): boolean => element.getAttribute('title') === 'Sales';
        const scrollWidth = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return tight(this) ? 90 : 60;
        });
        const clientWidth = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return tight(this) ? 20 : 60;
        });

        try {
            renderShell();

            const section = document.querySelector('header [title="Sales"]');
            const page = document.querySelector('header [title="Orders"]');
            expect(section?.className).toContain('invisible');
            expect(section?.className).toContain('shrink-[100]');
            expect(section?.nextElementSibling?.getAttribute('class')).not.toContain('sm:block');
            expect(page?.className).not.toContain('invisible');
        } finally {
            scrollWidth.mockRestore();
            clientWidth.mockRestore();
        }
    });

    it('opens the search box with the keyboard and narrows it to what is typed', () => {
        renderShell();

        fireEvent.keyDown(window, { key: 'k', metaKey: true });
        fireEvent.change(screen.getByRole('combobox', { name: 'shell.search' }), { target: { value: 'new' } });

        const search = screen.getByRole('combobox', { name: 'shell.search' });
        const found = screen.getByRole('option', { name: /New product/u });
        expect(found.getAttribute('aria-selected')).toBe('true');
        expect(search.getAttribute('aria-activedescendant')).toBe(found.id);
        expect(screen.queryByRole('option', { name: /Customers/u })).toBeNull();
    });

    it('gives focus back to what opened the search box, and keeps Tab inside it', () => {
        renderShell();
        const opener = screen.getByRole('button', { name: /shell\.search/u });
        opener.focus();
        fireEvent.click(opener);
        const search = screen.getByRole('combobox', { name: 'shell.search' });

        expect(document.activeElement).toBe(search);
        expect(fireEvent.keyDown(search, { key: 'Tab' })).toBe(false);

        fireEvent.keyDown(search, { key: 'Escape' });
        expect(document.activeElement).toBe(opener);
    });

    it('closes the account menu on Escape or when focus leaves it, and gives focus back on Escape', async () => {
        renderShell();
        const user = userEvent.setup();
        const account = screen.getByRole('button', { name: /shell\.account/u });
        await user.click(account);
        await user.tab();
        await user.keyboard('{Escape}');

        expect(account.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(account);

        await user.click(account);
        await user.tab({ shift: true });
        expect(account.getAttribute('aria-expanded')).toBe('false');
    });

    it('offers no skip link while the catalogue has no words for it', () => {
        renderShell();

        expect(screen.queryByText('shell.skip-to-content')).toBeNull();
    });

    it('gives the sidebar a transition only while somebody folds it', () => {
        vi.useFakeTimers();
        try {
            renderShell();
            expect(sidebar().className).not.toContain('transition-');

            fireEvent.click(screen.getByRole('button', { pressed: false }));
            expect(sidebar().className).toContain('transition-[width]');

            act(() => {
                vi.advanceTimersByTime(1000);
            });
            expect(sidebar().className).not.toContain('transition-');
        } finally {
            vi.useRealTimers();
        }
    });

    it('closes the search box on Escape', () => {
        renderShell();

        fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
        fireEvent.keyDown(screen.getByRole('combobox', { name: 'shell.search' }), { key: 'Escape' });

        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('closes the phone drawer on Escape and hands focus back to the menu button', () => {
        fakeMatchMedia(false);
        renderShell();
        const menu = screen.getByRole('button', { name: 'shell.menu' });

        fireEvent.click(menu);
        expect(menu.getAttribute('aria-expanded')).toBe('true');

        fireEvent.keyDown(document.body, { key: 'Escape' });

        expect(menu.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(menu);
    });

    it('forgets the phone drawer once the window grows past a phone', () => {
        const media = fakeMatchMedia(false);
        renderShell();
        const menu = screen.getByRole('button', { name: 'shell.menu' });
        fireEvent.click(menu);
        expect(screen.getByRole('button', { name: 'shell.close' })).toBeTruthy();

        act(() => media.resize(true));
        expect(menu.getAttribute('aria-expanded')).toBe('false');
        // No overlay left over the page, and the sidebar is the laptop's again: in place, readable, not a dialog.
        expect(screen.queryByRole('button', { name: 'shell.close' })).toBeNull();
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(sidebar().hasAttribute('inert')).toBe(false);
        expect(screen.getByRole('link', { name: /Customers/u })).toBeTruthy();

        // Back to a phone, the drawer does not come back by itself.
        act(() => media.resize(false));
        expect(menu.getAttribute('aria-expanded')).toBe('false');
        expect(sidebar().hasAttribute('inert')).toBe(true);
    });

    describe('the phone drawer by keyboard', () => {
        it('keeps its links out of reach while it is closed', () => {
            fakeMatchMedia(false);
            renderShell();

            expect(sidebar().hasAttribute('inert')).toBe(true);
            expect(sidebar().getAttribute('aria-hidden')).toBe('true');
            expect(screen.queryByRole('link', { name: /Customers/u })).toBeNull();
            // The first stop for Tab is the menu button, not a link drawn off screen.
            expect(tabOrder()[0]).toBe(screen.getByRole('button', { name: 'shell.menu' }));
        });

        it('leaves the laptop sidebar alone', () => {
            fakeMatchMedia(true);
            renderShell();

            expect(sidebar().hasAttribute('inert')).toBe(false);
            expect(sidebar().hasAttribute('aria-hidden')).toBe(false);
            expect(screen.getByRole('link', { name: /Customers/u })).toBeTruthy();
            expect(screen.queryByRole('dialog')).toBeNull();
        });

        it('takes focus into the drawer when it opens, as a dialog', async () => {
            fakeMatchMedia(false);
            renderShell();
            const user = userEvent.setup();

            await user.click(screen.getByRole('button', { name: 'shell.menu' }));

            const drawer = screen.getByRole('dialog', { name: 'shell.menu' });
            expect(drawer.contains(document.activeElement)).toBe(true);
            expect(document.activeElement).toBe(entries(drawer)[0]);
        });

        it('opens from the keyboard with focus inside', async () => {
            fakeMatchMedia(false);
            renderShell();
            const user = userEvent.setup();

            screen.getByRole('button', { name: 'shell.menu' }).focus();
            await user.keyboard('{Enter}');

            expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
        });

        it('keeps Tab and Shift+Tab inside the drawer', async () => {
            fakeMatchMedia(false);
            renderShell();
            const user = userEvent.setup();
            await user.click(screen.getByRole('button', { name: 'shell.menu' }));
            const all = entries(screen.getByRole('dialog'));
            const first = all[0];
            const last = all.at(-1);

            last?.focus();
            await user.tab();
            expect(document.activeElement).toBe(first);

            await user.tab({ shift: true });
            expect(document.activeElement).toBe(last);
        });

        it('gives focus back to the menu button when the overlay closes it', async () => {
            fakeMatchMedia(false);
            renderShell();
            const user = userEvent.setup();
            const menu = screen.getByRole('button', { name: 'shell.menu' });
            await user.click(menu);

            await user.click(screen.getByRole('button', { name: 'shell.close' }));

            expect(menu.getAttribute('aria-expanded')).toBe('false');
            expect(document.activeElement).toBe(menu);
            expect(sidebar().hasAttribute('inert')).toBe(true);
        });

        it('closes when a place is chosen from it', async () => {
            fakeMatchMedia(false);
            renderShell();
            const user = userEvent.setup();
            await user.click(screen.getByRole('button', { name: 'shell.menu' }));

            await user.click(within(screen.getByRole('dialog')).getByRole('link', { name: /Customers/u }));

            expect(screen.queryByRole('dialog')).toBeNull();
            expect(screen.getByRole('button', { name: 'shell.menu' }).getAttribute('aria-expanded')).toBe('false');
        });
    });
});

/** The sidebar, found whatever role it has at the moment; while it is hidden it has none a query would match. */
function sidebar(): HTMLElement {
    const element = document.querySelector<HTMLElement>('[role="complementary"], [role="dialog"]');

    if (element === null) throw new Error('No sidebar');

    return element;
}

/**
 * What Tab can reach, in order. jsdom and user-event do not know `inert`, which a browser honours by taking the whole
 * subtree out of the tab order, so it is applied here.
 */
function tabOrder(): HTMLElement[] {
    return entries(document.body).filter((element) => element.closest('[inert]') === null);
}

function entries(drawer: HTMLElement): HTMLElement[] {
    return Array.from(drawer.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'));
}
