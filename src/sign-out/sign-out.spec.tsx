import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocaleProvider } from '../i18n/LocaleProvider.js';
import { UserMenu } from '../shell/UserMenu.js';

import { SignOutBoundary } from './SignOutBoundary.js';
import { useSignOut } from './use-sign-out.js';

// An empty catalogue renders every key as itself, which is what these assertions read.
const CATALOG = {
    generatedAt: '2026-12-22T00:00:00.000Z',
    sourceLocale: 'en',
    versions: {},
    locales: [{ code: 'en', englishName: 'English', nativeName: 'English' }],
    messages: { en: {} },
};

const FAILED = 'shell.sign-out.failed.title';
const WORKING = 'shell.sign-out.working';

/** What every app's client throws: the answer's status, 0 when no server was reached. */
class ClientError extends Error {
    constructor(readonly status: number) {
        super(`status ${status}`);
    }
}

const failing = (status: number) => (): Promise<never> => Promise.reject(new ClientError(status));
const never = (): Promise<never> => new Promise(() => undefined);

interface Harness {
    endSession: ReturnType<typeof vi.fn<() => Promise<unknown>>>;
    forget: ReturnType<typeof vi.fn<() => void>>;
    /** What each `signOut()` answered, in order. */
    answers: boolean[];
    /** The session ending without a sign-out here: another tab, or a 401. */
    expire: () => void;
    signInAgain: () => void;
}

/** An app's session provider, reduced to what it does with the kit, with two places that sign out. */
function renderApp(endSession: () => Promise<unknown>): Harness {
    const harness: Harness = {
        endSession: vi.fn(endSession),
        forget: vi.fn(),
        answers: [],
        expire: () => undefined,
        signInAgain: () => undefined,
    };

    function App(): React.JSX.Element {
        const [person, setPerson] = useState<string | null>('Nino');
        const signOut = useSignOut({
            isSignedIn: person !== null,
            endSession: harness.endSession,
            onSignedOut: () => {
                harness.forget();
                setPerson(null);
            },
        });
        const leave = (): void => {
            void signOut.signOut().then((answer) => harness.answers.push(answer));
        };

        harness.expire = () => {
            setPerson(null);
        };
        harness.signInAgain = () => {
            setPerson('Giorgi');
        };

        return (
            <SignOutBoundary signOut={signOut}>
                {person === null ? (
                    <p>sign-in form</p>
                ) : (
                    <>
                        <UserMenu user={{ name: person }} onSignOut={leave} />
                        <button type="button" onClick={leave}>
                            leave from the gate
                        </button>
                    </>
                )}
            </SignOutBoundary>
        );
    }

    render(
        <LocaleProvider catalog={CATALOG} storageKey="sign-out-spec">
            <MemoryRouter>
                <App />
            </MemoryRouter>
        </LocaleProvider>,
    );

    return harness;
}

const leave = (): void => {
    fireEvent.click(screen.getByRole('button', { name: 'leave from the gate' }));
};
const pass = (ms: number): Promise<void> =>
    act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
const isSignedIn = (): boolean => screen.queryByText('sign-in form') === null;
const press = (name: string | RegExp): void => {
    fireEvent.click(screen.getByRole('button', { name }));
};

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('signing out', () => {
    it('forgets the person only once the session is over, and draws nothing when that is quick', async () => {
        const app = renderApp(() => new Promise((resolve) => setTimeout(resolve, 200)));

        leave();
        await pass(150);
        expect(isSignedIn()).toBe(true);
        expect(app.forget).not.toHaveBeenCalled();
        expect(screen.queryByText(WORKING)).toBeNull();

        await pass(100);
        expect(isSignedIn()).toBe(false);
        expect(app.forget).toHaveBeenCalledTimes(1);
        expect(app.answers).toEqual([true]);
    });

    it('takes a 401 as signed out: the session was already gone', async () => {
        const app = renderApp(failing(401));

        leave();
        await pass(0);

        expect(isSignedIn()).toBe(false);
        expect(app.endSession).toHaveBeenCalledTimes(1);
        expect(app.answers).toEqual([true]);
    });

    it.each([0, 502, 503])('tries again by itself after a %i', async (status) => {
        const app = renderApp(() => Promise.resolve());
        app.endSession.mockRejectedValueOnce(new ClientError(status));

        leave();
        await pass(0);
        expect(isSignedIn()).toBe(true);

        await pass(500);
        expect(isSignedIn()).toBe(false);
        expect(app.endSession).toHaveBeenCalledTimes(2);
        expect(screen.queryByText(FAILED)).toBeNull();
    });

    it('keeps the person signed in and says so when every try fails', async () => {
        const app = renderApp(failing(0));

        leave();
        await pass(2_000);

        expect(app.endSession).toHaveBeenCalledTimes(3);
        expect(app.forget).not.toHaveBeenCalled();
        expect(isSignedIn()).toBe(true);
        expect(screen.getByRole('alertdialog', { name: FAILED })).toBeTruthy();
        expect(app.answers).toEqual([]);
    });

    it('does not repeat a refusal that would only be repeated', async () => {
        const app = renderApp(failing(403));

        leave();
        await pass(0);

        expect(app.endSession).toHaveBeenCalledTimes(1);
        expect(screen.getByText(FAILED)).toBeTruthy();
    });

    it('treats an error that is not the client’s as no answer', async () => {
        renderApp(() => Promise.reject(new TypeError('Failed to fetch')));

        leave();
        await pass(2_000);

        expect(screen.getByText(FAILED)).toBeTruthy();
    });
});

