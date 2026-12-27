import { useEffect, useLayoutEffect, useRef } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';

import { beginPage } from './begin-page.js';

interface PageTopProps {
    /**
     * Takes the keyboard to the new page's heading too, when the link that opened it is still there, as in a menu. Use it
     * together with `useKeptFocus`, which does so when the link is gone and follows a heading that is drawn again.
     */
    movesFocus?: boolean;
    /** Every address of the site begins with its language, `/ka/prices`: another language is then the same page. */
    hasLanguageInPath?: boolean;
}

const withoutLanguage = (pathname: string): string => pathname.replace(/^\/[^/]+/u, '').replace(/\/$/u, '');

/**
 * Another page opens at its top. The router leaves the window where it was, so a row opened from far down a list began in
 * the middle of its page, its heading out of sight. It shows only when the next page is tall at once, because its data
 * is known already, so it is easy to miss. Used once, inside the router.
 *
 * Back and Forward keep the reader's place. So does a change after the question mark, such as a filter, and a link to a
 * part of a page (`#part`).
 */
export function PageTop({ movesFocus = false, hasLanguageInPath = false }: Readonly<PageTopProps>): null {
    const { pathname, hash } = useLocation();
    const kind = useNavigationType();
    const page = hasLanguageInPath ? withoutLanguage(pathname) : pathname;
    const isFromStart = kind !== NavigationType.Pop && hash === '';
    const shown = useRef(page);
    const begun = useRef(page);

    useLayoutEffect(() => {
        if (shown.current === page) return;
        shown.current = page;
        if (isFromStart) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, [page, isFromStart]);

    useEffect(() => {
        if (begun.current === page) return undefined;
        begun.current = page;

        return movesFocus && isFromStart ? beginPage() : undefined;
    }, [page, isFromStart, movesFocus]);

    return null;
}
