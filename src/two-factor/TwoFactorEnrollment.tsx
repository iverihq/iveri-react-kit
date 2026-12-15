import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { Button } from '../component/Button.js';
import { Skeleton } from '../component/Skeleton.js';
import { useTranslation } from '../i18n/use-translation.js';

import { RecoveryCodesList } from './RecoveryCodesList.js';
import type { TwoFactorEnrollmentAnswer } from './sign-in-step.js';
import { TotpSetup } from './TotpSetup.js';
import { endsTwoFactorSignIn, TWO_FACTOR_REFUSAL_KEY, twoFactorRefusalOf } from './two-factor-refusal.js';
import type { TwoFactorRecoveryCodes, TwoFactorStatus, TwoFactorTotpSetup } from './two-factor.type.js';
import { useHasPassed } from './use-countdown.js';

interface TwoFactorEnrollmentProps<TPrincipal> {
    enrollment: TwoFactorEnrollmentAnswer;
    /** Names the recovery-codes file. */
    productName: string;
    /** Starts an authenticator setup for the sign-in waiting on it. No password: it was typed a moment ago. */
    onStart: () => Promise<TwoFactorTotpSetup>;
    /** Confirms it with a code from the app; the BFF signs the person in and answers the codes and the principal. */
    onConfirm: (setupId: string, code: string) => Promise<TwoFactorRecoveryCodes & { principal: TPrincipal }>;
    /** After the recovery codes were saved: the app takes the principal and opens. */
    onSignedIn: (principal: TPrincipal) => void;
    /** Back to the password, by choice or because the ten minutes ran out. */
    onRestart: () => void;
    /**
     * The person's two-factor status under the enrollment (`GET /session/sign-in/two-factor-enrollment`). With
     * `onEnableEmail`, it decides whether email codes are offered beside the app: identity allows them only for a
     * confirmed address. Absent, only the authenticator is offered.
     */
    onReadStatus?: () => Promise<TwoFactorStatus>;
    /**
     * Turns email codes on (`POST /session/sign-in/two-factor-enrollment/email`), answering the recovery codes. No
     * session follows: the person signs in again and is emailed a code, which proves the mailbox.
     */
    onEnableEmail?: () => Promise<TwoFactorRecoveryCodes>;
}

/**
 * Which way the setup is going: still finding out whether email codes can be offered, choosing, the authenticator, or
 * email codes turned on (their recovery codes, then a new sign-in).
 */
type Choice =
    | { name: 'reading' }
    | { name: 'choose' }
    | { name: 'totp'; emailUnavailable: boolean }
    | { name: 'email-codes'; codes: readonly string[] }
    | { name: 'email-on' };

/**
 * The setup a workspace requires before its app opens, shown on the sign-in page after the password: why, then the
 * authenticator steps, then the recovery codes. Only once the codes were saved does `onSignedIn` hand the app the
 * principal, so the app does not open over codes that are shown once.
 *
 * Given `onReadStatus` and `onEnableEmail`, it offers email codes beside the app where the person's address is
 * confirmed. Email codes give no session at once (identity proves the mailbox at the next sign-in), so that way ends
 * with the recovery codes and "Sign in again".
 */
