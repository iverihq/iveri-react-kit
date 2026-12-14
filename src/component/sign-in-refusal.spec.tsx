import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LocaleProvider } from '../i18n/LocaleProvider.js';

import { SessionUnavailable } from './SessionUnavailable.js';
import { isSignInUnavailable, SIGN_IN_REFUSAL_KEY, signInRefusalKey, signInRefusalOf } from './sign-in-refusal.js';

const CATALOG = {
    generatedAt: '2026-12-14T00:00:00.000Z',
    sourceLocale: 'en',
    versions: {},
    locales: [{ code: 'en', englishName: 'English', nativeName: 'English' }],
    messages: { en: {} },
};

const refused = (status: number, reason?: string): object => ({
    status,
    message: 'Email or password is incorrect',
    details: reason === undefined ? null : { reason },
});

describe('signInRefusalOf', () => {
    it.each([
        ['credentials-incorrect', refused(401, 'credentials-incorrect')],
        ['workspace-inactive', refused(403, 'workspace-inactive')],
        ['account-inactive', refused(403, 'account-inactive')],
    ])('reads identity’s %s from details.reason', (expected, error) => {
        expect(signInRefusalOf(error)).toBe(expected);
    });

    it('reads a reason an app lifted out of details onto its error', () => {
        expect(signInRefusalOf({ status: 403, reason: 'workspace-inactive', details: null })).toBe(
            'workspace-inactive',
        );
        expect(signInRefusalOf({ status: 403, reason: null })).toBeNull();
    });

    it('reads a bare 401 as wrong credentials, as an identity older than the reasons sends it', () => {
        expect(signInRefusalOf(refused(401))).toBe('credentials-incorrect');
    });

    it('reads 429 as too many attempts', () => {
        expect(signInRefusalOf({ status: 429, details: { retryAfterSeconds: 12, scope: 'auth' } })).toBe(
            'rate-limited',
        );
    });

    it.each([0, 502, 503, 504])('reads %s as sign-in being unreachable', (status) => {
        expect(signInRefusalOf(refused(status, 'identity'))).toBe('unavailable');
        expect(isSignInUnavailable(refused(status))).toBe(true);
    });

    it('leaves a 403 with no named reason (the BFF’s CSRF refusal) and anything else to the app', () => {
        expect(signInRefusalOf(refused(403))).toBeNull();
        expect(signInRefusalOf(refused(400))).toBeNull();
        expect(signInRefusalOf(refused(500))).toBeNull();
        expect(signInRefusalOf(new Error('boom'))).toBeNull();
        expect(signInRefusalOf(null)).toBeNull();
        expect(signInRefusalOf({ status: '401' })).toBeNull();
    });

    it('does not read a 401 or a refusal as sign-in being unreachable', () => {
        expect(isSignInUnavailable(refused(401))).toBe(false);
        expect(isSignInUnavailable(refused(429))).toBe(false);
    });

    it('names no workspace on a form that shows none, and changes nothing else', () => {
        expect(signInRefusalKey('credentials-incorrect', { isWorkspaceShown: false })).toBe(
            'shell.sign-in.refusal.credentials-incorrect-email-only',
        );
        expect(signInRefusalKey('credentials-incorrect', { isWorkspaceShown: true })).toBe(
            SIGN_IN_REFUSAL_KEY['credentials-incorrect'],
        );
        expect(signInRefusalKey('rate-limited', { isWorkspaceShown: false })).toBe(SIGN_IN_REFUSAL_KEY['rate-limited']);
    });

    it('has a web-shell sentence for every refusal', () => {
        expect(Object.values(SIGN_IN_REFUSAL_KEY).every((key) => key.startsWith('shell.sign-in.refusal.'))).toBe(true);
    });
});

describe('SessionUnavailable', () => {
    it('says sign-in cannot be reached and asks again on Try again', async () => {
        const onRetry = vi.fn(async () => {
            await Promise.resolve();
        });
        render(
            <LocaleProvider catalog={CATALOG} storageKey="session-unavailable-spec">
                <SessionUnavailable onRetry={onRetry} />
            </LocaleProvider>,
        );

        expect(screen.getByRole('alert').textContent).toContain('shell.session.unavailable.body');
        fireEvent.click(screen.getByRole('button', { name: 'shell.session.unavailable.retry' }));

        await waitFor(() => {
            expect(onRetry).toHaveBeenCalledTimes(1);
        });
    });
});
