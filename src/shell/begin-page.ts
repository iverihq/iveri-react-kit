import { focusHeading, focusPlace } from '../common/focus-heading.js';

const FIELD = 'input, select, textarea, [contenteditable="true"]';

/** The page has put the focus somewhere itself, or the reader is typing, as in a search box above the page. */
function isPlaceTaken(main: HTMLElement): boolean {
    const active = document.activeElement;
    if (active === null || active === main) return false;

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
    const waiting = new MutationObserver(() => {
        if (document.activeElement?.matches('main') !== true || focusHeading()) waiting.disconnect();
    });

    queueMicrotask(() => {
        const main = document.querySelector<HTMLElement>('main');
        if (isStopped || main === null || isPlaceTaken(main) || focusHeading()) return;

        focusPlace(main);
        waiting.observe(document.body, { childList: true, subtree: true });
    });

    return (): void => {
        isStopped = true;
        waiting.disconnect();
    };
}
