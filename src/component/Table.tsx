import {
    Children,
    createContext,
    isValidElement,
    useContext,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type KeyboardEvent,
    type ReactNode,
    type ThHTMLAttributes,
    type TdHTMLAttributes,
} from 'react';

import { cn } from '../common/index.js';
import { LocaleContext } from '../i18n/locale.context.js';

import { FOCUS_RING } from './Button.js';
import { headerLabelOf, labelCell, TOGGLE_ATTRIBUTE } from './table-cells.js';
import { chooseTableLayout, cssLength, type TableLayout } from './table-layout.js';

interface TableProps {
    children: ReactNode;
    /** An accessible description of what the table lists. */
    caption?: string;
    /**
     * Below this width of its own container the table is always cards, even where it would fit: a CSS length in `rem` or
     * `px`, or a number of pixels. Absent, cards take over only when even the table without its low-priority columns does
     * not fit.
     */
    stackBelow?: number | `${number}rem` | `${number}px`;
    className?: string;
}

interface TableState {
    layout: TableLayout;
    /** The columns whose header says `priority="low"`, by index. */
    lowColumns: readonly number[];
    columnCount: number;
    /** Each column's name as its header shows it, for the details under a row. */
    headerLabels: readonly string[];
    labels: { showDetails: string; hideDetails: string; details: string };
}

const TableContext = createContext<TableState | null>(null);
const SectionContext = createContext<'head' | 'body' | null>(null);

const sameList = <T,>(a: readonly T[], b: readonly T[]): boolean =>
    a.length === b.length && a.every((value, index) => b[index] === value);

/**
 * The data table every panel was hand-rolling, and the single largest reason they looked unlike each other.
 *
 * Deliberately **compositional** rather than a column-config component: drop-in replacements for the
 * `<table>`/`<tr>`/`<td>` markup already in the panels, so a page adopts them one table at a time.
 *
 * **It never scrolls sideways.** It is a table only while it fits its container, with text wrapping between words; past
 * that it changes shape (`table-layout.ts` decides, from widths measured on the page):
 *
 * 1. the columns whose header says `priority="low"` hide, and each row gets a toggle that opens a line under it with
 *    their values;
 * 2. when even that does not fit, each row is a card: the `isPrimary` cell is its title and every other value a
 *    "Column name: value" line, the name read from the header, so an existing table needs no change.
 *
 * Every element carries its table role explicitly, because a browser drops a table's semantics once its parts are no
 * longer displayed as one, and a card's column names are hidden from screen readers, which hear the header instead.
 */
export function Table({ children, caption, stackBelow, className }: Readonly<TableProps>): React.JSX.Element {
    const wrapper = useRef<HTMLDivElement>(null);
    const table = useRef<HTMLTableElement>(null);
    const locale = useContext(LocaleContext);
    const [layout, setLayout] = useState<TableLayout>('table');
    const [columns, setColumns] = useState<{ low: number[]; count: number; labels: string[] }>({
        low: [],
        count: 0,
        labels: [],
    });

    // After every render, and whenever the container or the table changes size (a late font, a row added, a window
    // resized): read the columns from the header, label every cell, and choose the shape. All of it happens before the
    // browser paints, so the table is never seen overflowing.
    useLayoutEffect(() => {
        const box = wrapper.current;
        const element = table.current;
        if (box === null || element === null) return undefined;

        const relayout = (): void => {
            const headers = Array.from(element.tHead?.rows[0]?.cells ?? []).filter(
                (cell) => !cell.hasAttribute(TOGGLE_ATTRIBUTE),
            );
            const low = headers.flatMap((cell, index) => (cell.dataset.priority === 'low' ? [index] : []));
            const labels = headers.map(headerLabelOf);

            for (const body of Array.from(element.tBodies)) {
                for (const row of Array.from(body.rows)) {
                    for (const cell of Array.from(row.cells)) labelCell(cell);
                }
            }

            const minimumOf = (shape: TableLayout): number => {
                box.dataset.tableLayout = shape;
                return element.getBoundingClientRect().width;
            };
            // The shape on screen now, which React wrote and the measurements below borrow.
            const current = (box.dataset.tableLayout ?? 'table') as TableLayout;
            const previousWidth = element.style.width;

            // A table is never narrower than its content allows, so at one pixel wide it is exactly as wide as it must be.
            element.style.width = '1px';
            const full = minimumOf('table');
            const compact = low.length > 0 ? minimumOf('compact') : null;
            element.style.width = previousWidth;
            box.dataset.tableLayout = current;

            const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
            const next = chooseTableLayout({
                available: box.clientWidth,
                full,
                compact,
                stackBelow: stackBelow === undefined ? null : cssLength(stackBelow, rootFontSize),
                current,
            });

            setLayout(next);
            setColumns((current) =>
                sameList(current.low, low) && current.count === headers.length && sameList(current.labels, labels)
                    ? current
                    : { low, count: headers.length, labels },
            );
        };

        relayout();

        // Absent only outside a browser, where nothing is laid out to overflow.
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(relayout);
        observer?.observe(box);
        observer?.observe(element);

        return (): void => {
            observer?.disconnect();
        };
    });

    const state: TableState = {
        layout,
        lowColumns: columns.low,
        columnCount: columns.count,
        headerLabels: columns.labels,
        labels: {
            showDetails: locale?.t('shell.table.show-details') ?? 'Show details',
            hideDetails: locale?.t('shell.table.hide-details') ?? 'Hide details',
            details: locale?.t('shell.table.details') ?? 'Details',
        },
    };

    return (
        <TableContext.Provider value={state}>
            <div ref={wrapper} data-table-layout={layout} className="iveri-table min-w-0 [overflow-x:clip]">
                <table
                    ref={table}
                    role="table"
                    className={cn('w-full border-collapse text-left text-small', className)}
                >
                    {caption !== undefined && <caption className="sr-only">{caption}</caption>}
                    {children}
                </table>
            </div>
        </TableContext.Provider>
    );
}

