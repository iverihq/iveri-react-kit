import { createContext } from 'react';

import type { PageTitles } from './page-titles.js';

/** `null` where an app has not wrapped itself in `PageTitleProvider`: the title is then left alone. */
export const PageTitleContext = createContext<PageTitles | null>(null);
