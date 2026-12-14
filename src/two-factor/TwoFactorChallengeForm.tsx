import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Button } from '../component/Button.js';
import { useTranslation } from '../i18n/use-translation.js';

import { EMAIL_CODE_COOLDOWN_SECONDS, isTwoFactorCodeComplete, preferredTwoFactorMethod } from './two-factor-code.js';
import {
    endsTwoFactorSignIn,
    TWO_FACTOR_REFUSAL_KEY,
    twoFactorRefusalDetail,
    twoFactorRefusalOf,
    type TwoFactorRefusal,
} from './two-factor-refusal.js';
import type { TwoFactorChallenge, TwoFactorMethod } from './two-factor.type.js';
import { TwoFactorCodeField } from './TwoFactorCodeField.js';
import { useCountdown, useHasPassed } from './use-countdown.js';

interface TwoFactorChallengeFormProps {
    challenge: TwoFactorChallenge;
    /**
     * Sends the code. Resolves once the person is signed in (the app then leaves the page); throws what the app's client
     * threw on a refusal, which the form words itself.
     */
    onVerify: (method: TwoFactorMethod, code: string) => Promise<void>;
    /** Asks for a code by email. Resolves when it was sent. */
    onSendEmailCode: () => Promise<void>;
    /** Back to the password: a "Back to sign-in" link, and the way out once the sign-in has expired. */
    onRestart: () => void;
    emailCooldownSeconds?: number;
}

type Phase = 'entering' | 'verifying' | 'signed-in' | 'ended';

const METHOD_LABEL_KEY: Readonly<Record<TwoFactorMethod, string>> = {
    totp: 'shell.two-factor.challenge.use-totp',
    email: 'shell.two-factor.challenge.use-email',
    'recovery-code': 'shell.two-factor.challenge.use-recovery-code',
};

const INTRO_KEY: Readonly<Record<TwoFactorMethod, string>> = {
    totp: 'shell.two-factor.challenge.intro.totp',
    email: 'shell.two-factor.challenge.intro.email',
    'recovery-code': 'shell.two-factor.challenge.intro.recovery-code',
};

/**
 * The second step of a sign-in: a code from the authenticator app, an emailed code, or a recovery code.
 *
 * Presentational, like the password-reset forms: the app sends both requests with its own client. A six-digit code is
 * sent as soon as the sixth digit is typed or pasted. A wrong code empties the field and keeps the person here; an
 * expired sign-in or too many wrong codes says so and offers only the way back to the password. Strings are
 * `web-shell`'s `shell.two-factor.*`.
 */
