import type { SignInStep } from './sign-in-step.js';
import type {
    TwoFactorMethod,
    TwoFactorRecoveryCodes,
    TwoFactorStatus,
    TwoFactorTotpSetup,
} from './two-factor.type.js';
import { TwoFactorChallengeForm } from './TwoFactorChallengeForm.js';
import { TwoFactorEnrollment } from './TwoFactorEnrollment.js';

/** The calls a sign-in page makes after the password, to its BFF's `/session/sign-in/*` routes. */
export interface TwoFactorSignInApi<TPrincipal> {
    /** `POST /session/sign-in/two-factor` `{ method, code }`, answering the principal. */
    verify: (method: TwoFactorMethod, code: string) => Promise<TPrincipal>;
    /** `POST /session/sign-in/two-factor/email-code`. */
    sendEmailCode: () => Promise<void>;
    /** `POST /session/sign-in/two-factor-enrollment/totp/setup`. */
    startEnrollment: () => Promise<TwoFactorTotpSetup>;
    /** `POST /session/sign-in/two-factor-enrollment/totp/confirm` `{ setupId, code }`. */
    confirmEnrollment: (setupId: string, code: string) => Promise<TwoFactorRecoveryCodes & { principal: TPrincipal }>;
    /**
     * `GET /session/sign-in/two-factor-enrollment`. With `enableEnrollmentEmail`, lets the required setup offer email
     * codes beside the app where the address is confirmed; without them, only the app is offered.
     */
    enrollmentStatus?: () => Promise<TwoFactorStatus>;
    /** `POST /session/sign-in/two-factor-enrollment/email`, answering the recovery codes and no session. */
    enableEnrollmentEmail?: () => Promise<TwoFactorRecoveryCodes>;
}

interface TwoFactorSignInStepProps<TPrincipal> {
    step: Exclude<SignInStep<TPrincipal>, { kind: 'signed-in' }>;
    api: TwoFactorSignInApi<TPrincipal>;
    productName: string;
    /** The person is signed in: the app keeps the principal and leaves the sign-in page. */
    onSignedIn: (principal: TPrincipal) => void;
    /** Back to the password. */
    onRestart: () => void;
}

/**
 * What a sign-in page shows in place of its password form once the password was right and more is due: the code, or
 * the setup the workspace requires. Goes inside `SignInLayout`, whose heading comes from `useSignInStep().headingKey`.
 */
export function TwoFactorSignInStep<TPrincipal>({
    step,
    api,
    productName,
    onSignedIn,
    onRestart,
}: Readonly<TwoFactorSignInStepProps<TPrincipal>>): React.JSX.Element {
    if (step.kind === 'two-factor') {
        return (
            <TwoFactorChallengeForm
                challenge={step.challenge}
                onVerify={async (method, code) => onSignedIn(await api.verify(method, code))}
                onSendEmailCode={api.sendEmailCode}
                onRestart={onRestart}
            />
        );
    }

    return (
        <TwoFactorEnrollment
            enrollment={step.enrollment}
            productName={productName}
            onStart={api.startEnrollment}
            onConfirm={api.confirmEnrollment}
            onSignedIn={onSignedIn}
            onRestart={onRestart}
            onReadStatus={api.enrollmentStatus}
            onEnableEmail={api.enableEnrollmentEmail}
        />
    );
}
