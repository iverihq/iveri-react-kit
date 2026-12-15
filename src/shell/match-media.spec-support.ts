import { vi } from 'vitest';

/** A `window.matchMedia` stand-in whose width the spec moves: jsdom has none. */
export function fakeMatchMedia(isWide: boolean): { resize: (wide: boolean) => void } {
    let matches = isWide;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();

    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            get matches(): boolean {
                return matches;
            },
            media,
            addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void): void => {
                listeners.add(listener);
            },
            removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void): void => {
                listeners.delete(listener);
            },
        })),
    );

    return {
        resize: (wide: boolean): void => {
            matches = wide;
            listeners.forEach((listener) => listener({ matches: wide } as MediaQueryListEvent));
        },
    };
}
