import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';

import { cn } from '../common/index.js';
import { FOCUS_RING } from '../component/Button.js';
import { LONG_WORDS } from '../component/long-words.js';
import { useMoreMenu } from '../component/use-more-menu.js';
import { useTranslation } from '../i18n/use-translation.js';
import { useTitlePlace } from '../page-title/use-title-place.js';

import { CommandPalette } from './CommandPalette.js';
import { ChevronIcon, CollapseIcon, MenuIcon, SearchIcon } from './shell-icons.js';
import {
    findActiveItem,
    type ShellCommand,
    type ShellNavItem,
    type ShellNavSection,
    type ShellUser,
} from './shell-navigation.js';
import { MainContent, SkipLink } from './SkipLink.js';
import { useCloseOnWideScreen, useIsWideScreen } from './use-close-on-wide-screen.js';
import { useFolding } from './use-folding.js';
import { UserMenu, type UserMenuLink } from './UserMenu.js';

const COLLAPSED_KEY = 'iveri.shell.collapsed';

/**
 * Whether a label set only between words is as wide as its box: false while its longest word does not fit. Read again
 * whenever the box changes size; outside a browser nothing is laid out, and everything fits.
 */
function useFitsWholeWords(label: string): [React.RefObject<HTMLSpanElement | null>, boolean] {
    const element = useRef<HTMLSpanElement | null>(null);
    const [fits, setFits] = useState(true);

    useLayoutEffect(() => {
        const current = element.current;

        if (current === null) return undefined;

        const check = (): void => {
            setFits(current.scrollWidth <= current.clientWidth + 1);
        };
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);

        observer?.observe(current);
        check();

        return (): void => {
            observer?.disconnect();
        };
    }, [label]);

    return [element, fits];
}

/** Set between words only, never inside one; `invisible` keeps its box so it can be measured again. */
const WHOLE_WORDS = 'min-w-0 leading-tight [overflow-wrap:normal]';

/**
 * The page's name in the top bar. It takes two lines between words and **never breaks inside a word**: at 375 wide the
 * bar beside a panel's own controls leaves about a hundred pixels, and "შეტყობინებები" split across two lines reads as
 * two words. A label whose longest word does not fit is hidden instead until the bar widens; the page's own heading,
 * just below, names it.
 */
function PageTitle({ label }: Readonly<{ label: string }>): React.JSX.Element {
    const [element, fits] = useFitsWholeWords(label);

    return (
        <span
            ref={element}
            title={label}
            aria-hidden={fits ? undefined : true}
            className={cn('line-clamp-2 font-semibold text-ink', WHOLE_WORDS, !fits && 'invisible')}
        >
            {label}
        </span>
    );
}

/**
 * The section above the page, from `sm` up. It gives way first: it shrinks before the page's name does
 * (`shrink-[100]`), and once its longest word no longer fits it is hidden with its chevron, leaving the room to the name.
 */
function SectionLabel({ label }: Readonly<{ label: string }>): React.JSX.Element {
    const [element, fits] = useFitsWholeWords(label);

    return (
        <>
            <span
                ref={element}
                title={label}
                aria-hidden={fits ? undefined : true}
                className={cn('hidden shrink-[100] text-muted sm:line-clamp-2', WHOLE_WORDS, !fits && 'invisible')}
            >
                {label}
            </span>
            <ChevronIcon className={cn('hidden h-3.5 w-3.5 shrink-0 text-faint', fits && 'sm:block')} />
        </>
    );
}

interface AdminShellProps {
    productName: string;
    sections: ShellNavSection[];
    /** Actions the search box can jump to that are not destinations — "New appointment". */
    commands?: ShellCommand[];
    user: ShellUser;
    userLinks?: UserMenuLink[];
    onSignOut: () => void;
    /** Anything a panel keeps in its top bar, before the search box. */
    headerActions?: ReactNode;
    /** Where the mark links to. */
    homePath?: string;
    children: ReactNode;
}

function readCollapsed(): boolean {
    try {
        return window.localStorage.getItem(COLLAPSED_KEY) === 'true';
    } catch {
        return false;
    }
}

function writeCollapsed(isCollapsed: boolean): void {
    try {
        window.localStorage.setItem(COLLAPSED_KEY, String(isCollapsed));
    } catch {
        // A private window can refuse storage; the sidebar then simply opens wide next time.
    }
}

const isMac = (): boolean => /mac|iphone|ipad/iu.test(navigator.platform);

