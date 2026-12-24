import { useContext, useEffect, useState } from 'react';

import { useTranslation } from '../i18n/use-translation.js';

import { PageTitleContext } from './page-title.context.js';

/** Taken while drawing, where a parent comes before its child; effects run the other way round. */
let lastOrder = 0;

function nextOrder(): number {
    lastOrder += 1;

    return lastOrder;
}

interface PageHeading {
    /** The key of the page's own heading, or of a general word ("Client") where the heading is somebody's name. */
    headingKey: string;
}

/**
 * Puts the page's heading into the browser's tab for as long as the page is open.
 *
 * It takes a **key and no values, never a text**: a tab's title stays in the browser's history, in its synced tabs and on
 * a shared screen, so a client's name, a phone number or a ticket must not be able to get there. A page headed by a name
 * passes the general word for what it shows.
 *
 * Outside a `PageTitleProvider` it does nothing, so a page can still be tested alone.
 */
export function usePageTitle({ headingKey }: Readonly<PageHeading>): void {
    const { t } = useTranslation();
    const titles = useContext(PageTitleContext);
    const [order] = useState(nextOrder);
    const heading = t(headingKey);

    useEffect(() => titles?.setHeading(order, heading), [titles, order, heading]);
}
