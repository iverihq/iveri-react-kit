import { useCallback, useEffect, useRef, useState } from 'react';

/** Copies text and says so for two seconds. `false` when the browser refused, so the screen can say that instead. */
export function useCopy(): {
    copiedKey: string | null;
    failedKey: string | null;
    copy: (key: string, text: string) => void;
} {
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [failedKey, setFailedKey] = useState<string | null>(null);
    const timer = useRef<number | undefined>(undefined);

    useEffect(
        () => (): void => {
            window.clearTimeout(timer.current);
        },
        [],
    );

    const copy = useCallback((key: string, text: string): void => {
        window.clearTimeout(timer.current);
        setFailedKey(null);

        const clipboard = (navigator as Partial<Navigator>).clipboard;

        if (clipboard === undefined) {
            setFailedKey(key);

            return;
        }

        clipboard.writeText(text).then(
            () => {
                setCopiedKey(key);
                timer.current = window.setTimeout(() => setCopiedKey(null), 2000);
            },
            () => setFailedKey(key),
        );
    }, []);

    return { copiedKey, failedKey, copy };
}
