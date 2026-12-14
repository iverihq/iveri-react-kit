import type { TwoFactorMethod } from './two-factor.type.js';

/** An authenticator app's code and an emailed code are six digits. */
export const TWO_FACTOR_CODE_LENGTH = 6;

/** How long "Send a new code" waits after a code was emailed, unless the app says otherwise. */
export const EMAIL_CODE_COOLDOWN_SECONDS = 60;

/**
 * What a person typed or pasted, as the code to send. A six-digit code keeps its digits only (a pasted "123 456" or
 * "123-456" is "123456") and at most six of them; a recovery code loses its spaces and keeps its case and dashes, which
 * the server folds itself.
 */
export function normalizeTwoFactorCode(value: string, method: TwoFactorMethod): string {
    if (method === 'recovery-code') {
        return value.replaceAll(/\s+/gu, '');
    }

    return value.replaceAll(/\D+/gu, '').slice(0, TWO_FACTOR_CODE_LENGTH);
}

/** Whether a normalised code is long enough to send. */
export function isTwoFactorCodeComplete(code: string, method: TwoFactorMethod): boolean {
    return method === 'recovery-code' ? code.length > 0 : code.length === TWO_FACTOR_CODE_LENGTH;
}

/**
 * A code typed in a settings form, where the server takes any of the person's codes: digits from the app, or a
 * recovery code. Spaces go; the rest is left to the server.
 */
export function normalizeAnyTwoFactorCode(value: string): string {
    return value.replaceAll(/\s+/gu, '');
}

/** The method to open a challenge on: the app if there is one, else an emailed code, else a recovery code. */
export function preferredTwoFactorMethod(methods: readonly TwoFactorMethod[]): TwoFactorMethod {
    if (methods.includes('totp')) return 'totp';
    if (methods.includes('email')) return 'email';

    return 'recovery-code';
}

/**
 * The secret in groups of four, to read off the screen and type into an app. The grouping is only how it is shown;
 * apps ignore spaces in a key typed by hand. Each group carries
 * where it starts, which is what tells two equal groups apart.
 */
export function secretGroups(secret: string): { at: number; text: string }[] {
    const compact = secret.replaceAll(/\s+/gu, '');
    const groups: { at: number; text: string }[] = [];

    for (let at = 0; at < compact.length; at += 4) {
        groups.push({ at, text: compact.slice(at, at + 4) });
    }

    return groups;
}

/**
 * The server's QR code as an image address, or null when it is not an SVG document.
 *
 * An SVG inserted as markup runs whatever scripts and event handlers it carries; the same document loaded as an
 * `<img>` runs none, and cannot reach the page. So the QR code is only ever an image, and anything that is not SVG at
 * all is refused rather than shown.
 */
export function qrCodeImageSource(svg: string): string | null {
    const trimmed = svg.trim();

    if (!/^(?:<\?xml[^>]*>\s*)?<svg[\s>]/iu.test(trimmed)) {
        return null;
    }

    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`;
}

/** The text of the downloaded recovery-codes file: a heading, a line on how they work, then one code per line. */
export function recoveryCodesFileText(heading: string, note: string, codes: readonly string[]): string {
    return [heading, note, '', ...codes, ''].join('\r\n');
}

/** A file name for the codes that says what and whose, without characters a file system refuses. */
export function recoveryCodesFileName(productName: string): string {
    const slug = productName
        .normalize('NFKD')
        .toLowerCase()
        .replaceAll(/[^\p{L}\p{N}]+/gu, '-')
        .replaceAll(/^-+|-+$/gu, '');

    return `${slug.length > 0 ? slug : 'iveri'}-recovery-codes.txt`;
}
