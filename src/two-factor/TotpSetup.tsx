import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';

import { Button } from '../component/Button.js';
import { TextField } from '../component/Field.js';
import { Spinner } from '../component/Spinner.js';
import { useTranslation } from '../i18n/use-translation.js';

import { RecoveryCodesList } from './RecoveryCodesList.js';
import { isTwoFactorCodeComplete, qrCodeImageSource, secretGroups } from './two-factor-code.js';
import { TWO_FACTOR_REFUSAL_KEY, twoFactorRefusalOf, type TwoFactorRefusal } from './two-factor-refusal.js';
import type { TwoFactorRecoveryCodes, TwoFactorTotpSetup } from './two-factor.type.js';
import { TwoFactorCodeField } from './TwoFactorCodeField.js';
import { useCopy } from './use-copy.js';
import { useHasPassed } from './use-countdown.js';

interface TotpSetupProps {
    /** Names the recovery-codes file. */
    productName: string;
    /**
     * Whether to ask for the current password first. Settings do; setting up right after the password was typed at
     * sign-in does not, and `onStart` then receives null.
     */
    askPassword?: boolean;
    onStart: (password: string | null) => Promise<TwoFactorTotpSetup>;
    onConfirm: (setupId: string, code: string) => Promise<TwoFactorRecoveryCodes>;
    onCancel: () => void;
    /** After the recovery codes were saved. */
    onDone: () => void;
}

type Step =
    | { name: 'password' }
    | { name: 'starting' }
    | { name: 'scan'; setup: TwoFactorTotpSetup }
    | { name: 'expired' }
    | { name: 'codes'; codes: readonly string[] };

function errorKeyOf(error: unknown, fallbackKey: string): string {
    const refusal = twoFactorRefusalOf(error);

    return refusal === null ? fallbackKey : TWO_FACTOR_REFUSAL_KEY[refusal];
}

/**
 * Turning on an authenticator app: the password, then the QR code (and the key to type by hand), then a code from the
 * app to prove it was set up, then the recovery codes, shown once. Used by the settings panel and by the setup a
 * workspace requires before the app opens.
 */
export function TotpSetup({
    productName,
    askPassword = true,
    onStart,
    onConfirm,
    onCancel,
    onDone,
}: Readonly<TotpSetupProps>): React.JSX.Element {
    const { t } = useTranslation();
    const [step, setStep] = useState<Step>(askPassword ? { name: 'password' } : { name: 'starting' });
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [errorKey, setErrorKey] = useState<string | null>(null);
    const [isBusy, setIsBusy] = useState(false);
    const passwordField = useRef<HTMLInputElement>(null);
    const hasStarted = useRef(false);

    const start = useCallback(
        (withPassword: string | null): void => {
            setIsBusy(true);
            setErrorKey(null);
            onStart(withPassword)
                .then(
                    (setup) => {
                        setPassword('');
                        setStep({ name: 'scan', setup });
                    },
                    (error: unknown) => {
                        if (twoFactorRefusalOf(error) === 'already-enabled') {
                            onDone();

                            return;
                        }

                        setErrorKey(errorKeyOf(error, 'shell.two-factor.error.failed'));
                        setPassword('');
                        setStep(askPassword ? { name: 'password' } : { name: 'starting' });
                    },
                )
                .finally(() => setIsBusy(false));
        },
        [askPassword, onDone, onStart],
    );

    useEffect(() => {
        if (step.name === 'starting' && !hasStarted.current) {
            hasStarted.current = true;
            start(null);
        }
    }, [step.name, start]);

    useEffect(() => {
        if (step.name === 'password') passwordField.current?.focus();
    }, [step.name, errorKey]);

    const submitPassword = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();

        if (password.length === 0) {
            setErrorKey('shell.two-factor.error.password-required');

            return;
        }

        start(password);
    };

    const restart = (): void => {
        setCode('');
        setErrorKey(null);

        if (askPassword) {
            setStep({ name: 'password' });
        } else {
            setStep({ name: 'starting' });
            start(null);
        }
    };

    const confirm = (setup: TwoFactorTotpSetup, value: string): void => {
        if (!isTwoFactorCodeComplete(value, 'totp') || isBusy) return;

        setIsBusy(true);
        setErrorKey(null);
        onConfirm(setup.setupId, value)
            .then(
                ({ recoveryCodes }) => {
                    setCode('');

                    // Codes come only with the first method; a second one keeps the codes already saved.
                    if (recoveryCodes.length === 0) {
                        onDone();
                    } else {
                        setStep({ name: 'codes', codes: recoveryCodes });
                    }
                },
                (error: unknown) => {
                    const refusal: TwoFactorRefusal | null = twoFactorRefusalOf(error);
                    setCode('');

                    if (refusal === 'setup-expired') {
                        setStep({ name: 'expired' });

                        return;
                    }

                    // Turned on meanwhile, in another tab: there is nothing left to set up here.
                    if (refusal === 'already-enabled') {
                        onDone();

                        return;
                    }

                    setErrorKey(errorKeyOf(error, 'shell.two-factor.error.failed'));
                },
            )
            .finally(() => setIsBusy(false));
    };

    if (step.name === 'codes') {
        return <RecoveryCodesList codes={step.codes} productName={productName} onDone={onDone} />;
    }

    if (step.name === 'expired') {
        return <SetupExpired onRestart={restart} onCancel={onCancel} />;
    }

    if (step.name === 'scan') {
        return (
            <ScanStep
                setup={step.setup}
                code={code}
                errorKey={errorKey}
                isBusy={isBusy}
                onCode={(value) => {
                    setCode(value);
                    setErrorKey(null);

                    if (isTwoFactorCodeComplete(value, 'totp')) confirm(step.setup, value);
                }}
                onConfirm={() => {
                    if (isTwoFactorCodeComplete(code, 'totp')) {
                        confirm(step.setup, code);
                    } else {
                        setErrorKey('shell.two-factor.error.code-length');
                    }
                }}
                onRestart={restart}
                onCancel={onCancel}
            />
        );
    }

    if (step.name === 'starting') {
        return (
            <div className="flex flex-col items-start gap-3">
                {errorKey === null ? (
                    <Spinner />
                ) : (
                    <>
                        <p role="alert" className="text-small text-critical">
                            {t(errorKey)}
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <Button variant="primary" onClick={restart}>
                                {t('shell.two-factor.retry')}
                            </Button>
                            <Button variant="ghost" onClick={onCancel}>
                                {t('shell.two-factor.cancel')}
                            </Button>
                        </div>
                    </>
                )}
            </div>
        );
    }

    return (
        <form className="flex flex-col gap-4" onSubmit={submitPassword} noValidate>
            <p className="text-body text-ink-soft">{t('shell.two-factor.setup.password-intro')}</p>
            <TextField
                ref={passwordField}
                label={t('shell.two-factor.password.label')}
                name="current-password"
                type="password"
                autoComplete="current-password"
                value={password}
                error={errorKey === null ? undefined : t(errorKey)}
                onChange={(event) => {
                    setPassword(event.target.value);
                    setErrorKey(null);
                }}
            />
            <div className="flex flex-wrap gap-3">
                <Button type="submit" variant="primary" isLoading={isBusy}>
                    {t('shell.two-factor.continue')}
                </Button>
                <Button variant="ghost" onClick={onCancel} disabled={isBusy}>
                    {t('shell.two-factor.cancel')}
                </Button>
            </div>
        </form>
    );
}

