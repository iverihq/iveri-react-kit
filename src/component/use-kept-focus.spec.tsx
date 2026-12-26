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

describe('useKeptFocus', () => {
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
