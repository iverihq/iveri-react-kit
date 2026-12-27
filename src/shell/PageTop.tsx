import { useLayoutEffect, useRef } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';

/**
 * Another page opens at its top. The router leaves the window where it was, so a row opened from far down a list began in
 * the middle of its page, its heading out of sight. It shows only when the next page is tall at once, because its data
 * is known already, so it is easy to miss. Used once, inside the router.
 *
 * Back and Forward keep the reader's place. So does a change after the question mark, such as a filter, and a link to a
 * part of a page (`#part`).
 */
export function PageTop(): null {
    const { pathname, hash } = useLocation();
    const kind = useNavigationType();
    const shown = useRef(pathname);

    useLayoutEffect(() => {
        if (shown.current === pathname) return;
        shown.current = pathname;
        if (kind !== NavigationType.Pop && hash === '') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, [pathname, hash, kind]);

    return null;
}
