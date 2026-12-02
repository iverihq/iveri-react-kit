import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';

import { useTranslation } from '../i18n/use-translation.js';

import { Button } from './Button.js';
import { TextField } from './Field.js';

/**
 * What a deletion request came to. The app maps identity's `DELETE /auth/me` onto these: 204 is `deleted`, a 403 with
 * `details.reason` `password-incorrect` or `not-self-registered` is that reason, 429 is `rate-limited`, anything else
 * (a network failure, a 5xx) is `failed`.
 */
export type DeleteAccountOutcome = 'deleted' | 'password-incorrect' | 'not-self-registered' | 'rate-limited' | 'failed';

interface DeleteAccountFormProps {
    /**
     * Sends `DELETE /auth/me` with `{ password }` and reports the outcome. On `deleted` the app ends the session, clears
     * what it keeps in the browser and leaves the page; the form only says the account is gone meanwhile.
     */
    onDelete: (password: string) => Promise<DeleteAccountOutcome>;
    /**
     * One sentence, in the app's own words, on what the business keeps after the account is gone: the shop's orders,
     * a clinic's treatment records. Deleting the account does not delete those, and saying nothing would imply it did.
     */
    keptNotice: ReactNode;
}

type FormState = 'closed' | 'open' | 'sending' | DeleteAccountOutcome;

/**
 * "Delete my account" for a person who registered themselves. Closed, it is one sentence and a button; open, it says
 * the deletion is permanent, says what the business keeps, and asks for the password.
 *
 * Presentational, like the password-reset forms: each app sends the request with its own identity client. Strings
 * are the `web-shell` namespace's `shell.delete-account.*`.
 */
export function DeleteAccountForm({ onDelete, keptNotice }: Readonly<DeleteAccountFormProps>): React.JSX.Element {
    const { t } = useTranslation();
    const [state, setState] = useState<FormState>('closed');
    const [password, setPassword] = useState('');
    const headingId = useId();
    const closedBlock = useRef<HTMLDivElement>(null);
    const passwordField = useRef<HTMLInputElement>(null);
    const wasOpen = useRef(false);

    // Back on the button that opened it when the form closes, and on the field after a wrong password, so a keyboard
    // user is never left on an element that has just disappeared.
    useEffect(() => {
        if (state === 'closed') {
            if (wasOpen.current) {
                closedBlock.current?.querySelector('button')?.focus();
            }

            wasOpen.current = false;

            return;
        }

        wasOpen.current = true;

        if (state === 'open' || state === 'password-incorrect') {
            passwordField.current?.focus();
        }
    }, [state]);

    const close = (): void => {
        setPassword('');
        setState('closed');
    };

    const submit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();

        if (password.length === 0 || state === 'sending') {
            return;
        }

        setState('sending');
        onDelete(password).then(
            (outcome) => {
                if (outcome === 'password-incorrect') {
                    setPassword('');
                }

                setState(outcome);
            },
            () => setState('failed'),
        );
    };

    const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
        if (event.key === 'Escape' && state !== 'sending') {
            event.stopPropagation();
            close();
        }
    };

    if (state === 'deleted') {
        return (
            <p role="status" className="text-body text-ink">
                {t('shell.delete-account.deleted')}
            </p>
        );
    }

    if (state === 'closed') {
        return (
            <div ref={closedBlock} className="flex flex-col items-start gap-3">
                <p className="text-body text-muted">{t('shell.delete-account.intro')}</p>
                <Button variant="danger" onClick={() => setState('open')}>
                    {t('shell.delete-account.open')}
                </Button>
            </div>
        );
    }

    if (state === 'not-self-registered') {
        return (
            <div className="flex flex-col items-start gap-4" onKeyDown={onKeyDown}>
                <p role="alert" className="text-body text-ink">
                    {t('shell.delete-account.error.not-self-registered')}
                </p>
                <Button variant="secondary" onClick={close}>
                    {t('shell.delete-account.close')}
                </Button>
            </div>
        );
    }

    return (
        <form
            className="flex flex-col gap-4 rounded-lg border border-critical/25 bg-critical-soft p-4 sm:p-5"
            aria-labelledby={headingId}
            onSubmit={submit}
            onKeyDown={onKeyDown}
        >
            <h3 id={headingId} className="text-h3 font-semibold text-ink">
                {t('shell.delete-account.heading')}
            </h3>
            <p className="text-body font-medium text-critical">{t('shell.delete-account.permanent')}</p>
            <p className="text-body text-ink-soft">{keptNotice}</p>
            <TextField
                ref={passwordField}
                label={t('shell.delete-account.password')}
                name="current-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                error={state === 'password-incorrect' ? t('shell.delete-account.error.password-incorrect') : undefined}
                onChange={(event) => setPassword(event.target.value)}
            />
            {state === 'rate-limited' && (
                <p role="alert" className="text-small text-critical">
                    {t('shell.delete-account.error.rate-limited')}
                </p>
            )}
            {state === 'failed' && (
                <p role="alert" className="text-small text-critical">
                    {t('shell.delete-account.error.failed')}
                </p>
            )}
            <div className="flex flex-wrap gap-3">
                <Button
                    type="submit"
                    variant="danger-solid"
                    isLoading={state === 'sending'}
                    disabled={password.length === 0}
                >
                    {t('shell.delete-account.submit')}
                </Button>
                <Button variant="ghost" onClick={close} disabled={state === 'sending'}>
                    {t('shell.delete-account.cancel')}
                </Button>
            </div>
        </form>
    );
}
