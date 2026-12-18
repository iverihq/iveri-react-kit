import {
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
    type FocusEvent,
    type KeyboardEvent,
    type RefObject,
} from 'react';

const FOCUSABLE = 'a[href], button:not([disabled])';

/**
 * The entries focus moves through. One not drawn at this width (`hidden lg:flex`) is skipped: focusing it does nothing,
 * so a Tab wrapping onto it would leave focus where it was. Outside a browser everything counts as drawn.
 */
function entriesOf(list: HTMLElement | null): HTMLElement[] {
    return Array.from(list?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        (entry) => typeof entry.checkVisibility !== 'function' || entry.checkVisibility(),
    );
}

/** Which entry takes focus once the list is drawn: the first, the last, or none. */
type OpenFocus = 'first' | 'last' | null;

interface MoreMenuOptions {
    /** Everything that belongs to the menu, the button included: a press or focus outside it closes the menu. */
    root: RefObject<HTMLElement | null>;
    /** The element holding the entries; its `a[href]` and enabled buttons are what the keys move through. */
    list: RefObject<HTMLElement | null>;
    trigger: RefObject<HTMLButtonElement | null>;
    /**
     * `popup` (the bar and tabs): a pointer opens it without moving focus, and Tab out closes it.
     *
     * `dialog` (a phone's sheet over the page): it opens with focus on an entry however it was opened, Tab and Shift+Tab
     * go round inside it, and Escape closes it from wherever focus is, giving focus back to the button.
     */
    kind?: 'popup' | 'dialog';
    /** The menu stays open only while this is what it was opened on: a page opened from it closes it. */
    scope?: string;
    /** Takes the button's keys first, for a row that moves between its entries and More with them. */
    onTriggerKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

interface MoreMenu {
    isOpen: boolean;
    close: () => void;
    /** The list's id, for the button's `aria-controls`. */
    listId: string;
    onTriggerClick: () => void;
    onTriggerKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
    onListKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
    /** For the root: closes the menu when focus leaves it. */
    onRootBlur: (event: FocusEvent<HTMLElement>) => void;
}

/**
 * How a "More" behaves, for the laptop bar's and tabs' menu and the phone bar's sheet alike: it opens on a click, on
 * Enter or Space at its first entry, or on the arrow keys (Up opens it at the last); inside it Up, Down, Home and End
 * move, Escape closes it and gives focus back to the button, and a press outside closes it.
 */
export function useMoreMenu({
    root,
    list,
    trigger,
    kind = 'popup',
    scope = '',
    onTriggerKeyDown,
}: MoreMenuOptions): MoreMenu {
    const [openOn, setOpenOn] = useState<string | null>(null);
    const isOpen = openOn === scope;
    const focusOnOpen = useRef<OpenFocus>(null);
    const listId = useId();
    const isDialog = kind === 'dialog';

    const close = useCallback((): void => {
        setOpenOn(null);
    }, []);

    useEffect(() => {
        if (!isOpen) return undefined;

        const target = focusOnOpen.current;
        focusOnOpen.current = null;
        if (target !== null) {
            const all = entriesOf(list.current);
            (target === 'first' ? all[0] : all.at(-1))?.focus();
        }

        const onPointerDown = (event: PointerEvent): void => {
            if (!root.current?.contains(event.target as Node)) setOpenOn(null);
        };
        // A sheet over the page closes on Escape wherever focus is: a tap opens it without focus in Safari.
        const onKeyDown = (event: globalThis.KeyboardEvent): void => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;

            setOpenOn(null);
            trigger.current?.focus();
        };

        document.addEventListener('pointerdown', onPointerDown);
        if (isDialog) document.addEventListener('keydown', onKeyDown);

        return (): void => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen, isDialog, list, root, trigger]);

    const open = (focus: OpenFocus): void => {
        focusOnOpen.current = focus;
        setOpenOn(scope);
    };

    return {
        isOpen,
        close,
        listId,
        onTriggerClick: (): void => {
            if (isOpen) close();
            // A dialog takes focus however it was opened; a popup opened by a pointer leaves it on the button.
            else open(isDialog ? 'first' : null);
        },
        onTriggerKeyDown: (event): void => {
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
        },
        onListKeyDown: (event): void => {
            const all = entriesOf(list.current);
            const current = all.indexOf(document.activeElement as HTMLElement);
            const move = (index: number): void => {
                event.preventDefault();
                all[(index + all.length) % all.length]?.focus();
            };

            if (event.key === 'ArrowDown') move(current + 1);
            else if (event.key === 'ArrowUp') move(current - 1);
            else if (event.key === 'Home') move(0);
            else if (event.key === 'End') move(all.length - 1);
            else if (event.key === 'Tab' && isDialog) move(current + (event.shiftKey ? -1 : 1));
            else if (event.key === 'Escape') {
                event.preventDefault();
                close();
                trigger.current?.focus();
            }
        },
        onRootBlur: (event): void => {
            if (isOpen && !root.current?.contains(event.relatedTarget)) close();
        },
    };
}
