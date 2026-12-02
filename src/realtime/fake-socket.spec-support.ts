import type { Socket } from 'socket.io-client';
import { vi } from 'vitest';

type Listener = (...args: unknown[]) => void;
type AuthCallback = (data: Record<string, unknown>) => void;

/** Enough of a socket.io client to drive a hook's handlers by hand, the way the gateway would. */
export class FakeSocket {
    readonly url: string;
    readonly emitted: { event: string; payload: unknown }[] = [];
    readonly connect = vi.fn(() => this);
    readonly disconnect = vi.fn(() => this);
    private readonly listeners = new Map<string, Listener[]>();
    private readonly auth: (callback: AuthCallback) => void;

    constructor(url: string, options: { auth: (callback: AuthCallback) => void }) {
        this.url = url;
        this.auth = options.auth;
    }

    on(event: string, listener: Listener): this {
        this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
        return this;
    }

    emit(event: string, payload?: unknown): this {
        this.emitted.push({ event, payload });
        return this;
    }

    /** The token the socket would present in its next handshake. */
    handshakeToken(): Promise<unknown> {
        return new Promise((resolve) => {
            this.auth((data) => resolve(data.token));
        });
    }

    /**
     * What the next handshake would send, unflattened: a token that is itself a promise stays visible here, where
     * `handshakeToken` would quietly await it.
     */
    handshakeData(): Promise<{ data: Record<string, unknown> }> {
        return new Promise((resolve) => {
            this.auth((data) => resolve({ data }));
        });
    }

    /** Delivers something from the gateway to every listener for it. */
    receive(event: string, ...args: unknown[]): void {
        for (const listener of this.listeners.get(event) ?? []) listener(...args);
    }

    asSocket(): Socket {
        return this as unknown as Socket;
    }
}

/** What the gateway sends a handshake whose token it cannot verify, in the order it sends it. */
export function refuseHandshake(socket: FakeSocket): void {
    socket.receive('realtime.error', { code: 'UNAUTHENTICATED', message: 'Authentication failed' });
    socket.receive('disconnect', 'io server disconnect');
}
