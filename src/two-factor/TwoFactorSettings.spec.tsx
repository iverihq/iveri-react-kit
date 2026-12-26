import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LATER, refusal, renderWithLocale } from './two-factor.spec-support.js';
import type { TwoFactorStatus } from './two-factor.type.js';
import { TwoFactorSettings, type TwoFactorSettingsApi } from './TwoFactorSettings.js';

const OFF: TwoFactorStatus = {
    totp: { enabled: false, enabledAt: null },
    email: { enabled: false, available: true },
    recoveryCodesLeft: 0,
    required: false,
};

const UNCONFIRMED: TwoFactorStatus = { ...OFF, email: { enabled: false, available: false } };

const TOTP_ON: TwoFactorStatus = {
    ...OFF,
    totp: { enabled: true, enabledAt: '2026-12-14T10:00:00.000Z' },
    recoveryCodesLeft: 10,
};

const SETUP = {
    setupId: 'setup-1',
    secret: 'JBSWY3DPEHPK3PXP',
    otpauthUri: 'otpauth://totp/Iveri:demo?secret=JBSWY3DPEHPK3PXP',
    qrCodeSvg: '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>',
    expiresAt: LATER,
};

function api(overrides: Partial<TwoFactorSettingsApi> = {}, statuses: TwoFactorStatus[] = [OFF]): TwoFactorSettingsApi {
    const queue = [...statuses];

    return {
        status: vi.fn(() => Promise.resolve(queue.length > 1 ? queue.shift()! : queue[0])),
        startTotpSetup: vi.fn(() => Promise.resolve(SETUP)),
        confirmTotpSetup: vi.fn(() => Promise.resolve({ recoveryCodes: ['aaaa-1111', 'bbbb-2222'] })),
        turnOffTotp: vi.fn(() => Promise.resolve()),
        turnOnEmail: vi.fn(() => Promise.resolve({ recoveryCodes: [] })),
        turnOffEmail: vi.fn(() => Promise.resolve()),
        renewRecoveryCodes: vi.fn(() => Promise.resolve({ recoveryCodes: ['cccc-3333'] })),
        ...overrides,
    };
}

const button = (name: string): HTMLButtonElement => screen.getByRole<HTMLButtonElement>('button', { name });

