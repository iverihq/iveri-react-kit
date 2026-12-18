import { useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';

import { cn } from '../common/index.js';

import { useMoreMenu } from './use-more-menu.js';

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

/**
 * The "More ▾" at the end of a row that does not fit: the header's navigation and a row of tabs. It opens on a click, on
 * Enter or Space, or on the arrow keys (Up opens it at the last entry); inside it Up, Down, Home and End move, Escape
 * closes it and gives focus back to the button, and leaving it with Tab or a click outside closes it. The keys are
 * `useMoreMenu`'s, which the phone bar's sheet shares.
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
    const root = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const ownTrigger = useRef<HTMLButtonElement>(null);
    const trigger = triggerRef ?? ownTrigger;
    const menu = useMoreMenu({ root, list, trigger, onTriggerKeyDown });
    const { isOpen, close, listId } = menu;

    return (
        <div ref={root} className="relative shrink-0" onBlur={menu.onRootBlur}>
            <button
                ref={trigger}
                type="button"
                aria-expanded={isOpen}
                aria-controls={isOpen ? listId : undefined}
                aria-haspopup={role === 'menu' ? 'menu' : undefined}
                onClick={menu.onTriggerClick}
                onKeyDown={menu.onTriggerKeyDown}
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
                    onKeyDown={menu.onListKeyDown}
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
