import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';

import { Button } from '../component/Button.js';
import { Spinner } from '../component/Spinner.js';
import { useTranslation } from '../i18n/use-translation.js';

import { SigningOutContext } from './sign-out.context.js';
import type { SignOutState } from './use-sign-out.js';

interface SignOutBoundaryProps {
    /** What `useSignOut` answered in the app's session provider. */
    signOut: SignOutState;
    children: ReactNode;
}

/**
 * Goes round the app inside its session provider, and speaks for every sign-out button in it: a slow sign-out covers
 * the page, so nothing on it can be pressed twice, and a failed one says that the person is still signed in and
 * offers to try again.
 *
 * Needs a `LocaleProvider` above it; its strings are `web-shell`'s `shell.sign-out.*`.
 */
export function SignOutBoundary({ signOut, children }: Readonly<SignOutBoundaryProps>): React.JSX.Element {
    return (
        <SigningOutContext value={signOut.isSigningOut}>
            {children}
            {signOut.notice !== 'none' && <SignOutDialog signOut={signOut} />}
        </SigningOutContext>
    );
}

/** The browser's own modal dialog: over everything the app draws, the page behind it out of reach, focus given back. */
function SignOutDialog({ signOut }: Readonly<{ signOut: SignOutState }>): React.JSX.Element {
    const { t } = useTranslation();
    const { notice, isSigningOut, retry, dismiss } = signOut;
    const dialog = useRef<HTMLDialogElement>(null);
    const retryButton = useRef<HTMLButtonElement>(null);
    const titleId = useId();
    const bodyId = useId();
    const isFailed = notice === 'failed';

    useEffect(() => {
        const element = dialog.current;

        // Also after each failure: a browser lets a second Escape close a dialog that refused the first.
        if (element && !element.open) openModal(element);
        if (isFailed && !isSigningOut) retryButton.current?.focus();
    }, [isFailed, isSigningOut]);

    useLayoutEffect(() => {
        const element = dialog.current;

        // Closed before it is removed, not only removed: closing is what gives focus back to the sign-out button.
        return (): void => {
            if (typeof element?.close === 'function') element.close();
        };
    }, []);

    return (
        <dialog
            ref={dialog}
            role={isFailed ? 'alertdialog' : 'dialog'}
            aria-labelledby={titleId}
            aria-describedby={isFailed ? bodyId : undefined}
            onCancel={(event) => {
                event.preventDefault();
                dismiss();
            }}
            // The menu the sign-out was pressed in closes on Escape and on a press outside it; these are not for it.
            onKeyDown={stopPropagation}
            onPointerDown={stopPropagation}
            className="m-auto w-[calc(100%-2rem)] max-w-sm animate-scale-in rounded-panel outline-hidden bg-surface p-6 text-ink shadow-xl backdrop:bg-ink/40"
        >
            {isFailed ? (
                <div className="flex flex-col gap-3">
                    <h2 id={titleId} className="font-display text-h3 font-bold text-ink">
                        {t('shell.sign-out.failed.title')}
                    </h2>
                    <p id={bodyId} className="text-body text-muted">
                        {t('shell.sign-out.failed.body')}
                    </p>
                    <div className="mt-2 flex flex-wrap justify-end gap-2">
                        <Button variant="ghost" onClick={dismiss} disabled={isSigningOut}>
                            {t('shell.sign-out.failed.stay')}
                        </Button>
                        <Button ref={retryButton} variant="primary" onClick={retry} isLoading={isSigningOut}>
                            {t('shell.sign-out.failed.retry')}
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="flex items-center gap-3" role="status">
                    <Spinner />
                    <p id={titleId} className="text-body text-ink">
                        {t('shell.sign-out.working')}
                    </p>
                </div>
            )}
        </dialog>
    );
}

/** jsdom draws a `dialog` but has no `showModal`, and every app's specs render this. */
function openModal(dialog: HTMLDialogElement): void {
    if (typeof dialog.showModal === 'function') {
        dialog.showModal();
    } else {
        dialog.setAttribute('open', '');
    }
}

function stopPropagation(event: React.SyntheticEvent): void {
    event.stopPropagation();
}
