import { vi } from 'vitest';

interface FakeLayout {
    /** The width an element reports for `getBoundingClientRect`. */
    widthOf: (element: Element) => number;
    /** The width an element reports for `clientWidth`. */
    clientWidthOf: (element: Element) => number;
}

/**
 * Lays elements out as a spec says, since jsdom lays out nothing: every width reads 0 there, which a row of entries or
 * a table takes for "everything fits". Undone by `vi.restoreAllMocks()`.
 */
export function fakeLayout({ widthOf, clientWidthOf }: FakeLayout): void {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element): DOMRect {
        const width = widthOf(this);

        return {
            width,
            height: 0,
            x: 0,
            y: 0,
            top: 0,
            left: 0,
            right: width,
            bottom: 0,
            toJSON: () => ({}),
        };
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement): number {
        return clientWidthOf(this);
    });
}

/** A label's width: ten pixels a character, as near a real font as a spec needs. */
export const textWidth = (element: Element): number => element.textContent.length * 10;
