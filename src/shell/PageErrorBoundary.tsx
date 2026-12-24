import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';

import { cn } from '../common/index.js';
import { Button, FOCUS_RING } from '../component/Button.js';
import { EmptyState } from '../component/EmptyState.js';
import { useTranslation } from '../i18n/use-translation.js';

/** `componentStack` says which component failed, for a developer. */
export type PageErrorHandler = (error: unknown, componentStack: string | null) => void;

interface PageErrorBoundaryProps {
    children: ReactNode;
    /** Where "go to the first page" leads. */
    homePath?: string;
    /** Hears about every fault, to report it. Nothing of it is shown to the person. */
    onError?: PageErrorHandler;
}

interface PageErrorCatchProps {
    /** The page being shown: a new one is enough to be rid of the message about the last. */
    page: string;
    fallback: ReactNode;
    onError?: PageErrorHandler;
    children: ReactNode;
}

interface PageErrorCatchState {
    hasFailed: boolean;
}

class PageErrorCatch extends Component<PageErrorCatchProps, PageErrorCatchState> {
    override state: PageErrorCatchState = { hasFailed: false };

    static getDerivedStateFromError(): PageErrorCatchState {
        return { hasFailed: true };
    }

    override componentDidCatch(error: unknown, info: ErrorInfo): void {
        const { onError } = this.props;

        // Later, not here: a reporter that throws inside a boundary would take the error page down with it.
        if (onError !== undefined) {
            queueMicrotask(() => {
                onError(error, info.componentStack ?? null);
            });
        }
    }

    override componentDidUpdate(before: PageErrorCatchProps, stateBefore: PageErrorCatchState): void {
        // Only a fault that was already showing: the page just opened may be the one that failed.
        if (stateBefore.hasFailed && this.state.hasFailed && before.page !== this.props.page) {
            this.setState({ hasFailed: false });
        }
    }

    override render(): ReactNode {
        return this.state.hasFailed ? this.props.fallback : this.props.children;
    }
}

function PageError({ homePath }: Readonly<{ homePath: string | null }>): React.JSX.Element {
    const { t } = useTranslation();

    return (
        <div role="alert">
            <EmptyState
                icon={
                    <svg
                        viewBox="0 0 20 20"
                        className="h-6 w-6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        aria-hidden="true"
                    >
                        <path d="M10 6.5v4.5m0 2.5v.01M10 2.5 18 17H2z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                }
                title={t('shell.page-error.title')}
                headingLevel={1}
                description={t('shell.page-error.body')}
                action={
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <Button
                            variant="primary"
                            onClick={() => {
                                window.location.reload();
                            }}
                        >
                            {t('shell.page-error.retry')}
                        </Button>
                        {homePath !== null && (
                            <Link
                                to={homePath}
                                className={cn(
                                    'inline-flex min-h-10 items-center rounded-control px-4 py-1.5 text-label font-medium text-link underline-offset-4 hover:underline',
                                    FOCUS_RING,
                                )}
                            >
                                {t('shell.page-error.home')}
                            </Link>
                        )}
                    </div>
                }
            />
        </div>
    );
}

/**
 * Goes round the pages inside a shell. A page that cannot be drawn or loaded says so in its own place and the menu
 * stays, where the whole window used to go blank; opening another page is enough to go on.
 *
 * Trying again reloads the window: after a release the scripts this tab knows are gone, and React remembers a script it
 * could not load, so drawing the same page again would only fail again.
 *
 * Needs a `LocaleProvider` above it; its strings are `web-shell`'s `shell.page-error.*`.
 */
export function PageErrorBoundary({
    children,
    homePath = '/',
    onError,
}: Readonly<PageErrorBoundaryProps>): React.JSX.Element {
    const { pathname, search } = useLocation();

    return (
        <PageErrorCatch
            page={`${pathname}${search}`}
            fallback={<PageError homePath={pathname === homePath ? null : homePath} />}
            onError={onError}
        >
            {children}
        </PageErrorCatch>
    );
}
