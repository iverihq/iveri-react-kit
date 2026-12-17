import {
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
    type KeyboardEvent,
    type ReactNode,
    type RefObject,
} from 'react';

import { cn } from '../common/index.js';

interface MoreMenuProps {
    /** What the button says: "More", in the reader's language. */
    label: string;
    /** A dot on the button, for a count on something it holds. */
    hasDot?: boolean;
    /**
     * `menu` for a list of commands (tabs to switch to), read as a menu and moved through with the arrow keys. Absent for
     * a list of links, which stays a list of links a screen reader can browse (the navigation's disclosure pattern).
     */
    role?: 'menu';
    triggerClassName: string;
    /** Takes the arrow keys first, for a row that moves between its entries and More with them. */
    onTriggerKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
    /** The button itself, for a row that moves focus to it. */
    triggerRef?: RefObject<HTMLButtonElement | null>;
    /** The entries, as `<li>`s; `close` is for an entry that does something other than leave the page. */
    children: (close: () => void) => ReactNode;
}

function ChevronIcon({ isOpen }: Readonly<{ isOpen: boolean }>): React.JSX.Element {
    return (
        <svg
            viewBox="0 0 20 20"
            className={cn('h-4 w-4 transition-transform duration-fast', isOpen && 'rotate-180')}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden
        >
            <path d="m5.5 8 4.5 4.5L14.5 8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

const FOCUSABLE = 'a[href], button:not([disabled])';

/**
 * The "More ▾" at the end of a row that does not fit: the header's navigation and a row of tabs. It opens on a click, on
 * Enter or Space, or on the arrow keys (Up opens it at the last entry); inside it Up, Down, Home and End move, Escape
 * closes it and gives focus back to the button, and leaving it with Tab or a click outside closes it.
 */
export function MoreMenu({
    label,
    hasDot = false,
    role,
    triggerClassName,
    onTriggerKeyDown,
    triggerRef,
    children,
}: Readonly<MoreMenuProps>): React.JSX.Element {
    const [isOpen, setIsOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const ownTrigger = useRef<HTMLButtonElement>(null);
    const trigger = triggerRef ?? ownTrigger;
    // Which entry takes focus once the list is drawn: the first, the last, or none (a pointer opened it).
    const focusOnOpen = useRef<'first' | 'last' | null>(null);
    const listId = useId();

    const close = useCallback((): void => {
        setIsOpen(false);
    }, []);

    const entries = (): HTMLElement[] => Array.from(list.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);

    useEffect(() => {
        if (!isOpen) return undefined;

        const target = focusOnOpen.current;
        focusOnOpen.current = null;
        if (target !== null) {
            const all = entries();
            (target === 'first' ? all[0] : all.at(-1))?.focus();
        }

        const onPointerDown = (event: PointerEvent): void => {
            if (!root.current?.contains(event.target as Node)) setIsOpen(false);
        };

        document.addEventListener('pointerdown', onPointerDown);

        return (): void => {
            document.removeEventListener('pointerdown', onPointerDown);
        };
    }, [isOpen]);

    const open = (focus: 'first' | 'last' | null): void => {
        focusOnOpen.current = focus;
        setIsOpen(true);
    };

    const onTriggerKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
        onTriggerKeyDown?.(event);
        if (event.defaultPrevented) return;

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            open(event.key === 'ArrowDown' ? 'first' : 'last');
        } else if ((event.key === 'Enter' || event.key === ' ') && !isOpen) {
            event.preventDefault();
            open('first');
        } else if (event.key === 'Escape' && isOpen) {
            event.preventDefault();
            close();
        }
    };

    const onListKey = (event: KeyboardEvent<HTMLUListElement>): void => {
        const all = entries();
        const current = all.indexOf(document.activeElement as HTMLElement);
        const move = (index: number): void => {
            event.preventDefault();
            all[(index + all.length) % all.length]?.focus();
        };

        if (event.key === 'ArrowDown') move(current + 1);
        else if (event.key === 'ArrowUp') move(current - 1);
        else if (event.key === 'Home') move(0);
        else if (event.key === 'End') move(all.length - 1);
        else if (event.key === 'Escape') {
            event.preventDefault();
            close();
            trigger.current?.focus();
        }
    };

    return (
        <div
            ref={root}
            className="relative shrink-0"
            onBlur={(event) => {
                if (isOpen && !root.current?.contains(event.relatedTarget)) close();
            }}
        >
            <button
                ref={trigger}
                type="button"
                aria-expanded={isOpen}
                aria-controls={isOpen ? listId : undefined}
                aria-haspopup={role === 'menu' ? 'menu' : undefined}
                onClick={() => {
                    if (isOpen) close();
                    else open(null);
                }}
                onKeyDown={onTriggerKey}
                className={triggerClassName}
            >
                {label}
                <span className="relative inline-flex">
                    <ChevronIcon isOpen={isOpen} />
                    {hasDot && <span aria-hidden className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-accent" />}
                </span>
            </button>
            {isOpen && (
                <ul
                    ref={list}
                    id={listId}
                    role={role}
                    aria-label={role === 'menu' ? label : undefined}
                    onKeyDown={onListKey}
                    className={cn(
                        'absolute right-0 top-full z-40 mt-1 w-max min-w-48 max-w-[calc(100vw-2rem)]',
                        'overflow-hidden rounded-card border border-line bg-surface py-1 shadow-lg',
                    )}
                >
                    {children(close)}
                </ul>
            )}
        </div>
    );
}