interface ScanStepProps {
    setup: TwoFactorTotpSetup;
    code: string;
    errorKey: string | null;
    isBusy: boolean;
    onCode: (code: string) => void;
    onConfirm: () => void;
    onRestart: () => void;
    onCancel: () => void;
}

function ScanStep({
    setup,
    code,
    errorKey,
    isBusy,
    onCode,
    onConfirm,
    onRestart,
    onCancel,
}: Readonly<ScanStepProps>): React.JSX.Element {
    const { t } = useTranslation();
    const { copiedKey, failedKey, copy } = useCopy();
    const hasExpired = useHasPassed(setup.expiresAt);
    const keyId = useId();
    const codeField = useRef<HTMLInputElement>(null);
    const qrSource = qrCodeImageSource(setup.qrCodeSvg);

    useEffect(() => {
        if (errorKey !== null) codeField.current?.focus();
    }, [errorKey]);

    if (hasExpired) {
        return <SetupExpired onRestart={onRestart} onCancel={onCancel} />;
    }

    return (
        <form
            className="flex flex-col gap-5"
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                onConfirm();
            }}
        >
            <ol className="flex flex-col gap-5">
                <li className="flex flex-col gap-3">
                    <p className="text-body text-ink-soft">{t('shell.two-factor.setup.scan')}</p>
                    {qrSource !== null && (
                        <img
                            src={qrSource}
                            alt={t('shell.two-factor.setup.qr-alt')}
                            width={192}
                            height={192}
                            className="h-48 w-48 self-start rounded-lg border border-line bg-white p-2"
                        />
                    )}
                    <div className="flex flex-col gap-2">
                        <p id={keyId} className="text-small text-muted">
                            {t('shell.two-factor.setup.key-intro')}
                        </p>
                        <p
                            aria-labelledby={keyId}
                            className="flex flex-wrap gap-x-2 gap-y-1 rounded-control border border-line bg-sunken px-3 py-2 font-mono text-body text-ink"
                        >
                            {secretGroups(setup.secret).map((group) => (
                                <span key={group.at}>{group.text}</span>
                            ))}
                        </p>
                        <div>
                            <Button variant="secondary" size="sm" onClick={() => copy('secret', setup.secret)}>
                                {t(
                                    copiedKey === 'secret'
                                        ? 'shell.two-factor.copied'
                                        : 'shell.two-factor.setup.copy-key',
                                )}
                            </Button>
                        </div>
                        {failedKey === 'secret' && (
                            <p role="alert" className="text-small text-critical">
                                {t('shell.two-factor.copy-failed')}
                            </p>
                        )}
                    </div>
                </li>
                <li className="flex flex-col gap-3">
                    <TwoFactorCodeField
                        ref={codeField}
                        label={t('shell.two-factor.setup.code-label')}
                        method="totp"
                        value={code}
                        onChange={onCode}
                        isSending={isBusy}
                        error={errorKey === null ? undefined : t(errorKey)}
                    />
                </li>
            </ol>
            <div className="flex flex-wrap gap-3">
                <Button type="submit" variant="primary" isLoading={isBusy}>
                    {t('shell.two-factor.setup.confirm')}
                </Button>
                <Button variant="ghost" onClick={onCancel} disabled={isBusy}>
                    {t('shell.two-factor.cancel')}
                </Button>
            </div>
        </form>
    );
}

/** The ten minutes of a setup ran out: the secret shown is dead, and a new one starts over. */
function SetupExpired({
    onRestart,
    onCancel,
}: Readonly<{ onRestart: () => void; onCancel: () => void }>): React.JSX.Element {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col items-start gap-3">
            <p role="alert" className="text-body text-ink">
                {t('shell.two-factor.refusal.setup-expired')}
            </p>
            <div className="flex flex-wrap gap-3">
                <Button variant="primary" onClick={onRestart}>
                    {t('shell.two-factor.setup.start-again')}
                </Button>
                <Button variant="ghost" onClick={onCancel}>
                    {t('shell.two-factor.cancel')}
                </Button>
            </div>
        </div>
    );
}
