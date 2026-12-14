/**
 * The shapes the two-factor screens read, written out structurally because the kit's root must not import
 * `@iveri/contracts` (see the repo guide). They match `@iveri/contracts/identity`'s two-factor types field for field, so
 * an app passes what its BFF answered straight through.
 */

/** A way to prove it is you after the password. `recovery-code` is one of the codes shown when the app was set up. */
export type TwoFactorMethod = 'totp' | 'email' | 'recovery-code';

/**
 * What sign-in answers when the password was right and a second step is due. A BFF keeps identity's `challengeId` to
 * itself; the page needs only the methods and the deadline.
 */
export interface TwoFactorChallenge {
    /** The methods this person may answer with, in the order to offer them. */
    methods: readonly TwoFactorMethod[];
    /** ISO time after which the password has to be entered again. */
    expiresAt: string;
}

/** Where a person's two-factor stands, as the settings screen shows it. */
export interface TwoFactorStatus {
    totp: { enabled: boolean; enabledAt: string | null };
    /** `available` is false while the person's email address is not confirmed: a code cannot be sent to it. */
    email: { enabled: boolean; available: boolean };
    recoveryCodesLeft: number;
    /** The workspace asks everyone to use two-factor, so the last method cannot be turned off. */
    required: boolean;
}

/** An authenticator app being set up: the secret, as a QR code and as text, until `expiresAt`. */
export interface TwoFactorTotpSetup {
    setupId: string;
    /** Base32, to type into the app by hand when the QR code cannot be scanned. */
    secret: string;
    otpauthUri: string;
    /** An SVG document drawn by the server. Shown only as an image, never inserted as markup. */
    qrCodeSvg: string;
    expiresAt: string;
}

/**
 * Codes that each sign in once, shown a single time. Turning a method on answers them only when it was the person's
 * first method; otherwise the list is empty and the codes they already have still stand, so nothing is shown.
 */
export interface TwoFactorRecoveryCodes {
    recoveryCodes: readonly string[];
}
