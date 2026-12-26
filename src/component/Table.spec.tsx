import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeLayout } from './layout.spec-support.js';
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from './Table.js';

/** The whole table needs 800 pixels, and 500 without its low-priority column; its container has `available`. */
function layOut(available: number): void {
    fakeLayout({
        widthOf: (element) => {
            if (element.tagName !== 'TABLE') return 0;
            const shape = element.parentElement?.dataset.tableLayout;
            return shape === 'compact' ? 500 : 800;
        },
        clientWidthOf: (element) => (element.classList.contains('iveri-table') ? available : 0),
    });
}

function People({ onOpen, stackBelow }: { onOpen?: () => void; stackBelow?: number }): React.JSX.Element {
    return (
        <Table caption="People" stackBelow={stackBelow}>
            <TableHead>
                <TableRow>
                    <TableHeaderCell>Name</TableHeaderCell>
                    <TableHeaderCell>Team</TableHeaderCell>
                    <TableHeaderCell priority="low">Started</TableHeaderCell>
                    <TableHeaderCell>
                        <span className="sr-only">Actions</span>
                    </TableHeaderCell>
                </TableRow>
            </TableHead>
            <TableBody>
                <TableRow onClick={onOpen}>
                    <TableCell isPrimary>Nino Beridze</TableCell>
                    <TableCell>Platform</TableCell>
                    <TableCell>3 March 2025</TableCell>
                    <TableCell>
                        <button type="button">Edit</button>
                    </TableCell>
                </TableRow>
            </TableBody>
        </Table>
    );
}

const shapeOf = (): string | undefined => screen.getByRole('table').parentElement?.dataset.tableLayout;

afterEach(() => {
    vi.restoreAllMocks();
});

describe('Table', () => {
    it('never scrolls sideways, and keeps its table roles in every shape', () => {
        layOut(1000);
        render(<People />);

        const wrapper = screen.getByRole('table').parentElement;

        expect(wrapper?.className).not.toContain('overflow-x-auto');
        expect(wrapper?.className).not.toMatch(/(^|\s)-m[xlr]?-/);
        expect(screen.getAllByRole('columnheader')).toHaveLength(5);
        expect(screen.getAllByRole('row')).toHaveLength(2);
        expect(screen.getAllByRole('cell')).toHaveLength(5);
    });

    it('is a table while it fits', () => {
        layOut(1000);
        render(<People />);

        expect(shapeOf()).toBe('table');
    });

    it('names each value’s column from the header it sits under, leaving out what only a screen reader hears', () => {
        layOut(1000);
        render(<People />);

        const labels = screen.getAllByRole('cell').map((cell) => cell.dataset.label);

        // The fifth is the details toggle's own cell, which names no column of the page's.
        expect(labels).toEqual(['Name', 'Team', 'Started', '', undefined]);
        expect(screen.getByText('3 March 2025').dataset.priority).toBe('low');
    });

    it('hides the low-priority column before anything else, and opens its value under the row on request', () => {
        layOut(600);
        const onOpen = vi.fn();
        render(<People onOpen={onOpen} />);

        expect(shapeOf()).toBe('compact');

        const toggle = screen.getByRole('button', { name: 'Show details' });
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        // All the rows' buttons are named alike, so each says whose details it shows.
        expect(document.getElementById(toggle.getAttribute('aria-describedby') ?? '')?.dataset.label).toBe('Name');

        fireEvent.click(toggle);

        const opened = screen.getByRole('button', { name: 'Hide details' });
        expect(opened.getAttribute('aria-expanded')).toBe('true');
        const details = document.getElementById(opened.getAttribute('aria-controls') ?? '');
        expect(details).not.toBeNull();
        expect(within(details!).getByText('Started')).toBeTruthy();
        expect(within(details!).getByText('3 March 2025')).toBeTruthy();
        // Asking for a row's details is not opening the row.
        expect(onOpen).not.toHaveBeenCalled();
    });

    it('becomes cards when even the table without its low-priority columns does not fit', () => {
        layOut(400);
        render(<People />);

        expect(shapeOf()).toBe('cards');
        expect(screen.queryByRole('button', { name: 'Show details' })).not.toBeNull();
        expect(screen.getByRole('table')).toBeTruthy();
    });

    it('is cards below the width a page asks for', () => {
        layOut(900);
        render(<People stackBelow={950} />);

        expect(shapeOf()).toBe('cards');
    });

    it('lets the keyboard press a row, but not for a key pressed on a button inside it', () => {
        layOut(1000);
        const onOpen = vi.fn();
        render(<People onOpen={onOpen} />);
        const row = screen.getAllByRole('row')[1];

        expect(row.tabIndex).toBe(0);
        fireEvent.keyDown(screen.getByRole('button', { name: 'Edit' }), { key: 'Enter' });
        expect(onOpen).not.toHaveBeenCalled();

        fireEvent.keyDown(row, { key: 'Enter' });
        fireEvent.keyDown(row, { key: ' ' });
        expect(onOpen).toHaveBeenCalledTimes(2);
    });

    it('leaves a row to the link or the button in its primary cell, and a row that opens nothing alone', () => {
        layOut(1000);
        render(
            <Table caption="Teams">
                <TableBody>
                    <TableRow onClick={vi.fn()}>
                        <TableCell isPrimary>
                            <a href="/teams/platform">Platform</a>
                        </TableCell>
                    </TableRow>
                    <TableRow onClick={vi.fn()}>
                        <TableCell isPrimary>Sales</TableCell>
                        <TableCell>
                            <a href="tel:+995555000000">+995 555 00 00 00</a>
                        </TableCell>
                    </TableRow>
                    <TableRow>
                        <TableCell isPrimary>Design</TableCell>
                    </TableRow>
                    <TableRow onClick={vi.fn()}>
                        <TableCell isPrimary>
                            <button type="button">Support</button>
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>,
        );

        expect(screen.getAllByRole('row').map((row) => row.getAttribute('tabindex'))).toEqual([null, '0', null, null]);
    });

    it('goes straight from table to cards when no column is low priority', () => {
        layOut(600);
        render(
            <Table caption="Teams">
                <TableHead>
                    <TableRow>
                        <TableHeaderCell>Team</TableHeaderCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    <TableRow>
                        <TableCell isPrimary>Platform</TableCell>
                    </TableRow>
                </TableBody>
            </Table>,
        );

        expect(shapeOf()).toBe('cards');
        expect(screen.queryByRole('button', { name: 'Show details' })).toBeNull();
    });
});
