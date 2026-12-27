import type { ReactNode, Ref } from 'react';
import { Link, type LinkProps } from 'react-router';

import { cn } from '../common/index.js';
import { buttonClass, type ButtonSize, type ButtonVariant } from '../component/button-class.js';

interface ButtonLinkProps extends Omit<LinkProps, 'className'> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    leadingIcon?: ReactNode;
    trailingIcon?: ReactNode;
    isBlock?: boolean;
    className?: string;
    ref?: Ref<HTMLAnchorElement>;
}

/**
 * A link to another page that looks like a {@link Button}. A `Button` inside a `Link` is two stops of the Tab key for one
 * thing, and a screen reader says it twice.
 */
export function ButtonLink({
    variant = 'secondary',
    size = 'md',
    leadingIcon,
    trailingIcon,
    isBlock = false,
    className,
    children,
    ...rest
}: Readonly<ButtonLinkProps>): React.JSX.Element {
    return (
        <Link className={cn(buttonClass({ variant, size, isBlock }), className)} {...rest}>
            {leadingIcon}
            {children}
            {trailingIcon}
        </Link>
    );
}
