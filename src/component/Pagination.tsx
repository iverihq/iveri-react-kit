import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from '../common/index.js';

import { Button } from './Button.js';

interface PaginationProps {
    /** What is on screen, in the caller's own words — "21–40 of 134". */
    summary: ReactNode;
    previousLabel: string;
    nextLabel: string;
    hasPrevious: boolean;
    hasNext: boolean;
    onPrevious: () => void;
    onNext: () => void;
    className?: string;
}

/** Previous and next under a list, with what is showing between them and the edge. */
export function Pagination({
    summary,
    previousLabel,
    nextLabel,
    hasPrevious,
    hasNext,
    onPrevious,
    onNext,
    className,
}: Readonly<PaginationProps>): React.JSX.Element {
    const previous = useRef<HTMLButtonElement>(null);
    const next = useRef<HTMLButtonElement>(null);
    const pressed = useRef<'previous' | 'next' | null>(null);

    // At either end the button just pressed is disabled and loses the focus, so its neighbour takes it.
    useEffect(() => {
        const isHeld = document.activeElement !== null && document.activeElement !== document.body;
        if (pressed.current === 'next' && !hasNext) {
            if (!isHeld || document.activeElement === next.current) previous.current?.focus();
            pressed.current = null;
        } else if (pressed.current === 'previous' && !hasPrevious) {
            if (!isHeld || document.activeElement === previous.current) next.current?.focus();
            pressed.current = null;
        }
    }, [hasNext, hasPrevious]);

    return (
        <nav className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
            <p className="tabular text-small text-muted">{summary}</p>
            <div className="flex items-center gap-2">
                <Button
                    ref={previous}
                    size="sm"
                    disabled={!hasPrevious}
                    onClick={() => {
                        pressed.current = 'previous';
                        onPrevious();
                    }}
                >
                    {previousLabel}
                </Button>
                <Button
                    ref={next}
                    size="sm"
                    disabled={!hasNext}
                    onClick={() => {
                        pressed.current = 'next';
                        onNext();
                    }}
                >
                    {nextLabel}
                </Button>
            </div>
        </nav>
    );
}
