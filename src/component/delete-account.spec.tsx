import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LocaleProvider } from '../i18n/LocaleProvider.js';

import { deleteAccountOutcomeOf, type DeleteAccountOutcome } from './delete-account-outcome.js';
import { DeleteAccountForm } from './DeleteAccountForm.js';

// An empty catalogue renders every key as itself, which is what these assertions read.
const CATALOG = {
    generatedAt: '2026-12-02T00:00:00.000Z',
    sourceLocale: 'en',
    versions: {},
    locales: [{ code: 'en', englishName: 'English', nativeName: 'English' }],
    messages: { en: {} },
};

const renderForm = (onDelete: (password: string) => Promise<DeleteAccountOutcome>): void => {
    render(
        <LocaleProvider catalog={CATALOG} storageKey="delete-account-spec">
            <DeleteAccountForm onDelete={onDelete} keptNotice="The shop keeps your orders." />
        </LocaleProvider>,
    );
};

const open = (): void => {
    fireEvent.click(screen.getByRole('button', { name: 'shell.delete-account.open' }));
};

const submitWith = (password: string): void => {
    fireEvent.change(screen.getByLabelText('shell.delete-account.password'), { target: { value: password } });
    fireEvent.click(screen.getByRole('button', { name: 'shell.delete-account.submit' }));
};

describe('DeleteAccountForm', () => {
    it('asks for nothing until it is opened', () => {
        renderForm(vi.fn());

        expect(screen.queryByLabelText('shell.delete-account.password')).toBeNull();
        expect(screen.getByText('shell.delete-account.intro')).toBeTruthy();
    });

    it('says the deletion is permanent and what the business keeps, and focuses the password', () => {
        renderForm(vi.fn());
        open();

        expect(screen.getByText('shell.delete-account.permanent')).toBeTruthy();
        expect(screen.getByText('The shop keeps your orders.')).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText('shell.delete-account.password'));
    });

    it('cannot be sent without a password', () => {
        const onDelete = vi.fn();

        renderForm(onDelete);
        open();

        const submit = screen.getByRole('button', { name: 'shell.delete-account.submit' });

        expect((submit as HTMLButtonElement).disabled).toBe(true);
        fireEvent.submit(submit.closest('form')!);
        expect(onDelete).not.toHaveBeenCalled();
    });

    it('sends the password and says the account is gone', async () => {
        const onDelete = vi.fn().mockResolvedValue('deleted');

        renderForm(onDelete);
        open();
        submitWith('correct horse battery');

        expect((await screen.findByRole('status')).textContent).toBe('shell.delete-account.deleted');
        expect(onDelete).toHaveBeenCalledWith('correct horse battery');
    });

    it('stays open on a wrong password, empties the field and focuses it', async () => {
        renderForm(vi.fn().mockResolvedValue('password-incorrect'));
        open();
        submitWith('wrong one');

        expect((await screen.findByRole('alert')).textContent).toContain(
            'shell.delete-account.error.password-incorrect',
        );

        const field = screen.getByLabelText<HTMLInputElement>('shell.delete-account.password');

        expect(field.value).toBe('');
        expect(document.activeElement).toBe(field);
    });

    it('says the company removes an account it set up, and asks for no password again', async () => {
        renderForm(vi.fn().mockResolvedValue('not-self-registered'));
        open();
        submitWith('staff password');

        expect((await screen.findByRole('alert')).textContent).toBe('shell.delete-account.error.not-self-registered');
        expect(screen.queryByLabelText('shell.delete-account.password')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'shell.delete-account.close' }));
        expect(screen.getByRole('button', { name: 'shell.delete-account.open' })).toBeTruthy();
    });

    it.each([
        ['rate-limited', 'shell.delete-account.error.rate-limited'],
        ['failed', 'shell.delete-account.error.failed'],
    ] as const)('keeps the password and says so when the outcome is %s', async (outcome, key) => {
        renderForm(vi.fn().mockResolvedValue(outcome));
        open();
        submitWith('kept password');

        expect((await screen.findByRole('alert')).textContent).toBe(key);
        expect(screen.getByLabelText<HTMLInputElement>('shell.delete-account.password').value).toBe('kept password');
    });

    it('reads a rejected request as a failure', async () => {
        renderForm(vi.fn().mockRejectedValue(new Error('offline')));
        open();
        submitWith('kept password');

        expect((await screen.findByRole('alert')).textContent).toBe('shell.delete-account.error.failed');
    });

    it('closes on Cancel and on Escape, forgetting the password and returning focus to its button', async () => {
        renderForm(vi.fn());
        open();
        fireEvent.change(screen.getByLabelText('shell.delete-account.password'), { target: { value: 'typed' } });
        fireEvent.click(screen.getByRole('button', { name: 'shell.delete-account.cancel' }));

        const openButton = screen.getByRole('button', { name: 'shell.delete-account.open' });

        await waitFor(() => expect(document.activeElement).toBe(openButton));

        open();
        expect(screen.getByLabelText<HTMLInputElement>('shell.delete-account.password').value).toBe('');
        fireEvent.keyDown(screen.getByLabelText('shell.delete-account.password'), { key: 'Escape' });
        expect(screen.queryByLabelText('shell.delete-account.password')).toBeNull();
    });
});

describe('deleteAccountOutcomeOf', () => {
    it.each([
        [{ status: 403, details: { reason: 'password-incorrect' } }, 'password-incorrect'],
        [{ status: 403, details: { reason: 'not-self-registered' } }, 'not-self-registered'],
        [{ status: 429, details: null }, 'rate-limited'],
        [{ status: 403, details: { reason: 'licence-inactive' } }, 'failed'],
        [{ status: 403, details: null }, 'failed'],
        [{ status: 401 }, 'failed'],
        [{ status: 0 }, 'failed'],
        [new Error('offline'), 'failed'],
        [null, 'failed'],
    ] as const)('reads %o as %s', (error, outcome) => {
        expect(deleteAccountOutcomeOf(error)).toBe(outcome);
    });
});