/**
 * The frame of every admin panel: navy navigation down the side, the page's place and a search box
 * across the top.
 *
 * It lives here because all five panels had hand-built their own, and they had drifted. The labels
 * read the `web-shell` namespace directly, so a panel using this pulls that namespace, as each
 * already does. Navy is what gives the panels a recognisable frame while the working surface stays
 * white, which is why this is the one place the hero colour reaches into an admin screen.
 *
 * The search box lists the panel's own destinations and commands, and needs no server.
 */
export function AdminShell({
    productName,
    sections,
    commands = [],
    user,
    userLinks,
    onSignOut,
    headerActions,
    homePath = '/',
    children,
}: Readonly<AdminShellProps>): React.JSX.Element {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const [isCollapsed, setIsCollapsed] = useState(readCollapsed);
    const [isFolding, startFolding] = useFolding();
    const [isSearching, setIsSearching] = useState(false);
    const shell = useRef<HTMLDivElement>(null);
    const sidebar = useRef<HTMLDivElement>(null);
    const menuButton = useRef<HTMLButtonElement>(null);
    const active = findActiveItem(sections, pathname);
    // On a phone the sidebar is a drawer over the page, so a dialog: focus goes into it however it was opened, Tab and
    // Shift+Tab go round inside it, and Escape closes it from anywhere, giving focus back to the menu button. A dialog
    // opened over it (the command palette) takes its own Escape first. Scoped to the page it was opened on.
    const drawer = useMoreMenu({ root: shell, list: sidebar, trigger: menuButton, kind: 'dialog', scope: pathname });
    const isDrawerOpen = drawer.isOpen;
    const isWide = useIsWideScreen();
    // Closed on a phone, the drawer sits off screen: out of the tab order and out of what a screen reader reads, or Tab
    // walks a dozen invisible links before it reaches the menu button.
    const isDrawerHidden = !isWide && !isDrawerOpen;
    const isDrawerDialog = !isWide && isDrawerOpen;

    useTitlePlace(active?.item.label);
    useCloseOnWideScreen(isDrawerOpen, drawer.close);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent): void => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setIsSearching((current) => !current);
            }
        };

        window.addEventListener('keydown', onKeyDown);

        return (): void => {
            window.removeEventListener('keydown', onKeyDown);
        };
    }, []);

    function toggleCollapsed(): void {
        startFolding();
        setIsCollapsed((current) => {
            writeCollapsed(!current);

            return !current;
        });
    }

    return (
        <div ref={shell} className="iveri-shell min-h-full bg-canvas text-ink">
            <SkipLink />
            {isDrawerOpen && (
                <button
                    type="button"
                    aria-label={t('shell.close')}
                    tabIndex={-1}
                    onClick={() => {
                        drawer.close();
                        menuButton.current?.focus();
                    }}
                    className="fixed inset-0 z-30 animate-fade-in bg-ink/40 lg:hidden"
                />
            )}
            <div
                ref={sidebar}
                id={drawer.listId}
                inert={isDrawerHidden}
                aria-hidden={isDrawerHidden ? true : undefined}
                role={isDrawerDialog ? 'dialog' : 'complementary'}
                aria-modal={isDrawerDialog ? true : undefined}
                aria-label={t('shell.menu')}
                onKeyDown={isDrawerDialog ? drawer.onListKeyDown : undefined}
                className={cn(
                    'fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-hero text-hero-ink',
                    isFolding && 'transition-[width] duration-normal ease-standard',
                    isDrawerOpen ? 'translate-x-0' : 'max-lg:invisible -translate-x-full lg:translate-x-0',
                    isCollapsed ? 'lg:w-[4.5rem]' : 'lg:w-64',
                )}
            >
                <Link
                    to={homePath}
                    className={cn(
                        'flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-4',
                        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold',
                        isCollapsed && 'lg:justify-center lg:px-0',
                    )}
                >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-white">
                        <img src="/iveri-logo-transparent.png" alt="Iveri" className="h-7 w-7" width="28" height="28" />
                    </span>
                    <span className={cn('min-w-0', isCollapsed && 'lg:hidden')}>
                        <span className="block text-2xs font-medium uppercase tracking-wider text-white/55">Iveri</span>
                        <span
                            title={productName}
                            className={cn('line-clamp-2 font-display text-body font-semibold leading-5', LONG_WORDS)}
                        >
                            {productName}
                        </span>
                    </span>
                </Link>
                <nav
                    aria-label={t('shell.section.workspace')}
                    className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-4"
                >
                    {sections.map((section, index) => (
                        <div key={section.label ?? index} className="flex flex-col gap-0.5">
                            {section.label !== undefined && (
                                <span
                                    className={cn(
                                        'px-3 pb-1.5 text-2xs font-semibold uppercase tracking-wider text-white/55',
                                        LONG_WORDS,
                                        isCollapsed && 'lg:hidden',
                                    )}
                                >
                                    {section.label}
                                </span>
                            )}
                            {section.items.map((item) => (
                                <ShellLink
                                    key={item.to}
                                    item={item}
                                    isCollapsed={isCollapsed}
                                    onNavigate={drawer.close}
                                />
                            ))}
                        </div>
                    ))}
                </nav>
                <button
                    type="button"
                    onClick={toggleCollapsed}
                    aria-pressed={isCollapsed}
                    aria-label={t('shell.collapse')}
                    className={cn(
                        'hidden h-12 shrink-0 items-center gap-3 border-t border-white/10 px-6 text-small text-white/60',
                        'transition-colors duration-fast hover:text-white lg:flex',
                        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold',
                        isCollapsed && 'lg:justify-center lg:px-0',
                    )}
                >
                    <CollapseIcon isCollapsed={isCollapsed} />
                    {!isCollapsed && t('shell.collapse')}
                </button>
            </div>
            <div
                className={cn(
                    'flex min-h-screen min-w-0 flex-col',
                    isFolding && 'transition-[padding] duration-normal ease-standard',
                    isCollapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-64',
                )}
            >
                <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur lg:px-8">
                    <button
                        ref={menuButton}
                        type="button"
                        aria-label={t('shell.menu')}
                        aria-expanded={isDrawerOpen}
                        aria-haspopup="dialog"
                        aria-controls={drawer.listId}
                        onClick={drawer.onTriggerClick}
                        className={cn(
                            '-ml-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-muted lg:hidden',
                            'transition-colors duration-fast hover:bg-raised hover:text-ink',
                            FOCUS_RING,
                        )}
                    >
                        <MenuIcon />
                    </button>
                    <div className="flex min-w-0 items-center gap-1.5 text-label">
                        {active?.section.label !== undefined && <SectionLabel label={active.section.label} />}
                        {active !== null && <PageTitle label={active.item.label} />}
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                        {headerActions}
                        <button
                            type="button"
                            onClick={() => {
                                setIsSearching(true);
                            }}
                            aria-haspopup="dialog"
                            aria-keyshortcuts={isMac() ? 'Meta+K' : 'Control+K'}
                            className={cn(
                                'flex h-10 items-center gap-2 rounded-control border border-line bg-canvas px-3 text-small text-muted md:w-60',
                                'transition-colors duration-fast hover:border-line-strong hover:text-ink',
                                FOCUS_RING,
                            )}
                        >
                            <SearchIcon />
                            <span className="sr-only flex-1 text-left md:not-sr-only">{t('shell.search')}</span>
                            <kbd
                                aria-hidden="true"
                                className="hidden rounded-xs border border-line bg-surface px-1.5 text-2xs text-faint md:block"
                            >
                                {isMac() ? '⌘K' : 'Ctrl K'}
                            </kbd>
                        </button>
                        <UserMenu user={user} links={userLinks} onSignOut={onSignOut} />
                    </div>
                </header>
                <MainContent className="min-w-0 flex-1">{children}</MainContent>
            </div>
            {isSearching && (
                <CommandPalette
                    sections={sections}
                    commands={commands}
                    onClose={() => {
                        setIsSearching(false);
                    }}
                />
            )}
        </div>
    );
}