/**
 * The header row.
 *
 * Sticky by default, because a table long enough to scroll is a table whose column names are
 * needed while scrolling — and `bg-sunken` is what stops rows showing through it.
 */
export function TableHead({
    children,
    isSticky = true,
}: Readonly<{ children: ReactNode; isSticky?: boolean }>): React.JSX.Element {
    return (
        <SectionContext.Provider value="head">
            <thead
                role="rowgroup"
                className={cn(
                    'bg-sunken text-caption font-semibold uppercase tracking-wider text-muted',
                    isSticky && 'sticky top-0 z-10',
                )}
            >
                {children}
            </thead>
        </SectionContext.Provider>
    );
}

export function TableBody({ children }: Readonly<{ children: ReactNode }>): React.JSX.Element {
    return (
        <SectionContext.Provider value="body">
            <tbody role="rowgroup" className="divide-y divide-line">
                {children}
            </tbody>
        </SectionContext.Provider>
    );
}

interface TableRowProps {
    children: ReactNode;
    /** Marks the row the page is showing detail for. */
    isSelected?: boolean;
    /**
     * Pressing the row anywhere. The keyboard reaches it too: the row takes focus and Enter or Space presses it, unless
     * its `isPrimary` cell holds a link or a button, which is then the one stop for the same place. That is the better
     * form, because a screen reader says where it leads: a link for a page, a button for a window.
     */
    onClick?: () => void;
    className?: string;
}

