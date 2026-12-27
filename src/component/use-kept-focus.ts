import { useEffect } from 'react';

/** Where an element stood: its parent and its place among the parent's children, from the inside out. */
interface Place {
    parent: Element;
    index: number;
}

interface Spot {
    element: HTMLElement;
    places: Place[];
}

// No field to type in: on a phone the focus alone would open its keyboard over the page.
const REACHABLE = 'a[href], button, select, summary, [tabindex="0"], input[type="checkbox"], input[type="radio"]';

const isFree = (element: HTMLElement): boolean =>
    !element.matches(':disabled') && !element.hidden && element.closest('[hidden], [inert]') === null;

const firstIn = (element: Element | undefined): HTMLElement | null => {
    if (!(element instanceof HTMLElement)) return null;
    if (element.matches(REACHABLE) && isFree(element)) return element;

    return [...element.querySelectorAll<HTMLElement>(REACHABLE)].find(isFree) ?? null;
};

const placesOf = (element: Element): Place[] => {
    const places: Place[] = [];

    for (let child = element; child.parentElement !== null; child = child.parentElement) {
        places.push({ parent: child.parentElement, index: [...child.parentElement.children].indexOf(child) });
    }

    return places;
};

/** What stands now where the lost element stood, or the nearest thing around it, without leaving its dialog or page. */
const nearest = (places: readonly Place[]): HTMLElement | null => {
    for (const { parent, index } of places) {
        if (!parent.isConnected) continue;

        const next = firstIn(parent.children[Math.min(index, parent.children.length - 1)]) ?? firstIn(parent);
        if (next !== null) return next;
        if (parent.matches('dialog, main, body')) return null;
    }

    return null;
};

/**
 * Another page begins at its heading, so that a screen reader says where the person has come to. It does not scroll: the
 * same happens after the browser's Back, and when a page draws itself again, where the reader's place must stay.
 */
const showHeading = (): void => {
    const heading = document.querySelector<HTMLElement>('main h1');
    if (heading === null) return;

    heading.tabIndex = -1;
    // Nothing to press, so no ring that says there is.
    heading.style.outline = 'none';
    heading.focus({ preventScroll: true });
};

/**
 * Keeps the keyboard's place when a step takes the pressed control away.
 *
 * A browser drops the focus when the element that has it is disabled or removed, and never gives it back: after ticking
 * a step or removing a row a person without a mouse stands nowhere, and Space does nothing. This gives it back once the
 * control can be used again, to what took its place when the control is gone, and to the heading when the pressed control
 * opened another page. Used once, at the root of the site.
 *
 * It does not know what a press has changed. A page whose last control goes away takes the reader to the new words
 * itself.
 *
 * It cannot tell a `blur()` that a page calls on purpose from a focus the browser dropped, so that is given back too.
 */
export function useKeptFocus(): void {
    useEffect(() => {
        let last: Spot | null = null;
        /** The last one that was in the page itself: a dialog may take the control that opened it away. */
        let behind: Spot | null = null;
        let address = '';

        const remember = ({ target }: FocusEvent): void => {
            if (!(target instanceof HTMLElement)) return;
            last = { element: target, places: placesOf(target) };
            if (target.closest('dialog') === null) behind = last;
            address = window.location.pathname;
        };
        // A press beside every control leaves it on purpose; a press on one is remembered right after.
        const forget = (): void => {
            last = null;
        };
        const giveBack = (): void => {
            if (last === null || document.activeElement !== document.body) return;
            if (address !== window.location.pathname) {
                showHeading();
                return;
            }

            const isDialogGone =
                last !== behind && !last.places.some(({ parent }) => parent.isConnected && parent.matches('dialog'));
            const spot = isDialogGone ? behind : last;
            if (spot === null) return;
            // A page may be drawn again when its answer has come: its new heading takes the place of the first one, however
            // long that takes. What stands nearest would be the link above it.
            if (!spot.element.isConnected && spot === behind && spot.element.matches('h1')) showHeading();
            else if (!spot.element.isConnected) nearest(spot.places)?.focus();
            else if (isFree(spot.element)) spot.element.focus();
        };

        const observer = new MutationObserver(giveBack);
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['disabled'],
        });
        document.addEventListener('focusin', remember);
        document.addEventListener('pointerdown', forget, true);

        return (): void => {
            observer.disconnect();
            document.removeEventListener('focusin', remember);
            document.removeEventListener('pointerdown', forget, true);
        };
    }, []);
}
