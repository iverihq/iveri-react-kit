import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';

import { cn } from '../common/index.js';
import { Badge } from '../component/Badge.js';
import { Button } from '../component/Button.js';
import { TextField } from '../component/Field.js';
import { Panel } from '../component/Panel.js';
import { Skeleton } from '../component/Skeleton.js';
import { formatDate } from '../dates/format-date.js';
import { useTranslation } from '../i18n/use-translation.js';

import { RecoveryCodesList } from './RecoveryCodesList.js';
import { TotpSetup } from './TotpSetup.js';
import { EMAIL_CODE_COOLDOWN_SECONDS, normalizeAnyTwoFactorCode } from './two-factor-code.js';
import { TWO_FACTOR_REFUSAL_KEY, twoFactorRefusalDetail, twoFactorRefusalOf } from './two-factor-refusal.js';
import type { TwoFactorRecoveryCodes, TwoFactorStatus, TwoFactorTotpSetup } from './two-factor.type.js';
import { useCountdown } from './use-countdown.js';

/**
 * The settings routes of the app's BFF, as plain functions. Each throws what the app's client threw on a refusal; the
 * panel words it.
 */
export interface TwoFactorSettingsApi {
    status: () => Promise<TwoFactorStatus>;
    startTotpSetup: (password: string) => Promise<TwoFactorTotpSetup>;
    confirmTotpSetup: (setupId: string, code: string) => Promise<TwoFactorRecoveryCodes>;
    turnOffTotp: (password: string, code: string) => Promise<void>;
    /** Answers new recovery codes when email is the person's first method, else an empty list. */
    turnOnEmail: (password: string) => Promise<TwoFactorRecoveryCodes>;
    turnOffEmail: (password: string, code: string) => Promise<void>;
    renewRecoveryCodes: (password: string, code: string) => Promise<TwoFactorRecoveryCodes>;
    /** Emails a code to use in the forms that ask for one, when the BFF offers it. Absent, no button. */
    sendEmailCode?: () => Promise<void>;
}

interface TwoFactorSettingsProps {
    api: TwoFactorSettingsApi;
    /** Names the recovery-codes file and its first line. */
    productName: string;
    /**
     * Sends the link that confirms the person's email address again (identity's `POST /auth/me/email-confirmation`,
     * through the app's BFF). Email codes can only be turned on for a confirmed address, so while it is not confirmed
     * the panel offers this in their place. Absent, the panel only says the address must be confirmed first.
     */
    onResendEmailConfirmation?: () => Promise<void>;
}

type Mode =
    | { name: 'idle' }
    | { name: 'totp-setup' }
    | { name: 'confirm'; action: ConfirmAction }
    | { name: 'codes'; codes: readonly string[]; doneKey: string };

type ConfirmAction = 'totp-off' | 'email-on' | 'email-off' | 'renew-codes';

const CONFIRM_INTRO_KEY: Readonly<Record<ConfirmAction, string>> = {
    'totp-off': 'shell.two-factor.settings.totp-off.intro',
    'email-on': 'shell.two-factor.settings.email-on.intro',
    'email-off': 'shell.two-factor.settings.email-off.intro',
    'renew-codes': 'shell.two-factor.settings.renew-codes.intro',
};

const CONFIRM_SUBMIT_KEY: Readonly<Record<ConfirmAction, string>> = {
    'totp-off': 'shell.two-factor.turn-off',
    'email-on': 'shell.two-factor.turn-on',
    'email-off': 'shell.two-factor.turn-off',
    'renew-codes': 'shell.two-factor.settings.renew-codes.submit',
};

const DONE_KEY: Readonly<Record<ConfirmAction | 'totp-on', string>> = {
    'totp-on': 'shell.two-factor.settings.done.totp-on',
    'totp-off': 'shell.two-factor.settings.done.totp-off',
    'email-on': 'shell.two-factor.settings.done.email-on',
    'email-off': 'shell.two-factor.settings.done.email-off',
    'renew-codes': 'shell.two-factor.settings.done.renew-codes',
};

/**
 * "Two-step verification" on a person's own account page: whether the authenticator app and email codes are on,
 * turning each on and off, and new recovery codes. Every change asks for the current password, and turning a method
 * off or replacing the codes asks for a current code as well, so a session left open on a shared computer cannot
 * remove the second step.
 *
 * Self-contained: it reads the status through `api.status` and reads it again after each change, so an app passes its
 * BFF's routes and nothing else. Strings are `web-shell`'s `shell.two-factor.*`.
 */
