import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { refusal, renderWithLocale } from './two-factor.spec-support.js';
import {
    workspaceTwoFactorRefusalOf,
    type WorkspaceSecuritySettings,
    type WorkspaceTwoFactorApi,
} from './workspace-two-factor.js';
import { WorkspaceTwoFactorSetting } from './WorkspaceTwoFactorSetting.js';

const OPTIONAL: WorkspaceSecuritySettings = { twoFactorRequired: false, isLocked: false };
const REQUIRED: WorkspaceSecuritySettings = { twoFactorRequired: true, isLocked: false };
const LOCKED: WorkspaceSecuritySettings = { twoFactorRequired: true, isLocked: true };

function api(read: WorkspaceSecuritySettings, update?: WorkspaceTwoFactorApi['update']): WorkspaceTwoFactorApi {
    return {
        read: vi.fn(() => Promise.resolve(read)),
        update:
            update ?? vi.fn((twoFactorRequired: boolean) => Promise.resolve({ twoFactorRequired, isLocked: false })),
    };
}

const button = (name: string): HTMLButtonElement => screen.getByRole<HTMLButtonElement>('button', { name });

describe('WorkspaceTwoFactorSetting', () => {
    it('says the rule is optional and offers to require it', async () => {
        renderWithLocale(<WorkspaceTwoFactorSetting api={api(OPTIONAL)} />);

        expect(await screen.findByText('shell.workspace-two-factor.optional')).toBeTruthy();
        expect(screen.getByText('shell.workspace-two-factor.optional.description')).toBeTruthy();
        expect(button('shell.workspace-two-factor.turn-on')).toBeTruthy();
    });

    it('requires it only after a confirmation that says what follows', async () => {
        const settings = api(OPTIONAL);
        renderWithLocale(<WorkspaceTwoFactorSetting api={settings} />);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.workspace-two-factor.turn-on' }));

        expect(screen.getByText('shell.workspace-two-factor.confirm-on.body')).toBeTruthy();
        expect(settings.update).not.toHaveBeenCalled();
        // The confirmation's own button takes focus, so Enter confirms and Escape is heard.
        await waitFor(() => expect(document.activeElement).toBe(button('shell.workspace-two-factor.turn-on')));

        fireEvent.click(button('shell.workspace-two-factor.turn-on'));

        await waitFor(() => expect(settings.update).toHaveBeenCalledWith(true));
        expect(await screen.findByText('shell.workspace-two-factor.done.required')).toBeTruthy();
        expect(screen.getByText('shell.workspace-two-factor.required')).toBeTruthy();
        expect(button('shell.workspace-two-factor.turn-off')).toBeTruthy();
    });

    it('stops requiring it, with its own confirmation', async () => {
        const settings = api(REQUIRED);
        renderWithLocale(<WorkspaceTwoFactorSetting api={settings} />);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.workspace-two-factor.turn-off' }));
        expect(screen.getByText('shell.workspace-two-factor.confirm-off.body')).toBeTruthy();
        fireEvent.click(button('shell.workspace-two-factor.turn-off'));

        await waitFor(() => expect(settings.update).toHaveBeenCalledWith(false));
        expect(await screen.findByText('shell.workspace-two-factor.done.optional')).toBeTruthy();
    });

    it('closes the confirmation on Cancel and on Escape without changing anything', async () => {
        const settings = api(OPTIONAL);
        renderWithLocale(<WorkspaceTwoFactorSetting api={settings} />);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.workspace-two-factor.turn-on' }));
        fireEvent.click(button('shell.two-factor.cancel'));
        expect(screen.queryByText('shell.workspace-two-factor.confirm-on.body')).toBeNull();

        fireEvent.click(button('shell.workspace-two-factor.turn-on'));
        fireEvent.keyDown(screen.getByText('shell.workspace-two-factor.confirm-on.body'), { key: 'Escape' });
        expect(screen.queryByText('shell.workspace-two-factor.confirm-on.body')).toBeNull();
        expect(settings.update).not.toHaveBeenCalled();
    });

    it('shows the operator workspace locked, with nothing to press', async () => {
        renderWithLocale(<WorkspaceTwoFactorSetting api={api(LOCKED)} />);

        expect(await screen.findByText('shell.workspace-two-factor.locked')).toBeTruthy();
        expect(screen.getByText('shell.workspace-two-factor.required')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('words a two-factor-policy-locked refusal and shows the rule locked', async () => {
        const update = vi.fn(() => Promise.reject(refusal(409, 'two-factor-policy-locked')));
        renderWithLocale(<WorkspaceTwoFactorSetting api={api(REQUIRED, update)} />);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.workspace-two-factor.turn-off' }));
        fireEvent.click(button('shell.workspace-two-factor.turn-off'));

        expect((await screen.findByRole('alert')).textContent).toBe('shell.workspace-two-factor.refusal.locked');
        expect(screen.getByText('shell.workspace-two-factor.required')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('keeps the confirmation open on any other failure, worded without the service English', async () => {
        const update = vi.fn(() => Promise.reject(Object.assign(new Error('Internal'), { status: 500 })));
        renderWithLocale(<WorkspaceTwoFactorSetting api={api(OPTIONAL, update)} />);

        fireEvent.click(await screen.findByRole('button', { name: 'shell.workspace-two-factor.turn-on' }));
        fireEvent.click(button('shell.workspace-two-factor.turn-on'));

        expect((await screen.findByRole('alert')).textContent).toBe('shell.workspace-two-factor.error.failed');
        expect(screen.getByText('shell.workspace-two-factor.confirm-on.body')).toBeTruthy();
        expect(screen.getByText('shell.workspace-two-factor.optional')).toBeTruthy();
    });

    it('shows the rule without a button to somebody who may not change it', async () => {
        renderWithLocale(<WorkspaceTwoFactorSetting api={api(REQUIRED)} canChange={false} />);

        expect(await screen.findByText('shell.workspace-two-factor.read-only')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('offers to try again when the rule could not be read', async () => {
        const read = vi
            .fn<WorkspaceTwoFactorApi['read']>()
            .mockRejectedValueOnce(refusal(503))
            .mockResolvedValueOnce(OPTIONAL);
        renderWithLocale(<WorkspaceTwoFactorSetting api={{ read, update: vi.fn() }} />);

        expect((await screen.findByRole('alert')).textContent).toBe('shell.workspace-two-factor.load-failed');
        fireEvent.click(button('shell.two-factor.retry'));

        expect(await screen.findByText('shell.workspace-two-factor.optional')).toBeTruthy();
    });
});

describe('workspaceTwoFactorRefusalOf', () => {
    it('reads identity’s reason, a 429 and an unreachable service, and nothing else', () => {
        expect(workspaceTwoFactorRefusalOf(refusal(409, 'two-factor-policy-locked'))).toBe('locked');
        expect(workspaceTwoFactorRefusalOf({ reason: 'two-factor-policy-locked' })).toBe('locked');
        expect(workspaceTwoFactorRefusalOf(refusal(429))).toBe('rate-limited');
        expect(workspaceTwoFactorRefusalOf(refusal(503))).toBe('unavailable');
        // A 403 without a reason is the BFF's CSRF guard as often as a missing permission: not worded as either.
        expect(workspaceTwoFactorRefusalOf(refusal(403))).toBeNull();
        expect(workspaceTwoFactorRefusalOf(refusal(401, 'two-factor-code-incorrect'))).toBeNull();
        expect(workspaceTwoFactorRefusalOf(null)).toBeNull();
    });
});
