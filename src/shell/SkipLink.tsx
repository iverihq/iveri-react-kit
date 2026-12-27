import type { ReactNode } from 'react';

import { cn } from '../common/index.js';
import { useTranslation } from '../i18n/use-translation.js';

const MAIN_ID = 'iveri-main';
const LABEL_KEY = 'shell.skip-to-content';

/**
 * The first stop of the Tab key, drawn only while it holds focus: it jumps past the menu, which is a dozen stops on every
 * page. Both shells have it; a site with a header of its own draws it first and its page in {@link MainContent}. An app
 * whose catalogue has no text for it yet draws none, rather than its key.
 *
 * It moves focus itself instead of following `#iveri-main`, which would put that in the address and tell the router.
 */
export function SkipLink(): React.JSX.Element | null {
    const { t } = useTranslation();
    const label = t(LABEL_KEY);

    if (label === LABEL_KEY) return null;

    return (
        <a
            href={`#${MAIN_ID}`}
            onClick={(event) => {
                event.preventDefault();
                document.getElementById(MAIN_ID)?.focus();
            }}
            className={cn(
                'sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-control',
                'focus:bg-surface focus:px-4 focus:py-2.5 focus:text-label focus:font-medium focus:text-link focus:shadow-lg',
                'focus:outline-2 focus:outline-offset-2 focus:outline-accent',
            )}
        >
            {label}
        </a>
    );
}

/** The page itself. It takes focus only from {@link SkipLink}, and draws no ring: the ring would go round the window. */
export function MainContent({
    className,
    children,
}: Readonly<{ className?: string; children: ReactNode }>): React.JSX.Element {
    return (
        <main id={MAIN_ID} tabIndex={-1} className={cn('outline-hidden', className)}>
            {children}
        </main>
    );
}