export function TwoFactorSettings({
    api,
    productName,
    onResendEmailConfirmation,
}: Readonly<TwoFactorSettingsProps>): React.JSX.Element {
    const { t, locale } = useTranslation();
    const [status, setStatus] = useState<TwoFactorStatus | null>(null);
    const [hasLoadFailed, setHasLoadFailed] = useState(false);
    const [mode, setMode] = useState<Mode>({ name: 'idle' });
    const [doneKey, setDoneKey] = useState<string | null>(null);
    const statusLine = useRef<HTMLParagraphElement>(null);

    const load = useCallback(async (): Promise<void> => {
        setHasLoadFailed(false);

        try {
            setStatus(await api.status());
        } catch {
            setHasLoadFailed(true);
        }
    }, [api]);

    useEffect(() => {
        let isCurrent = true;

        api.status().then(
            (loaded) => {
                if (isCurrent) setStatus(loaded);
            },
            () => {
                if (isCurrent) setHasLoadFailed(true);
            },
        );

        return (): void => {
            isCurrent = false;
        };
    }, [api]);

    const finish = (key: string | null): void => {
        setMode({ name: 'idle' });
        setDoneKey(key);
        void load();
    };

    useEffect(() => {
        if (doneKey !== null) statusLine.current?.focus();
    }, [doneKey]);

    // The address is confirmed from a link in another tab or another app; coming back here reads the status again, so
    // email codes are offered without a reload once it is.
    const isAwaitingConfirmation = status !== null && !status.email.enabled && !status.email.available;

    useEffect(() => {
        if (!isAwaitingConfirmation) return undefined;

        const reread = (): void => {
            if (document.visibilityState !== 'hidden') void load();
        };

        window.addEventListener('focus', reread);
        document.addEventListener('visibilitychange', reread);

        return (): void => {
            window.removeEventListener('focus', reread);
            document.removeEventListener('visibilitychange', reread);
        };
    }, [isAwaitingConfirmation, load]);

    const open = (next: Mode): void => {
        setDoneKey(null);
        setMode(next);
    };

    let body: ReactNode;

    if (status === null) {
        body = hasLoadFailed ? (
            <div className="flex flex-col items-start gap-3">
                <p role="alert" className="text-body text-ink">
                    {t('shell.two-factor.settings.load-failed')}
                </p>
                <Button variant="secondary" onClick={() => void load()}>
                    {t('shell.two-factor.retry')}
                </Button>
            </div>
        ) : (
            <div className="flex flex-col gap-3" aria-busy="true">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
            </div>
        );
    } else if (mode.name === 'totp-setup') {
        body = (
            <TotpSetup
                productName={productName}
                onStart={(password) => api.startTotpSetup(password ?? '')}
                onConfirm={api.confirmTotpSetup}
                onCancel={() => setMode({ name: 'idle' })}
                onDone={() => finish(DONE_KEY['totp-on'])}
            />
        );
    } else if (mode.name === 'codes') {
        body = <RecoveryCodesList codes={mode.codes} productName={productName} onDone={() => finish(mode.doneKey)} />;
    } else if (mode.name === 'confirm') {
        body = (
            <ConfirmForm
                action={mode.action}
                api={api}
                canEmailCode={status.email.enabled && api.sendEmailCode !== undefined}
                onCancel={() => setMode({ name: 'idle' })}
                onCodes={(codes) => setMode({ name: 'codes', codes, doneKey: DONE_KEY[mode.action] })}
                onDone={() => finish(DONE_KEY[mode.action])}
                onStale={() => finish(null)}
            />
        );
    } else {
        body = (
            <Overview
                status={status}
                locale={locale}
                onOpen={open}
                onResendEmailConfirmation={onResendEmailConfirmation}
            />
        );
    }

    return (
        <Panel title={t('shell.two-factor.settings.title')} description={t('shell.two-factor.settings.intro')}>
            <div className="flex flex-col gap-4">
                {doneKey !== null && mode.name === 'idle' && (
                    <p
                        ref={statusLine}
                        tabIndex={-1}
                        role="status"
                        className="rounded-control border border-positive/20 bg-positive-soft px-3 py-2 text-small text-positive outline-hidden"
                    >
                        {t(doneKey)}
                    </p>
                )}
                {body}
            </div>
        </Panel>
    );
}

interface OverviewProps {
    status: TwoFactorStatus;
    locale: string;
    onOpen: (mode: Mode) => void;
    onResendEmailConfirmation?: () => Promise<void>;
}

