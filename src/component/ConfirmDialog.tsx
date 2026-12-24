import { useEffect, useRef, type ReactNode } from 'react';

import { Button } from './Button.js';
import { Dialog } from './Dialog.js';

interface ConfirmDialogProps {
    title: ReactNode;
    /** What will happen, in plain words, before anybody agrees to it. */
    children: ReactNode;
    /** The action itself, "Delete the client", rather than "Yes". */
    confirmLabel: string;
    /** The way out. Where the action is itself a cancelling, say "Keep it" rather than "Cancel". */
    cancelLabel: string;
    /** For what cannot be undone. */
    isDanger?: boolean;
    isPending?: boolean;
    /** Why it did not work, in the reader's language. The dialog stays open with it. */
    error?: ReactNode;
    onConfirm: () => void;
    onClose: () => void;
}

/** One question before something happens. Focus starts on the way out when the action cannot be undone. */
export function ConfirmDialog({
    title,
    children,
    confirmLabel,
    cancelLabel,
    isDanger = false,
    isPending = false,
    error,
    onConfirm,
    onClose,
}: Readonly<ConfirmDialogProps>): React.JSX.Element {
    const confirmButton = useRef<HTMLButtonElement>(null);
    const wasPending = useRef(false);

    useEffect(() => {
        // A button that works is disabled, which drops focus; still being here means it did not go through.
        if (wasPending.current && !isPending) confirmButton.current?.focus();
        wasPending.current = isPending;
    }, [isPending]);

    return (
        <Dialog
            role="alertdialog"
            size="sm"
            title={title}
            onClose={onClose}
            isBusy={isPending}
            footer={
                <>
                    <Button variant="ghost" autoFocus={isDanger} disabled={isPending} onClick={onClose}>
                        {cancelLabel}
                    </Button>
                    <Button
                        ref={confirmButton}
                        variant={isDanger ? 'danger-solid' : 'primary'}
                        autoFocus={!isDanger}
                        isLoading={isPending}
                        onClick={(event) => {
                            // The second press of a double one, on what the first has just opened, is not an answer.
                            if (event.detail < 2) onConfirm();
                        }}
                    >
                        {confirmLabel}
                    </Button>
                </>
            }
        >
            <div className="flex flex-col gap-3 text-body text-muted">
                {children}
                {error !== undefined && error !== null && (
                    <p role="alert" className="text-small text-critical">
                        {error}
                    </p>
                )}
            </div>
        </Dialog>
    );
}
