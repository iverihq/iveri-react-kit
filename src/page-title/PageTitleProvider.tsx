import { useEffect, useState, type ReactNode } from 'react';

import { PageTitleContext } from './page-title.context.js';
import { createPageTitles } from './page-titles.js';

interface PageTitleProviderProps {
    /** The product's name in the reader's language, `t('auth.product')`. Never the company's, never a person's. */
    productName: string;
    children: ReactNode;
}

/**
 * Names the browser's tab after the page that is open: "Companies · Iveri console". Inside `LocaleProvider`, around the
 * router. Alone it is enough for every page in the navigation of `AdminShell` or `ProductShell`; a page that is not
 * there, or needs a closer name, says so with `usePageTitle`.
 *
 * One title for the whole app, so an app that wraps itself takes out its own `document.title = …`.
 */
export function PageTitleProvider({ productName, children }: Readonly<PageTitleProviderProps>): React.JSX.Element {
    const [titles] = useState(createPageTitles);

    useEffect(() => titles.open(productName), [titles, productName]);

    return <PageTitleContext.Provider value={titles}>{children}</PageTitleContext.Provider>;
}
