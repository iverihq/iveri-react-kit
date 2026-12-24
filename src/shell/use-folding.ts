import { useCallback, useEffect, useState } from 'react';

/** Longer than `--duration-normal`, which the sidebar folds in. */
const FOLDING_MS = 400;

/**
 * Whether the sidebar is folding because somebody pressed the button. Only then do its width and the page's padding have
 * a transition: with one that is always there, a window crossing 1024 pixels put the menu in place at once and gave the
 * page its room a fifth of a second later, so the menu lay over a page that was already wide.
 */
export function useFolding(): [boolean, () => void] {
    const [foldedAt, setFoldedAt] = useState<number | null>(null);

    useEffect(() => {
        if (foldedAt === null) return undefined;

        const timer = setTimeout(() => {
            setFoldedAt(null);
        }, FOLDING_MS);

        return (): void => {
            clearTimeout(timer);
        };
    }, [foldedAt]);

    const start = useCallback((): void => {
        setFoldedAt(performance.now());
    }, []);

    return [foldedAt !== null, start];
}
