/**
 * Whether the element is drawn. A list hidden by a class still holds its controls and its heading, and a browser goes on
 * naming a pressed control in it as the focused one until it draws next. The answer is yes where a browser cannot tell.
 */
export function isDrawn(element: Element): boolean {
    const { checkVisibility } = element as { checkVisibility?: Element['checkVisibility'] };

    return checkVisibility === undefined || checkVisibility.call(element, { visibilityProperty: true });
}

/** Focus for a place that is read and not pressed. No ring, which would say that there is something to press. */
export function focusPlace(place: HTMLElement): void {
    place.tabIndex = -1;
    place.style.outline = 'none';
    place.focus({ preventScroll: true });
}

/**
 * A page begins at its heading, so that a screen reader says where the person has come to. It does not scroll: the same
 * happens after the browser's Back, and when a page draws itself again, where the reader's place must stay.
 *
 * Answers whether the heading has the focus now. One that is hidden together with its list cannot take it.
 */
export function focusHeading(): boolean {
    const heading = [...document.querySelectorAll<HTMLElement>('main h1')].find(isDrawn);
    if (heading === undefined) return false;

    focusPlace(heading);

    return document.activeElement === heading;
}

/**
 * Takes the keyboard to the heading, or to `<main>` until there is one that can be seen. Answers how to stop waiting for
 * it. A reader who has gone on from `<main>` is not called back.
 */
export function focusPageStart(): () => void {
    const main = document.querySelector<HTMLElement>('main');
    if (main === null || focusHeading()) return () => undefined;

    focusPlace(main);
    const waiting = new MutationObserver(() => {
        if (document.activeElement !== main || focusHeading()) waiting.disconnect();
    });
    waiting.observe(document.body, { childList: true, subtree: true });

    return (): void => {
        waiting.disconnect();
    };
}