function DetailsIcon({ isOpen }: Readonly<{ isOpen: boolean }>): React.JSX.Element {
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

/** What a cell shows, for repeating a hidden one under its row. */
function contentOf(child: ReactNode): ReactNode {
    if (!isValidElement<{ children?: ReactNode }>(child)) return null;

    return child.props.children ?? null;
}

export function TableRow({
    children,
    isSelected = false,
    onClick,
    className,
}: Readonly<TableRowProps>): React.JSX.Element {
    const table = useContext(TableContext);
    const section = useContext(SectionContext);
    const [isOpen, setIsOpen] = useState(false);
    const detailsId = useId();
    const isInteractive = onClick !== undefined;
    const element = useRef<HTMLTableRowElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);

    // Read from the page, like the table's own labels: a cell may draw its link in a component of its own.
    useLayoutEffect(() => {
        if (element.current === null) return;

        const hasOwnStop = element.current.querySelector('[data-primary] :is(a[href], button)') !== null;
        if (isInteractive && !hasOwnStop) element.current.tabIndex = 0;
        else element.current.removeAttribute('tabindex');

        // Every row's toggle has the same name, so it is described by the row it belongs to.
        const primary = element.current.querySelector('[data-primary]');
        if (toggle.current === null || primary === null) return;
        if (primary.id === '') primary.id = `${detailsId}-of`;
        toggle.current.setAttribute('aria-describedby', primary.id);
    });
    const hasToggle = table !== null && table.lowColumns.length > 0 && section !== null;
    const isCompact = table?.layout === 'compact';
    const showsDetails = hasToggle && isCompact && isOpen && section === 'body';

    const row = (
        <tr
            ref={element}
            role="row"
            onClick={onClick}
            onKeyDown={
                isInteractive
                    ? (event: KeyboardEvent<HTMLTableRowElement>): void => {
                          // A key pressed on a button inside the row is that button's.
                          if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' '))
                              return;

                          event.preventDefault();
                          onClick();
                      }
                    : undefined
            }
            aria-selected={isSelected || undefined}
            className={cn(
                'transition-colors duration-fast',
                // The wash is a mixed tint rather than the navy at low alpha, which goes grey
                // and leaves a selected row looking merely hovered.
                isSelected ? 'bg-accent-soft' : 'bg-surface',
                // An outline, not `FOCUS_RING`: a table row draws no shadow.
                isInteractive &&
                    'cursor-pointer hover:bg-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                showsDetails && 'border-b-0',
                className,
            )}
        >
            {children}
            {hasToggle && section === 'head' && (
                <th
                    scope="col"
                    role="columnheader"
                    {...{ [TOGGLE_ATTRIBUTE]: '' }}
                    className="w-0 border-b border-line px-2 py-2.5"
                >
                    <span className="sr-only">{table.labels.details}</span>
                </th>
            )}
            {hasToggle && section === 'body' && (
                <td role="cell" {...{ [TOGGLE_ATTRIBUTE]: '' }} className="w-0 px-2 py-2 text-right align-middle">
                    <button
                        ref={toggle}
                        type="button"
                        aria-expanded={showsDetails}
                        aria-controls={showsDetails ? detailsId : undefined}
                        aria-label={showsDetails ? table.labels.hideDetails : table.labels.showDetails}
                        title={showsDetails ? table.labels.hideDetails : table.labels.showDetails}
                        tabIndex={isCompact ? 0 : -1}
                        onClick={(event) => {
                            // A row that opens a page on a click must not do so when only its details were asked for.
                            event.stopPropagation();
                            setIsOpen((open) => !open);
                        }}
                        className={cn(
                            'inline-flex h-8 w-8 items-center justify-center rounded-control text-muted',
                            'transition-colors duration-fast hover:bg-raised hover:text-ink',
                            FOCUS_RING,
                        )}
                    >
                        <DetailsIcon isOpen={showsDetails} />
                    </button>
                </td>
            )}
        </tr>
    );

    if (!showsDetails) return row;

    const cells = Children.toArray(children);

    return (
        <>
            {row}
            <tr role="row" id={detailsId} data-table-details="" className={isSelected ? 'bg-accent-soft' : 'bg-sunken'}>
                <td role="cell" colSpan={table.columnCount - table.lowColumns.length + 1} className="px-4 pb-3 pt-1">
                    {/* Takes the width it is given and asks for none, so opening it can never widen the table. */}
                    <dl className="grid gap-x-6 gap-y-2 text-small [contain:inline-size] sm:grid-cols-2">
                        {table.lowColumns.map((index) => (
                            <div key={index} className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                                <dt className="text-caption font-semibold uppercase tracking-wider text-muted">
                                    {table.headerLabels[index]}
                                </dt>
                                <dd className="min-w-0 text-ink [overflow-wrap:anywhere]">{contentOf(cells[index])}</dd>
                            </div>
                        ))}
                    </dl>
                </td>
            </tr>
        </>
    );
}

type HeaderCellProps = Omit<ThHTMLAttributes<HTMLTableCellElement>, 'className'> & {
    children?: ReactNode;
    /** Right-aligns the column, so figures line up under their own heading. */
    isNumeric?: boolean;
    /**
     * `low` for a column that may hide when the table does not fit; each row then offers its values in a line under it.
     * Its cells must be `TableCell`s placed directly in the row, which is where their values are read from.
     */
    priority?: 'low';
    className?: string;
};

export function TableHeaderCell({
    children,
    isNumeric = false,
    priority,
    className,
    ...rest
}: Readonly<HeaderCellProps>): React.JSX.Element {
    return (
        <th
            scope="col"
            role="columnheader"
            data-priority={priority}
            className={cn(
                // Wraps between words only: a column name cut inside a word reads as a different word.
                'border-b border-line px-4 py-2.5 font-semibold [overflow-wrap:normal]',
                isNumeric && 'text-right',
                className,
            )}
            {...rest}
        >
            {children}
        </th>
    );
}

type CellProps = Omit<TdHTMLAttributes<HTMLTableCellElement>, 'className'> & {
    children?: ReactNode;
    isNumeric?: boolean;
    /** The column that names the row — carries the weight so a row scans left to right, and titles it as a card. */
    isPrimary?: boolean;
    className?: string;
};

export function TableCell({
    children,
    isNumeric = false,
    isPrimary = false,
    className,
    ...rest
}: Readonly<CellProps>): React.JSX.Element {
    const cell = useRef<HTMLTableCellElement>(null);

    // A row can draw again without its table doing so; its cells then name their column themselves.
    useLayoutEffect(() => {
        if (cell.current !== null) labelCell(cell.current);
    });

    return (
        <td
            ref={cell}
            role="cell"
            data-primary={isPrimary ? '' : undefined}
            className={cn(
                'px-4 py-3 align-middle [overflow-wrap:break-word]',
                isPrimary ? 'font-medium text-ink' : 'text-muted',
                isNumeric && 'whitespace-nowrap text-right tabular',
                className,
            )}
            {...rest}
        >
            {children}
        </td>
    );
}