describe('after a failure', () => {
    const failOnce = async (): Promise<Harness> => {
        const app = renderApp(failing(403));
        leave();
        await pass(0);

        return app;
    };

    it('signs out on "Try again", and answers the first press with it', async () => {
        const app = await failOnce();
        app.endSession.mockResolvedValue(undefined);

        press('shell.sign-out.failed.retry');
        await pass(0);

        expect(isSignedIn()).toBe(false);
        expect(screen.queryByText(FAILED)).toBeNull();
        expect(app.answers).toEqual([true]);
    });

    it('shows "Try again" working, and cannot be pressed twice or closed meanwhile', async () => {
        const app = await failOnce();
        app.endSession.mockImplementation(never);

        press('shell.sign-out.failed.retry');
        await pass(0);

        const retry = screen.getByRole('button', { name: 'shell.sign-out.failed.retry' });
        expect(retry.getAttribute('aria-disabled')).toBe('true');
        expect(retry.getAttribute('aria-busy')).toBe('true');
        fireEvent.click(retry);
        fireEvent(screen.getByRole('alertdialog'), new Event('cancel', { cancelable: true }));
        await pass(0);

        expect(app.endSession).toHaveBeenCalledTimes(2);
        expect(screen.getByText(FAILED)).toBeTruthy();
    });

    it('says so again, with focus back on "Try again", when that fails too', async () => {
        await failOnce();

        press('shell.sign-out.failed.retry');
        await pass(0);

        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'shell.sign-out.failed.retry' }));
        expect(isSignedIn()).toBe(true);
    });

    it.each([
        [
            '"Stay signed in"',
            () => {
                press('shell.sign-out.failed.stay');
            },
        ],
        [
            'Escape',
            () => {
                fireEvent(screen.getByRole('alertdialog'), new Event('cancel', { cancelable: true }));
            },
        ],
    ])('goes back to the page on %s, and can be asked again', async (_, dismiss) => {
        const app = await failOnce();

        dismiss();
        await pass(0);
        expect(screen.queryByText(FAILED)).toBeNull();
        expect(isSignedIn()).toBe(true);
        expect(app.answers).toEqual([false]);

        app.endSession.mockResolvedValue(undefined);
        leave();
        await pass(0);
        expect(isSignedIn()).toBe(false);
        expect(app.answers).toEqual([false, true]);
    });
});

describe('a second press and a slow answer', () => {
    it('sends one request for a double click, and answers both', async () => {
        const app = renderApp(() => new Promise((resolve) => setTimeout(resolve, 100)));

        leave();
        leave();
        await pass(100);

        expect(app.endSession).toHaveBeenCalledTimes(1);
        expect(app.forget).toHaveBeenCalledTimes(1);
        expect(app.answers).toEqual([true, true]);
    });

    it('draws the menu’s button busy, and ignores a press on it', async () => {
        const app = renderApp(never);
        press(/shell\.account/u);
        press('shell.sign-out');
        await pass(0);

        const button = screen.getByRole('button', { name: 'shell.sign-out' });
        expect(button.getAttribute('aria-disabled')).toBe('true');
        expect(button.getAttribute('aria-busy')).toBe('true');
        fireEvent.click(button);

        expect(app.endSession).toHaveBeenCalledTimes(1);
    });

    it('covers the page while it takes a while', async () => {
        renderApp(never);

        leave();
        await pass(400);

        expect(screen.getByRole('dialog', { name: WORKING })).toBeTruthy();
        expect(isSignedIn()).toBe(true);
    });

    it('gives up after ten seconds without an answer, and does not keep asking', async () => {
        const app = renderApp(never);

        leave();
        await pass(10_000);
        expect(screen.getByText(FAILED)).toBeTruthy();

        await pass(60_000);
        expect(app.endSession).toHaveBeenCalledTimes(1);
    });

    it('believes an answer that comes after it gave up, even once the person chose to stay', async () => {
        const app = renderApp(() => new Promise((resolve) => setTimeout(resolve, 15_000)));

        leave();
        await pass(10_000);
        press('shell.sign-out.failed.stay');
        await pass(5_000);

        expect(isSignedIn()).toBe(false);
        expect(app.forget).toHaveBeenCalledTimes(1);
    });
});

describe('a session that ends another way meanwhile', () => {
    it('takes the failure away when another tab signed out', async () => {
        const app = renderApp(failing(403));
        leave();
        await pass(0);

        act(() => {
            app.expire();
        });
        await pass(0);

        expect(screen.queryByText(FAILED)).toBeNull();
        expect(app.answers).toEqual([true]);
    });

    it('never retries into the session of whoever signs in next', async () => {
        const app = renderApp(failing(0));
        leave();
        await pass(100);

        act(() => {
            app.expire();
        });
        act(() => {
            app.signInAgain();
        });
        await pass(20_000);

        expect(app.endSession).toHaveBeenCalledTimes(1);
        expect(screen.queryByText(FAILED)).toBeNull();
        expect(isSignedIn()).toBe(true);
    });
});
