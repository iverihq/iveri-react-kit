import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react';

import { cn } from '../common/index.js';

import { buttonClass, type ButtonSize, type ButtonVariant } from './button-class.js';
import { Spinner } from './Spinner.js';

export { FOCUS_RING, FOCUS_RING_INSET, type ButtonSize, type ButtonVariant } from './button-class.js';

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    /** While the answer is awaited: a press does nothing, and the button keeps the keyboard's place. */
    isLoading?: boolean;
    leadingIcon?: ReactNode;
    trailingIcon?: ReactNode;
    /** Stretches to the container, for a form's submit and a dialog's confirm. */
    isBlock?: boolean;
    className?: string;
    children?: ReactNode;
    /** To move focus to the button, as a form does after closing what it opened. */
    ref?: Ref<HTMLButtonElement>;
}

/** A busy submit button would still send its form, by a press or by Enter in a field. */
const refusePress = (event: MouseEvent): void => {
    event.preventDefault();
    event.stopPropagation();
};

export function Button({
    variant = 'secondary',
    size = 'md',
    isLoading = false,
    leadingIcon,
    trailingIcon,
    isBlock = false,
    children,
    disabled,
    type = 'button',
    className,
    onClick,
    ...rest
}: Readonly<ButtonProps>): React.JSX.Element {
    // Not `disabled`: a browser takes the focus off a disabled button, and after the answer Tab starts at the top.
    const isBusy = isLoading && disabled !== true;

    return (
        <button
            type={type}
            disabled={disabled}
            aria-disabled={isBusy || undefined}
            aria-busy={isLoading || undefined}
            onClick={isBusy ? refusePress : onClick}
            className={cn(
                buttonClass({ variant, size, isBlock }),
                'disabled:cursor-not-allowed disabled:opacity-60',
                isBusy && 'cursor-progress opacity-60',
                variant !== 'link' && 'disabled:active:translate-y-0 aria-busy:active:translate-y-0',
                className,
            )}
            {...rest}
        >
            {isLoading ? <Spinner size={size === 'lg' ? 'md' : 'sm'} /> : leadingIcon}
            {children}
            {!isLoading && trailingIcon}
        </button>
    );
}
