import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { lazy, Suspense } from 'react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocaleProvider } from '../i18n/index.js';

import { PageErrorBoundary, type PageErrorHandler } from './PageErrorBoundary.js';

const CATALOG = {
    generatedAt: '2026-12-24T00:00:00.000Z',
    sourceLocale: 'en',
    versions: {},
    locales: [{ code: 'en', englishName: 'English', nativeName: 'English' }],
    messages: { en: {} },
};

const FAULT = new Error('Cannot read properties of undefined');

function Broken(): React.JSX.Element {
    throw FAULT;
}

/** Breaks for one filter only, as a list does whose address holds a value it does not know. */
function List(): React.JSX.Element {
    if (useLocation().search !== '') throw FAULT;
    return <p>The list</p>;
}

const Gone = lazy(() => Promise.reject(new Error('Failed to fetch dynamically imported module')));

function show(path: string, props: { homePath?: string; onError?: PageErrorHandler } = {}): void {
    render(
        <LocaleProvider catalog={CATALOG} storageKey="page-error-spec">
            <MemoryRouter initialEntries={[path]}>
                <nav>
                    <Link to="/works">Another page</Link>
                    <Link to="/broken">Broken page</Link>
                    <Link to="/list">Whole list</Link>
                </nav>
                <PageErrorBoundary {...props}>
                    <Suspense fallback={<p>Loading</p>}>
                        <Routes>
                            <Route path="/" element={<p>The first page</p>} />
                            <Route path="/works" element={<p>The page</p>} />
                            <Route path="/list" element={<List />} />
                            <Route path="/broken" element={<Broken />} />
                            <Route path="/gone" element={<Gone />} />
                        </Routes>
                    </Suspense>
                </PageErrorBoundary>
            </MemoryRouter>
        </LocaleProvider>,
    );
}

describe('PageErrorBoundary', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('shows the page while nothing is wrong', () => {
        show('/works');

        expect(screen.getByText('The page')).toBeTruthy();
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('keeps the menu and says that the page could not be shown, without the technical message', () => {
        show('/broken');

        expect(screen.getByRole('link', { name: 'Another page' })).toBeTruthy();
        expect(screen.getByRole('alert').textContent).toContain('shell.page-error.title');
        expect(screen.getByRole('alert').textContent).toContain('shell.page-error.body');
        expect(document.body.textContent).not.toContain(FAULT.message);
    });

    it('says the same of a page whose script cannot be loaded', async () => {
        show('/gone');

        expect((await screen.findByRole('alert')).textContent).toContain('shell.page-error.title');
    });

    it('recovers when another page is opened, and catches the next fault too', () => {
        show('/broken');

        fireEvent.click(screen.getByRole('link', { name: 'Another page' }));
        expect(screen.getByText('The page')).toBeTruthy();
        expect(screen.queryByRole('alert')).toBeNull();

        fireEvent.click(screen.getByRole('link', { name: 'Broken page' }));
        expect(screen.getByRole('alert')).toBeTruthy();
    });

    it('recovers when the same page is opened without the filter that broke it', () => {
        show('/list?status=unknown');
        expect(screen.getByRole('alert')).toBeTruthy();

        fireEvent.click(screen.getByRole('link', { name: 'Whole list' }));

        expect(screen.getByText('The list')).toBeTruthy();
    });

    it('goes to the first page the app names', () => {
        show('/broken', { homePath: '/works' });

        fireEvent.click(screen.getByRole('link', { name: 'shell.page-error.home' }));

        expect(screen.getByText('The page')).toBeTruthy();
    });

    it('offers no way to the first page when that is the page that failed', () => {
        show('/broken', { homePath: '/broken' });

        expect(screen.queryByRole('link', { name: 'shell.page-error.home' })).toBeNull();
        expect(screen.getByRole('button', { name: 'shell.page-error.retry' })).toBeTruthy();
    });

    it('reloads the window to try again', () => {
        const reload = vi.fn();
        vi.stubGlobal('location', { ...window.location, reload });
        show('/broken');

        fireEvent.click(screen.getByRole('button', { name: 'shell.page-error.retry' }));

        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('reports each fault once, with the component it came from', async () => {
        const onError = vi.fn<PageErrorHandler>();
        show('/works', { onError });

        fireEvent.click(screen.getByRole('link', { name: 'Broken page' }));

        await waitFor(() => {
            expect(onError).toHaveBeenCalledTimes(1);
        });
        expect(onError.mock.calls[0]?.[0]).toBe(FAULT);
        expect(onError.mock.calls[0]?.[1]).toContain('Broken');
    });
});
