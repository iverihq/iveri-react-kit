import { useContext, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { cn } from '../common/index.js';
import { LocaleContext } from '../i18n/locale.context.js';

import { FOCUS_RING } from './Button.js';
import { openModal } from './open-modal.js';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASS: Record<DialogSize, string> = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    // A picture or a table to read, never a form: a line of fields this wide is hard to follow.
    xl: 'max-w-4xl',
};

interface DialogProps {
    title: ReactNode;
    description?: ReactNode;
    children: ReactNode;
    /** The buttons. They stay in sight under the content, however long it is. */
    footer?: ReactNode;
    size?: DialogSize;
    /** Escape, the close button or a press outside. Stop rendering the dialog when it is called. */
    onClose: () => void;
    /** Makes the dialog one form, so a `type="submit"` button in the footer and Enter in a field both send it. */
    onSubmit?: () => void;
    /** While the answer is awaited: the dialog stays, so the person sees whether it worked. */
    isBusy?: boolean;
    /** `alertdialog` for a question that has to be answered; `ConfirmDialog` is that. */
    role?: 'dialog' | 'alertdialog';
}

/**
 * A few fields or a question over the page. Render it only while it is open, so a form inside starts empty each time.
 *
 * It is the browser's own modal dialog: the page behind is out of reach, only the top one of two answers Escape, and
 * closing gives focus back to what opened it. The title and the buttons stay in sight while the content scrolls.
 */
export function Dialog({
    title,
    description,
    children,
    footer,
    size = 'md',
    onClose,
    onSubmit,
    isBusy = false,
    role = 'dialog',
}: Readonly<DialogProps>): React.JSX.Element {
    const locale = useContext(LocaleContext);
    const dialog = useRef<HTMLDialogElement>(null);
    const isPressedOutside = useRef(false);
    const isEdited = useRef(false);
    const [isShown, setIsShown] = useState(false);
    const titleId = useId();
    const descriptionId = useId();
    const contentId = useId();
    const describedBy = [description !== undefined && descriptionId, role === 'alertdialog' && contentId].filter(
        Boolean,
    );

    useLayoutEffect(() => {
        const element = dialog.current;
        if (element === null) return undefined;

        openModal(element);
        // The browser would focus the first control, which is the button that closes it.
        element.focus();
        setIsShown(true);

        // Closed before it is removed, not only removed: closing is what gives focus back.
        return (): void => {
            if (typeof element.close === 'function') element.close();
        };
    }, []);

    function close(): void {
        if (!isBusy) onClose();
    }

    const content = (
        <>
            <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                <div className="flex min-w-0 flex-col gap-1">
                    <h2 id={titleId} className="font-display text-h3 font-semibold text-ink [overflow-wrap:break-word]">
                        {title}
                    </h2>
                    {description !== undefined && (
                        <p id={descriptionId} className="text-small text-muted">
                            {description}
                        </p>
                    )}
                </div>
                <button
                    type="button"
                    aria-label={locale === null ? 'Close' : locale.t('shell.close')}
                    aria-disabled={isBusy || undefined}
                    onClick={close}
                    className={cn(
                        '-m-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted',
                        'transition-colors duration-fast hover:bg-raised hover:text-ink aria-disabled:opacity-40',
                        FOCUS_RING,
                    )}
                >
                    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
                        <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
                    </svg>
                </button>
            </header>
            <div id={contentId} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
                {/* Drawn once the dialog is open: `autoFocus` on a field does nothing in a closed one. */}
                {isShown && children}
            </div>
            {footer !== undefined && (
                <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-sunken px-5 py-3">
                    {isShown && footer}
                </footer>
            )}
        </>
    );

    const panelClass = 'flex max-h-[calc(100dvh-2rem)] flex-col rounded-panel border border-line';

    return (
        <dialog
            ref={dialog}
            role={role}
            aria-labelledby={titleId}
            aria-describedby={describedBy.length > 0 ? describedBy.join(' ') : undefined}
            tabIndex={-1}
            onCancel={(event) => {
                // Closing a file picker without a file is a `cancel` too, and it bubbles up to here.
                if (event.target !== event.currentTarget) return;

                event.preventDefault();
                close();
            }}
            onClose={(event) => {
                // Chrome lets a second Escape close a dialog that refused the first: the app then has to know.
                if (event.target === event.currentTarget && !event.currentTarget.open) onClose();
            }}
            onMouseDown={(event) => {
                // The second press of a double one is not a decision to leave what the first has just opened.
                isPressedOutside.current = event.target === event.currentTarget && event.detail < 2;
            }}
            onInput={() => {
                isEdited.current = true;
            }}
            onClick={(event) => {
                // A row or a card that this was opened from must not take a press in here for its own.
                event.stopPropagation();

                // Both ends of the press: selecting text and letting go outside is not one. And never what was typed.
                if (event.target === event.currentTarget && isPressedOutside.current && !isEdited.current) close();
            }}
            onKeyDown={stopPropagation}
            onSubmit={stopPropagation}
            className={cn(
                'iveri-dialog m-auto max-h-none w-[calc(100%-2rem)] animate-scale-in overflow-hidden rounded-panel',
                'bg-surface p-0 text-ink shadow-xl outline-hidden backdrop:bg-ink/40',
                SIZE_CLASS[size],
            )}
        >
            {onSubmit === undefined ? (
                <div className={panelClass}>{content}</div>
            ) : (
                <form
                    noValidate
                    className={panelClass}
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (!isBusy) onSubmit();
                    }}
                >
                    {content}
                </form>
            )}
        </dialog>
    );
}

function stopPropagation(event: React.SyntheticEvent): void {
    event.stopPropagation();
}
