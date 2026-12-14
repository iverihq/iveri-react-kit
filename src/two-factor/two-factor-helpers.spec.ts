import { describe, expect, it } from 'vitest';

import { signInStepOf } from './sign-in-step.js';
import {
    isTwoFactorCodeComplete,
    normalizeAnyTwoFactorCode,
    normalizeTwoFactorCode,
    preferredTwoFactorMethod,
    qrCodeImageSource,
    recoveryCodesFileName,
    recoveryCodesFileText,
    secretGroups,
} from './two-factor-code.js';
import {
    endsTwoFactorSignIn,
    TWO_FACTOR_REFUSAL_KEY,
    twoFactorRefusalDetail,
    twoFactorRefusalOf,
} from './two-factor-refusal.js';

describe('twoFactorRefusalOf', () => {
    it.each([
        ['two-factor-code-incorrect', 'code-incorrect'],
        ['two-factor-challenge-expired', 'challenge-expired'],
        ['two-factor-attempts-exhausted', 'attempts-exhausted'],
        ['two-factor-enrollment-required', 'enrollment-required'],
        ['two-factor-required', 'required'],
        ['two-factor-email-unavailable', 'email-unavailable'],
        ['two-factor-method-unavailable', 'method-unavailable'],
        ['two-factor-email-code-cooldown', 'email-code-cooldown'],
        ['two-factor-setup-expired', 'setup-expired'],
        ['two-factor-already-enabled', 'already-enabled'],
        ['two-factor-not-enabled', 'not-enabled'],
        ['password-incorrect', 'password-incorrect'],
    ])('reads identity’s %s as %s', (reason, refusal) => {
        expect(twoFactorRefusalOf({ status: 401, details: { reason } })).toBe(refusal);
    });

    it('reads a reason the app’s client lifted out of the details', () => {
        expect(twoFactorRefusalOf({ status: 400, reason: 'two-factor-code-incorrect' })).toBe('code-incorrect');
    });

    it('does not call a bare 401 a wrong code: on these routes it means the sign-in or session is gone', () => {
        expect(twoFactorRefusalOf({ status: 401 })).toBeNull();
    });

    it.each([
        [429, 'rate-limited'],
        [0, 'unavailable'],
        [502, 'unavailable'],
        [503, 'unavailable'],
        [504, 'unavailable'],
    ])('reads status %i as %s', (status, refusal) => {
        expect(twoFactorRefusalOf({ status })).toBe(refusal);
    });

    it.each([[{ status: 500 }], [{ status: 403 }], [null], ['boom'], [new Error('x')]])('is null for %o', (error) => {
        expect(twoFactorRefusalOf(error)).toBeNull();
    });

    it('names a web-shell sentence for every refusal', () => {
        for (const key of Object.values(TWO_FACTOR_REFUSAL_KEY)) {
            expect(key).toMatch(/^shell\.two-factor\.refusal\.[a-z-]+$/u);
        }
    });

    it('says which refusals send the person back to the password', () => {
        expect(endsTwoFactorSignIn('challenge-expired')).toBe(true);
        expect(endsTwoFactorSignIn('attempts-exhausted')).toBe(true);
        expect(endsTwoFactorSignIn('code-incorrect')).toBe(false);
        expect(endsTwoFactorSignIn(null)).toBe(false);
    });

    it('reads the whole numbers identity puts beside a refusal', () => {
        expect(twoFactorRefusalDetail({ details: { attemptsLeft: 3 } }, 'attemptsLeft')).toBe(3);
        expect(twoFactorRefusalDetail({ details: { retryAfterSeconds: 42 } }, 'retryAfterSeconds')).toBe(42);
        expect(twoFactorRefusalDetail({ details: { attemptsLeft: '3' } }, 'attemptsLeft')).toBeNull();
        expect(twoFactorRefusalDetail({ details: { attemptsLeft: -1 } }, 'attemptsLeft')).toBeNull();
        expect(twoFactorRefusalDetail({}, 'attemptsLeft')).toBeNull();
    });
});

