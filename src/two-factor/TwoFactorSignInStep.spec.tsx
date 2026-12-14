import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LATER, refusal, renderWithLocale } from './two-factor.spec-support.js';
import { TwoFactorSignInStep, type TwoFactorSignInApi } from './TwoFactorSignInStep.js';
import { useSignInStep } from './use-sign-in-step.js';

interface Principal {
    userId: string;
}

const PRINCIPAL: Principal = { userId: 'u1' };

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
});
