import type { TwoFactorChallenge } from './two-factor.type.js';

/**
 * Where a sign-in stands after the password: signed in, a code to enter, or two-factor to set up first (the workspace
 * requires it and this person has none).
 */
export type SignInStep<TPrincipal> =
    | { kind: 'signed-in'; principal: TPrincipal }
    | { kind: 'two-factor'; challenge: TwoFactorChallenge }
    | { kind: 'two-factor-enrollment'; enrollment: TwoFactorEnrollmentAnswer };

/**
 * What sign-in answers when the workspace requires two-factor and the person has to set an authenticator app up before
 * going in. The BFF keeps identity's enrollment token to itself.
 */
export interface TwoFactorEnrollmentAnswer {
    /** ISO time after which the password has to be entered again. */
    expiresAt: string;
}

/**
 * What a BFF's `POST /session/sign-in` answers (and accepting an invitation, or registering): the principal when the
 * password was enough, else the step still missing. A principal never has the `twoFactor` or `twoFactorEnrollment` key.
 */
export type SignInAnswer<TPrincipal> =
    TPrincipal | { twoFactor: TwoFactorChallenge } | { twoFactorEnrollment: TwoFactorEnrollmentAnswer };

/**
 * Reads a sign-in answer into a {@link SignInStep}. A BFF answers the principal when nothing more is due, and an object
 * carrying `twoFactor` or `twoFactorEnrollment` when it is.
 */
export function signInStepOf<TPrincipal extends object>(answer: SignInAnswer<TPrincipal>): SignInStep<TPrincipal> {
    if ('twoFactor' in answer && isChallenge(answer.twoFactor)) {
        return { kind: 'two-factor', challenge: answer.twoFactor };
    }

    if ('twoFactorEnrollment' in answer) {
        return { kind: 'two-factor-enrollment', enrollment: answer.twoFactorEnrollment };
    }

    return { kind: 'signed-in', principal: answer as TPrincipal };
}

function isChallenge(value: unknown): value is TwoFactorChallenge {
    return typeof value === 'object' && value !== null && 'methods' in value && Array.isArray(value.methods);
}
