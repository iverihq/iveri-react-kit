import { twoFactorRefusalOf } from './two-factor-refusal.js';

/**
 * A workspace's sign-in rule, as `GET` and `PUT /tenants/current/security` answer it. Written out structurally, like the
 * other two-factor shapes, because the kit's root must not import `@iveri/contracts`; it matches
 * `TenantSecuritySettings` field for field.
 */
export interface WorkspaceSecuritySettings {
    /** Everyone must pass a second step to sign in. */
    twoFactorRequired: boolean;
    /** Iveri's operator workspace always requires it, and the setting cannot be changed there. */
    isLocked: boolean;
}

/** The app's BFF relays of identity's workspace security routes. Each throws what the app's client threw. */
export interface WorkspaceTwoFactorApi {
    /** `GET /tenants/current/security` (`tenant:read`). */
    read: () => Promise<WorkspaceSecuritySettings>;
    /** `PUT /tenants/current/security` `{ twoFactorRequired }` (`tenant:update`), answering the rule as now stored. */
    update: (twoFactorRequired: boolean) => Promise<WorkspaceSecuritySettings>;
}

/** Why a change was refused, in words the reader can act on. */
export type WorkspaceTwoFactorRefusal = 'locked' | 'rate-limited' | 'unavailable';

export const WORKSPACE_TWO_FACTOR_REFUSAL_KEY: Readonly<Record<WorkspaceTwoFactorRefusal, string>> = {
    locked: 'shell.workspace-two-factor.refusal.locked',
    'rate-limited': 'shell.two-factor.refusal.rate-limited',
    unavailable: 'shell.two-factor.refusal.unavailable',
};

/** Identity's `details.reason` when the operator workspace's rule is changed. `IdentityRefusal` written out. */
const POLICY_LOCKED_REASON = 'two-factor-policy-locked';

/**
 * Reads what a change threw into a {@link WorkspaceTwoFactorRefusal}: identity's `two-factor-policy-locked`, else a
 * 429 or an unreachable sign-in service. Null for anything else, which the component says as "could not be changed".
 */
export function workspaceTwoFactorRefusalOf(error: unknown): WorkspaceTwoFactorRefusal | null {
    if (typeof error !== 'object' || error === null) return null;

    if (reasonOf(error) === POLICY_LOCKED_REASON) return 'locked';

    const refusal = twoFactorRefusalOf(error);

    return refusal === 'rate-limited' || refusal === 'unavailable' ? refusal : null;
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
