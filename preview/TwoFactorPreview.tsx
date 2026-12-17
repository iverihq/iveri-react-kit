import { useMemo, useState } from 'react';

import { SignInLayout } from '../src/component/index.js';
import { LocaleProvider, LocaleSelect, useTranslation } from '../src/i18n/index.js';
import {
    TwoFactorSettings,
    TwoFactorSignInStep,
    useSignInStep,
    type TwoFactorSettingsApi,
    type TwoFactorSignInApi,
    type TwoFactorMethod,
    type TwoFactorStatus,
    type TwoFactorTotpSetup,
    WorkspaceTwoFactorSetting,
    type WorkspaceSecuritySettings,
    type WorkspaceTwoFactorApi,
} from '../src/two-factor/index.js';

// The `shell.two-factor.*` strings as seeded into `web-shell`, copied here so the screens can be looked at in all
// three languages without the localization service. An app reads them from its pulled catalogue instead.
import catalog from './two-factor-catalog.json' with { type: 'json' };

/** A stand-in QR code: a grid of squares, as identity's SVG draws one. */
const QR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21" shape-rendering="crispEdges"><rect width="21" height="21" fill="#fff"/>${Array.from(
    { length: 120 },
    (_, index) => `<rect x="${(index * 7) % 21}" y="${Math.floor((index * 7) / 21) % 21}" width="1" height="1"/>`,
).join('')}</svg>`;

const wait = (ms = 400): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, ms);
    });

/** What an app's client throws: a status and identity's details. */
class Refusal extends Error {
    constructor(
        readonly status: number,
        readonly details: Record<string, unknown>,
    ) {
        super(String(details.reason));
    }
}

const SETUP = (): TwoFactorTotpSetup => ({
    setupId: 'setup-1',
    secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
    otpauthUri: 'otpauth://totp/Iveri:demo?secret=JBSWY3DPEHPK3PXP',
    qrCodeSvg: QR_SVG,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
});
const CODES = ['7f3k-9q2m', 'h8d2-p4xa', 'm2n7-c6vb', 'q9w3-e5rt', 'z1x8-l0kp', 'a4s6-d7fg', 'u2i9-o3py', 'b5n1-m8vc'];
const wrong = (attemptsLeft: number): Refusal =>
    new Refusal(401, { reason: 'two-factor-code-incorrect', attemptsLeft });

/**
 * The code is 123456; anything else is refused, and the fourth wrong one ends the sign-in. `?two-factor=unconfirmed`
 * stands for a person whose address is not confirmed, so the required setup offers only the app.
 */
function SignInPreview({ isEmailConfirmed }: Readonly<{ isEmailConfirmed: boolean }>): React.JSX.Element {
    const { t } = useTranslation();
    const steps = useSignInStep<{ name: string }>();
    const [signedIn, setSignedIn] = useState<string | null>(null);
    const signIn = useMemo<TwoFactorSignInApi<{ name: string }>>(() => {
        const left = { tries: 3 };

        return {
            verify: async (_method: TwoFactorMethod, code: string): Promise<{ name: string }> => {
                await wait();
                if (code === '123456' || code.includes('-')) return { name: 'Nino' };
                left.tries -= 1;
                throw left.tries < 0
                    ? new Refusal(401, { reason: 'two-factor-attempts-exhausted' })
                    : wrong(left.tries);
            },
            sendEmailCode: (): Promise<void> => wait(),
            startEnrollment: async (): Promise<TwoFactorTotpSetup> => {
                await wait();
                return SETUP();
            },
            confirmEnrollment: async (
                _setupId: string,
                code: string,
            ): Promise<{ recoveryCodes: string[]; principal: { name: string } }> => {
                await wait();
                if (code !== '123456') throw new Refusal(400, { reason: 'two-factor-code-incorrect' });
                return { recoveryCodes: CODES, principal: { name: 'Nino' } };
            },
            enrollmentStatus: async (): Promise<TwoFactorStatus> => {
                await wait(200);
                return {
                    totp: { enabled: false, enabledAt: null },
                    email: { enabled: false, available: isEmailConfirmed },
                    recoveryCodesLeft: 0,
                    required: true,
                };
            },
            enableEnrollmentEmail: async (): Promise<{ recoveryCodes: string[] }> => {
                await wait();
                return { recoveryCodes: CODES };
            },
        };
    }, [isEmailConfirmed]);

    return (
        <SignInLayout
            productName="Iveri HR"
            strapline="Everything your people need, in one place."
            heading={steps.headingKey === null ? 'Sign in' : t(steps.headingKey)}
        >
            {signedIn !== null && <p role="status">Signed in as {signedIn}.</p>}
            {steps.pending === null ? (
                <div className="flex flex-col gap-3">
                    <button
                        type="button"
                        className="rounded-control border border-line px-3 py-2"
                        onClick={() =>
                            steps.take({
                                twoFactor: {
                                    methods: ['totp', 'email', 'recovery-code'],
                                    expiresAt: new Date(Date.now() + 600_000).toISOString(),
                                },
                            })
                        }
                    >
                        Password accepted: ask for a code
                    </button>
                    <button
                        type="button"
                        className="rounded-control border border-line px-3 py-2"
                        onClick={() =>
                            steps.take({
                                twoFactorEnrollment: { expiresAt: new Date(Date.now() + 600_000).toISOString() },
                            })
                        }
                    >
                        Password accepted: workspace requires setup
                    </button>
                </div>
            ) : (
                <TwoFactorSignInStep
                    step={steps.pending}
                    api={signIn}
                    productName="Iveri HR"
                    onSignedIn={(principal) => {
                        steps.restart();
                        setSignedIn(principal.name);
                    }}
                    onRestart={steps.restart}
                />
            )}
        </SignInLayout>
    );
}

/**
 * Settings against an in-memory account: the password is "pw", any code 123456. `?two-factor=settings-unconfirmed`
 * starts with the address unconfirmed; "Send the confirmation link again" confirms it, which the panel sees the next
 * time the window gains focus (click into the address bar and back).
 */
function SettingsPreview({ isEmailConfirmed }: Readonly<{ isEmailConfirmed: boolean }>): React.JSX.Element {
    const { api, resendConfirmation } = useMemo(() => {
        const confirmation = { isConfirmed: isEmailConfirmed };
        const state: TwoFactorStatus = {
            totp: { enabled: false, enabledAt: null },
            email: { enabled: false, available: confirmation.isConfirmed },
            recoveryCodesLeft: 0,
            required: false,
        };
        const check = (password: string, code?: string): void => {
            if (password !== 'pw') throw new Refusal(403, { reason: 'password-incorrect' });
            if (code !== undefined && code !== '123456')
                throw new Refusal(403, { reason: 'two-factor-code-incorrect' });
        };
        const firstCodes = (): string[] => {
            const isFirst = !state.totp.enabled && !state.email.enabled;
            if (isFirst) state.recoveryCodesLeft = CODES.length;
            return isFirst ? CODES : [];
        };

        const settings: TwoFactorSettingsApi = {
            status: async (): Promise<TwoFactorStatus> => {
                await wait(200);
                state.email.available = confirmation.isConfirmed;
                return structuredClone(state);
            },
            startTotpSetup: async (password: string): Promise<TwoFactorTotpSetup> => {
                await wait();
                check(password);
                return SETUP();
            },
            confirmTotpSetup: async (_id: string, code: string): Promise<{ recoveryCodes: string[] }> => {
                await wait();
                if (code !== '123456') throw new Refusal(400, { reason: 'two-factor-code-incorrect' });
                const recoveryCodes = firstCodes();
                state.totp = { enabled: true, enabledAt: new Date().toISOString() };
                return { recoveryCodes };
            },
            turnOffTotp: async (password: string, code: string): Promise<void> => {
                await wait();
                check(password, code);
                state.totp = { enabled: false, enabledAt: null };
                if (!state.email.enabled) state.recoveryCodesLeft = 0;
            },
            turnOnEmail: async (password: string): Promise<{ recoveryCodes: string[] }> => {
                await wait();
                check(password);
                const recoveryCodes = firstCodes();
                state.email.enabled = true;
                return { recoveryCodes };
            },
            turnOffEmail: async (password: string, code: string): Promise<void> => {
                await wait();
                check(password, code);
                state.email.enabled = false;
                if (!state.totp.enabled) state.recoveryCodesLeft = 0;
            },
            renewRecoveryCodes: async (password: string, code: string): Promise<{ recoveryCodes: string[] }> => {
                await wait();
                check(password, code);
                state.recoveryCodesLeft = CODES.length;
                return { recoveryCodes: CODES };
            },
            sendEmailCode: (): Promise<void> => wait(),
        };
        const resend = async (): Promise<void> => {
            await wait();
            confirmation.isConfirmed = true;
        };

        return { api: settings, resendConfirmation: resend };
    }, [isEmailConfirmed]);

    return (
        <div className="mx-auto max-w-3xl px-4 py-10">
            <TwoFactorSettings
                api={api}
                productName="Iveri HR"
                onResendEmailConfirmation={isEmailConfirmed ? undefined : resendConfirmation}
            />
        </div>
    );
}

/**
 * The workspace rule against an in-memory workspace. `?two-factor=workspace-locked` is Iveri's operator workspace,
 * `?two-factor=workspace-refused` one whose change identity refuses as locked, `?two-factor=workspace-read-only` a
 * member without `tenant:update`.
 */
function WorkspacePreview({ variant }: Readonly<{ variant: string }>): React.JSX.Element {
    const api = useMemo<WorkspaceTwoFactorApi>(() => {
        const state: WorkspaceSecuritySettings = {
            twoFactorRequired: variant === 'workspace-locked' || variant === 'workspace-refused',
            isLocked: variant === 'workspace-locked',
        };

        return {
            read: async (): Promise<WorkspaceSecuritySettings> => {
                await wait(200);
                return { ...state };
            },
            update: async (twoFactorRequired: boolean): Promise<WorkspaceSecuritySettings> => {
                await wait();
                if (variant === 'workspace-refused') throw new Refusal(409, { reason: 'two-factor-policy-locked' });
                state.twoFactorRequired = twoFactorRequired;
                return { ...state };
            },
        };
    }, [variant]);

    return (
        <div className="mx-auto max-w-3xl px-4 py-10">
            <WorkspaceTwoFactorSetting api={api} canChange={variant !== 'workspace-read-only'} />
        </div>
    );
}

/**
 * `?two-factor` (sign-in step), `?two-factor=unconfirmed`, `?two-factor=settings`, `?two-factor=settings-unconfirmed`
 * and `?two-factor=workspace…`, in
 * English, Russian or Georgian.
 */
export function TwoFactorPreview(): React.JSX.Element {
    const view = new URLSearchParams(window.location.search).get('two-factor') ?? '';
    let screen: React.JSX.Element;

    if (view.startsWith('settings')) {
        screen = <SettingsPreview isEmailConfirmed={view !== 'settings-unconfirmed'} />;
    } else if (view.startsWith('workspace')) {
        screen = <WorkspacePreview variant={view} />;
    } else {
        screen = <SignInPreview isEmailConfirmed={view !== 'unconfirmed'} />;
    }

    return (
        <LocaleProvider catalog={catalog} storageKey="two-factor-preview">
            <div className="flex justify-end px-3 pt-3">
                <LocaleSelect label="Language" className="w-40" />
            </div>
            {screen}
        </LocaleProvider>
    );
}
