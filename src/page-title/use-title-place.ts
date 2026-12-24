import { useContext, useEffect } from 'react';

import { PageTitleContext } from './page-title.context.js';

/** For the two frames only: what the navigation calls the open page, or nothing where it is not in the navigation. */
export function useTitlePlace(label: string | undefined): void {
    const titles = useContext(PageTitleContext);

    useEffect(() => (titles === null || label === undefined ? undefined : titles.setPlace(label)), [titles, label]);
}
