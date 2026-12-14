import { useCallback, useRef, useState } from 'react';

import { Button } from '../component/Button.js';
import { useTranslation } from '../i18n/use-translation.js';

import type { TwoFactorEnrollmentAnswer } from './sign-in-step.js';
import { TotpSetup } from './TotpSetup.js';
import { endsTwoFactorSignIn, TWO_FACTOR_REFUSAL_KEY, twoFactorRefusalOf } from './two-factor-refusal.js';
import type { TwoFactorRecoveryCodes, TwoFactorTotpSetup } from './two-factor.type.js';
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
}

/**
 * The setup a workspace requires before its app opens, shown on the sign-in page after the password: why, then the
 * authenticator steps, then the recovery codes. Only once the codes were saved does `onSignedIn` hand the app the
 * principal, so the app does not open over codes that are shown once.
 */
export function TwoFactorEnrollment<TPrincipal>({
    enrollment,
    productName,
    onStart,
    onConfirm,
    onSignedIn,
    onRestart,
}: Readonly<TwoFactorEnrollmentProps<TPrincipal>>): React.JSX.Element {
    const { t } = useTranslation();
    const [endedKey, setEndedKey] = useState<string | null>(null);
    const signedIn = useRef<TPrincipal | null>(null);
    const [isConfirmed, setIsConfirmed] = useState(false);
    const hasExpired = useHasPassed(enrollment.expiresAt);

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

    return (
        <div className="flex flex-col gap-4">
            <p className="text-body text-ink-soft">{t('shell.two-factor.enrollment.intro')}</p>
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