export function TwoFactorChallengeForm({
    challenge,
    onVerify,
    onSendEmailCode,
    onRestart,
    emailCooldownSeconds = EMAIL_CODE_COOLDOWN_SECONDS,
}: Readonly<TwoFactorChallengeFormProps>): React.JSX.Element {
    const { t } = useTranslation();
    const [methods, setMethods] = useState<readonly TwoFactorMethod[]>(challenge.methods);
    const [method, setMethod] = useState<TwoFactorMethod>(() => preferredTwoFactorMethod(challenge.methods));
    const [code, setCode] = useState('');
    const [phase, setPhase] = useState<Phase>('entering');
    const [problem, setProblem] = useState<{ key: string; values?: Record<string, number> } | null>(null);
    const [isSending, setIsSending] = useState(false);
    const [hasSentEmail, setHasSentEmail] = useState(false);
    const cooldown = useCountdown();
    const hasExpired = useHasPassed(challenge.expiresAt);
    const codeField = useRef<HTMLInputElement>(null);

    const isEnded = phase === 'ended' || (hasExpired && phase !== 'signed-in');

    useEffect(() => {
        if (!isEnded) codeField.current?.focus();
    }, [method, isEnded]);

    const verify = (value: string): void => {
        if (!isTwoFactorCodeComplete(value, method) || phase !== 'entering') return;

        setPhase('verifying');
        setProblem(null);
        onVerify(method, value).then(
            () => setPhase('signed-in'),
            (error: unknown) => {
                const refusal = twoFactorRefusalOf(error);

                if (endsTwoFactorSignIn(refusal)) {
                    setProblem({ key: TWO_FACTOR_REFUSAL_KEY[refusal ?? 'challenge-expired'] });
                    setPhase('ended');

                    return;
                }

                dropUnavailable(refusal);
                setCode('');
                const attemptsLeft = twoFactorRefusalDetail(error, 'attemptsLeft');
                setProblem(
                    refusal === 'code-incorrect' && attemptsLeft !== null
                        ? { key: 'shell.two-factor.refusal.code-incorrect-attempts', values: { count: attemptsLeft } }
                        : { key: refusal === null ? 'shell.two-factor.error.failed' : TWO_FACTOR_REFUSAL_KEY[refusal] },
                );
                setPhase('entering');
                codeField.current?.focus();
            },
        );
    };

    /** A method the server says this sign-in cannot use leaves the screen, and the next one is offered. */
    const dropUnavailable = (refusal: TwoFactorRefusal | null): void => {
        const gone = refusal === 'email-unavailable' ? 'email' : refusal === 'method-unavailable' ? method : null;

        if (gone === null) return;

        const others = methods.filter((each) => each !== gone);
        setMethods(others);
        setMethod(preferredTwoFactorMethod(others));
    };

    const change = (value: string): void => {
        setCode(value);
        setProblem(null);

        if (method !== 'recovery-code' && isTwoFactorCodeComplete(value, method)) {
            verify(value);
        }
    };

    const submit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();

        if (!isTwoFactorCodeComplete(code, method)) {
            setProblem({
                key:
                    method === 'recovery-code'
                        ? 'shell.two-factor.error.recovery-code-required'
                        : 'shell.two-factor.error.code-length',
            });

            return;
        }

        verify(code);
    };

    const switchTo = (next: TwoFactorMethod): void => {
        setMethod(next);
        setCode('');
        setProblem(null);
    };

    const sendEmail = (): void => {
        if (isSending || cooldown.secondsLeft > 0) return;

        setIsSending(true);
        setProblem(null);
        onSendEmailCode()
            .then(
                () => {
                    setHasSentEmail(true);
                    cooldown.start(emailCooldownSeconds);
                },
                (error: unknown) => {
                    const refusal = twoFactorRefusalOf(error);

                    if (endsTwoFactorSignIn(refusal)) {
                        setProblem({ key: TWO_FACTOR_REFUSAL_KEY[refusal ?? 'challenge-expired'] });
                        setPhase('ended');

                        return;
                    }

                    // A code went out a moment ago (another tab, a double press): the last one still works, so wait.
                    if (refusal === 'email-code-cooldown') {
                        setHasSentEmail(true);
                        cooldown.start(twoFactorRefusalDetail(error, 'retryAfterSeconds') ?? emailCooldownSeconds);

                        return;
                    }

                    dropUnavailable(refusal);
                    setProblem({
                        key: refusal === null ? 'shell.two-factor.error.send-failed' : TWO_FACTOR_REFUSAL_KEY[refusal],
                    });
                },
            )
            .finally(() => setIsSending(false));
    };

    if (isEnded) {
        return (
            <div className="flex flex-col gap-4">
                <p role="alert" className="text-body text-ink">
                    {t(problem?.key ?? TWO_FACTOR_REFUSAL_KEY['challenge-expired'])}
                </p>
                <Button variant="primary" size="lg" isBlock onClick={onRestart}>
                    {t('shell.two-factor.challenge.restart')}
                </Button>
            </div>
        );
    }

    const isBusy = phase !== 'entering';
    const others = methods.filter((each) => each !== method);

    return (
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
            <p className="text-body text-ink-soft">{t(INTRO_KEY[method])}</p>
            {method === 'email' && (
                <div className="flex flex-col items-start gap-2">
                    <Button
                        variant="secondary"
                        onClick={sendEmail}
                        isLoading={isSending}
                        disabled={cooldown.secondsLeft > 0 || isBusy}
                    >
                        {t(
                            hasSentEmail
                                ? 'shell.two-factor.challenge.email.resend'
                                : 'shell.two-factor.challenge.email.send',
                        )}
                    </Button>
                    {hasSentEmail && (
                        <p role="status" className="text-small text-muted">
                            {cooldown.secondsLeft > 0
                                ? t('shell.two-factor.challenge.email.sent-wait', { seconds: cooldown.secondsLeft })
                                : t('shell.two-factor.challenge.email.sent')}
                        </p>
                    )}
                </div>
            )}
            <TwoFactorCodeField
                ref={codeField}
                label={t(
                    method === 'recovery-code' ? 'shell.two-factor.recovery-code.label' : 'shell.two-factor.code.label',
                )}
                method={method}
                value={code}
                onChange={change}
                isSending={isBusy}
                error={problem === null ? undefined : t(problem.key, problem.values)}
            />
            <Button type="submit" variant="primary" size="lg" isBlock isLoading={isBusy}>
                {t('shell.two-factor.challenge.submit')}
            </Button>
            {others.length > 0 && (
                <div className="flex flex-col items-start gap-1 border-t border-line pt-4">
                    {others.map((other) => (
                        <Button key={other} variant="link" onClick={() => switchTo(other)} disabled={isBusy}>
                            {t(METHOD_LABEL_KEY[other])}
                        </Button>
                    ))}
                </div>
            )}
            <Button variant="ghost" onClick={onRestart} disabled={isBusy} className="self-center">
                {t('shell.two-factor.challenge.back')}
            </Button>
        </form>
    );
}
