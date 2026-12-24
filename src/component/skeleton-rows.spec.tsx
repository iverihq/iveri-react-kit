import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SkeletonRows } from './Skeleton.js';

describe('SkeletonRows', () => {
    it('says what is loading and draws the rows a reader will find there', () => {
        const { container } = render(<SkeletonRows label="Loading the clients" rows={3} columns={4} />);

        const status = screen.getByRole('status');

        expect(status.textContent).toBe('Loading the clients');
        expect(status.getAttribute('aria-busy')).toBe('true');
        expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(12);
    });

    it('keeps only a name and one line where the container is narrow', () => {
        const { container } = render(<SkeletonRows label="Loading" rows={1} columns={5} />);

        const cells = [...container.querySelectorAll('[aria-hidden="true"]')];

        expect(cells.filter((cell) => cell.classList.contains('hidden'))).toHaveLength(3);
    });
});
