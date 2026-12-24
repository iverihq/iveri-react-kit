import { useContext, useEffect } from 'react';

import { PageTitleContext } from './page-title.context.js';

/**
 * How many wait, in front of the title: "(3) Inbox · Unibox". For somebody who has another tab in front. Nothing at 0;
 * `hasMore` says there are more than were counted: "(20+)". One place in an app calls it.
 */
export function useTitleCount(count: number, hasMore = false): void {
    const titles = useContext(PageTitleContext);
    const text = count > 0 ? `${String(count)}${hasMore ? '+' : ''}` : null;

    useEffect(() => (text === null ? undefined : titles?.setCount(text)), [titles, text]);
}
