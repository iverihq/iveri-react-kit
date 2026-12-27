import { useEffect, useId, type ReactNode } from 'react';

import { cn } from '../common/index.js';

import { Button, type ButtonSize } from './Button.js';
import { ignoreHeldEnter } from './held-enter.js';

interface InlineConfirmProps {
    /** The question, with what will happen. */
    children: ReactNode;
    /** The action itself, "Delete the note", rather than "Yes". */
    confirmLabel: string;
    /** The way out, "Back" or "Keep it". */
    cancelLabel: string;
    /** For what cannot be undone. */
    isDanger?: boolean;
    isPending?: boolean;
    /** Why it did not work, in the reader's language. The question stays open with it. */
    error?: ReactNode;
    size?: ButtonSize;
    /** Off where the question stands in a row or a card of its own. */
    hasFrame?: boolean;
    className?: string;
    onConfirm: () => void;
    onClose: () => void;
}

/**
 * A question in the page, in the place of the button that asked or under it, for something small enough not to need a
 * {@link ConfirmDialog}. Draw it only while it is asked.
 *
 * It starts on the way out and Escape takes it too, so the second press of a double one, by key or by mouse, is never the
 * answer. With `useKeptFocus` at the root of the site the focus goes back to the button once the question is gone.
 */
export function InlineConfirm({
    children,
    confirmLabel,
    cancelLabel,
    isDanger = false,
    isPending = false,
    error,
    size = 'sm',
    hasFrame = true,
    className,
    onConfirm,
    onClose,
}: Readonly<InlineConfirmProps>): React.JSX.Element {
    const questionId = useId();

    // The Enter that asked may still be down, and would press the way out before anybody has read the question.
    useEffect(ignoreHeldEnter, []);

    return (
        <div
            role="alertdialog"
            aria-labelledby={questionId}
            onKeyDown={(event) => {
                if (event.key !== 'Escape' || isPending) return;
                // A dialog around it stays open.
                event.preventDefault();
                event.stopPropagation();
                onClose();
            }}
            className={cn(
                'flex flex-col gap-3',
                hasFrame && 'rounded-control border border-line bg-sunken p-4',
                className,
            )}
        >
            <div id={questionId} className={cn(size === 'xs' ? 'text-caption' : 'text-small', 'text-ink')}>
                {children}
            </div>
            {error !== undefined && error !== null && (
                <p role="alert" className="text-small text-critical">
                    {error}
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    variant={isDanger ? 'danger-solid' : 'primary'}
                    size={size}
                    isLoading={isPending}
                    onClick={(event) => {
                        // The second press of a double one, on what the first has just opened, is not an answer.
                        if (event.detail < 2) onConfirm();
                    }}
                >
                    {confirmLabel}
                </Button>
                <Button variant="ghost" size={size} autoFocus disabled={isPending} onClick={onClose}>
                    {cancelLabel}
                </Button>
            </div>
        </div>
    );
}
