import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeLayout, textWidth } from '../component/layout.spec-support.js';
import { LocaleProvider } from '../i18n/LocaleProvider.js';

import { fakeMatchMedia } from './match-media.spec-support.js';
import { ProductShell } from './ProductShell.js';
import type { ShellNavItem } from './shell-navigation.js';

const CATALOG = {
    generatedAt: '2026-11-10T00:00:00.000Z',
    sourceLocale: 'en',
    versions: {},
    locales: [{ code: 'en', englishName: 'English', nativeName: 'English' }],
    messages: { en: {} },
};

const renderShell = (
    brand?: React.ReactNode,
    items: ShellNavItem[] = [{ to: '/inbox', label: 'Inbox', icon: null, badge: 3 }],
    path = '/',
): void => {
    render(
        <LocaleProvider catalog={CATALOG} storageKey="product-shell-spec">
            <MemoryRouter initialEntries={[path]}>
                <ProductShell
                    productName="Thing"
                    brand={brand}
                    items={items}
                    user={{ name: 'Nino' }}
                    onSignOut={() => undefined}
                >
                    <p>Content</p>
                </ProductShell>
            </MemoryRouter>
        </LocaleProvider>,
    );
};

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('ProductShell', () => {
    it('shows the Iveri mark and the name by default', () => {
        renderShell();

        expect(screen.getByText('Thing')).toBeTruthy();
    });

    it('draws a product’s own mark instead when it has one', () => {
        renderShell(<span>Own mark</span>);

        expect(screen.getByText('Own mark')).toBeTruthy();
        expect(screen.queryByText('Thing')).toBeNull();
    });

    it('shows a count on a destination, in the bar and in the tabs', () => {
        renderShell();

        const links = screen.getAllByRole('link', { name: /Inbox/u });

        expect(links).toHaveLength(2);

        for (const link of links) {
            expect(within(link).getByText('3')).toBeTruthy();
        }
    });

    const six: ShellNavItem[] = ['home', 'hours', 'leave', 'growth', 'team', 'people'].map((name) => ({
        to: `/${name}`,
        label: name,
        icon: null,
    }));

    const phoneBar = (): HTMLElement => {
        const bars = screen.getAllByRole('navigation');

        return bars[bars.length - 1];
    };

    it('keeps every destination in the phone bar while five fit', () => {
        renderShell(undefined, six.slice(0, 5));

        expect(within(phoneBar()).getAllByRole('link')).toHaveLength(5);
        expect(within(phoneBar()).queryByRole('button', { name: 'shell.more' })).toBeNull();
    });

    it('gathers the rest under More once there are more than five', () => {
        renderShell(undefined, six);

        const bar = phoneBar();

        expect(
            within(bar)
                .getAllByRole('link')
                .map((link) => link.textContent),
        ).toEqual(['home', 'hours', 'leave', 'growth']);

        const more = within(bar).getByRole('button', { name: 'shell.more' });

        expect(more.getAttribute('aria-expanded')).toBe('false');
        fireEvent.click(more);
        expect(more.getAttribute('aria-expanded')).toBe('true');
        expect(within(bar).getByRole('link', { name: 'team' })).toBeTruthy();
        expect(within(bar).getByRole('link', { name: 'people' })).toBeTruthy();
    });

    it('closes More on Escape and on a tap outside it', () => {
        renderShell(undefined, six);

        const more = within(phoneBar()).getByRole('button', { name: 'shell.more' });

        fireEvent.click(more);
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(more.getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(more);
        fireEvent.pointerDown(document.body);
        expect(more.getAttribute('aria-expanded')).toBe('false');
    });

    it('closes More once the window grows past a phone', () => {
        const media = fakeMatchMedia(false);
        renderShell(undefined, six);

        const more = within(phoneBar()).getByRole('button', { name: 'shell.more' });

        fireEvent.click(more);
        act(() => media.resize(true));
        act(() => media.resize(false));
        expect(more.getAttribute('aria-expanded')).toBe('false');
    });

    it('closes More once a place in it is opened', () => {
        renderShell(undefined, six);

        const bar = phoneBar();
        const more = within(bar).getByRole('button', { name: 'shell.more' });

        fireEvent.click(more);
        fireEvent.click(within(bar).getByRole('link', { name: 'people' }));
        expect(more.getAttribute('aria-expanded')).toBe('false');
    });

    it('marks More as where you are when the page is one it holds', () => {
        renderShell(undefined, six, '/people');

        expect(within(phoneBar()).getByRole('button', { name: 'shell.more' }).className).toContain('text-accent');
    });

    describe('the phone bar’s More, from the keyboard', () => {
        const openWith = async (
            key: string,
        ): Promise<{ more: HTMLElement; user: ReturnType<typeof userEvent.setup> }> => {
            const user = userEvent.setup();
            renderShell(undefined, six);
            const more = within(phoneBar()).getByRole('button', { name: 'shell.more' });

            more.focus();
            await user.keyboard(key);

            return { more, user };
        };

        it('is a dialog named More that the button says it opens', async () => {
            const { more } = await openWith('{Enter}');
            const sheet = within(phoneBar()).getByRole('dialog', { name: 'shell.more' });

            expect(more.getAttribute('aria-haspopup')).toBe('dialog');
            expect(more.getAttribute('aria-controls')).toBe(sheet.id);
            expect(sheet.getAttribute('aria-modal')).toBe('true');
        });

        it.each(['{Enter}', ' '])('opens on %s with focus on the first place in it', async (key) => {
            await openWith(key);

            expect(document.activeElement?.textContent).toBe('team');
        });

        it('opens at the last place on Up, and the arrows, Home and End move', async () => {
            const { user } = await openWith('{ArrowUp}');

            expect(document.activeElement?.textContent).toBe('people');
            await user.keyboard('{ArrowDown}');
            expect(document.activeElement?.textContent).toBe('team');
            await user.keyboard('{ArrowUp}');
            expect(document.activeElement?.textContent).toBe('people');
            await user.keyboard('{Home}');
            expect(document.activeElement?.textContent).toBe('team');
            await user.keyboard('{End}');
            expect(document.activeElement?.textContent).toBe('people');
        });

        it('keeps Tab and Shift+Tab inside it while it is open', async () => {
            const { more, user } = await openWith('{Enter}');

            await user.tab();
            expect(document.activeElement?.textContent).toBe('people');
            await user.tab();
            expect(document.activeElement?.textContent).toBe('team');
            await user.tab({ shift: true });
            expect(document.activeElement?.textContent).toBe('people');
            expect(more.getAttribute('aria-expanded')).toBe('true');
        });

        it('closes on Escape and gives focus back to More', async () => {
            const { more, user } = await openWith('{Enter}');

            await user.keyboard('{Escape}');
            expect(more.getAttribute('aria-expanded')).toBe('false');
            expect(document.activeElement).toBe(more);
        });

        it('opens the place chosen with Enter and closes', async () => {
            const { more, user } = await openWith('{Enter}');

            await user.keyboard('{ArrowDown}{Enter}');
            expect(more.getAttribute('aria-expanded')).toBe('false');
            expect(more.className).toContain('text-accent');
        });

        it('draws its focus ring inside each place, where the sheet’s rounded edge cannot clip it', async () => {
            await openWith('{Enter}');

            expect(document.activeElement?.className).toContain('focus-visible:ring-inset');
        });

        it('moves focus into it on a tap as well', async () => {
            const user = userEvent.setup();
            renderShell(undefined, six);

            await user.click(within(phoneBar()).getByRole('button', { name: 'shell.more' }));
            expect(document.activeElement?.textContent).toBe('team');
        });
    });

    describe('the laptop bar', () => {
        const laptopBar = (): HTMLElement => screen.getAllByRole('navigation')[0];

        /** A bar the given number of pixels wide; each destination ten pixels a character, `shell.more` 100. */
        const layOutBar = (width: number): void => {
            fakeLayout({ widthOf: textWidth, clientWidthOf: () => width });
        };

        it('keeps every destination while they fit, with no More', () => {
            layOutBar(1000);
            renderShell(undefined, six);

            expect(within(laptopBar()).getAllByRole('link')).toHaveLength(6);
            expect(within(laptopBar()).queryByRole('button', { name: 'shell.more' })).toBeNull();
        });

        it('puts the destinations that do not fit under More, in their order, and never scrolls', () => {
            // home, hours, leave fit (40 + 50 + 50) beside More's 100 in 250; growth does not.
            layOutBar(250);
            renderShell(undefined, six);

            const bar = laptopBar();

            expect(bar.className).not.toContain('overflow-x-auto');
            expect(
                within(bar)
                    .getAllByRole('link')
                    .map((link) => link.textContent),
            ).toEqual(['home', 'hours', 'leave']);

            const more = within(bar).getByRole('button', { name: 'shell.more' });

            expect(more.getAttribute('aria-expanded')).toBe('false');
            fireEvent.keyDown(more, { key: 'ArrowDown' });
            expect(more.getAttribute('aria-expanded')).toBe('true');
            expect(document.activeElement?.textContent).toBe('growth');
            expect(
                within(bar)
                    .getAllByRole('link')
                    .slice(3)
                    .map((link) => link.textContent),
            ).toEqual(['growth', 'team', 'people']);

            fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
            expect(document.activeElement?.textContent).toBe('team');
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            expect(more.getAttribute('aria-expanded')).toBe('false');
            expect(document.activeElement).toBe(more);
        });

        it('keeps the page a person is on in the bar, in place of the last one that fits', () => {
            layOutBar(250);
            renderShell(undefined, six, '/people');

            expect(
                within(laptopBar())
                    .getAllByRole('link')
                    .map((link) => link.textContent),
            ).toEqual(['home', 'hours', 'people']);
        });

        it('marks More when something under it has a count', () => {
            layOutBar(250);
            renderShell(undefined, [...six.slice(0, 5), { to: '/inbox', label: 'inbox', icon: null, badge: 4 }]);

            const more = within(laptopBar()).getByRole('button', { name: 'shell.more' });

            expect(more.querySelector('.bg-accent.rounded-full')).not.toBeNull();
        });
    });
});
