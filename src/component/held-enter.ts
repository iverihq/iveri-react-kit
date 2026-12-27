let isIgnoring = false;

const ignore = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter') return;
    if (event.repeat) event.preventDefault();
    else release();
};

const letGo = (event: KeyboardEvent): void => {
    if (event.key === 'Enter') release();
};

function release(): void {
    isIgnoring = false;
    window.removeEventListener('keydown', ignore, true);
    window.removeEventListener('keyup', letGo, true);
}

/**
 * Call it where a press has just moved the focus: a window that opens or closes, a question in the place of its button, a
 * form that opens in the page.
 *
 * An Enter that is still held down belongs to the press that did it. The browser repeats it as new presses, and the focus
 * is on another control by then: a slow release would answer a question nobody has read, send a form nobody has filled, or
 * open again what was just closed. So its repeats count for nothing until it is let go.
 */
export function ignoreHeldEnter(): void {
    if (isIgnoring) return;

    isIgnoring = true;
    window.addEventListener('keydown', ignore, true);
    window.addEventListener('keyup', letGo, true);
}
