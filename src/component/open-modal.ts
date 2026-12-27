/**
 * An Enter that is still held down when a window opens or closes belongs to the press that did it. The browser repeats
 * it as new presses, and the focus is on another button by then: a slow release would answer a question nobody has read,
 * send a form nobody has filled, or open again what was just closed. So its repeats count for nothing until it is let go.
 */
function ignoreHeldEnter(): void {
    const ignore = (event: KeyboardEvent): void => {
        if (event.key !== 'Enter') return;
        if (event.repeat) event.preventDefault();
        else release();
    };
    const letGo = (event: KeyboardEvent): void => {
        if (event.key === 'Enter') release();
    };
    const release = (): void => {
        window.removeEventListener('keydown', ignore, true);
        window.removeEventListener('keyup', letGo, true);
    };

    window.addEventListener('keydown', ignore, true);
    window.addEventListener('keyup', letGo, true);
}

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