function Overview({ status, locale, onOpen, onResendEmailConfirmation }: Readonly<OverviewProps>): React.JSX.Element {
    const { t } = useTranslation();
    const methodsOn = Number(status.totp.enabled) + Number(status.email.enabled);
    const isLastRequired = status.required && methodsOn === 1;
    const lastHint = isLastRequired ? t('shell.two-factor.settings.required-last') : undefined;

    return (
        <div className="flex flex-col gap-4">
            {status.required && (
                <p className="rounded-control border border-info/20 bg-info-soft px-3 py-2 text-small text-info">
                    {t('shell.two-factor.settings.required')}
                </p>
            )}
            <ul className="flex flex-col divide-y divide-line">
                <MethodRow
                    title={t('shell.two-factor.method.totp')}
                    isOn={status.totp.enabled}
                    detail={
                        status.totp.enabled && status.totp.enabledAt !== null
                            ? t('shell.two-factor.settings.totp.on-since', {
                                  date: formatDay(status.totp.enabledAt, locale),
                              })
                            : t('shell.two-factor.settings.totp.description')
                    }
                    hint={status.totp.enabled ? lastHint : undefined}
                    action={
                        status.totp.enabled ? (
                            <Button
                                variant="secondary"
                                size="sm"
                                disabled={isLastRequired}
                                onClick={() => onOpen({ name: 'confirm', action: 'totp-off' })}
                            >
                                {t('shell.two-factor.turn-off')}
                            </Button>
                        ) : (
                            <Button variant="primary" size="sm" onClick={() => onOpen({ name: 'totp-setup' })}>
                                {t('shell.two-factor.turn-on')}
                            </Button>
                        )
                    }
                />
                {status.email.enabled || status.email.available ? (
                    <MethodRow
                        title={t('shell.two-factor.method.email')}
                        isOn={status.email.enabled}
                        detail={t('shell.two-factor.settings.email.description')}
                        hint={status.email.enabled ? lastHint : undefined}
                        action={
                            status.email.enabled ? (
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    disabled={isLastRequired}
                                    onClick={() => onOpen({ name: 'confirm', action: 'email-off' })}
                                >
                                    {t('shell.two-factor.turn-off')}
                                </Button>
                            ) : (
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => onOpen({ name: 'confirm', action: 'email-on' })}
                                >
                                    {t('shell.two-factor.turn-on')}
                                </Button>
                            )
                        }
                    />
                ) : (
                    // Identity refuses email codes for an unconfirmed address, so nothing here offers to turn them on:
                    // the row says what comes first and, where the app can, offers the confirmation link again.
                    <MethodRow
                        title={t('shell.two-factor.method.email')}
                        isOn={false}
                        detail={t('shell.two-factor.settings.email.unavailable')}
                        action={
                            onResendEmailConfirmation === undefined ? null : (
                                <ResendConfirmation onResend={onResendEmailConfirmation} />
                            )
                        }
                    />
                )}
                {methodsOn > 0 && (
                    <MethodRow
                        title={t('shell.two-factor.recovery-codes.title')}
                        detail={t('shell.two-factor.settings.recovery-codes.left', {
                            count: status.recoveryCodesLeft,
                        })}
                        hint={
                            status.recoveryCodesLeft <= 2
                                ? t('shell.two-factor.settings.recovery-codes.low')
                                : undefined
                        }
                        action={
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => onOpen({ name: 'confirm', action: 'renew-codes' })}
                            >
                                {t('shell.two-factor.settings.renew-codes.open')}
                            </Button>
                        }
                    />
                )}
            </ul>
        </div>
    );
}

function MethodRow({
    title,
    isOn,
    detail,
    hint,
    action,
}: Readonly<{ title: string; isOn?: boolean; detail: string; hint?: string; action: ReactNode }>): React.JSX.Element {
    const { t } = useTranslation();

    return (
        <li className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-body font-semibold text-ink">{title}</h3>
                    {isOn !== undefined && (
                        <Badge tone={isOn ? 'positive' : 'neutral'} hasDot>
                            {t(isOn ? 'shell.two-factor.on' : 'shell.two-factor.off')}
                        </Badge>
                    )}
                </div>
                <p className="text-small text-muted">{detail}</p>
                {hint !== undefined && <p className="text-small text-caution">{hint}</p>}
            </div>
            {action !== null && <div className="flex max-w-full shrink-0 flex-wrap gap-2">{action}</div>}
        </li>
    );
}

/** How long a sent confirmation link holds the button: identity sends at most one a minute and says nothing otherwise. */
const CONFIRMATION_RESEND_COOLDOWN_SECONDS = 60;