describe('two-factor codes', () => {
    it('keeps the digits of a pasted six-digit code, at most six', () => {
        expect(normalizeTwoFactorCode(' 123 456 ', 'totp')).toBe('123456');
        expect(normalizeTwoFactorCode('123-456', 'email')).toBe('123456');
        expect(normalizeTwoFactorCode('12345678', 'totp')).toBe('123456');
        expect(normalizeTwoFactorCode('12a', 'totp')).toBe('12');
    });

    it('keeps a recovery code’s case and dash, without spaces', () => {
        expect(normalizeTwoFactorCode(' abcd-EF12 ', 'recovery-code')).toBe('abcd-EF12');
    });

    it('takes any code in settings, without spaces', () => {
        expect(normalizeAnyTwoFactorCode(' 123 456 ')).toBe('123456');
        expect(normalizeAnyTwoFactorCode('ab cd-ef')).toBe('abcd-ef');
    });

    it('sends a six-digit code only once it has six digits', () => {
        expect(isTwoFactorCodeComplete('12345', 'totp')).toBe(false);
        expect(isTwoFactorCodeComplete('123456', 'email')).toBe(true);
        expect(isTwoFactorCodeComplete('', 'recovery-code')).toBe(false);
        expect(isTwoFactorCodeComplete('x', 'recovery-code')).toBe(true);
    });

    it('opens on the app, then email, then a recovery code', () => {
        expect(preferredTwoFactorMethod(['recovery-code', 'email', 'totp'])).toBe('totp');
        expect(preferredTwoFactorMethod(['recovery-code', 'email'])).toBe('email');
        expect(preferredTwoFactorMethod(['recovery-code'])).toBe('recovery-code');
    });

    it('shows the secret in groups of four, each keyed by where it starts', () => {
        expect(secretGroups('JBSW Y3DP EHPK3PXP')).toEqual([
            { at: 0, text: 'JBSW' },
            { at: 4, text: 'Y3DP' },
            { at: 8, text: 'EHPK' },
            { at: 12, text: '3PXP' },
        ]);
        expect(secretGroups('AAAAAAAAA').map((group) => group.text)).toEqual(['AAAA', 'AAAA', 'A']);
    });
});

describe('qrCodeImageSource', () => {
    it('turns an SVG document into an image address', () => {
        const source = qrCodeImageSource('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');

        expect(source).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/u);
        expect(decodeURIComponent(source!.split(',')[1])).toBe('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');
    });

    it('accepts an XML declaration first', () => {
        expect(qrCodeImageSource('<?xml version="1.0"?>\n<svg viewBox="0 0 1 1"/>')).not.toBeNull();
    });

    it('refuses anything that is not SVG', () => {
        expect(qrCodeImageSource('<img src=x onerror=alert(1)>')).toBeNull();
        expect(qrCodeImageSource('<svgfoo>')).toBeNull();
        expect(qrCodeImageSource('')).toBeNull();
    });
});

describe('the recovery-codes file', () => {
    it('is a heading, a note, then one code per line', () => {
        expect(recoveryCodesFileText('Recovery codes for HR', 'Each works once.', ['a-1', 'b-2'])).toBe(
            'Recovery codes for HR\r\nEach works once.\r\n\r\na-1\r\nb-2\r\n',
        );
    });

    it('has a file name a file system accepts', () => {
        expect(recoveryCodesFileName('Iveri HR')).toBe('iveri-hr-recovery-codes.txt');
        expect(recoveryCodesFileName('ბაასი')).toBe('ბაასი-recovery-codes.txt');
        expect(recoveryCodesFileName('***')).toBe('iveri-recovery-codes.txt');
    });
});

describe('signInStepOf', () => {
    const principal = { userId: 'u1', email: 'a@b.c' };

    it('reads a principal as signed in', () => {
        expect(signInStepOf(principal)).toEqual({ kind: 'signed-in', principal });
    });

    it('reads a challenge', () => {
        const twoFactor = { methods: ['totp' as const], expiresAt: '2030-01-01T00:00:00.000Z' };

        expect(signInStepOf<typeof principal>({ twoFactor })).toEqual({ kind: 'two-factor', challenge: twoFactor });
    });

    it('reads an enrollment', () => {
        const twoFactorEnrollment = { expiresAt: '2030-01-01T00:00:00.000Z' };

        expect(signInStepOf<typeof principal>({ twoFactorEnrollment })).toEqual({
            kind: 'two-factor-enrollment',
            enrollment: twoFactorEnrollment,
        });
    });
});
