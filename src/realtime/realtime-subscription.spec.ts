import {
    REALTIME_CLIENT_EVENT,
    REALTIME_SERVER_EVENT,
    RealtimeEventType,
    RealtimeResourceType,
} from '@iveri/contracts/realtime';
import { describe, expect, it, vi } from 'vitest';

import { FakeSocket, refuseHandshake } from './fake-socket.spec-support.js';
import { openRealtimeSubscription, type RealtimeSubscriptionOptions } from './realtime-subscription.js';

type Grant = Awaited<ReturnType<RealtimeSubscriptionOptions['requestGrant']>>;

const HINT = {
    resourceType: RealtimeResourceType.GYM_BRANCH,
    resourceId: '00000000-0000-4000-8000-0000000000b1',
    event: RealtimeEventType.GYM_BRANCH_UPDATED,
};

function open(overrides: Partial<RealtimeSubscriptionOptions> = {}): {
    socket: FakeSocket;
    close: () => void;
    requestGrant: ReturnType<typeof vi.fn>;
    onResourceUpdated: ReturnType<typeof vi.fn>;
    onLiveChange: ReturnType<typeof vi.fn>;
    refreshSession: ReturnType<typeof vi.fn>;
} {
    const tokens = { current: 'stale' };
    let created: FakeSocket | null = null;
    const requestGrant = vi.fn((): Promise<Grant> => Promise.resolve({ grant: `grant-${tokens.current}` }));
    const onResourceUpdated = vi.fn();
    const onLiveChange = vi.fn();
    const refreshSession = vi.fn((): Promise<boolean> => {
        tokens.current = 'fresh';
        return Promise.resolve(true);
    });
    const { close } = openRealtimeSubscription({
        url: 'http://realtime.test',
        readAccessToken: () => tokens.current,
        refreshSession,
        requestGrant,
        onResourceUpdated,
        onLiveChange,
        connect: (url, options) => {
            created = new FakeSocket(url, options as ConstructorParameters<typeof FakeSocket>[1]);
            return created.asSocket();
        },
        ...overrides,
    });

    if (created === null) throw new Error('No socket was opened');

    return { socket: created, close, requestGrant, onResourceUpdated, onLiveChange, refreshSession };
}

async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
}

function subscriptions(socket: FakeSocket): unknown[] {
    return socket.emitted
        .filter(({ event }) => event === REALTIME_CLIENT_EVENT.SUBSCRIBE)
        .map(({ payload }) => payload);
}

describe('openRealtimeSubscription', () => {
    it('asks for a grant once the gateway is ready and subscribes with it', async () => {
        const { socket, requestGrant } = open();

        expect(requestGrant).not.toHaveBeenCalled();
        socket.receive(REALTIME_SERVER_EVENT.READY, { protocolVersion: 1 });
        await settle();

        expect(subscriptions(socket)).toEqual([{ grants: ['grant-stale'] }]);
    });

    it('asks for a fresh grant on every reconnect, since a reconnect has no rooms', async () => {
        const { socket, requestGrant } = open();

        socket.receive(REALTIME_SERVER_EVENT.READY, { protocolVersion: 1 });
        socket.receive('disconnect', 'transport close');
        socket.receive(REALTIME_SERVER_EVENT.READY, { protocolVersion: 1 });
        await settle();

        expect(requestGrant).toHaveBeenCalledTimes(2);
        expect(subscriptions(socket)).toHaveLength(2);
    });

    it('after a refusal, refreshes, reconnects and subscribes with a grant asked for afterwards', async () => {
        const { socket, refreshSession } = open();
        await socket.handshakeToken();

        refuseHandshake(socket);
        await settle();
        expect(refreshSession).toHaveBeenCalledWith('stale');
        expect(socket.connect).toHaveBeenCalledTimes(1);
        await expect(socket.handshakeToken()).resolves.toBe('fresh');

        socket.receive(REALTIME_SERVER_EVENT.READY, { protocolVersion: 1 });
        await settle();
        expect(subscriptions(socket)).toEqual([{ grants: ['grant-fresh'] }]);
    });

    it('reports every hint and leaves deciding what it means to the app', () => {
        const { socket, onResourceUpdated } = open();

        socket.receive(REALTIME_SERVER_EVENT.RESOURCE_UPDATED, HINT);

        expect(onResourceUpdated).toHaveBeenCalledWith(HINT);
    });

    it('is live once subscribed and not after a drop', () => {
        const { socket, onLiveChange } = open();

        socket.receive(REALTIME_SERVER_EVENT.SUBSCRIBED, {});
        socket.receive('disconnect', 'transport close');

        expect(onLiveChange.mock.calls).toEqual([[true], [false]]);
    });

    it('swallows a refused grant, because the app still polls', async () => {
        const { socket } = open({ requestGrant: () => Promise.reject(new Error('403')) });

        socket.receive(REALTIME_SERVER_EVENT.READY, { protocolVersion: 1 });
        await settle();

        expect(subscriptions(socket)).toEqual([]);
    });

    it('reports nothing and subscribes to nothing once closed', async () => {
        let resolveGrant: (response: Grant) => void = () => undefined;
        const { socket, close, onResourceUpdated, onLiveChange } = open({
            requestGrant: () =>
                new Promise((resolve) => {
                    resolveGrant = resolve;
                }),
        });

        socket.receive(REALTIME_SERVER_EVENT.READY, { protocolVersion: 1 });
        close();
        resolveGrant({ grant: 'late' });
        await settle();
        socket.receive(REALTIME_SERVER_EVENT.RESOURCE_UPDATED, HINT);
        socket.receive('disconnect', 'io client disconnect');

        expect(socket.disconnect).toHaveBeenCalled();
        expect(subscriptions(socket)).toEqual([]);
        expect(onResourceUpdated).not.toHaveBeenCalled();
        expect(onLiveChange).not.toHaveBeenCalled();
    });
});
