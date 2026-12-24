import { useState } from 'react';

import { useTranslation } from '../i18n/use-translation.js';

import { Button } from './Button.js';

interface SessionUnavailableProps {
    /**
     * Asks "who is signed in" again. The app's session provider passes the same request it made on load; the button
     * waits for it and stays on this screen if it fails again.
     */
    onRetry: () => Promise<void>;
}

/**
 * What a web app shows when it could not find out who is signed in because sign-in could not be reached (its BFF
 * answered 502 or 503, or nothing answered): **not the sign-in page**. The person may well be signed in; their BFF
 * keeps the session through an outage, and a sign-in form would only fail the same way. See `isSignInUnavailable`.
 *
 * Needs a `LocaleProvider` above it; its strings are `web-shell`'s `shell.session.unavailable.*`.
 */
export function SessionUnavailable({ onRetry }: Readonly<SessionUnavailableProps>): React.JSX.Element {
    const { t } = useTranslation();
    const [isRetrying, setIsRetrying] = useState(false);

    const retry = (): void => {
        setIsRetrying(true);
        // A retry that fails again leaves this screen up; the app decides what it means.
        void onRetry()
            .catch(() => undefined)
            .finally(() => {
                setIsRetrying(false);
            });
    };

    return (
        <main className="flex min-h-screen items-center justify-center bg-canvas px-6 py-16">
            <div className="flex max-w-md flex-col items-center gap-4 text-center" role="alert">
                <h1 className="font-display text-h3 font-bold text-ink">{t('shell.session.unavailable.title')}</h1>
                <p className="text-body text-muted">{t('shell.session.unavailable.body')}</p>
                <Button variant="primary" onClick={retry} isLoading={isRetrying}>
                    {t('shell.session.unavailable.retry')}
                </Button>
            </div>
        </main>
    );
}
