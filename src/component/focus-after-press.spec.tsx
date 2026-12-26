import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Button } from './Button.js';
import { TextField } from './Field.js';
import { Pagination } from './Pagination.js';
import { useFirstProblem } from './use-first-problem.js';

describe('a button waiting for its answer', () => {
    it('is never disabled, so it keeps the focus, and says that it is busy', () => {
        render(<Button isLoading>Save</Button>);
        const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });

        expect(button.disabled).toBe(false);
        expect(button.getAttribute('aria-disabled')).toBe('true');
        expect(button.getAttribute('aria-busy')).toBe('true');
    });

    it('takes no second press, and nothing around it takes that press either', () => {
        const onClick = vi.fn();
        const onRow = vi.fn();
        render(
            <div onClick={onRow}>
                <Button isLoading onClick={onClick}>
                    Save
                </Button>
            </div>,
        );
        fireEvent.click(screen.getByRole('button'));

        expect(onClick).not.toHaveBeenCalled();
        expect(onRow).not.toHaveBeenCalled();
    });

    it('sends its form once, by a press or by Enter in a field', async () => {
        const onSubmit = vi.fn((event: React.SubmitEvent) => event.preventDefault());
        const form = (isLoading: boolean): React.JSX.Element => (
            <form onSubmit={onSubmit}>
                <TextField label="Name" />
                <Button type="submit" isLoading={isLoading}>
                    Save
                </Button>
            </form>
        );
        const { rerender } = render(form(false));
        const user = userEvent.setup();

        await user.type(screen.getByLabelText('Name'), 'Nino{Enter}');
        expect(onSubmit).toHaveBeenCalledTimes(1);

        rerender(form(true));
        await user.type(screen.getByLabelText('Name'), '{Enter}');
        await user.click(screen.getByRole('button'));
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('stays disabled where the page says so', () => {
        render(
            <Button isLoading disabled>
                Save
            </Button>,
        );

        expect(screen.getByRole<HTMLButtonElement>('button').disabled).toBe(true);
    });
});

describe('the last page of a list', () => {
    function Pages(): React.JSX.Element {
        const [page, setPage] = useState(1);

        return (
            <Pagination
                summary={`Page ${page}`}
                previousLabel="Previous"
                nextLabel="Next"
                hasPrevious={page > 1}
                hasNext={page < 2}
                onPrevious={() => setPage(page - 1)}
                onNext={() => setPage(page + 1)}
            />
        );
    }

    it('hands the focus to the button that still leads somewhere', async () => {
        render(<Pages />);
        const user = userEvent.setup();

        await user.click(screen.getByRole('button', { name: 'Next' }));
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Previous' }));

        await user.keyboard('{Enter}');
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }));
    });
});

describe('useFirstProblem', () => {
    function Form(): React.JSX.Element {
        const { formRef, showFirst } = useFirstProblem();
        const [isRefused, setIsRefused] = useState(false);

        return (
            <form
                ref={formRef}
                onSubmit={(event) => {
                    event.preventDefault();
                    setIsRefused(true);
                    showFirst();
                }}
            >
                <TextField label="Name" />
                <TextField label="Phone" error={isRefused ? 'Write the number' : undefined} />
                <TextField label="Email" error={isRefused ? 'Write the address' : undefined} />
                <Button type="submit">Save</Button>
            </form>
        );
    }

    it('puts the cursor in the first field that was refused, each time', () => {
        const scrollIntoView = vi.fn();
        Element.prototype.scrollIntoView = scrollIntoView;
        render(<Form />);
        const send = (): void => act(() => screen.getByRole('button').click());

        send();
        expect(document.activeElement).toBe(screen.getByLabelText('Phone'));

        screen.getByLabelText('Email').focus();
        send();
        expect(document.activeElement).toBe(screen.getByLabelText('Phone'));
        expect(scrollIntoView).toHaveBeenCalledTimes(2);
    });
});
