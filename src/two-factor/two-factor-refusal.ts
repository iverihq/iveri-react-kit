/**
 * Why a two-factor step was refused, in words the reader can act on. The screens read what an app's client threw
 * (a numeric `status` and `details.reason`) into one of these with {@link twoFactorRefusalOf} and show
 * {@link TWO_FACTOR_REFUSAL_KEY}'s `web-shell` sentence, never a service's English.
 *
 * - `code-incorrect`: the code does not match (a typo, an old code, a used recovery code).
 * - `challenge-expired`: the sign-in waited too long between the password and the code; the password is due again.
 * - `attempts-exhausted`: too many wrong codes for this sign-in; the password is due again.
 * - `enrollment-required`: the workspace requires two-factor and this session began with a password alone; sign in
 *   again and set it up.
 * - `required`: the workspace requires two-factor, so the person's last method cannot be turned off.
 * - `email-unavailable`: email codes cannot be used, because the address is not confirmed or the method is off.
 * - `method-unavailable`: this sign-in does not offer the method answered with.
 * - `email-code-cooldown`: a code was emailed less than a minute ago.
 * - `setup-expired`: the authenticator setup ran out (ten minutes) or was replaced; start it again.
 * - `already-enabled`: an authenticator app is already on (another tab turned it on).
 * - `not-enabled`: nothing to act on, the method is already off.
 * - `password-incorrect`: a settings change asked for the current password and it was wrong.
 * - `rate-limited`: too many attempts; a minute later works.
 * - `unavailable`: sign-in could not be reached. Not the person's doing.
 */
export type TwoFactorRefusal =
    | 'code-incorrect'
    | 'challenge-expired'
    | 'attempts-exhausted'
    | 'enrollment-required'
    | 'required'
    | 'email-unavailable'
    | 'method-unavailable'
    | 'email-code-cooldown'
    | 'setup-expired'
    | 'already-enabled'
    | 'not-enabled'
    | 'password-incorrect'
    | 'rate-limited'
    | 'unavailable';

/** The `web-shell` sentence for each refusal. */
export const TWO_FACTOR_REFUSAL_KEY: Readonly<Record<TwoFactorRefusal, string>> = {
    'code-incorrect': 'shell.two-factor.refusal.code-incorrect',
    'challenge-expired': 'shell.two-factor.refusal.challenge-expired',
    'attempts-exhausted': 'shell.two-factor.refusal.attempts-exhausted',
    'enrollment-required': 'shell.two-factor.refusal.enrollment-required',
    required: 'shell.two-factor.refusal.required',
    'email-unavailable': 'shell.two-factor.refusal.email-unavailable',
    'method-unavailable': 'shell.two-factor.refusal.method-unavailable',
    'email-code-cooldown': 'shell.two-factor.refusal.email-code-cooldown',
    'setup-expired': 'shell.two-factor.refusal.setup-expired',
    'already-enabled': 'shell.two-factor.refusal.already-enabled',
    'not-enabled': 'shell.two-factor.refusal.not-enabled',
    'password-incorrect': 'shell.two-factor.refusal.password-incorrect',
    'rate-limited': 'shell.two-factor.refusal.rate-limited',
    unavailable: 'shell.two-factor.refusal.unavailable',
};

/**
 * Identity's `details.reason` for each refusal it names. The values are `IdentityRefusal` members written out, because
 * this entry point must not import `@iveri/contracts`.
 */
const REASONS: Readonly<Record<string, TwoFactorRefusal>> = {
    'two-factor-code-incorrect': 'code-incorrect',
    'two-factor-challenge-expired': 'challenge-expired',
    'two-factor-attempts-exhausted': 'attempts-exhausted',
    'two-factor-enrollment-required': 'enrollment-required',
    'two-factor-required': 'required',
    'two-factor-email-unavailable': 'email-unavailable',
    'two-factor-method-unavailable': 'method-unavailable',
    'two-factor-email-code-cooldown': 'email-code-cooldown',
    'two-factor-setup-expired': 'setup-expired',
    'two-factor-already-enabled': 'already-enabled',
    'two-factor-not-enabled': 'not-enabled',
    'password-incorrect': 'password-incorrect',
};

const UNAVAILABLE_STATUSES: ReadonlySet<number> = new Set([0, 502, 503, 504]);

/**
 * Reads what a two-factor request threw into a {@link TwoFactorRefusal}: `details.reason` (or the error's own string
 * `reason`) when it names one, else 429 and the statuses of an unreachable sign-in. Null for anything else, which the
 * screens say as "something went wrong".
 *
 * A bare 401 is **not** read as a wrong code: on these routes it is the BFF saying the sign-in or the session is gone,
 * and calling it a typo would send the person round the same field for ever.
 */
export function twoFactorRefusalOf(error: unknown): TwoFactorRefusal | null {
    if (typeof error !== 'object' || error === null) {
        return null;
    }

    const reason = reasonOf(error);

    if (reason !== null && reason in REASONS) {
        return REASONS[reason] ?? null;
    }

    if (!('status' in error) || typeof error.status !== 'number') {
        return null;
    }

    if (error.status === 429) {
        return 'rate-limited';
    }

    return UNAVAILABLE_STATUSES.has(error.status) ? 'unavailable' : null;
}

/**
 * A number identity puts in `details` beside a refusal: `attemptsLeft` with a wrong sign-in code,
 * `retryAfterSeconds` with the email cool-down. Null when absent or not a whole number.
 */
export function twoFactorRefusalDetail(error: unknown, name: 'attemptsLeft' | 'retryAfterSeconds'): number | null {
    if (typeof error !== 'object' || error === null || !('details' in error)) return null;

    const { details } = error;

    if (typeof details !== 'object' || details === null || !(name in details)) return null;

    const value: unknown = (details as Record<string, unknown>)[name];

    return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;
}

/** Whether a refusal ends the sign-in: the password has to be entered again. */
export function endsTwoFactorSignIn(refusal: TwoFactorRefusal | null): boolean {
    return refusal === 'challenge-expired' || refusal === 'attempts-exhausted';
}

function reasonOf(error: object): string | null {
    if (
        'details' in error &&
        typeof error.details === 'object' &&
        error.details !== null &&
        'reason' in error.details
    ) {
        const nested = error.details.reason;

        if (typeof nested === 'string') return nested;
    }

    return 'reason' in error && typeof error.reason === 'string' ? error.reason : null;
}
