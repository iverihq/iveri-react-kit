import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { StrictMode, type ReactNode } from 'react';
import { Link, MemoryRouter, Outlet, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';

import { LocaleProvider } from '../i18n/LocaleProvider.js';
import { useTranslation } from '../i18n/use-translation.js';
import { AdminShell } from '../shell/AdminShell.js';
import { ProductShell } from '../shell/ProductShell.js';

import { PageTitleProvider } from './PageTitleProvider.js';
import { usePageTitle } from './use-page-title.js';
import { useTitleCount } from './use-title-count.js';

const CATALOG = {
    generatedAt: '2026-12-24T00:00:00.000Z',
    sourceLocale: 'en',
    versions: {},
    locales: [
        { code: 'en', englishName: 'English', nativeName: 'English' },
        { code: 'ka', englishName: 'Georgian', nativeName: 'ქართული' },
    ],
    messages: {
        en: {
            'auth.product': 'Iveri Clinic',
            'nav.clients': 'Clients',
            'client.heading': 'Client',
            'settings.heading': 'Settings',
            'hours.heading': 'Opening hours',
        },
        ka: {
            'auth.product': 'Iveri კლინიკა',
            'nav.clients': 'კლიენტები',
            'client.heading': 'კლიენტი',
            'settings.heading': 'პარამეტრები',
            'hours.heading': 'სამუშაო საათები',
        },
    },
};

/** What `index.html` says, before anything has run. */
const ORIGINAL = 'As the page arrived';

beforeEach(() => {
    document.title = ORIGINAL;
});

function Client(): React.JSX.Element {
    usePageTitle({ headingKey: 'client.heading' });

    return <h1>Nino Beridze</h1>;
}

function Settings(): React.JSX.Element {
    usePageTitle({ headingKey: 'settings.heading' });

    return <Outlet />;
}

function Hours(): React.JSX.Element {
    usePageTitle({ headingKey: 'hours.heading' });

    return <Link to="/settings">Back to settings</Link>;
}

function Frame({ isProduct }: Readonly<{ isProduct: boolean }>): React.JSX.Element {
    const { t, setLocale } = useTranslation();
    const items = [{ to: '/clients', label: t('nav.clients'), icon: null }];
    const shared = { productName: t('auth.product'), user: { name: 'Levan Kapanadze' }, onSignOut: () => undefined };
    const page = (
        <>
            <button
                type="button"
                onClick={() => {
                    setLocale('ka');
                }}
            >
                In Georgian
            </button>
            <Link to="/clients/7">Open the client</Link>
            <Link to="/clients">Back to clients</Link>
            <Outlet />
        </>
    );

    return isProduct ? (
        <ProductShell items={items} {...shared}>
            {page}
        </ProductShell>
    ) : (
        <AdminShell sections={[{ items }]} {...shared}>
            {page}
        </AdminShell>
    );
}

function Named({ children }: Readonly<{ children: ReactNode }>): React.JSX.Element {
    const { t } = useTranslation();

    return <PageTitleProvider productName={t('auth.product')}>{children}</PageTitleProvider>;
}

function app(path: string, isProduct = false): React.JSX.Element {
    return (
        <StrictMode>
            <LocaleProvider catalog={CATALOG} initialLocale="en">
                <Named>
                    <MemoryRouter initialEntries={[path]}>
                        <Routes>
                            <Route element={<Frame isProduct={isProduct} />}>
                                <Route path="/clients" element={<h1>Clients</h1>} />
                                <Route path="/clients/:id" element={<Client />} />
                                <Route path="/settings" element={<Settings />}>
                                    <Route path="hours" element={<Hours />} />
                                </Route>
                                <Route path="*" element={<p>Somewhere else</p>} />
                            </Route>
                        </Routes>
                    </MemoryRouter>
                </Named>
            </LocaleProvider>
        </StrictMode>
    );
}

describe('the title of the tab', () => {
    it.each([
        ['AdminShell', false],
        ['ProductShell', true],
    ])('is the place in the navigation of %s, with no word from the page', (_, isProduct) => {
        render(app('/clients', isProduct));

        expect(document.title).toBe('Clients · Iveri Clinic');
    });

    it('is the product alone where the navigation does not know the page and the page says nothing', () => {
        render(app('/elsewhere'));

        expect(document.title).toBe('Iveri Clinic');
    });

    it("is the page's general word, never the person its heading names, and is given back on leaving", async () => {
        const user = userEvent.setup();
        render(app('/clients'));

        await user.click(screen.getByRole('link', { name: 'Open the client' }));
        expect(screen.getByRole('heading', { name: 'Nino Beridze' })).toBeTruthy();
        expect(document.title).toBe('Client · Iveri Clinic');

        await user.click(screen.getByRole('link', { name: 'Back to clients' }));
        expect(document.title).toBe('Clients · Iveri Clinic');
    });

    it("follows the reader's language while the page stays open", async () => {
        const user = userEvent.setup();
        render(app('/clients/7'));

        await user.click(screen.getByRole('button', { name: 'In Georgian' }));

        expect(document.title).toBe('კლიენტი · Iveri კლინიკა');
    });

    it('is the inner of two pages, on opening it, in another language and until it is left', async () => {
        const user = userEvent.setup();
        render(app('/settings/hours'));
        expect(document.title).toBe('Opening hours · Iveri Clinic');

        await user.click(screen.getByRole('button', { name: 'In Georgian' }));
        expect(document.title).toBe('სამუშაო საათები · Iveri კლინიკა');

        await user.click(screen.getByRole('link', { name: 'Back to settings' }));
        expect(document.title).toBe('პარამეტრები · Iveri კლინიკა');
    });

    it('is what the document arrived with once the app is gone', () => {
        const { unmount } = render(app('/clients/7'));

        unmount();

        expect(document.title).toBe(ORIGINAL);
    });

    it('is left alone by the frame, the page and the count in an app that has not asked for it', () => {
        function Alone(): React.JSX.Element {
            useTitleCount(2);

            return <Client />;
        }

        render(
            <LocaleProvider catalog={CATALOG} initialLocale="en">
                <MemoryRouter initialEntries={['/clients']}>
                    <Routes>
                        <Route element={<Frame isProduct={false} />}>
                            <Route path="/clients" element={<Alone />} />
                        </Route>
                    </Routes>
                </MemoryRouter>
            </LocaleProvider>,
        );

        expect(document.title).toBe(ORIGINAL);
    });
});

describe('the count in front of the title', () => {
    function Waiting({ count, hasMore }: Readonly<{ count: number; hasMore?: boolean }>): React.JSX.Element {
        useTitleCount(count, hasMore);

        return <Client />;
    }

    const counted = (count: number, hasMore?: boolean): React.JSX.Element => (
        <LocaleProvider catalog={CATALOG} initialLocale="en">
            <Named>
                <Waiting count={count} hasMore={hasMore} />
            </Named>
        </LocaleProvider>
    );

    it('comes, changes and goes without touching the name of the page', () => {
        const { rerender } = render(counted(0));
        expect(document.title).toBe('Client · Iveri Clinic');

        act(() => {
            rerender(counted(3));
        });
        expect(document.title).toBe('(3) Client · Iveri Clinic');

        act(() => {
            rerender(counted(20, true));
        });
        expect(document.title).toBe('(20+) Client · Iveri Clinic');

        act(() => {
            rerender(counted(0));
        });
        expect(document.title).toBe('Client · Iveri Clinic');
    });
});
