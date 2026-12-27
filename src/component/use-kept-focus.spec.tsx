import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { useKeptFocus } from './use-kept-focus.js';

/** The observer answers in a microtask of its own. */
const settled = (): Promise<void> => act(async () => Promise.resolve());

function Steps(): React.JSX.Element {
    useKeptFocus();
    const [steps, setSteps] = useState(['Bank', 'Payroll', 'Return']);
    const [isBusy, setIsBusy] = useState(false);

    return (
        <main>
            <a href="/clients">Clients</a>
            <ul>
                {steps.map((step) => (
                    <li key={step}>
                        <label>
                            <input type="checkbox" disabled={isBusy} />
                            {step}
                        </label>
                        <button type="button" onClick={() => setSteps(steps.filter((other) => other !== step))}>
                            Remove {step}
                        </button>
                    </li>
                ))}
            </ul>
            <button type="button" onClick={() => setIsBusy(true)}>
                Start
            </button>
            <button type="button" onClick={() => setIsBusy(false)}>
                Finish
            </button>
        </main>
    );
}

const named = (role: string, name: string): HTMLElement => screen.getByRole(role, { name });

function Pages(): React.JSX.Element {
    useKeptFocus();
    const [isOpen, setIsOpen] = useState(false);
    const open = (): void => {
        window.history.pushState(null, '', '/clients/new');
        setIsOpen(true);
    };

    return (
        <main>
            <h1>{isOpen ? 'A new client' : 'Clients'}</h1>
            {isOpen || (
                <button type="button" onClick={open}>
                    Add
                </button>
            )}
        </main>
    );
}

type Stage = 'list' | 'loading' | 'nothing yet' | 'loaded';

/** A page that is drawn once while it loads and again, as other elements, when its answer has come. */
function LoadedPage({ stage }: { stage: Stage }): React.JSX.Element {
    useKeptFocus();

    return (
        <main key={stage}>
            <a href="/campaigns">Campaigns</a>
            {stage === 'list' && <button type="button">New</button>}
            {stage === 'loading' && <h1>Loading</h1>}
            {stage === 'loaded' && <h1>A new campaign</h1>}
        </main>
    );
}

describe('useKeptFocus', () => {
    it.each<{ name: string; between: Stage[] }>([
        { name: 'at once', between: [] },
        { name: 'after a moment without one', between: ['nothing yet'] },
    ])('goes to the heading that replaces the heading of a loading page, $name', async ({ between }) => {
        window.history.pushState(null, '', '/campaigns');
        const { rerender } = render(<LoadedPage stage="list" />);
        named('button', 'New').focus();

        window.history.pushState(null, '', '/campaigns/new');
        for (const stage of ['loading', ...between, 'loaded'] as const) {
            rerender(<LoadedPage stage={stage} />);
            await settled();
        }

        expect(document.activeElement).toBe(named('heading', 'A new campaign'));
    });

    it('begins another page at its heading', async () => {
        window.history.pushState(null, '', '/clients');
        render(<Pages />);
        named('button', 'Add').focus();
        await userEvent.keyboard('{Enter}');
        await settled();

        expect(document.activeElement).toBe(named('heading', 'A new client'));
    });

    it('gives a box back the focus once its answer has come', async () => {
        render(<Steps />);
        const box = named('checkbox', 'Payroll');
        box.focus();

        act(() => named('button', 'Start').click());
        // The browser takes the focus off a disabled control by itself; jsdom has to be told.
        act(() => box.blur());
        await settled();
        expect(document.activeElement).toBe(document.body);

        act(() => named('button', 'Finish').click());
        await settled();
        expect(document.activeElement).toBe(box);
    });

    it('moves to the row that took the place of the removed one, and to the last one after the end', async () => {
        render(<Steps />);
        named('button', 'Remove Payroll').focus();
        await userEvent.keyboard('{Enter}');
        await settled();
        expect(document.activeElement).toBe(named('checkbox', 'Return'));

        named('button', 'Remove Return').focus();
        await userEvent.keyboard('{Enter}');
        await settled();
        expect(document.activeElement).toBe(named('checkbox', 'Bank'));
    });

    it('passes over a link that is kept from the Tab key and from a screen reader', async () => {
        function Orders(): React.JSX.Element {
            useKeptFocus();
            const [orders, setOrders] = useState(['Lamp', 'Sofa']);

            return (
                <main>
                    <ul>
                        {orders.map((order) => (
                            <li key={order}>
                                <a href="/order" aria-hidden tabIndex={-1}>
                                    <img src="/order.png" alt="" />
                                </a>
                                <a href="/order">{order}</a>
                                <button type="button" onClick={() => setOrders(['Sofa'])}>
                                    Remove {order}
                                </button>
                            </li>
                        ))}
                    </ul>
                </main>
            );
        }

        render(<Orders />);
        named('button', 'Remove Lamp').focus();
        await userEvent.keyboard('{Enter}');
        await settled();

        expect(document.activeElement).toBe(named('link', 'Sofa'));
    });

    it('leaves the focus where a press beside every control put it', async () => {
        render(<Steps />);
        const user = userEvent.setup();
        await user.click(named('checkbox', 'Bank'));
        await user.click(document.body);

        act(() => named('button', 'Start').click());
        act(() => named('button', 'Finish').click());
        await settled();
        expect(document.activeElement).toBe(document.body);
    });
});
