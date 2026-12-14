import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LATER, refusal, renderWithLocale } from './two-factor.spec-support.js';
import type { TwoFactorMethod } from './two-factor.type.js';
import { TwoFactorChallengeForm } from './TwoFactorChallengeForm.js';

function setUp(
    methods: TwoFactorMethod[] = ['totp', 'email', 'recovery-code'],
    overrides: Partial<{
        onVerify: (method: TwoFactorMethod, code: string) => Promise<void>;
        onSendEmailCode: () => Promise<void>;
        expiresAt: string;
    }> = {},
): {
    onVerify: ReturnType<typeof vi.fn>;
    onSendEmailCode: ReturnType<typeof vi.fn>;
    onRestart: ReturnType<typeof vi.fn>;
} {
    const onVerify = vi.fn(overrides.onVerify ?? (() => Promise.resolve()));
    const onSendEmailCode = vi.fn(overrides.onSendEmailCode ?? (() => Promise.resolve()));
    const onRestart = vi.fn();

    renderWithLocale(
        <TwoFactorChallengeForm
            challenge={{ methods, expiresAt: overrides.expiresAt ?? LATER }}
            onVerify={onVerify}
            onSendEmailCode={onSendEmailCode}
            onRestart={onRestart}
        />,
    );

    return { onVerify, onSendEmailCode, onRestart };
}

const codeField = (): HTMLInputElement => screen.getByLabelText('shell.two-factor.code.label');

afterEach(() => {
    vi.useRealTimers();
});

describe('TwoFactorChallengeForm', () => {
    it('opens on the authenticator app with a field the phone fills in', () => {
        setUp();

        const field = codeField();
        expect(screen.getByText('shell.two-factor.challenge.intro.totp')).toBeTruthy();
        expect(field.getAttribute('autocomplete')).toBe('one-time-code');
        expect(field.getAttribute('inputmode')).toBe('numeric');
        expect(document.activeElement).toBe(field);
    });

    it('sends a pasted code as soon as it has six digits', async () => {
        const { onVerify } = setUp();

        fireEvent.change(codeField(), { target: { value: '123 456' } });

        await waitFor(() => expect(onVerify).toHaveBeenCalledWith('totp', '123456'));
        expect(onVerify).toHaveBeenCalledOnce();
    });

    it('asks for all six digits when submitted short', () => {
        const { onVerify } = setUp();

        fireEvent.change(codeField(), { target: { value: '123' } });
        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.challenge.submit' }));

        expect(screen.getByRole('alert').textContent).toBe('shell.two-factor.error.code-length');
        expect(onVerify).not.toHaveBeenCalled();
    });

    it('empties the field and says how many tries are left after a wrong code', async () => {
        setUp(['totp'], {
            onVerify: () => Promise.reject(refusal(401, 'two-factor-code-incorrect', { attemptsLeft: 3 })),
        });

        fireEvent.change(codeField(), { target: { value: '111111' } });

        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('wrong, 3 left'));
        expect(codeField().value).toBe('');
        expect(document.activeElement).toBe(codeField());
    });

    it('keeps the field focusable while a code is checked, so the next code goes straight in', async () => {
        let refuse: (error: unknown) => void = () => undefined;
        setUp(['totp'], {
            onVerify: () =>
                new Promise<void>((_resolve, reject) => {
                    refuse = reject;
                }),
        });

        fireEvent.change(codeField(), { target: { value: '111111' } });

        await waitFor(() => expect(codeField().readOnly).toBe(true));
        expect(codeField().disabled).toBe(false);
        expect(document.activeElement).toBe(codeField());

        act(() => refuse(refusal(401, 'two-factor-code-incorrect')));

        await waitFor(() => expect(codeField().readOnly).toBe(false));
        expect(document.activeElement).toBe(codeField());
    });

    it.each([['two-factor-challenge-expired'], ['two-factor-attempts-exhausted']])(
        'offers only the way back once %s ends the sign-in',
        async (reason) => {
            const { onRestart } = setUp(['totp'], { onVerify: () => Promise.reject(refusal(401, reason)) });

            fireEvent.change(codeField(), { target: { value: '111111' } });

            await waitFor(() => expect(screen.queryByLabelText('shell.two-factor.code.label')).toBeNull());
            fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.challenge.restart' }));
            expect(onRestart).toHaveBeenCalledOnce();
        },
    );

    it('ends the sign-in when its time runs out', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2030-01-01T00:00:00.000Z'));
        setUp(['totp'], { expiresAt: '2030-01-01T00:10:00.000Z' });

        expect(codeField()).toBeTruthy();
        act(() => {
            vi.advanceTimersByTime(10 * 60 * 1000 + 100);
        });

        expect(screen.getByRole('alert').textContent).toBe('shell.two-factor.refusal.challenge-expired');
    });

    it('sends an email code on request and waits before offering another', async () => {
        const { onSendEmailCode, onVerify } = setUp(['email', 'recovery-code']);

        expect(screen.getByText('shell.two-factor.challenge.intro.email')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.challenge.email.send' }));

        await waitFor(() => expect(screen.getByRole('status').textContent).toBe('wait 60'));
        expect(onSendEmailCode).toHaveBeenCalledOnce();
        expect(
            screen.getByRole<HTMLButtonElement>('button', { name: 'shell.two-factor.challenge.email.resend' }).disabled,
        ).toBe(true);

        fireEvent.change(codeField(), { target: { value: '654321' } });
        await waitFor(() => expect(onVerify).toHaveBeenCalledWith('email', '654321'));
    });

    it('waits out a cool-down the server names instead of calling it an error', async () => {
        setUp(['email'], {
            onSendEmailCode: () =>
                Promise.reject(refusal(409, 'two-factor-email-code-cooldown', { retryAfterSeconds: 30 })),
        });

        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.challenge.email.send' }));

        await waitFor(() => expect(screen.getByRole('status').textContent).toBe('wait 30'));
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('takes email off the screen when the server says it cannot be used', async () => {
        setUp(['email', 'recovery-code'], {
            onSendEmailCode: () => Promise.reject(refusal(400, 'two-factor-email-unavailable')),
        });

        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.challenge.email.send' }));

        await waitFor(() => expect(screen.getByLabelText('shell.two-factor.recovery-code.label')).toBeTruthy());
        expect(screen.getByRole('alert').textContent).toBe('shell.two-factor.refusal.email-unavailable');
        expect(screen.queryByRole('button', { name: 'shell.two-factor.challenge.use-email' })).toBeNull();
    });

    it('switches to a recovery code, which is sent only when submitted', async () => {
        const { onVerify } = setUp();

        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.challenge.use-recovery-code' }));
        const field = screen.getByLabelText<HTMLInputElement>('shell.two-factor.recovery-code.label');
        expect(field.getAttribute('inputmode')).toBe('text');

        fireEvent.change(field, { target: { value: 'abcd-efgh' } });
        expect(onVerify).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.challenge.submit' }));

        await waitFor(() => expect(onVerify).toHaveBeenCalledWith('recovery-code', 'abcd-efgh'));
    });

    it('goes back to the password from the link under the form', () => {
        const { onRestart } = setUp();

        fireEvent.click(screen.getByRole('button', { name: 'shell.two-factor.challenge.back' }));

        expect(onRestart).toHaveBeenCalledOnce();
    });

    it('says something went wrong for a refusal nobody named', async () => {
        setUp(['totp'], { onVerify: () => Promise.reject(refusal(500)) });

        fireEvent.change(codeField(), { target: { value: '123456' } });

        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('shell.two-factor.error.failed'));
    });
});
