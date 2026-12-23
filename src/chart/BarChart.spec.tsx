import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BarChart } from './BarChart.js';

const DAYS = [
    { label: '12/6', title: 'Sunday, December 6', value: 2 },
    { label: '12/7', title: 'Monday, December 7', value: 0 },
];

describe('BarChart', () => {
    it('says every value in a table for somebody who cannot see the bars', () => {
        render(<BarChart caption="Visits by day" data={DAYS} formatValue={(value) => `${value} visits`} />);

        const table = screen.getByRole('table', { name: 'Visits by day' });

        expect(within(table).getByRole('rowheader', { name: 'Sunday, December 6' })).toBeTruthy();
        expect(within(table).getByRole('cell', { name: '2 visits' })).toBeTruthy();
        expect(within(table).getAllByRole('row')).toHaveLength(2);
    });

    it('hides the table with a box around it, since a table does not shrink to the hidden width', () => {
        render(<BarChart caption="Visits by day" data={DAYS} />);

        const table = screen.getByRole('table', { name: 'Visits by day' });

        expect(table.classList.contains('sr-only')).toBe(false);
        expect(table.parentElement?.tagName).toBe('DIV');
        expect(table.parentElement?.classList.contains('sr-only')).toBe(true);
    });

    it('is one Tab stop, and the arrow keys walk its bars without leaving them', () => {
        const { container } = render(<BarChart caption="Visits by day" data={DAYS} />);
        const plot = screen.getByRole('img', { name: 'Visits by day' });
        const activeBar = (): number => [...plot.children].findIndex((bar) => bar.hasAttribute('data-active'));

        expect(container.querySelectorAll('[tabindex]')).toHaveLength(1);
        expect(plot.tabIndex).toBe(0);
        expect(activeBar()).toBe(0);

        fireEvent.keyDown(plot, { key: 'ArrowRight' });
        expect(activeBar()).toBe(1);
        fireEvent.keyDown(plot, { key: 'ArrowRight' });
        expect(activeBar()).toBe(1);
        fireEvent.keyDown(plot, { key: 'Home' });
        expect(activeBar()).toBe(0);
        fireEvent.keyDown(plot, { key: 'End' });
        expect(activeBar()).toBe(1);
    });

    it('leaves every other key to the page', () => {
        render(<BarChart caption="Visits by day" data={DAYS} />);
        const plot = screen.getByRole('img', { name: 'Visits by day' });

        expect(fireEvent.keyDown(plot, { key: 'Tab' })).toBe(true);
        expect(fireEvent.keyDown(plot, { key: 'ArrowLeft', altKey: true })).toBe(true);
        expect(fireEvent.keyDown(plot, { key: 'ArrowRight' })).toBe(false);
    });

    it('marks whole values on its axis, never half a customer', () => {
        const { container } = render(<BarChart caption="Visits by day" data={[{ label: '12/6', value: 1 }]} />);

        expect(
            [...container.querySelectorAll('.justify-between.text-right > span')].map((mark) => mark.textContent),
        ).toEqual(['2', '1', '0']);
    });

    it('draws an empty chart that is no Tab stop', () => {
        const { container } = render(<BarChart caption="Visits by day" data={[]} />);

        expect(container.querySelector('[tabindex]')).toBeNull();
    });
});