export function TwoFactorEnrollment<TPrincipal>({
    enrollment,
    productName,
    onStart,
    onConfirm,
    onSignedIn,
    onRestart,
    onReadStatus,
    onEnableEmail,
}: Readonly<TwoFactorEnrollmentProps<TPrincipal>>): React.JSX.Element {
    const { t } = useTranslation();
    const [endedKey, setEndedKey] = useState<string | null>(null);
    const signedIn = useRef<TPrincipal | null>(null);
    const [isConfirmed, setIsConfirmed] = useState(false);
    const hasExpired = useHasPassed(enrollment.expiresAt);
    const canOfferEmail = onReadStatus !== undefined && onEnableEmail !== undefined;
    const [choice, setChoice] = useState<Choice>(
        canOfferEmail ? { name: 'reading' } : { name: 'totp', emailUnavailable: false },
    );
    const [emailErrorKey, setEmailErrorKey] = useState<string | null>(null);
    const [isTurningOnEmail, setIsTurningOnEmail] = useState(false);
    const doneHeading = useRef<HTMLParagraphElement>(null);
    const chooseHeadingId = useId();

    useEffect(() => {
        if (!canOfferEmail || choice.name !== 'reading') return undefined;

        let isCurrent = true;

        onReadStatus().then(
            (status) => {
                if (!isCurrent) return;

                setChoice(status.email.available ? { name: 'choose' } : { name: 'totp', emailUnavailable: true });
            },
            // Not knowing must not keep anybody out: the authenticator works for every address.
            () => {
                if (isCurrent) setChoice({ name: 'totp', emailUnavailable: false });
            },
        );

        return (): void => {
            isCurrent = false;
        };
    }, [canOfferEmail, choice.name, onReadStatus]);

    useEffect(() => {
        if (choice.name === 'email-on') doneHeading.current?.focus();
    }, [choice.name]);

    /** A refusal that ends the sign-in leaves the setup for the way back; any other is the setup's to word. */
    const watch = useCallback(<T,>(request: Promise<T>): Promise<T> => {
        return request.catch((error: unknown) => {
            const refusal = twoFactorRefusalOf(error);

            if (endsTwoFactorSignIn(refusal)) {
                setEndedKey(TWO_FACTOR_REFUSAL_KEY[refusal ?? 'challenge-expired']);
            }

            throw error;
        });
    }, []);

    const start = useCallback(() => watch(onStart()), [onStart, watch]);

    const confirm = useCallback(
        async (setupId: string, code: string): Promise<TwoFactorRecoveryCodes> => {
            const answer = await watch(onConfirm(setupId, code));
            signedIn.current = answer.principal;
            setIsConfirmed(true);

            return answer;
        },
        [onConfirm, watch],
    );

    const done = useCallback((): void => {
        if (signedIn.current !== null) onSignedIn(signedIn.current);
    }, [onSignedIn]);

    const turnOnEmail = (): void => {
        if (onEnableEmail === undefined || isTurningOnEmail) return;

        setIsTurningOnEmail(true);
        setEmailErrorKey(null);
        watch(onEnableEmail())
            .then(
                ({ recoveryCodes }) => {
                    // The enrollment is spent now: nothing on this page can time out any more.
                    setIsConfirmed(true);
                    setChoice(
                        recoveryCodes.length > 0 ? { name: 'email-codes', codes: recoveryCodes } : { name: 'email-on' },
                    );
                },
                (error: unknown) => {
                    const refusal = twoFactorRefusalOf(error);

                    if (endsTwoFactorSignIn(refusal)) return;

                    if (refusal === 'email-unavailable') {
                        setChoice({ name: 'totp', emailUnavailable: true });

                        return;
                    }

                    setEmailErrorKey(
                        refusal === null ? 'shell.two-factor.error.failed' : TWO_FACTOR_REFUSAL_KEY[refusal],
                    );
                },
            )
            .finally(() => setIsTurningOnEmail(false));
    };

    // Once confirmed the person is signed in, so the setup's own deadline no longer matters.
    if (endedKey !== null || (hasExpired && !isConfirmed)) {
        return (
            <div className="flex flex-col gap-4">
                <p role="alert" className="text-body text-ink">
                    {t(endedKey ?? TWO_FACTOR_REFUSAL_KEY['challenge-expired'])}
                </p>
                <Button variant="primary" size="lg" isBlock onClick={onRestart}>
                    {t('shell.two-factor.challenge.restart')}
                </Button>
            </div>
        );
    }

    if (choice.name === 'reading') {
        return (
            <div className="flex flex-col gap-3" aria-busy="true">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
            </div>
        );
    }

    if (choice.name === 'email-codes') {
        return (
            <RecoveryCodesList
                codes={choice.codes}
                productName={productName}
                onDone={() => setChoice({ name: 'email-on' })}
            />
        );
    }

    if (choice.name === 'email-on') {
        return (
            <div className="flex flex-col gap-4">
                <p
                    ref={doneHeading}
                    tabIndex={-1}
                    role="status"
                    className="rounded-control border border-positive/20 bg-positive-soft px-3 py-2 text-small text-positive outline-hidden"
                >
                    {t('shell.two-factor.enrollment.email-on')}
                </p>
                <Button variant="primary" size="lg" isBlock onClick={onRestart}>
                    {t('shell.two-factor.enrollment.sign-in-again')}
                </Button>
            </div>
        );
    }

    if (choice.name === 'choose') {
        return (
            <div className="flex flex-col gap-4">
                <p id={chooseHeadingId} className="text-body text-ink-soft">
                    {t('shell.two-factor.enrollment.choose-intro')}
                </p>
                <ul aria-labelledby={chooseHeadingId} className="flex flex-col gap-3">
                    <li className="flex flex-col gap-2 rounded-control border border-line p-4">
                        <span className="text-body font-semibold text-ink">{t('shell.two-factor.method.totp')}</span>
                        <span className="text-small text-muted">{t('shell.two-factor.enrollment.choose-totp')}</span>
                        <Button
                            variant="primary"
                            onClick={() => setChoice({ name: 'totp', emailUnavailable: false })}
                            disabled={isTurningOnEmail}
                        >
                            {t('shell.two-factor.enrollment.use-totp')}
                        </Button>
                    </li>
                    <li className="flex flex-col gap-2 rounded-control border border-line p-4">
                        <span className="text-body font-semibold text-ink">{t('shell.two-factor.method.email')}</span>
                        <span className="text-small text-muted">{t('shell.two-factor.enrollment.choose-email')}</span>
                        {emailErrorKey !== null && (
                            <p role="alert" className="text-small text-critical">
                                {t(emailErrorKey)}
                            </p>
                        )}
                        <Button variant="secondary" isLoading={isTurningOnEmail} onClick={turnOnEmail}>
                            {t('shell.two-factor.enrollment.use-email')}
                        </Button>
                    </li>
                </ul>
                <Button variant="ghost" onClick={onRestart} disabled={isTurningOnEmail}>
                    {t('shell.two-factor.cancel')}
                </Button>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <p className="text-body text-ink-soft">{t('shell.two-factor.enrollment.intro')}</p>
            {choice.emailUnavailable && (
                <p className="text-small text-muted">{t('shell.two-factor.enrollment.email-unavailable')}</p>
            )}
            <TotpSetup
                productName={productName}
                askPassword={false}
                onStart={start}
                onConfirm={confirm}
                onCancel={onRestart}
                onDone={done}
            />
        </div>
    );
}
