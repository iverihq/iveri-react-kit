import { REALTIME_SERVER_EVENT, type RealtimeErrorMessage } from '@iveri/contracts/realtime';
import { io, type Socket } from 'socket.io-client';

/** How many refusals in a row are answered with a refresh before the socket gives up until the page reloads. */
export const MAX_CONSECUTIVE_REFUSALS = 3;

export interface RealtimeSocketOptions {
    /** The gateway's origin; the socket joins its `/realtime` namespace. */
    url: string;
    /**
     * Asked before every handshake. A phone app keeps its tokens behind an asynchronous store and may refresh first
     * when it holds none usable, as on a cold start, so a promise is accepted too; a read that fails presents no token.
     */
    readAccessToken: () => string | null | Promise<string | null>;
    /**
     * The app's one session refresh, given the token the gateway refused. Resolves whether a retry is worth
     * making, exactly like the HTTP clients' 401 path, so the socket never rotates a refresh token of its own.
     */
    refreshSession: (rejectedAccessToken: string | null) => Promise<boolean>;
    /** Stands in for `io` in a spec. */
    connect?: (url: string, options: Parameters<typeof io>[1]) => Socket;
}

export interface RealtimeConnection {
    socket: Socket;
    /** Disconnects for good: a refresh that finishes afterwards does not connect again. */
    close: () => void;
}

/**
 * Opens a socket to the realtime gateway that survives being refused for a stale token.
 *
 * **The gateway authenticates once, at the handshake, and a refusal is final.** It answers a token it cannot
 * verify with an `UNAUTHENTICATED` error and a server-side disconnect, and socket.io never reconnects after a
 * disconnect the server chose. A tab opened with an expired access token in storage therefore connected,
 * was refused, and stayed silent for as long as it was open, with no grant ever asked for. Here a refusal
 * refreshes the session through the shared function and connects again; a reconnect the library makes on its
 * own after a dropped connection waits for that refresh before it reads the token.
 */
export function openRealtimeSocket(options: RealtimeSocketOptions): RealtimeConnection {
    let presentedToken: string | null = null;
    let pendingRefresh: Promise<boolean> | null = null;
    let refusals = 0;
    let isClosed = false;

    const socket = (options.connect ?? io)(`${options.url}/realtime`, {
        auth: (callback: (data: Record<string, unknown>) => void) => {
            void (async (): Promise<void> => {
                if (pendingRefresh !== null) await pendingRefresh;
                presentedToken = await Promise.resolve()
                    .then(() => options.readAccessToken())
                    .catch(() => null);
                callback({ token: presentedToken ?? '' });
            })();
        },
        transports: ['websocket'],
    });

    socket.on(REALTIME_SERVER_EVENT.READY, () => {
        refusals = 0;
        pendingRefresh = null;
    });

    socket.on(REALTIME_SERVER_EVENT.ERROR, (message: RealtimeErrorMessage | undefined) => {
        if (message?.code !== 'UNAUTHENTICATED') return;

        refusals += 1;
        pendingRefresh =
            refusals > MAX_CONSECUTIVE_REFUSALS
                ? Promise.resolve(false)
                : options.refreshSession(presentedToken).catch(() => false);
    });

    socket.on('disconnect', (reason: string) => {
        const refresh = pendingRefresh;
        if (refresh === null || isClosed) return;

        void refresh.then((isWorthRetrying) => {
            if (isClosed) return;
            if (!isWorthRetrying) {
                // Signed out, or refused too often: stop any reconnect the library would make by itself.
                socket.disconnect();
                return;
            }
            // Only a disconnect the server chose leaves the socket idle; any other reconnects on its own.
            if (reason === 'io server disconnect') socket.connect();
        });
    });

    return {
        socket,
        close: (): void => {
            isClosed = true;
            socket.disconnect();
        },
    };
}
