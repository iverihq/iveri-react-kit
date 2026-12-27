/** Focus for a place that is read and not pressed. No ring, which would say that there is something to press. */
export function focusPlace(place: HTMLElement): void {
    place.tabIndex = -1;
    place.style.outline = 'none';
    place.focus({ preventScroll: true });
}

/**
 * A page begins at its heading, so that a screen reader says where the person has come to. It does not scroll: the same
 * happens after the browser's Back, and when a page draws itself again, where the reader's place must stay.
 */
export function focusHeading(): boolean {
    const heading = document.querySelector<HTMLElement>('main h1');
    if (heading === null) return false;

    focusPlace(heading);

    return true;
}
