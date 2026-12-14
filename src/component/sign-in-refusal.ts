/**
 * Why a sign-in was refused, in words the reader can act on. The app's sign-in form maps what its BFF (or identity)
 * answered onto one of these and shows {@link SIGN_IN_REFUSAL_KEY}'s sentence, in `web-shell`, rather than identity's
 * English.
 *
 * - `credentials-incorrect`: no account in that workspace opens with that email and password. **One refusal for an
 *   unknown workspace, an unknown email and a wrong password**, as identity sends it, so sign-in says nothing about
 *   which workspaces exist or who is in them.
 * - `workspace-inactive`: the password was right but the workspace is suspended or being deleted.
 * - `account-inactive`: the password was right but this person's place in the workspace is suspended or pending.
 * - `rate-limited`: too many attempts; trying again in a minute works.
 * - `unavailable`: sign-in could not be reached (identity slow or down, the BFF unreachable). Not the person's doing.
 */
export type SignInRefusal =
    'credentials-incorrect' | 'workspace-inactive' | 'account-inactive' | 'rate-limited' | 'unavailable';

/** The `web-shell` sentence for each refusal. */
export const SIGN_IN_REFUSAL_KEY: Readonly<Record<SignInRefusal, string>> = {
    'credentials-incorrect': 'shell.sign-in.refusal.credentials-incorrect',
    'workspace-inactive': 'shell.sign-in.refusal.workspace-inactive',
    'account-inactive': 'shell.sign-in.refusal.account-inactive',
    'rate-limited': 'shell.sign-in.refusal.rate-limited',
    unavailable: 'shell.sign-in.refusal.unavailable',
};

/**
 * The `web-shell` sentence for a refusal on a form that shows no workspace field (a site that signs into one fixed
 * workspace: Baasi, a shop, a clinic). Only wrong credentials differ: the plain sentence names a workspace the page
 * never asked for. Mirrors `PasswordResetRequestForm`'s `intro-email-only`.
 */
export function signInRefusalKey(refusal: SignInRefusal, options: { isWorkspaceShown: boolean }): string {
    return refusal === 'credentials-incorrect' && !options.isWorkspaceShown
        ? 'shell.sign-in.refusal.credentials-incorrect-email-only'
        : SIGN_IN_REFUSAL_KEY[refusal];
}

/**
 * The `IdentityRefusal` values a sign-in can carry in `details.reason`, written out because this entry point must not
 * import `@iveri/contracts` (see the repo guide), as `deleteAccountOutcomeOf` does.
 */
const NAMED_REASONS: ReadonlySet<string> = new Set(['credentials-incorrect', 'workspace-inactive', 'account-inactive']);

/** A refusal identity's BFF answers for its own dependencies: 502 and 503, and a request that never got an answer. */
const UNAVAILABLE_STATUSES: ReadonlySet<number> = new Set([0, 502, 503, 504]);

/**
 * Reads what a sign-in request threw into a {@link SignInRefusal}, from any app's client error: a numeric `status`
 * and, where there is one, `details.reason` (or the error's own `reason`). Null for anything else (a 400 the form should have caught, a 500), which
 * the app says in its own fallback.
 *
 * A 401 is `credentials-incorrect` whether or not it names a reason: on a sign-in, an identity older than the reasons
 * answers every wrong combination with a bare 401. A 403 without a named reason is null, because it may be the BFF's
 * own CSRF refusal rather than the account's standing. Status 0 is the convention every app's client uses for a
 * request that reached no server.
 */
export function signInRefusalOf(error: unknown): SignInRefusal | null {
    if (typeof error !== 'object' || error === null || !('status' in error) || typeof error.status !== 'number') {
        return null;
    }

    const { status } = error;
    const reason = reasonOf(error);

    if (reason !== null && NAMED_REASONS.has(reason)) {
        return reason as SignInRefusal;
    }

    if (status === 429) {
        return 'rate-limited';
    }

    if (status === 401) {
        return 'credentials-incorrect';
    }

    return UNAVAILABLE_STATUSES.has(status) ? 'unavailable' : null;
}

/**
 * Whether asking "who is signed in" failed because sign-in could not be reached, rather than because nobody is
 * signed in. An app's session provider shows `SessionUnavailable` for this instead of the sign-in page: a BFF answers
 * 503 when identity cannot renew a session, and that person is still signed in.
 */
export function isSignInUnavailable(error: unknown): boolean {
    return signInRefusalOf(error) === 'unavailable';
}

/**
 * The refusal's reason: `details.reason`, where most apps' `ApiError` keeps the service's details, or a string
 * `reason` of its own, which the Baasi and Ezo apps lift out of them.
 */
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
