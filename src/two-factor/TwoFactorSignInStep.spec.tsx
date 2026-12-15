import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LATER, refusal, renderWithLocale } from './two-factor.spec-support.js';
import type { TwoFactorStatus } from './two-factor.type.js';
import { TwoFactorSignInStep, type TwoFactorSignInApi } from './TwoFactorSignInStep.js';
import { useSignInStep } from './use-sign-in-step.js';

interface Principal {
    userId: string;
}

const PRINCIPAL: Principal = { userId: 'u1' };

const NOTHING_ON: TwoFactorStatus = {
    totp: { enabled: false, enabledAt: null },
    email: { enabled: false, available: true },
    recoveryCodesLeft: 0,
    required: true,
};

const UNCONFIRMED: TwoFactorStatus = { ...NOTHING_ON, email: { enabled: false, available: false } };

function renderEnrollment(signIn: TwoFactorSignInApi<Principal>, onRestart = vi.fn(), onSignedIn = vi.fn()): void {
    renderWithLocale(
        <TwoFactorSignInStep
            step={{ kind: 'two-factor-enrollment', enrollment: { expiresAt: LATER } }}
            api={signIn}
            productName="HR"
            onSignedIn={onSignedIn}
            onRestart={onRestart}
        />,
    );
}

const SETUP = {
    setupId: 'setup-1',
    secret: 'JBSWY3DPEHPK3PXP',
    otpauthUri: 'otpauth://totp/x',
    qrCodeSvg: '<svg/>',
    expiresAt: LATER,
};

function api(overrides: Partial<TwoFactorSignInApi<Principal>> = {}): TwoFactorSignInApi<Principal> {
    return {
        verify: vi.fn(() => Promise.resolve(PRINCIPAL)),
        sendEmailCode: vi.fn(() => Promise.resolve()),
        startEnrollment: vi.fn(() => Promise.resolve(SETUP)),
        confirmEnrollment: vi.fn(() => Promise.resolve({ recoveryCodes: ['aaaa-1111'], principal: PRINCIPAL })),
        ...overrides,
    };
}

describe('useSignInStep', () => {
    it('hands back the principal when the password was enough', () => {
        const { result } = renderHook(() => useSignInStep<Principal>());

        let principal: Principal | null = null;
        act(() => {
            principal = result.current.take(PRINCIPAL);
        });

        expect(principal).toEqual(PRINCIPAL);
        expect(result.current.pending).toBeNull();
        expect(result.current.headingKey).toBeNull();
    });

    it('holds a second step, names its heading, and goes back to the password', () => {
        const { result } = renderHook(() => useSignInStep<Principal>());

        act(() => {
            expect(result.current.take({ twoFactor: { methods: ['totp'], expiresAt: LATER } })).toBeNull();
        });
        expect(result.current.pending?.kind).toBe('two-factor');
        expect(result.current.headingKey).toBe('shell.two-factor.challenge.heading');

        act(() => {
            result.current.take({ twoFactorEnrollment: { expiresAt: LATER } });
        });
        expect(result.current.headingKey).toBe('shell.two-factor.enrollment.heading');

        act(() => result.current.restart());
        expect(result.current.pending).toBeNull();
    });
});

