import { act, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PageTop } from './PageTop.js';

const scrollTo = vi.fn();

const open = (): ReturnType<typeof createMemoryRouter> => {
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
});
