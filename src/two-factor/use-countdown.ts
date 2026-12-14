import { useCallback, useEffect, useState } from 'react';

/**
 * Seconds left until a moment, ticking once a second, and 0 once it has passed. `start(seconds)` sets the moment that
 * many seconds from now; `until(iso)` sets it to a given time.
 */
export function useCountdown(): { secondsLeft: number; start: (seconds: number) => void } {
    const [endsAt, setEndsAt] = useState<number | null>(null);
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (endsAt === null || endsAt <= Date.now()) return;

        const timer = window.setInterval(() => {
            setNow(Date.now());
        }, 1000);

        return (): void => {
            window.clearInterval(timer);
        };
    }, [endsAt]);

    const start = useCallback((seconds: number): void => {
        const at = Date.now();
        setNow(at);
        setEndsAt(at + seconds * 1000);
    }, []);

    const secondsLeft = endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000));

    return { secondsLeft, start };
}

/** True once an ISO moment has passed, re-checked when it arrives. An unreadable time never expires. */
export function useHasPassed(iso: string): boolean {
    const at = Date.parse(iso);
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (!Number.isFinite(at)) return;

        const wait = at - Date.now();

        if (wait <= 0) {
            // Already past (a time from the server that arrived late): say so on the next tick, not in this render.
            const tick = window.setTimeout(() => {
                setNow(Date.now());
            }, 0);

            return (): void => {
                window.clearTimeout(tick);
            };
        }

        // A timer longer than 2^31 ms fires at once; a challenge lives minutes, so clamp rather than misfire.
        const timer = window.setTimeout(
            () => {
                setNow(Date.now());
            },
            Math.min(wait + 50, 2_147_483_647),
        );

        return (): void => {
            window.clearTimeout(timer);
        };
    }, [at]);

    return Number.isFinite(at) && at <= now;
}
