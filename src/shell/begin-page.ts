import { focusPageStart, isDrawn } from '../common/focus-heading.js';

const FIELD = 'input, select, textarea, [contenteditable="true"]';

/** The page has put the focus somewhere itself, or the reader is typing, as in a search box above the page. */
function isPlaceTaken(main: HTMLElement): boolean {
    const active = document.activeElement;
    // A row that has just been hidden with its list is still named here, and loses the focus a moment later.
    if (active === null || active === main || !isDrawn(active)) return false;

    return main.contains(active) || active.matches(FIELD) || active.closest('dialog, [role="dialog"]') !== null;
}

/**
 * Takes the keyboard to where the page that has just opened begins: its heading, or `<main>` until there is one. Answers
 * how to stop waiting for the heading.
 *
 * It waits for the other effects of the same change: a menu that closes gives the focus back to its button in one of them.
 */
export function beginPage(): () => void {
    let isStopped = false;
    let stopWaiting = (): void => undefined;

    queueMicrotask(() => {
        const main = document.querySelector<HTMLElement>('main');
        if (!isStopped && main !== null && !isPlaceTaken(main)) stopWaiting = focusPageStart();
    });

    return (): void => {
        isStopped = true;
        stopWaiting();
    };
}
