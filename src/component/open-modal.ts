import { ignoreHeldEnter } from './held-enter.js';

/** jsdom draws a `dialog` but has no `showModal`, and every app's specs render one. */
export function openModal(dialog: HTMLDialogElement): void {
    ignoreHeldEnter();

    if (typeof dialog.showModal === 'function') {
        dialog.showModal();
    } else {
        dialog.setAttribute('open', '');
    }
}

export function closeModal(dialog: HTMLDialogElement): void {
    ignoreHeldEnter();
    if (typeof dialog.close === 'function') dialog.close();
}
