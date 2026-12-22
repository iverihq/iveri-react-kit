import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { endSession } from './end-session.js';

/** A quick sign-out draws nothing over the page; only a slow one says it is working. */
const WAITING_NOTICE_DELAY_MS = 400;

/** What the page is told: nothing, that signing out is taking a while, or that it did not work. */
export type SignOutNotice = 'none' | 'waiting' | 'failed';

export interface SignOutOptions {
    /** Whether the app holds a signed-in person. Turning false (another tab signed out, a 401) ends a sign-out too. */
    isSignedIn: boolean;
    /** The app's `POST /session/sign-out`, throwing its client's error with the answer's `status`. */
    endSession: () => Promise<unknown>;
    /** Forgets the person on this page: the principal, the query cache, whatever the app keeps. Only once it is over. */
    onSignedOut: () => void;
}

export interface SignOutState {
    /**
     * Signs out. Answers `true` once the session is over, at the first try or after "Try again", and `false` when the
     * person chose to stay signed in after a failure. A second call while one is under way joins it.
     */
    signOut: () => Promise<boolean>;
    isSigningOut: boolean;
    notice: SignOutNotice;
    retry: () => void;
    dismiss: () => void;
}

interface Run {
    result: Promise<boolean>;
    settle: (isSignedOut: boolean) => void;
    abort: AbortController;
    isRequesting: boolean;
}

function startRun(): Run {
    let settle: Run['settle'] = () => undefined;
    const result = new Promise<boolean>((resolve) => {
        settle = resolve;
    });

    return { result, settle, abort: new AbortController(), isRequesting: false };
}

/**
 * Signing out that never looks finished when it is not.
 *
 * The page holds no token: the session is the BFF's httpOnly cookie, so a page that clears itself first and asks
 * second shows a sign-in form over a live session whenever the request fails, and a reload signs the next person at
 * that computer in as the last one. So the session ends first, and only then does the app forget the person. When it
 * cannot be ended the person stays visibly signed in and {@link SignOutBoundary} says so.
 */
export function useSignOut(options: SignOutOptions): SignOutState {
    const { isSignedIn } = options;
    const [isSigningOut, setIsSigningOut] = useState(false);
    const [notice, setNotice] = useState<SignOutNotice>('none');
    const latest = useRef(options);
    const run = useRef<Run | null>(null);

    useLayoutEffect(() => {
        latest.current = options;
    });

    const close = useCallback((isSignedOut: boolean): void => {
        run.current?.abort.abort();
        run.current?.settle(isSignedOut);
        run.current = null;
        setIsSigningOut(false);
        setNotice('none');
    }, []);

    const finish = useCallback((): void => {
        latest.current.onSignedOut();
        close(true);
    }, [close]);

    const attempt = useCallback(
        async (current: Run): Promise<void> => {
            if (current.isRequesting) return;

            current.isRequesting = true;
            setIsSigningOut(true);
            const waiting = setTimeout(() => {
                setNotice((shown) => (shown === 'none' ? 'waiting' : shown));
            }, WAITING_NOTICE_DELAY_MS);

            const isOver = await endSession(() => latest.current.endSession(), {
                signal: current.abort.signal,
                onLateEnd: () => {
                    if (latest.current.isSignedIn) finish();
                },
            });

            clearTimeout(waiting);
            current.isRequesting = false;

            // Ended meanwhile by something else, which has already told the page.
            if (run.current !== current) return;

            if (isOver) {
                finish();
            } else {
                setIsSigningOut(false);
                setNotice('failed');
            }
        },
        [finish],
    );

    const signOut = useCallback((): Promise<boolean> => {
        run.current ??= startRun();
        void attempt(run.current);

        return run.current.result;
    }, [attempt]);

    const retry = useCallback((): void => {
        if (run.current) void attempt(run.current);
    }, [attempt]);

    const dismiss = useCallback((): void => {
        if (run.current && !run.current.isRequesting) close(false);
    }, [close]);

    // The session ended another way: another tab signed out, or a request answered 401. There is nothing left to end,
    // and a retry still waiting must not end the session of whoever signs in next.
    useLayoutEffect(() => {
        if (!isSignedIn && run.current) close(true);
    }, [isSignedIn, close]);

    return { signOut, isSigningOut, notice, retry, dismiss };
}
