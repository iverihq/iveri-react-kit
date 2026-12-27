import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';

import { Button } from '../component/index.js';

import { ButtonLink } from './ButtonLink.js';

it('is one link that looks like the button', () => {
    render(
        <MemoryRouter>
            <Button variant="primary">Save</Button>
            <ButtonLink to="/new" variant="primary" replace>
                New
            </ButtonLink>
        </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'New' });
    const buttonClasses = screen.getByRole('button', { name: 'Save' }).className.split(' ');

    expect(link.getAttribute('href')).toBe('/new');
    expect(screen.getAllByRole('button')).toHaveLength(1);
    // What the button has more is only for being disabled or busy, which a link never is.
    expect(link.className.split(' ').filter((name) => !buttonClasses.includes(name))).toEqual([]);
    expect(buttonClasses).toEqual(expect.arrayContaining(['bg-accent', 'min-h-10']));
});