function ShellLink({
    item,
    isCollapsed,
    onNavigate,
}: Readonly<{ item: ShellNavItem; isCollapsed: boolean; onNavigate: () => void }>): React.JSX.Element {
    return (
        <NavLink
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            title={isCollapsed ? item.label : undefined}
            className={({ isActive }) =>
                cn(
                    'relative flex min-h-10 items-center gap-3 rounded-control px-3 text-label',
                    'transition-colors duration-fast ease-standard',
                    'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold',
                    isCollapsed && 'lg:justify-center lg:px-0',
                    isActive
                        ? 'bg-white/12 font-semibold text-white before:absolute before:inset-y-2 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-gold'
                        : 'text-white/70 hover:bg-white/8 hover:text-white',
                )
            }
        >
            <span className="shrink-0">{item.icon}</span>
            <span className={cn('min-w-0 flex-1 py-2 leading-snug', LONG_WORDS, isCollapsed && 'lg:hidden')}>
                {item.label}
            </span>
            {item.badge !== undefined && (
                <span
                    className={cn(
                        'tabular shrink-0 rounded-full bg-gold px-1.5 text-2xs font-semibold text-hero',
                        isCollapsed && 'lg:hidden',
                    )}
                >
                    {item.badge}
                </span>
            )}
        </NavLink>
    );
}