describe('TwoFactorSettings', () => {
    it('says each method is off and offers to turn it on', async () => {
        renderWithLocale(<TwoFactorSettings api={api()} productName="Iveri HR" />);

        await waitFor(() => expect(screen.getAllByText('shell.two-factor.off')).toHaveLength(2));
        expect(screen.queryByText('shell.two-factor.recovery-codes.title')).toBeNull();
    });

    it('turns the authenticator on: password, QR code as an image, a code, then the codes once', async () => {
        const settings = api({}, [OFF, TOTP_ON]);
        renderWithLocale(<TwoFactorSettings api={settings} productName="Iveri HR" />);

        await waitFor(() =>
            expect(screen.getAllByRole('button', { name: 'shell.two-factor.turn-on' })).toHaveLength(2),
        );
        fireEvent.click(screen.getAllByRole('button', { name: 'shell.two-factor.turn-on' })[0]);
        fireEvent.change(screen.getByLabelText('shell.two-factor.password.label'), { target: { value: 'pw' } });
        fireEvent.click(button('shell.two-factor.continue'));

        const qr = await screen.findByAltText<HTMLImageElement>('shell.two-factor.setup.qr-alt');
        expect(settings.startTotpSetup).toHaveBeenCalledWith('pw');
        expect(qr.src.startsWith('data:image/svg+xml')).toBe(true);
        // The server's SVG is never markup in the page.
        expect(document.querySelector('svg rect')).toBeNull();
        expect(screen.getByText('JBSW')).toBeTruthy();

        fireEvent.change(screen.getByLabelText('shell.two-factor.setup.code-label'), { target: { value: '123456' } });

        await screen.findByText('aaaa-1111');
        expect(settings.confirmTotpSetup).toHaveBeenCalledWith('setup-1', '123456');
        expect(button('shell.two-factor.recovery-codes.done').disabled).toBe(true);

        fireEvent.click(screen.getByLabelText('shell.two-factor.recovery-codes.saved'));
        fireEvent.click(button('shell.two-factor.recovery-codes.done'));

        await waitFor(() =>
            expect(screen.getByRole('status').textContent).toBe('shell.two-factor.settings.done.totp-on'),
        );
        expect(screen.queryByText('aaaa-1111')).toBeNull();
        expect(screen.getByText('10 codes left')).toBeTruthy();
    });

    it('keeps the password step open with the field emptied when the password is wrong', async () => {
        renderWithLocale(
            <TwoFactorSettings
                api={api({ startTotpSetup: () => Promise.reject(refusal(403, 'password-incorrect')) })}
                productName="HR"
            />,
        );

        fireEvent.click((await screen.findAllByRole('button', { name: 'shell.two-factor.turn-on' }))[0]);
        fireEvent.change(screen.getByLabelText('shell.two-factor.password.label'), { target: { value: 'nope' } });
        fireEvent.click(button('shell.two-factor.continue'));

        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toBe('shell.two-factor.refusal.password-incorrect'),
        );
        expect(screen.getByLabelText<HTMLInputElement>('shell.two-factor.password.label').value).toBe('');
    });

    it('says the setup ran out and starts again', async () => {
        const settings = api({ confirmTotpSetup: () => Promise.reject(refusal(404, 'two-factor-setup-expired')) });
        renderWithLocale(<TwoFactorSettings api={settings} productName="HR" />);

        fireEvent.click((await screen.findAllByRole('button', { name: 'shell.two-factor.turn-on' }))[0]);
        fireEvent.change(screen.getByLabelText('shell.two-factor.password.label'), { target: { value: 'pw' } });
        fireEvent.click(button('shell.two-factor.continue'));
        fireEvent.change(await screen.findByLabelText('shell.two-factor.setup.code-label'), {
            target: { value: '123456' },
        });

        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toBe('shell.two-factor.refusal.setup-expired'),
        );
        fireEvent.click(button('shell.two-factor.setup.start-again'));
        expect(screen.getByLabelText('shell.two-factor.password.label')).toBeTruthy();
    });

    it('turns the authenticator off with the password and a code, and names a wrong code under its field', async () => {
        const turnOffTotp = vi
            .fn<TwoFactorSettingsApi['turnOffTotp']>()
            .mockRejectedValueOnce(refusal(403, 'two-factor-code-incorrect'))
            .mockResolvedValueOnce(undefined);
        renderWithLocale(<TwoFactorSettings api={api({ turnOffTotp }, [TOTP_ON, TOTP_ON, OFF])} productName="HR" />);

        expect(await screen.findByText('on since Dec 14, 2026')).toBeTruthy();
        fireEvent.click(button('shell.two-factor.turn-off'));
        fireEvent.change(screen.getByLabelText('shell.two-factor.password.label'), { target: { value: 'pw' } });
        fireEvent.change(screen.getByLabelText('shell.two-factor.code.label'), { target: { value: ' 111 111 ' } });
        fireEvent.click(button('shell.two-factor.turn-off'));

        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toBe('shell.two-factor.refusal.code-incorrect'),
        );
        expect(turnOffTotp).toHaveBeenLastCalledWith('pw', '111111');

        fireEvent.change(screen.getByLabelText('shell.two-factor.code.label'), { target: { value: '222222' } });
        fireEvent.click(button('shell.two-factor.turn-off'));

        await waitFor(() =>
            expect(screen.getByRole('status').textContent).toBe('shell.two-factor.settings.done.totp-off'),
        );
    });

    it('will not turn off the only method a workspace requires', async () => {
        renderWithLocale(<TwoFactorSettings api={api({}, [{ ...TOTP_ON, required: true }])} productName="HR" />);

        expect(await screen.findByText('shell.two-factor.settings.required-last')).toBeTruthy();
        expect(button('shell.two-factor.turn-off').disabled).toBe(true);
    });

    it('offers no Turn on for email codes while the address is unconfirmed, and says it comes first', async () => {
        renderWithLocale(<TwoFactorSettings api={api({}, [UNCONFIRMED])} productName="HR" />);

        expect(await screen.findByText('shell.two-factor.settings.email.unavailable')).toBeTruthy();
        // Only the authenticator's Turn on: identity would refuse email codes, so nothing offers them.
        expect(screen.getAllByRole('button', { name: 'shell.two-factor.turn-on' })).toHaveLength(1);
        expect(screen.getAllByText('shell.two-factor.off')).toHaveLength(2);
        expect(screen.queryByRole('button', { name: 'shell.two-factor.settings.email.resend' })).toBeNull();
    });

    it('offers the confirmation link again when the app can send it, and holds the button for a minute', async () => {
        const onResend = vi.fn(() => Promise.resolve());
        renderWithLocale(
            <TwoFactorSettings api={api({}, [UNCONFIRMED])} productName="HR" onResendEmailConfirmation={onResend} />,
        );

        fireEvent.click(await screen.findByRole('button', { name: 'shell.two-factor.settings.email.resend' }));

        expect((await screen.findByRole('status')).textContent).toBe('shell.two-factor.settings.email.resent');
        expect(onResend).toHaveBeenCalledOnce();
        expect(button('shell.two-factor.settings.email.resend').disabled).toBe(true);

        fireEvent.click(button('shell.two-factor.settings.email.resend'));
        expect(onResend).toHaveBeenCalledOnce();
    });

    it('says the confirmation link could not be sent, in its own words for a rate limit', async () => {
        const onResend = vi
            .fn<() => Promise<void>>()
            .mockRejectedValueOnce(refusal(500))
            .mockRejectedValueOnce(refusal(429));
        renderWithLocale(
            <TwoFactorSettings api={api({}, [UNCONFIRMED])} productName="HR" onResendEmailConfirmation={onResend} />,
        );

        fireEvent.click(await screen.findByRole('button', { name: 'shell.two-factor.settings.email.resend' }));
        expect((await screen.findByRole('alert')).textContent).toBe('shell.two-factor.settings.email.resend-failed');

        fireEvent.click(button('shell.two-factor.settings.email.resend'));
        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toBe('shell.two-factor.refusal.rate-limited'),
        );
        expect(button('shell.two-factor.settings.email.resend').disabled).toBe(false);
    });

    it('reads the status again on coming back to the page, and offers email codes once the address is confirmed', async () => {
        const listen = vi.spyOn(window, 'addEventListener');
        const settings = api({}, [UNCONFIRMED, OFF]);
        renderWithLocale(<TwoFactorSettings api={settings} productName="HR" />);

        await screen.findByText('shell.two-factor.settings.email.unavailable');
        // The text is on the page a moment before the effect that listens has run.
        await waitFor(() => expect(listen).toHaveBeenCalledWith('focus', expect.any(Function)));
        listen.mockRestore();
        fireEvent.focus(window);

        await waitFor(() =>
            expect(screen.getAllByRole('button', { name: 'shell.two-factor.turn-on' })).toHaveLength(2),
        );
        expect(screen.queryByText('shell.two-factor.settings.email.unavailable')).toBeNull();
        expect(settings.status).toHaveBeenCalledTimes(2);
    });

    it('does not read the status on focus once nothing waits on a confirmation', async () => {
        const settings = api({}, [OFF]);
        renderWithLocale(<TwoFactorSettings api={settings} productName="HR" />);

        await waitFor(() =>
            expect(screen.getAllByRole('button', { name: 'shell.two-factor.turn-on' })).toHaveLength(2),
        );
        fireEvent.focus(window);

        expect(settings.status).toHaveBeenCalledOnce();
    });

    it('goes back to the overview when identity says the address is no longer confirmed', async () => {
        const settings = api({ turnOnEmail: () => Promise.reject(refusal(400, 'two-factor-email-unavailable')) }, [
            OFF,
            UNCONFIRMED,
        ]);
        renderWithLocale(<TwoFactorSettings api={settings} productName="HR" />);

        fireEvent.click((await screen.findAllByRole('button', { name: 'shell.two-factor.turn-on' }))[1]);
        fireEvent.change(screen.getByLabelText('shell.two-factor.password.label'), { target: { value: 'pw' } });
        fireEvent.click(button('shell.two-factor.turn-on'));

        expect(await screen.findByText('shell.two-factor.settings.email.unavailable')).toBeTruthy();
        expect(screen.queryByLabelText('shell.two-factor.password.label')).toBeNull();
        expect(screen.getAllByRole('button', { name: 'shell.two-factor.turn-on' })).toHaveLength(1);
    });

    it('shows recovery codes when email codes are the first method', async () => {
        const settings = api({ turnOnEmail: () => Promise.resolve({ recoveryCodes: ['dddd-4444'] }) });
        renderWithLocale(<TwoFactorSettings api={settings} productName="HR" />);

        fireEvent.click((await screen.findAllByRole('button', { name: 'shell.two-factor.turn-on' }))[1]);
        fireEvent.change(screen.getByLabelText('shell.two-factor.password.label'), { target: { value: 'pw' } });
        expect(screen.queryByLabelText('shell.two-factor.code.label')).toBeNull();
        fireEvent.click(button('shell.two-factor.turn-on'));

        expect(await screen.findByText('dddd-4444')).toBeTruthy();
    });

    it('emails a code for the confirm form when the app offers it', async () => {
        const sendEmailCode = vi.fn(() => Promise.resolve());
        const status = { ...OFF, email: { enabled: true, available: true }, recoveryCodesLeft: 10 };
        renderWithLocale(<TwoFactorSettings api={api({ sendEmailCode }, [status])} productName="HR" />);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.two-factor.settings.renew-codes.open' }));
        fireEvent.click(button('shell.two-factor.challenge.email.send'));

        await waitFor(() => expect(screen.getByRole('status').textContent).toBe('wait 60'));
        expect(sendEmailCode).toHaveBeenCalledOnce();
    });

    it('says it could not load and tries again', async () => {
        const status = vi
            .fn<TwoFactorSettingsApi['status']>()
            .mockRejectedValueOnce(refusal(503))
            .mockResolvedValue(OFF);
        renderWithLocale(<TwoFactorSettings api={api({ status })} productName="HR" />);

        expect((await screen.findByRole('alert')).textContent).toBe('shell.two-factor.settings.load-failed');
        fireEvent.click(button('shell.two-factor.retry'));

        await waitFor(() => expect(screen.getAllByText('shell.two-factor.off')).toHaveLength(2));
    });

    it('replaces the recovery codes and copies them', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
        renderWithLocale(<TwoFactorSettings api={api({}, [TOTP_ON])} productName="HR" />);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.two-factor.settings.renew-codes.open' }));
        fireEvent.change(screen.getByLabelText('shell.two-factor.password.label'), { target: { value: 'pw' } });
        fireEvent.change(screen.getByLabelText('shell.two-factor.code.label'), { target: { value: '123456' } });
        fireEvent.click(button('shell.two-factor.settings.renew-codes.submit'));

        const list = await screen.findByRole('group');
        expect(within(list).getByText('cccc-3333')).toBeTruthy();
        fireEvent.click(button('shell.two-factor.recovery-codes.copy'));

        await waitFor(() => expect(button('shell.two-factor.copied')).toBeTruthy());
        expect(writeText).toHaveBeenCalledWith('cccc-3333');
    });

    it('downloads the codes as a text file named for the product', async () => {
        const createObjectURL = vi.fn(() => 'blob:codes');
        const revokeObjectURL = vi.fn();
        Object.assign(URL, { createObjectURL, revokeObjectURL });
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
            this: HTMLAnchorElement,
        ) {
            expect(this.download).toBe('iveri-hr-recovery-codes.txt');
        });
        renderWithLocale(<TwoFactorSettings api={api({}, [TOTP_ON])} productName="Iveri HR" />);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.two-factor.settings.renew-codes.open' }));
        fireEvent.change(screen.getByLabelText('shell.two-factor.password.label'), { target: { value: 'pw' } });
        fireEvent.change(screen.getByLabelText('shell.two-factor.code.label'), { target: { value: '123456' } });
        fireEvent.click(button('shell.two-factor.settings.renew-codes.submit'));
        fireEvent.click(await screen.findByRole('button', { name: 'shell.two-factor.recovery-codes.download' }));

        expect(click).toHaveBeenCalledOnce();
        expect(createObjectURL).toHaveBeenCalledOnce();
        click.mockRestore();
    });
});
