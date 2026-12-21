import { render, screen, within } from '@testing-library/react';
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
});
