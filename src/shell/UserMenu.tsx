import { useEffect, useId, useRef, useState, type FocusEvent, type ReactNode } from 'react';
import { Link } from 'react-router';

import { cn } from '../common/index.js';
import { Avatar } from '../component/Avatar.js';
import { FOCUS_RING, FOCUS_RING_INSET } from '../component/Button.js';
import { LONG_WORDS } from '../component/long-words.js';
import { Spinner } from '../component/Spinner.js';
import { LocaleSelect } from '../i18n/LocaleSelect.js';
import { useTranslation } from '../i18n/use-translation.js';
import { useIsSigningOut } from '../sign-out/sign-out.context.js';

import { ChevronIcon, SignOutIcon } from './shell-icons.js';
import type { ShellUser } from './shell-navigation.js';

export interface UserMenuLink {
    to: string;
    label: string;
    icon?: ReactNode;
}

interface UserMenuProps {
    user: ShellUser;
    links?: UserMenuLink[];
    onSignOut: () => void;
}

/** A dialog the menu opened, such as a sign-out that failed, is not outside it: it gives focus back to its button. */
const isInDialog = (target: EventTarget | null): boolean =>
    target instanceof Element && target.closest('dialog, [role="dialog"], [role="alertdialog"]') !== null;

/**
 * Who is signed in, their language and the way out.
 *
 * A button that opens a panel, not a `menu`: it holds links, a dropdown and a button, which Tab moves through. Escape
 * closes it and gives focus back to the button; Tab out of it closes it.
 */
export function UserMenu({ user, links = [], onSignOut }: Readonly<UserMenuProps>): React.JSX.Element {
    const { t } = useTranslation();
    const isSigningOut = useIsSigningOut();
    const [isOpen, setIsOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const panelId = useId();

    useEffect(() => {
        if (!isOpen) return undefined;

        const onPointerDown = (event: PointerEvent): void => {
            if (!root.current?.contains(event.target as Node)) setIsOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent): void => {
            if (event.key !== 'Escape' || event.defaultPrevented || isInDialog(event.target)) return;

            setIsOpen(false);
            trigger.current?.focus();
        };

        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);

        return (): void => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen]);

    const onBlur = (event: FocusEvent): void => {
        const next = event.relatedTarget;

        // Nothing takes focus when the window loses it or a dropdown opens; the menu stays then.
        if (next !== null && !root.current?.contains(next) && !isInDialog(next)) setIsOpen(false);
    };

    return (
        <div ref={root} onBlur={onBlur} className="relative">
            <button
                ref={trigger}
                type="button"
                aria-expanded={isOpen}
                aria-controls={isOpen ? panelId : undefined}
                onClick={() => {
                    setIsOpen((current) => !current);
                }}
                className={cn(
                    'flex min-h-10 items-center gap-2 rounded-full p-1 transition-colors duration-fast hover:bg-raised lg:pr-2',
                    FOCUS_RING,
                )}
            >
                {/* The name is said once, by the text beside it. */}
                <span aria-hidden="true" className="contents">
                    <Avatar name={user.name} imageUrl={user.imageUrl} size="sm" />
                </span>
                <span className="sr-only">
                    {t('shell.account')}: {user.name}
                </span>
                <span
                    aria-hidden="true"
                    title={user.name}
                    className={cn(
                        'hidden max-w-40 text-left text-label font-medium leading-tight text-ink-soft lg:line-clamp-2',
                        LONG_WORDS,
                    )}
                >
                    {user.name}
                </span>
                <ChevronIcon
                    className={cn('hidden h-3.5 w-3.5 text-faint lg:block', isOpen ? '-rotate-90' : 'rotate-90')}
                />
            </button>
            {isOpen && (
                <div
                    id={panelId}
                    className="absolute right-0 z-40 mt-2 w-72 animate-scale-in overflow-hidden rounded-card border border-line bg-surface shadow-xl"
                >
                    <div className="flex items-center gap-3 border-b border-line p-4">
                        <Avatar name={user.name} imageUrl={user.imageUrl} />
                        <div className="min-w-0">
                            <p className={cn('text-label font-semibold text-ink', LONG_WORDS)}>{user.name}</p>
                            {user.detail !== undefined && (
                                <p className="text-small text-muted [overflow-wrap:anywhere]">{user.detail}</p>
                            )}
                        </div>
                    </div>
                    {links.length > 0 && (
                        <div className="border-b border-line p-1.5">
                            {links.map((link) => (
                                <Link
                                    key={link.to}
                                    to={link.to}
                                    onClick={() => {
                                        setIsOpen(false);
                                    }}
                                    className={cn(
                                        'flex min-h-10 items-center gap-3 rounded-control px-3 text-label text-ink-soft',
                                        'transition-colors duration-fast hover:bg-raised',
                                        FOCUS_RING_INSET,
                                    )}
                                >
                                    {link.icon}
                                    {link.label}
                                </Link>
                            ))}
                        </div>
                    )}
                    <div className="border-b border-line p-3">
                        <LocaleSelect label={t('shell.language')} />
                    </div>
                    <div className="p-1.5">
                        {/* `aria-disabled`, not `disabled`: a disabled button drops focus, and a failed sign-out gives it back. */}
                        <button
                            type="button"
                            aria-disabled={isSigningOut || undefined}
                            aria-busy={isSigningOut || undefined}
                            onClick={() => {
                                if (!isSigningOut) onSignOut();
                            }}
                            className={cn(
                                'flex min-h-10 w-full items-center gap-3 rounded-control px-3 text-label text-ink-soft',
                                'transition-colors duration-fast hover:bg-raised aria-disabled:cursor-default aria-disabled:opacity-60',
                                FOCUS_RING_INSET,
                            )}
                        >
                            {isSigningOut ? <Spinner size="sm" /> : <SignOutIcon />}
                            {t('shell.sign-out')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
