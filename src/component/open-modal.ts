/** jsdom draws a `dialog` but has no `showModal`, and every app's specs render one. */
export function openModal(dialog: HTMLDialogElement): void {
    if (typeof dialog.showModal === 'function') {
        dialog.showModal();
    } else {
        dialog.setAttribute('open', '');
    }
}
