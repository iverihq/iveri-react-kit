import { REALTIME_SERVER_EVENT } from '@iveri/contracts/realtime';
import { describe, expect, it, vi } from 'vitest';

import { FakeSocket, refuseHandshake } from './fake-socket.spec-support.js';
import { MAX_CONSECUTIVE_REFUSALS, openRealtimeSocket } from './realtime-socket.js';

function open(overrides: { refreshSession?: (rejected: string | null) => Promise<boolean> } = {}): {
    socket: FakeSocket;
    close: () => void;
    tokens: { current: string };
    refreshSession: ReturnType<typeof vi.fn>;
} {
    const tokens = { current: 'stale' };
    let created: FakeSocket | null = null;
    const refreshSession = vi.fn(
        overrides.refreshSession ??
            ((): Promise<boolean> => {
                tokens.current = 'fresh';
                return Promise.resolve(true);
            }),
    );
    const { close } = openRealtimeSocket({
        url: 'http://realtime.test',
        readAccessToken: () => tokens.current,
        refreshSession,
        connect: (url, options) => {
            created = new FakeSocket(url, options as ConstructorParameters<typeof FakeSocket>[1]);
            return created.asSocket();
        },
    });

    if (created === null) throw new Error('No socket was opened');

    return { socket: created, close, tokens, refreshSession };
}

async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('openRealtimeSocket', () => {
    it('joins the realtime namespace and presents the stored token', async () => {
        const { socket } = open();

        expect(socket.url).toBe('http://realtime.test/realtime');
        await expect(socket.handshakeToken()).resolves.toBe('stale');
    });

    it('refreshes with the refused token and connects again with the new one', async () => {
        const { socket, refreshSession } = open();
        await socket.handshakeToken();

        refuseHandshake(socket);
        await settle();

        expect(refreshSession).toHaveBeenCalledWith('stale');
        expect(socket.connect).toHaveBeenCalledTimes(1);
        await expect(socket.handshakeToken()).resolves.toBe('fresh');
    });

    it('stays disconnected when the session cannot be refreshed', async () => {
        const { socket } = open({ refreshSession: () => Promise.resolve(false) });
        await socket.handshakeToken();

        refuseHandshake(socket);
        await settle();

        expect(socket.connect).not.toHaveBeenCalled();
        expect(socket.disconnect).toHaveBeenCalled();
    });

    it('does not connect again once the page has closed it', async () => {
        let finishRefresh: (value: boolean) => void = () => undefined;
        const { socket, close } = open({
            refreshSession: () =>
                new Promise((resolve) => {
                    finishRefresh = resolve;
                }),
        });
        await socket.handshakeToken();

        refuseHandshake(socket);
        close();
        finishRefresh(true);
        await settle();

        expect(socket.connect).not.toHaveBeenCalled();
    });

    it('lets a reconnect the library makes by itself wait for the refresh', async () => {
        let finishRefresh: (value: boolean) => void = () => undefined;
        const { socket, tokens } = open({
            refreshSession: () =>
                new Promise((resolve) => {
                    finishRefresh = resolve;
                }),
        });
        await socket.handshakeToken();

        socket.receive(REALTIME_SERVER_EVENT.ERROR, { code: 'UNAUTHENTICATED', message: 'Authentication failed' });
        socket.receive('disconnect', 'transport close');
        const nextToken = socket.handshakeToken();
        tokens.current = 'fresh';
        finishRefresh(true);

        await expect(nextToken).resolves.toBe('fresh');
        expect(socket.connect).not.toHaveBeenCalled();
    });

    it('gives up after refusals in a row, and counts again once a handshake is accepted', async () => {
        const { socket, refreshSession } = open({ refreshSession: () => Promise.resolve(true) });

        for (let attempt = 0; attempt < MAX_CONSECUTIVE_REFUSALS; attempt += 1) {
            await socket.handshakeToken();
            refuseHandshake(socket);
            await settle();
        }
        expect(socket.connect).toHaveBeenCalledTimes(MAX_CONSECUTIVE_REFUSALS);

        refuseHandshake(socket);
        await settle();
        expect(refreshSession).toHaveBeenCalledTimes(MAX_CONSECUTIVE_REFUSALS);
        expect(socket.connect).toHaveBeenCalledTimes(MAX_CONSECUTIVE_REFUSALS);

        socket.receive(REALTIME_SERVER_EVENT.READY, { protocolVersion: 1 });
        refuseHandshake(socket);
        await settle();
        expect(socket.connect).toHaveBeenCalledTimes(MAX_CONSECUTIVE_REFUSALS + 1);
    });

    it("waits for a token read that answers later, as a phone app's store does", async () => {
        let created: FakeSocket | null = null;
        openRealtimeSocket({
            url: 'http://realtime.test',
            readAccessToken: () => Promise.resolve('from-the-store'),
            refreshSession: () => Promise.resolve(true),
            connect: (url, options) => {
                created = new FakeSocket(url, options as ConstructorParameters<typeof FakeSocket>[1]);
                return created.asSocket();
            },
        });

        if (created === null) throw new Error('No socket was opened');
        const { data } = await (created as FakeSocket).handshakeData();
        expect(data.token).toBe('from-the-store');
    });

    it('presents no token when reading one fails, and refreshes with nothing to name as refused', async () => {
        let created: FakeSocket | null = null;
        const refreshSession = vi.fn(() => Promise.resolve(false));
        openRealtimeSocket({
            url: 'http://realtime.test',
            readAccessToken: () => Promise.reject(new Error('Secure store is unavailable')),
            refreshSession,
            connect: (url, options) => {
                created = new FakeSocket(url, options as ConstructorParameters<typeof FakeSocket>[1]);
                return created.asSocket();
            },
        });

        if (created === null) throw new Error('No socket was opened');
        const socket = created as FakeSocket;
        await expect(socket.handshakeToken()).resolves.toBe('');

        refuseHandshake(socket);
        await settle();

        expect(refreshSession).toHaveBeenCalledWith(null);
    });

    it('ignores an error that is not about the token', async () => {
        const { socket, refreshSession } = open();

        socket.receive(REALTIME_SERVER_EVENT.ERROR, { code: 'INVALID_GRANT', message: 'Expired grant' });
        socket.receive('disconnect', 'transport close');
        await settle();

        expect(refreshSession).not.toHaveBeenCalled();
        expect(socket.disconnect).not.toHaveBeenCalled();
    });
});
