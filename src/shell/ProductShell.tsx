import { useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';

import { cn } from '../common/index.js';
import { FOCUS_RING, FOCUS_RING_INSET } from '../component/Button.js';
import { LONG_WORDS } from '../component/long-words.js';
import { MoreMenu } from '../component/MoreMenu.js';
import { useMoreMenu } from '../component/use-more-menu.js';
import { usePriorityRow } from '../component/use-priority-row.js';
import { useTranslation } from '../i18n/use-translation.js';
import { useTitlePlace } from '../page-title/use-title-place.js';

import { findActiveItem, type ShellNavItem, type ShellUser } from './shell-navigation.js';
import { MainContent, SkipLink } from './SkipLink.js';
import { useCloseOnWideScreen } from './use-close-on-wide-screen.js';
import { UserMenu, type UserMenuLink } from './UserMenu.js';

interface ProductShellProps {
    productName: string;
    /** A product with a look of its own draws its own mark. Absent, the Iveri mark beside the name. */
    brand?: ReactNode;
    items: ShellNavItem[];
    /** The one thing this product exists for, which stays in reach on every screen. */
    primaryAction?: { to: string; label: string };
    user: ShellUser;
    userLinks?: UserMenuLink[];
    onSignOut: () => void;
    homePath?: string;
    children: ReactNode;
}

function NavBadge({ children, className }: Readonly<{ children: ReactNode; className?: string }>): React.JSX.Element {
    return (
        <span
            className={cn(
                'tabular inline-flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-2xs font-semibold leading-4 text-white',
                className,
            )}
        >
            {children}
        </span>
    );
}

/**
 * The frame of a product a customer uses: a bar across the top on a laptop, tabs along the bottom
 * on a phone or a tablet, where the thumb already is. The bar takes over at `lg`, because at `md` six Georgian
 * labels were wider than the screen and pushed the whole page sideways. Past that the bar keeps the destinations that
 * fit and puts the rest under More; it never scrolls.
 *
 * `main` carries no padding, because a booking screen wants the map to reach the edges.
 */
export function ProductShell({
    productName,
    brand,
    items,
    primaryAction,
    user,
    userLinks,
    onSignOut,
    homePath = '/',
    children,
}: Readonly<ProductShellProps>): React.JSX.Element {
    // The button in the bar already goes there, and a link beside it would say the same thing twice.
    // The phone has no room for that button, so its tabs keep the destination.
    const barItems = items.filter((item) => item.to !== primaryAction?.to);
    const { pathname } = useLocation();

    useTitlePlace(findActiveItem([{ items }], pathname)?.item.label);

    return (
        <div className="iveri-shell iveri-shell-tabs flex min-h-full flex-col bg-canvas text-ink">
            <SkipLink />
            <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
                <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
                    <Link
                        to={homePath}
                        className={cn('flex shrink-0 items-center gap-2.5 rounded-control', FOCUS_RING)}
                    >
                        {brand ?? (
                            <>
                                <img
                                    src="/iveri-logo-transparent.png"
                                    alt=""
                                    className="h-8 w-8"
                                    width="32"
                                    height="32"
                                />
                                <span className="font-display text-h3 font-bold">{productName}</span>
                            </>
                        )}
                    </Link>
                    <BarNav items={barItems} />
                    <div className="ml-auto flex items-center gap-2">
                        {primaryAction !== undefined && (
                            <Link
                                to={primaryAction.to}
                                className={cn(
                                    'hidden min-h-10 items-center whitespace-nowrap rounded-control bg-gold px-4 text-label font-semibold text-hero',
                                    'shadow-sm transition-colors duration-fast hover:bg-gold-hover sm:flex',
                                    FOCUS_RING,
                                )}
                            >
                                {primaryAction.label}
                            </Link>
                        )}
                        <UserMenu user={user} links={userLinks} onSignOut={onSignOut} />
                    </div>
                </div>
            </header>
            <MainContent className="min-w-0 flex-1 pb-20 lg:pb-0">{children}</MainContent>
            <PhoneTabs items={items} />
        </div>
    );
}

const barLinkClass = ({ isActive }: { isActive: boolean }): string =>
    cn(
        'flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-control px-3 text-label font-medium',
        'transition-colors duration-fast ease-standard',
        FOCUS_RING,
        isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-raised hover:text-ink',
    );

/** A badge as text, for noticing that it changed: a count, or a mark for anything drawn. */
function badgeText(badge: ReactNode): string {
    if (badge === undefined || badge === null) return '';

    return typeof badge === 'string' || typeof badge === 'number' ? String(badge) : '•';
}

/** One destination as the bar draws it, for the bar and for the invisible copy it is measured from. */
function BarItemContent({ item }: Readonly<{ item: ShellNavItem }>): React.JSX.Element {
    return (
        <>
            {item.icon}
            {item.label}
            {item.badge !== undefined && <NavBadge>{item.badge}</NavBadge>}
        </>
    );
}

const moreTriggerClass = cn(
    'flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-control px-3 text-label font-medium text-muted',
    'transition-colors duration-fast ease-standard hover:bg-raised hover:text-ink aria-expanded:bg-raised aria-expanded:text-ink',
    FOCUS_RING,
);

/**
 * The laptop's bar: the destinations that fit, in their order, and More with the rest. The page a person is on never
 * goes under More; it takes the place of the last one that fits. Laid out again whenever the bar or a label changes
 * size, a late font included.
 */
function BarNav({ items }: Readonly<{ items: ShellNavItem[] }>): React.JSX.Element {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const active = findActiveItem([{ items }], pathname);
    const activeIndex = active === null ? -1 : items.findIndex((item) => item.to === active.item.to);
    const { rowRef, measureRef, layout } = usePriorityRow({
        count: items.length,
        activeIndex,
        signature: items.map((item) => `${item.label}|${badgeText(item.badge)}`).join('\n') + t('shell.more'),
    });
    const hidden = layout.hidden.flatMap((index) => items[index] ?? []);
    const visible = layout.visible.flatMap((index) => items[index] ?? []);

    return (
        <nav aria-label={t('shell.section.workspace')} className="relative hidden min-w-0 flex-1 lg:block">
            <div ref={rowRef} className="flex min-w-0 items-center gap-1">
                {visible.map((item) => (
                    <NavLink key={item.to} to={item.to} end={item.end} className={barLinkClass}>
                        <BarItemContent item={item} />
                    </NavLink>
                ))}
                {hidden.length > 0 && (
                    <MoreMenu
                        label={t('shell.more')}
                        hasDot={hidden.some((item) => item.badge !== undefined)}
                        triggerClassName={moreTriggerClass}
                    >
                        {(close) =>
                            hidden.map((item) => (
                                <li key={item.to}>
                                    <NavLink
                                        to={item.to}
                                        end={item.end}
                                        onClick={close}
                                        className={({ isActive }) =>
                                            cn(
                                                'flex min-h-11 items-center gap-3 px-4 text-label font-medium',
                                                FOCUS_RING_INSET,
                                                isActive ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-raised',
                                            )
                                        }
                                    >
                                        {item.icon}
                                        <span className="min-w-0 flex-1">{item.label}</span>
                                        {item.badge !== undefined && <NavBadge>{item.badge}</NavBadge>}
                                    </NavLink>
                                </li>
                            ))
                        }
                    </MoreMenu>
                )}
            </div>
            <div
                ref={measureRef}
                aria-hidden
                inert
                className="pointer-events-none invisible absolute left-0 top-0 flex h-0 w-max items-center gap-1 overflow-hidden"
            >
                {items.map((item) => (
                    <span key={item.to} className={barLinkClass({ isActive: false })}>
                        <BarItemContent item={item} />
                    </span>
                ))}
                <span className={moreTriggerClass}>
                    {t('shell.more')}
                    <span className="inline-flex h-4 w-4" />
                </span>
            </div>
        </nav>
    );
}

/**
 * The most a phone's bar holds. Five labels already sit at 75 points each at 375 wide; a sixth cuts a Georgian label to
 * a stub, so past five the bar keeps four and gathers the rest under More.
 */
const MAX_PHONE_TABS = 5;

const tabClass = (isActive: boolean): string =>
    cn(
        'relative flex min-h-16 min-w-0 flex-1 flex-col items-center justify-start gap-1 px-1 pb-1.5 pt-2.5 text-2xs font-medium',
        // Equal tabs, but on a phone narrower than 375 a long word takes room from a short one instead of being broken.
        'max-[23.4rem]:basis-[min-content]',
        'transition-colors duration-fast',
        FOCUS_RING,
        isActive ? 'text-accent' : 'text-muted',
    );

/**
 * Two lines rather than an ellipsis: a Georgian word cut short is a different word. Breaks fall between words, never
 * inside one that fits a line; a label that needs more than that wants a `shortLabel`.
 */
function TabLabel({ children }: Readonly<{ children: string }>): React.JSX.Element {
    return (
        <span
            title={children}
            className={cn('line-clamp-2 max-w-full text-center leading-tight max-[23.4rem]:hyphens-manual', LONG_WORDS)}
        >
            {children}
        </span>
    );
}

function TabIcon({ item }: Readonly<{ item: ShellNavItem }>): React.JSX.Element {
    return (
        <span className="relative">
            {item.icon}
            {item.badge !== undefined && <NavBadge className="absolute -right-3 -top-1.5">{item.badge}</NavBadge>}
        </span>
    );
}

function MoreIcon(): React.JSX.Element {
    return (
        <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden>
            <circle cx="4.5" cy="10" r="1.5" />
            <circle cx="10" cy="10" r="1.5" />
            <circle cx="15.5" cy="10" r="1.5" />
        </svg>
    );
}

/** The tabs along the bottom of a phone, with More holding whatever does not fit. */
function PhoneTabs({ items }: Readonly<{ items: ShellNavItem[] }>): React.JSX.Element {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const root = useRef<HTMLElement>(null);
    const sheet = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const hasMore = items.length > MAX_PHONE_TABS;
    const tabs = hasMore ? items.slice(0, MAX_PHONE_TABS - 1) : items;
    const rest = hasMore ? items.slice(MAX_PHONE_TABS - 1) : [];
    const active = findActiveItem([{ items }], pathname);
    // More reads as where you are when the page you are on is one of the places it holds.
    const isInMore = active !== null && rest.some((item) => item.to === active.item.to);
    // A sheet over the page, so a dialog: focus goes into it however it was opened and Tab stays there until it closes.
    // Scoped to the page it was opened on, so a page opened from it closes it without an effect.
    const more = useMoreMenu({ root, list: sheet, trigger, kind: 'dialog', scope: pathname });
    const isMoreOpen = more.isOpen;

    useCloseOnWideScreen(isMoreOpen, more.close);

    return (
        <nav
            ref={root}
            aria-label={t('shell.section.workspace')}
            onBlur={more.onRootBlur}
            className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface lg:hidden"
        >
            {isMoreOpen && (
                <div
                    ref={sheet}
                    id={more.listId}
                    role="dialog"
                    aria-modal="true"
                    aria-label={t('shell.more')}
                    onKeyDown={more.onListKeyDown}
                    className="absolute inset-x-3 bottom-full mb-2 overflow-hidden rounded-card border border-line bg-surface shadow-lg"
                >
                    <ul className="py-1">
                        {rest.map((item) => (
                            <li key={item.to}>
                                <NavLink
                                    to={item.to}
                                    end={item.end}
                                    onClick={more.close}
                                    className={({ isActive }) =>
                                        cn(
                                            'flex min-h-12 items-center gap-3 px-4 text-label font-medium',
                                            FOCUS_RING_INSET,
                                            isActive ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-raised',
                                        )
                                    }
                                >
                                    {item.icon}
                                    <span className="min-w-0 flex-1">{item.label}</span>
                                    {item.badge !== undefined && <NavBadge>{item.badge}</NavBadge>}
                                </NavLink>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <div className="flex">
                {tabs.map((item) => (
                    <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => tabClass(isActive)}>
                        <TabIcon item={item} />
                        <TabLabel>{item.shortLabel ?? item.label}</TabLabel>
                    </NavLink>
                ))}
                {hasMore && (
                    <button
                        ref={trigger}
                        type="button"
                        aria-expanded={isMoreOpen}
                        aria-controls={isMoreOpen ? more.listId : undefined}
                        aria-haspopup="dialog"
                        onClick={more.onTriggerClick}
                        onKeyDown={more.onTriggerKeyDown}
                        className={tabClass(isMoreOpen || isInMore)}
                    >
                        <span className="relative">
                            <MoreIcon />
                            {rest.some((item) => item.badge !== undefined) && (
                                <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-accent" />
                            )}
                        </span>
                        <TabLabel>{t('shell.more')}</TabLabel>
                    </button>
                )}
            </div>
        </nav>
    );
}
