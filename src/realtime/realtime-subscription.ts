import {
    REALTIME_CLIENT_EVENT,
    REALTIME_SERVER_EVENT,
    type RealtimeResourceUpdatedMessage,
    type RealtimeSubscriptionGrantResponse,
} from '@iveri/contracts/realtime';

import { openRealtimeSocket, type RealtimeConnection, type RealtimeSocketOptions } from './realtime-socket.js';

export interface RealtimeSubscriptionOptions extends RealtimeSocketOptions {
    /**
     * Asks the API that owns the resource for a grant to its room. Called on every `ready`, not once: a reconnect has
     * no rooms, and a grant may have expired while the socket was offline. A refusal is swallowed, because the app's
     * own poll is still running and a grant that cannot be had today is not an error on screen.
     */
    requestGrant: () => Promise<Pick<RealtimeSubscriptionGrantResponse, 'grant'>>;
    /**
     * Every hint the gateway delivers. A hint names a resource and nothing else, so the app decides which of its
     * queries that makes stale; this never decides what an app shows.
     */
    onResourceUpdated: (message: RealtimeResourceUpdatedMessage) => void;
    /** Told `true` once the gateway confirms the subscription and `false` when the socket drops. */
    onLiveChange?: (isLive: boolean) => void;
}

/**
 * Opens a socket that subscribes to one room through a grant, and tells the app what arrives there.
 *
 * Nothing is reported after `close`, so an effect's cleanup is the only teardown an app writes: a grant that
 * resolves after the screen has gone is not emitted, and a hint or a drop arriving then reaches nobody.
 */
export function openRealtimeSubscription(options: RealtimeSubscriptionOptions): RealtimeConnection {
    const { requestGrant, onResourceUpdated, onLiveChange, ...socketOptions } = options;
    const connection = openRealtimeSocket(socketOptions);
    const { socket } = connection;
    let isActive = true;

    socket.on(REALTIME_SERVER_EVENT.READY, () => {
        void requestGrant()
            .then(({ grant }) => {
                if (isActive) socket.emit(REALTIME_CLIENT_EVENT.SUBSCRIBE, { grants: [grant] });
            })
            .catch(() => undefined);
    });
    socket.on(REALTIME_SERVER_EVENT.SUBSCRIBED, () => {
        if (isActive) onLiveChange?.(true);
    });
    socket.on('disconnect', () => {
        if (isActive) onLiveChange?.(false);
    });
    socket.on(REALTIME_SERVER_EVENT.RESOURCE_UPDATED, (message: RealtimeResourceUpdatedMessage) => {
        if (isActive) onResourceUpdated(message);
    });

    return {
        socket,
        close: (): void => {
            isActive = false;
            connection.close();
        },
    };
}