describe('TwoFactorSignInStep', () => {
    it('signs in with a code', async () => {
        const onSignedIn = vi.fn();
        const signIn = api();
        renderWithLocale(
            <TwoFactorSignInStep
                step={{ kind: 'two-factor', challenge: { methods: ['totp'], expiresAt: LATER } }}
                api={signIn}
                productName="HR"
                onSignedIn={onSignedIn}
                onRestart={vi.fn()}
            />,
        );

        fireEvent.change(screen.getByLabelText('shell.two-factor.code.label'), { target: { value: '123456' } });

        await waitFor(() => expect(onSignedIn).toHaveBeenCalledWith(PRINCIPAL));
        expect(signIn.verify).toHaveBeenCalledWith('totp', '123456');
    });

    it('sets up the authenticator a workspace requires, asks no password, and opens only after the codes were saved', async () => {
        const onSignedIn = vi.fn();
        const signIn = api();
        renderWithLocale(
            <TwoFactorSignInStep
                step={{ kind: 'two-factor-enrollment', enrollment: { expiresAt: LATER } }}
                api={signIn}
                productName="HR"
                onSignedIn={onSignedIn}
                onRestart={vi.fn()}
            />,
        );

        expect(screen.getByText('shell.two-factor.enrollment.intro')).toBeTruthy();
        expect(screen.queryByLabelText('shell.two-factor.password.label')).toBeNull();
        fireEvent.change(await screen.findByLabelText('shell.two-factor.setup.code-label'), {
            target: { value: '654321' },
        });

        await screen.findByText('aaaa-1111');
        expect(signIn.startEnrollment).toHaveBeenCalledOnce();
        expect(signIn.confirmEnrollment).toHaveBeenCalledWith('setup-1', '654321');
        expect(onSignedIn).not.toHaveBeenCalled();

        fireEvent.click(screen.getByLabelText('shell.two-factor.recovery-codes.saved'));
        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.recovery-codes.done' }));

        expect(onSignedIn).toHaveBeenCalledWith(PRINCIPAL);
    });

    it('sends the person back to the password when the enrollment has ended', async () => {
        const onRestart = vi.fn();
        renderWithLocale(
            <TwoFactorSignInStep
                step={{ kind: 'two-factor-enrollment', enrollment: { expiresAt: LATER } }}
                api={api({ startEnrollment: () => Promise.reject(refusal(401, 'two-factor-challenge-expired')) })}
                productName="HR"
                onSignedIn={vi.fn()}
                onRestart={onRestart}
            />,
        );

        fireEvent.click(await screen.findByRole('button', { name: 'shell.two-factor.challenge.restart' }));

        expect(onRestart).toHaveBeenCalledOnce();
    });

    it('offers email codes beside the app for a confirmed address, and ends with a new sign-in', async () => {
        const onRestart = vi.fn();
        const onSignedIn = vi.fn();
        const signIn = api({
            enrollmentStatus: vi.fn(() => Promise.resolve(NOTHING_ON)),
            enableEnrollmentEmail: vi.fn(() => Promise.resolve({ recoveryCodes: ['dddd-4444'] })),
        });
        renderEnrollment(signIn, onRestart, onSignedIn);

        expect(await screen.findByText('shell.two-factor.enrollment.choose-intro')).toBeTruthy();
        expect(signIn.startEnrollment).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.enrollment.use-email' }));

        await screen.findByText('dddd-4444');
        expect(signIn.enableEnrollmentEmail).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByLabelText('shell.two-factor.recovery-codes.saved'));
        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.recovery-codes.done' }));

        expect(await screen.findByText('shell.two-factor.enrollment.email-on')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.enrollment.sign-in-again' }));
        expect(onRestart).toHaveBeenCalledOnce();
        // Email codes give no session: the app is never opened from here.
        expect(onSignedIn).not.toHaveBeenCalled();
    });

    it('lets the person choose the app from the choice', async () => {
        const signIn = api({
            enrollmentStatus: vi.fn(() => Promise.resolve(NOTHING_ON)),
            enableEnrollmentEmail: vi.fn(() => Promise.resolve({ recoveryCodes: [] })),
        });
        renderEnrollment(signIn);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.two-factor.enrollment.use-totp' }));

        expect(await screen.findByLabelText('shell.two-factor.setup.code-label')).toBeTruthy();
        expect(signIn.startEnrollment).toHaveBeenCalledOnce();
        expect(signIn.enableEnrollmentEmail).not.toHaveBeenCalled();
    });

    it('offers only the app while the address is unconfirmed, and says why', async () => {
        const signIn = api({
            enrollmentStatus: vi.fn(() => Promise.resolve(UNCONFIRMED)),
            enableEnrollmentEmail: vi.fn(() => Promise.resolve({ recoveryCodes: [] })),
        });
        renderEnrollment(signIn);

        expect(await screen.findByText('shell.two-factor.enrollment.email-unavailable')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'shell.two-factor.enrollment.use-email' })).toBeNull();
        expect(await screen.findByLabelText('shell.two-factor.setup.code-label')).toBeTruthy();
    });

    it('falls back to the app when the status cannot be read', async () => {
        renderEnrollment(api({ enrollmentStatus: () => Promise.reject(refusal(503)), enableEnrollmentEmail: vi.fn() }));
        expect(await screen.findByLabelText('shell.two-factor.setup.code-label')).toBeTruthy();
    });

    it('goes to the app when identity says email codes are unavailable after all', async () => {
        const signIn = api({
            enrollmentStatus: vi.fn(() => Promise.resolve(NOTHING_ON)),
            enableEnrollmentEmail: vi.fn(() => Promise.reject(refusal(400, 'two-factor-email-unavailable'))),
        });
        renderEnrollment(signIn);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.two-factor.enrollment.use-email' }));

        expect(await screen.findByText('shell.two-factor.enrollment.email-unavailable')).toBeTruthy();
        expect(await screen.findByLabelText('shell.two-factor.setup.code-label')).toBeTruthy();
    });
});
