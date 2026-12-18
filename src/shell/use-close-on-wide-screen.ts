import { useEffect, useSyncExternalStore } from 'react';

/** Where both shells stop drawing their phone navigation: Tailwind's `lg`, which the shells' classes use. */
export const WIDE_SCREEN_QUERY = '(min-width: 64rem)';

/**
 * Calls `close` when the window grows past `lg` while `isOpen`. A phone menu left open is kept as state, and a window
 * resized from phone width to a laptop's otherwise carries it over: the drawer stayed drawn over the page until a
 * reload, and came back on the way down again.
 */
export function useCloseOnWideScreen(isOpen: boolean, close: () => void): void {
    useEffect(() => {
        if (!isOpen || typeof window.matchMedia !== 'function') return undefined;

        const query = window.matchMedia(WIDE_SCREEN_QUERY);

        if (query.matches) {
            close();

            return undefined;
        }

        const onChange = (event: MediaQueryListEvent): void => {
            if (event.matches) close();
        };

        query.addEventListener('change', onChange);

        return (): void => {
            query.removeEventListener('change', onChange);
        };
    }, [isOpen, close]);
}

function subscribeToWidth(onChange: () => void): () => void {
    if (typeof window.matchMedia !== 'function') return (): void => undefined;

    const query = window.matchMedia(WIDE_SCREEN_QUERY);

    query.addEventListener('change', onChange);

    return (): void => {
        query.removeEventListener('change', onChange);
    };
}

/**
 * Whether the window is past `lg`, where the shells draw their navigation in place rather than behind a menu button.
 * Without `matchMedia` (no browser) it answers yes, so nothing is hidden from a page that cannot open a menu.
 */
export function useIsWideScreen(): boolean {
    return useSyncExternalStore(
        subscribeToWidth,
        () => typeof window.matchMedia !== 'function' || window.matchMedia(WIDE_SCREEN_QUERY).matches,
        () => true,
    );
}
