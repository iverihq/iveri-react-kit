/**
 * What a deletion request came to. The app maps identity's `DELETE /auth/me` onto these: 204 is `deleted`, a 403 with
 * `details.reason` `password-incorrect` or `not-self-registered` is that reason, 429 is `rate-limited`, anything else
 * (a network failure, a 5xx) is `failed`.
 */
export type DeleteAccountOutcome = 'deleted' | 'password-incorrect' | 'not-self-registered' | 'rate-limited' | 'failed';

/**
 * Reads what `DELETE /auth/me` refused with into an outcome, from anything an app's client threw: a `status` and,
 * on a 403, identity's `details.reason`. The reasons are `IdentityRefusal` values from `@iveri/contracts/identity`,
 * written out because this entry point must not import contracts (see the repo guide). Anything without a status
 * (a dropped connection) or with another one is `failed`.
 */
export function deleteAccountOutcomeOf(error: unknown): DeleteAccountOutcome {
    if (typeof error !== 'object' || error === null || !('status' in error)) {
        return 'failed';
    }

    const { status } = error;

    if (status === 429) {
        return 'rate-limited';
    }

    if (status !== 403 || !('details' in error) || typeof error.details !== 'object' || error.details === null) {
        return 'failed';
    }

    const reason = 'reason' in error.details ? error.details.reason : undefined;

    if (reason === 'password-incorrect' || reason === 'not-self-registered') {
        return reason;
    }

    return 'failed';
}
