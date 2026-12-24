import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmDialog } from './ConfirmDialog.js';
import { Dialog } from './Dialog.js';

/** jsdom has no modal dialogs: this is the part of them the component leans on. */
function installModal(): void {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement): void {
        this.setAttribute('open', '');
        this.querySelector('button')?.focus();
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement): void {
        this.removeAttribute('open');
        queueMicrotask(() => this.dispatchEvent(new Event('close')));
    };
}

const original = {
    showModal: Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal'),
    close: Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close'),
};

beforeEach(installModal);

afterEach(() => {
    for (const name of ['showModal', 'close'] as const) {
        const descriptor = original[name];
        if (descriptor === undefined) Reflect.deleteProperty(HTMLDialogElement.prototype, name);
        else Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    }
});

const escape = (element: Element): boolean => fireEvent(element, new Event('cancel', { cancelable: true }));

function pressOutside(dialog: HTMLElement, detail = 1): void {
    fireEvent.mouseDown(dialog, { detail });
    fireEvent.click(dialog, { detail });
}

describe('Dialog', () => {
    it('is named by its title and described by its description', () => {
        render(
            <Dialog title="New client" description="Only the name is needed" onClose={vi.fn()}>
                body
            </Dialog>,
        );

        const dialog = screen.getByRole('dialog', { name: 'New client' });

        expect(dialog.getAttribute('aria-describedby')).toBe(screen.getByText('Only the name is needed').id);
    });

    it('starts on itself rather than on the button that closes it', () => {
        render(
            <Dialog title="New client" onClose={vi.fn()}>
                body
            </Dialog>,
        );

        expect(document.activeElement).toBe(screen.getByRole('dialog'));
    });

    it('starts on the field that asks for it', () => {
        render(
            <Dialog title="New client" onClose={vi.fn()}>
                <input aria-label="Name" autoFocus />
            </Dialog>,
        );

        expect(document.activeElement).toBe(screen.getByLabelText('Name'));
    });

    it('closes on Escape, on the close button and on a press outside', () => {
        const onClose = vi.fn();
        render(
            <Dialog title="New client" onClose={onClose}>
                body
            </Dialog>,
        );
        const dialog = screen.getByRole('dialog');

        expect(escape(dialog)).toBe(false);
        expect(onClose).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(onClose).toHaveBeenCalledTimes(2);

        pressOutside(dialog);
        expect(onClose).toHaveBeenCalledTimes(3);
    });

    it('keeps what was typed when the press lands outside', () => {
        const onClose = vi.fn();
        render(
            <Dialog title="New client" onClose={onClose}>
                <input aria-label="Name" />
            </Dialog>,
        );

        fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Nino' } });
        pressOutside(screen.getByRole('dialog'));

        expect(onClose).not.toHaveBeenCalled();
    });

    it('does not take a press that began inside, or the second of a double one, for a press outside', () => {
        const onClose = vi.fn();
        render(
            <Dialog title="New client" onClose={onClose}>
                <p>body</p>
            </Dialog>,
        );
        const dialog = screen.getByRole('dialog');

        fireEvent.mouseDown(screen.getByText('body'), { detail: 1 });
        fireEvent.click(dialog, { detail: 1 });
        pressOutside(dialog, 2);

        expect(onClose).not.toHaveBeenCalled();
    });

    it('stays when a file picker inside is closed without a file', () => {
        const onClose = vi.fn();
        render(
            <Dialog title="New client" onClose={onClose}>
                <input type="file" aria-label="Photo" />
            </Dialog>,
        );

        fireEvent(screen.getByLabelText('Photo'), new Event('cancel', { bubbles: true }));

        expect(onClose).not.toHaveBeenCalled();
    });

    it('stays while it is busy, and tells the app if the browser closes it anyway', () => {
        const onClose = vi.fn();
        render(
            <Dialog title="New client" isBusy onClose={onClose}>
                body
            </Dialog>,
        );
        const dialog = screen.getByRole<HTMLDialogElement>('dialog');

        expect(escape(dialog)).toBe(false);
        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        pressOutside(dialog);
        expect(onClose).not.toHaveBeenCalled();

        dialog.removeAttribute('open');
        fireEvent(dialog, new Event('close'));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('stays open in strict mode, which opens, closes and opens it again', async () => {
        const onClose = vi.fn();
        render(
            <StrictMode>
                <Dialog title="New client" onClose={onClose}>
                    body
                </Dialog>
            </StrictMode>,
        );

        await Promise.resolve();

        expect(onClose).not.toHaveBeenCalled();
        expect(screen.getByRole<HTMLDialogElement>('dialog').open).toBe(true);
    });

    it('sends its form from the footer and from Enter in a field, and not twice', async () => {
        const user = userEvent.setup();
        const onSubmit = vi.fn();
        const form = (isBusy: boolean): React.JSX.Element => (
            <Dialog
                title="New client"
                onClose={vi.fn()}
                onSubmit={onSubmit}
                isBusy={isBusy}
                footer={<button type="submit">Save</button>}
            >
                <input aria-label="Name" />
            </Dialog>
        );
        const { rerender } = render(form(false));

        await user.click(screen.getByRole('button', { name: 'Save' }));
        await user.type(screen.getByLabelText('Name'), 'Nino{Enter}');
        expect(onSubmit).toHaveBeenCalledTimes(2);

        rerender(form(true));
        await user.click(screen.getByRole('button', { name: 'Save' }));
        expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    it('keeps its presses, keys and form from what it was opened in', () => {
        const outer = vi.fn();
        render(
            <div onClick={outer} onKeyDown={outer} onSubmit={outer} role="presentation">
                <Dialog title="New client" onClose={vi.fn()} onSubmit={vi.fn()}>
                    <input aria-label="Name" />
                </Dialog>
            </div>,
        );
        const field = screen.getByLabelText('Name');

        fireEvent.click(field);
        fireEvent.keyDown(field, { key: 'Enter' });
        fireEvent.submit(field);

        expect(outer).not.toHaveBeenCalled();
    });

    it('closes the element before it goes, which is what gives focus back', () => {
        const { unmount } = render(
            <Dialog title="New client" onClose={vi.fn()}>
                body
            </Dialog>,
        );
        const dialog = screen.getByRole<HTMLDialogElement>('dialog');

        unmount();

        expect(dialog.open).toBe(false);
    });

    it('draws where the browser has no modal dialogs', () => {
        Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
        Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');

        const { unmount } = render(
            <Dialog title="New client" onClose={vi.fn()}>
                body
            </Dialog>,
        );

        expect(screen.getByRole('dialog', { name: 'New client' }).textContent).toContain('body');
        unmount();
    });
});

describe('ConfirmDialog', () => {
    function Question({
        isDanger,
        onConfirm,
    }: Readonly<{ isDanger?: boolean; onConfirm: () => void }>): React.JSX.Element {
        const [state, setState] = useState<'asked' | 'pending' | 'failed'>('asked');

        return (
            <>
                <ConfirmDialog
                    title="Delete the client?"
                    confirmLabel="Delete"
                    cancelLabel="Keep"
                    isDanger={isDanger}
                    isPending={state === 'pending'}
                    error={state === 'failed' ? 'The client has open visits' : undefined}
                    onConfirm={() => {
                        onConfirm();
                        setState('pending');
                    }}
                    onClose={vi.fn()}
                >
                    <p>Their visits go too.</p>
                </ConfirmDialog>
                <button
                    type="button"
                    onClick={() => {
                        setState('failed');
                    }}
                >
                    refuse
                </button>
            </>
        );
    }

    it('says what will happen, and starts on the way out when it cannot be undone', () => {
        render(<Question isDanger onConfirm={vi.fn()} />);

        const dialog = screen.getByRole('alertdialog', { name: 'Delete the client?' });
        const described = document.getElementById(dialog.getAttribute('aria-describedby') ?? '');

        expect(described?.textContent).toBe('Their visits go too.');
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep' }));
    });

    it('starts on the action when it can be undone', () => {
        render(<Question onConfirm={vi.fn()} />);

        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete' }));
    });

    it('does not take the second press of a double one for an answer', () => {
        const onConfirm = vi.fn();
        render(<Question onConfirm={onConfirm} />);

        fireEvent.click(screen.getByRole('button', { name: 'Delete' }), { detail: 2 });
        expect(onConfirm).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Delete' }), { detail: 1 });
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('keeps the refusal in the dialog and gives focus back to the action', () => {
        render(<Question onConfirm={vi.fn()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
        expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Keep' }).disabled).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: 'refuse' }));
        expect(screen.getByRole('alert').textContent).toBe('The client has open visits');
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Delete' }));
    });
});