/** "Send the confirmation link again", with what happened under it. */
function ResendConfirmation({ onResend }: Readonly<{ onResend: () => Promise<void> }>): React.JSX.Element {
    const { t } = useTranslation();
    const [isSending, setIsSending] = useState(false);
    const [resultKey, setResultKey] = useState<string | null>(null);
    const [hasFailed, setHasFailed] = useState(false);
    const cooldown = useCountdown();

    const send = (): void => {
        if (isSending || cooldown.secondsLeft > 0) return;

        setIsSending(true);
        setResultKey(null);
        onResend()
            .then(
                () => {
                    setHasFailed(false);
                    setResultKey('shell.two-factor.settings.email.resent');
                    cooldown.start(CONFIRMATION_RESEND_COOLDOWN_SECONDS);
                },
                (error: unknown) => {
                    const refusal = twoFactorRefusalOf(error);
                    setHasFailed(true);
                    setResultKey(
                        refusal === 'rate-limited' || refusal === 'unavailable'
                            ? TWO_FACTOR_REFUSAL_KEY[refusal]
                            : 'shell.two-factor.settings.email.resend-failed',
                    );
                },
            )
            .finally(() => setIsSending(false));
    };

    return (
        <div className="flex max-w-full flex-col items-start gap-1.5">
            <Button
                variant="secondary"
                size="sm"
                isLoading={isSending}
                disabled={cooldown.secondsLeft > 0}
                onClick={send}
            >
                {t('shell.two-factor.settings.email.resend')}
            </Button>
            {resultKey !== null && (
                <p
                    role={hasFailed ? 'alert' : 'status'}
                    className={cn('max-w-72 text-small', hasFailed ? 'text-critical' : 'text-muted')}
                >
                    {t(resultKey)}
                </p>
            )}
        </div>
    );
}

interface ConfirmFormProps {
    action: ConfirmAction;
    api: TwoFactorSettingsApi;
    canEmailCode: boolean;
    onCancel: () => void;
    onCodes: (codes: readonly string[]) => void;
    onDone: () => void;
    /** Identity refused email codes the status said were available: the address is no longer confirmed. */
    onStale: () => void;
}

/** The change already happened elsewhere (another tab): nothing to do here but show the state as it is. */
const ALREADY_DONE: ReadonlySet<string> = new Set(['already-enabled', 'not-enabled']);

