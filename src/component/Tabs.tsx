import { useContext, useRef, type KeyboardEvent } from 'react';

import { cn } from '../common/index.js';
import { LocaleContext } from '../i18n/locale.context.js';

import { FOCUS_RING, FOCUS_RING_INSET } from './Button.js';
import { MoreMenu } from './MoreMenu.js';
import { usePriorityRow } from './use-priority-row.js';

interface Tab<TValue extends string> {
    value: TValue;
    label: string;
    /** A count beside the label, for a tab that says how much is behind it. */
    count?: number;
}

interface TabsProps<TValue extends string> {
    /** Names the group for a screen reader; the row has no visible heading. */
    label: string;
    tabs: Tab<TValue>[];
    value: TValue;
    onChange: (value: TValue) => void;
    /**
     * What the button holding the tabs that do not fit says. Defaults to `web-shell`'s `shell.more` under a
     * `LocaleProvider`, and to "More" outside one.
     */
    moreLabel?: string;
    className?: string;
}

const tabClass = (isSelected: boolean): string =>
    cn(
        '-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 text-label font-medium',
        'transition-colors duration-fast ease-standard',
        FOCUS_RING,
        isSelected
            ? 'border-accent text-ink'
            : 'border-transparent text-muted hover:border-line-strong hover:text-ink-soft',
    );

const moreClass = cn(
    '-mb-px inline-flex min-h-11 items-center gap-1 whitespace-nowrap border-b-2 border-transparent text-label font-medium',
    'text-muted transition-colors duration-fast ease-standard hover:border-line-strong hover:text-ink-soft',
    'aria-expanded:text-ink',
    FOCUS_RING,
);

function TabCount({ count, isSelected }: Readonly<{ count: number; isSelected: boolean }>): React.JSX.Element {
    return (
        <span
            className={cn(
                'tabular rounded-full px-1.5 text-2xs',
                isSelected ? 'bg-accent-soft text-accent' : 'bg-raised text-muted',
            )}
        >
            {count}
        </span>
    );
}

/**
 * Sections of one page, on an underline.
 *
 * `SegmentedControl` narrows what a list shows; this moves between different content, and the two looking alike would
 * blur that. The tabs never wrap (a second line of tabs reads as a second set) and never scroll: those that fit stay in
 * the row in their order, and the rest go under More at its end. The selected tab is always in the row, in place of the
 * last one that fits. The arrow keys, Home and End move between the tabs in the row and More; Enter or Space opens one.
 */
export function Tabs<TValue extends string>({
    label,
    tabs,
    value,
    onChange,
    moreLabel,
    className,
}: Readonly<TabsProps<TValue>>): React.JSX.Element {
    const locale = useContext(LocaleContext);
    const more = moreLabel ?? locale?.t('shell.more') ?? 'More';
    const activeIndex = tabs.findIndex((tab) => tab.value === value);
    const { rowRef, measureRef, layout } = usePriorityRow({
        count: tabs.length,
        activeIndex,
        signature: tabs.map((tab) => `${tab.label}|${String(tab.count ?? '')}`).join('\n') + more,
    });
    const tablist = useRef<HTMLDivElement>(null);
    const moreButton = useRef<HTMLButtonElement>(null);
    const visible = layout.visible.flatMap((index) => tabs[index] ?? []);
    const hidden = layout.hidden.flatMap((index) => tabs[index] ?? []);

    /** The tabs in the row and More, in the order the arrow keys move through them. */
    const stops = (): HTMLElement[] => [
        ...Array.from(tablist.current?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []),
        ...(moreButton.current === null ? [] : [moreButton.current]),
    ];

    const onArrow = (event: KeyboardEvent<HTMLElement>): void => {
        const all = stops();
        const current = all.indexOf(event.currentTarget);
        let next: number | null = null;

        if (event.key === 'ArrowRight') next = current + 1;
        else if (event.key === 'ArrowLeft') next = current - 1;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = all.length - 1;
        if (next === null) return;

        event.preventDefault();
        all[(next + all.length) % all.length]?.focus();
    };

    return (
        <div ref={rowRef} className={cn('relative flex min-w-0 items-end gap-6 border-b border-line', className)}>
            <div
                ref={tablist}
                role="tablist"
                aria-label={label}
                aria-orientation="horizontal"
                className="flex min-w-0 gap-6"
            >
                {visible.map((tab) => {
                    const isSelected = tab.value === value;

                    return (
                        <button
                            key={tab.value}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            // One stop for the whole row: Tab reaches the selected tab, and the arrows the others.
                            tabIndex={isSelected || activeIndex < 0 ? 0 : -1}
                            onClick={() => {
                                onChange(tab.value);
                            }}
                            onKeyDown={onArrow}
                            className={tabClass(isSelected)}
                        >
                            {tab.label}
                            {tab.count !== undefined && <TabCount count={tab.count} isSelected={isSelected} />}
                        </button>
                    );
                })}
            </div>
            {hidden.length > 0 && (
                <MoreMenu
                    label={more}
                    role="menu"
                    triggerClassName={moreClass}
                    triggerRef={moreButton}
                    onTriggerKeyDown={(event) => {
                        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') onArrow(event);
                    }}
                >
                    {(close) =>
                        hidden.map((tab) => (
                            <li key={tab.value} role="none">
                                <button
                                    type="button"
                                    role="menuitem"
                                    tabIndex={-1}
                                    onClick={() => {
                                        close();
                                        onChange(tab.value);
                                        // The chosen tab takes a place in the row; focus follows it there.
                                        requestAnimationFrame(() => {
                                            tablist.current
                                                ?.querySelector<HTMLElement>('[aria-selected="true"]')
                                                ?.focus();
                                        });
                                    }}
                                    className={cn(
                                        'flex min-h-11 w-full items-center gap-3 px-4 text-left text-label font-medium text-ink hover:bg-raised',
                                        FOCUS_RING_INSET,
                                    )}
                                >
                                    <span className="min-w-0 flex-1">{tab.label}</span>
                                    {tab.count !== undefined && <TabCount count={tab.count} isSelected={false} />}
                                </button>
                            </li>
                        ))
                    }
                </MoreMenu>
            )}
            <div
                ref={measureRef}
                aria-hidden
                inert
                className="pointer-events-none invisible absolute left-0 top-0 flex h-0 w-max gap-6 overflow-hidden"
            >
                {tabs.map((tab) => (
                    <span key={tab.value} className={tabClass(tab.value === value)}>
                        {tab.label}
                        {tab.count !== undefined && <TabCount count={tab.count} isSelected={tab.value === value} />}
                    </span>
                ))}
                <span className={moreClass}>
                    {more}
                    <span className="inline-flex h-4 w-4" />
                </span>
            </div>
        </div>
    );
}
