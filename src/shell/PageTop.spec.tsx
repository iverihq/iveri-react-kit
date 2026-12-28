import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { createMemoryRouter, Link, Outlet, RouterProvider, useParams } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PageTop } from './PageTop.js';

const scrollTo = vi.fn();

type Router = ReturnType<typeof createMemoryRouter>;

const open = (): Router => {
    const router = createMemoryRouter([{ path: '*', element: <PageTop /> }], { initialEntries: ['/companies'] });
    render(<RouterProvider router={router} />);

    return router;
};

describe('PageTop', () => {
    beforeEach(() => {
        vi.stubGlobal('scrollTo', scrollTo);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        scrollTo.mockReset();
    });

    it('opens another page at its top, at once', async () => {
        const router = open();
        expect(scrollTo).not.toHaveBeenCalled();

        await act(() => router.navigate('/companies/1'));
        expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, left: 0, behavior: 'instant' });
    });

    it('leaves the reader’s place alone after Back and Forward', async () => {
        const router = open();
        await act(() => router.navigate('/companies/1'));
        scrollTo.mockReset();

        await act(() => router.navigate(-1));
        await act(() => router.navigate(1));
        expect(router.state.location.pathname).toBe('/companies/1');
        expect(scrollTo).not.toHaveBeenCalled();
    });

    it('leaves it alone for a filter, and for a link to a part of a page', async () => {
        const router = open();
        await act(() => router.navigate('/companies?status=active'));
        await act(() => router.navigate('/help#licences'));
        expect(scrollTo).not.toHaveBeenCalled();
    });

    it('takes another language for the same page where addresses begin with it', async () => {
        const router = createMemoryRouter([{ path: '*', element: <PageTop hasLanguageInPath /> }], {
            initialEntries: ['/ka/prices'],
        });
        render(<RouterProvider router={router} />);

        await act(() => router.navigate('/ru/prices/'));
        expect(scrollTo).not.toHaveBeenCalled();

        await act(() => router.navigate('/ru'));
        expect(scrollTo).toHaveBeenCalledOnce();
    });
});

/** A page whose heading comes with its answer. */
function Late(): React.JSX.Element {
    const [isLoaded, setIsLoaded] = useState(false);

    return (
        <>
            {isLoaded && <h1>Late</h1>}
            <button type="button" onClick={() => setIsLoaded(true)}>
                Answer
            </button>
        </>
    );
}

/** On a phone the open conversation takes the place of the list, heading and all. */
function Chats(): React.JSX.Element {
    const { who } = useParams();

    return (
        <>
            <div data-hidden={who === undefined ? undefined : ''}>
                <h1>Chats</h1>
                <Link to="/chats/nino">Nino</Link>
            </div>
            {who !== undefined && <p>Hello</p>}
        </>
    );
}

const openSite = (movesFocus: boolean): Router => {
    const router = createMemoryRouter(
        [
            {
                element: (
                    <>
                        <PageTop movesFocus={movesFocus} />
                        <Link to="/prices">Prices</Link>
                        <input aria-label="Search" />
                        <main>
                            <Outlet />
                        </main>
                    </>
                ),
                children: [
                    { path: '/', element: <h1>Home</h1> },
                    { path: '/prices', element: <h1>Prices</h1> },
                    { path: '/late', element: <Late /> },
                    { path: '/chats/:who?', element: <Chats /> },
                    { path: '/form', element: <input aria-label="Name" autoFocus /> },
                ],
            },
        ],
        { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);

    return router;
};

describe('PageTop with movesFocus', () => {
    beforeEach(() => {
        vi.stubGlobal('scrollTo', scrollTo);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        Reflect.deleteProperty(Element.prototype, 'checkVisibility');
    });

    const heading = (name: string): HTMLElement => screen.getByRole('heading', { name });

    it('leaves the focus on the link unless it is asked to move it', async () => {
        const router = openSite(false);
        screen.getByRole('link').focus();
        await act(() => router.navigate('/prices'));
        expect(document.activeElement).toBe(screen.getByRole('link'));
    });

    it('begins another page at its heading, and leaves the focus alone after Back', async () => {
        const router = openSite(true);
        screen.getByRole('link').focus();
        await act(() => router.navigate('/prices'));
        expect(document.activeElement).toBe(heading('Prices'));

        screen.getByRole('link').focus();
        await act(() => router.navigate(-1));
        expect(heading('Home').isConnected).toBe(true);
        expect(document.activeElement).toBe(screen.getByRole('link'));
    });

    it('waits at the page for its heading, unless the reader has gone on', async () => {
        const router = openSite(true);
        await act(() => router.navigate('/late'));
        expect(document.activeElement).toBe(screen.getByRole('main'));
        await act(() => Promise.resolve(screen.getByRole('button').click()));
        expect(document.activeElement).toBe(heading('Late'));

        await act(() => router.navigate('/prices'));
        await act(() => router.navigate('/late'));
        screen.getByRole('button').focus();
        await act(() => Promise.resolve(screen.getByRole('button').click()));
        expect(document.activeElement).toBe(screen.getByRole('button'));
    });

    it('leaves it on a field: one that the page has chosen, or one that is typed in', async () => {
        const router = openSite(true);
        await act(() => router.navigate('/form'));
        expect(document.activeElement).toBe(screen.getByLabelText('Name'));

        screen.getByLabelText('Search').focus();
        await act(() => router.navigate('/prices'));
        expect(document.activeElement).toBe(screen.getByLabelText('Search'));
    });

    it('begins at the page when the pressed row is hidden with its heading, and stays on a row that is not', async () => {
        const router = openSite(true);
        await act(() => router.navigate('/chats'));
        screen.getByRole('link', { name: 'Nino' }).focus();
        await act(() => router.navigate('/chats/nino'));
        expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Nino' }));

        await act(() => router.navigate('/chats'));
        // jsdom draws nothing, so it is told what a phone hides.
        Element.prototype.checkVisibility = function (this: Element): boolean {
            return this.closest('[data-hidden]') === null;
        };
        screen.getByRole('link', { name: 'Nino' }).focus();
        await act(() => router.navigate('/chats/nino'));
        expect(document.activeElement).toBe(screen.getByRole('main'));
    });
});