/** The password, and a current code where the change could remove the second step, before a change is made. */
function ConfirmForm({
    action,
    api,
    canEmailCode,
    onCancel,
    onCodes,
    onDone,
    onStale,
}: Readonly<ConfirmFormProps>): React.JSX.Element {
    const { t } = useTranslation();
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [passwordErrorKey, setPasswordErrorKey] = useState<string | null>(null);
    const [codeErrorKey, setCodeErrorKey] = useState<string | null>(null);
    const [formErrorKey, setFormErrorKey] = useState<string | null>(null);
    const [isBusy, setIsBusy] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [hasSent, setHasSent] = useState(false);
    const cooldown = useCountdown();
    const headingId = useId();
    const passwordField = useRef<HTMLInputElement>(null);
    const codeField = useRef<HTMLInputElement>(null);
    const needsCode = action !== 'email-on';

    useEffect(() => {
        passwordField.current?.focus();
    }, []);

    const run = async (): Promise<void> => {
        switch (action) {
            case 'totp-off':
                await api.turnOffTotp(password, code);
                onDone();
                return;
            case 'email-on': {
                const { recoveryCodes } = await api.turnOnEmail(password);

                if (recoveryCodes.length > 0) {
                    onCodes(recoveryCodes);
                } else {
                    onDone();
                }

                return;
            }
            case 'email-off':
                await api.turnOffEmail(password, code);
                onDone();
                return;
            case 'renew-codes':
                onCodes((await api.renewRecoveryCodes(password, code)).recoveryCodes);
                return;
        }
    };

    const submit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();
        setFormErrorKey(null);
        const isPasswordMissing = password.length === 0;
        const isCodeMissing = needsCode && code.length === 0;
        setPasswordErrorKey(isPasswordMissing ? 'shell.two-factor.error.password-required' : null);
        setCodeErrorKey(isCodeMissing ? 'shell.two-factor.error.code-required' : null);

        if (isPasswordMissing || isCodeMissing) return;

        setIsBusy(true);
        run()
            .catch((error: unknown) => {
                const refusal = twoFactorRefusalOf(error);

                if (refusal !== null && ALREADY_DONE.has(refusal)) {
                    onDone();
                } else if (action === 'email-on' && refusal === 'email-unavailable') {
                    onStale();
                } else if (refusal === 'password-incorrect') {
                    setPassword('');
                    setPasswordErrorKey(TWO_FACTOR_REFUSAL_KEY[refusal]);
                    passwordField.current?.focus();
                } else if (refusal === 'code-incorrect') {
                    setCode('');
                    setCodeErrorKey(TWO_FACTOR_REFUSAL_KEY[refusal]);
                    codeField.current?.focus();
                } else {
                    setFormErrorKey(
                        refusal === null ? 'shell.two-factor.error.failed' : TWO_FACTOR_REFUSAL_KEY[refusal],
                    );
                }
            })
            .finally(() => setIsBusy(false));
    };

    const sendEmailCode = (): void => {
        if (api.sendEmailCode === undefined || isSending || cooldown.secondsLeft > 0) return;

        setIsSending(true);
        api.sendEmailCode()
            .then(
                () => {
                    setHasSent(true);
                    cooldown.start(EMAIL_CODE_COOLDOWN_SECONDS);
                },
                (error: unknown) => {
                    const refusal = twoFactorRefusalOf(error);

                    if (refusal === 'email-code-cooldown') {
                        setHasSent(true);
                        cooldown.start(
                            twoFactorRefusalDetail(error, 'retryAfterSeconds') ?? EMAIL_CODE_COOLDOWN_SECONDS,
                        );

                        return;
                    }

                    setFormErrorKey(
                        refusal === null ? 'shell.two-factor.error.send-failed' : TWO_FACTOR_REFUSAL_KEY[refusal],
                    );
                },
            )
            .finally(() => setIsSending(false));
    };

    return (
        <form
            className="flex flex-col gap-4"
            aria-labelledby={headingId}
            noValidate
            onSubmit={submit}
            onKeyDown={(event) => {
                if (event.key === 'Escape' && !isBusy) {
                    event.stopPropagation();
                    onCancel();
                }
            }}
        >
            <p id={headingId} className="text-body text-ink-soft">
                {t(CONFIRM_INTRO_KEY[action])}
            </p>
            <TextField
                ref={passwordField}
                label={t('shell.two-factor.password.label')}
                name="current-password"
                type="password"
                autoComplete="current-password"
                value={password}
                error={passwordErrorKey === null ? undefined : t(passwordErrorKey)}
                onChange={(event) => {
                    setPassword(event.target.value);
                    setPasswordErrorKey(null);
                }}
            />
            {needsCode && (
                <div className="flex flex-col gap-2">
                    <TextField
                        ref={codeField}
                        label={t('shell.two-factor.code.label')}
                        name="one-time-code"
                        autoComplete="one-time-code"
                        autoCapitalize="off"
                        spellCheck={false}
                        hint={t('shell.two-factor.settings.code-hint')}
                        value={code}
                        error={codeErrorKey === null ? undefined : t(codeErrorKey)}
                        onChange={(event) => {
                            setCode(normalizeAnyTwoFactorCode(event.target.value));
                            setCodeErrorKey(null);
                        }}
                    />
                    {canEmailCode && (
                        <div className="flex flex-wrap items-center gap-3">
                            <Button
                                variant="link"
                                onClick={sendEmailCode}
                                disabled={isSending || cooldown.secondsLeft > 0}
                            >
                                {t(
                                    hasSent
                                        ? 'shell.two-factor.challenge.email.resend'
                                        : 'shell.two-factor.challenge.email.send',
                                )}
                            </Button>
                            {hasSent && (
                                <span role="status" className="text-small text-muted">
                                    {cooldown.secondsLeft > 0
                                        ? t('shell.two-factor.challenge.email.sent-wait', {
                                              seconds: cooldown.secondsLeft,
                                          })
                                        : t('shell.two-factor.challenge.email.sent')}
                                </span>
                            )}
                        </div>
                    )}
                </div>
            )}
            {formErrorKey !== null && (
                <p role="alert" className="text-small text-critical">
                    {t(formErrorKey)}
                </p>
            )}
            <div className="flex flex-wrap gap-3">
                <Button
                    type="submit"
                    variant={action === 'email-on' || action === 'renew-codes' ? 'primary' : 'danger'}
                    isLoading={isBusy}
                >
                    {t(CONFIRM_SUBMIT_KEY[action])}
                </Button>
                <Button variant="ghost" onClick={onCancel} disabled={isBusy}>
                    {t('shell.two-factor.cancel')}
                </Button>
            </div>
        </form>
    );
}

/** A day in the reader's language. A time the browser cannot read is shown as it came rather than as "Invalid Date". */
function formatDay(iso: string, locale: string): string {
    const at = new Date(iso);

    return Number.isNaN(at.getTime()) ? iso : formatDate(at, locale, { dateStyle: 'medium' });
}
