/** Marks the cells of the column `Table` adds for its "Show details" toggle, which are not a column of the page's. */
export const TOGGLE_ATTRIBUTE = 'data-table-toggle';

function isScreenReaderOnly(element: Element | null, boundary: Element): boolean {
    for (let current = element; current !== null && current !== boundary; current = current.parentElement) {
        if (current.classList.contains('sr-only')) return true;
    }

    return false;
}

/**
 * A column's name as its header shows it. Text only a screen reader hears (`sr-only`, the usual name of an actions
 * column) is left out: a card says what the page says, and a column with nothing visible over it gets no name there.
 */
export function headerLabelOf(header: HTMLTableCellElement): string {
    const walker = header.ownerDocument.createTreeWalker(header, NodeFilter.SHOW_TEXT);
    let text = '';

    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if (!isScreenReaderOnly(node.parentElement, header)) text += node.textContent ?? '';
    }

    return text.replace(/\s+/gu, ' ').trim();
}

/**
 * Names a body cell's column on the cell itself (`data-label`) and marks a low-priority column's cells
 * (`data-priority`), from the header above it. The card shape draws the name before the value, and the compact shape
 * hides the marked cells. Written straight to the element, which React does not manage these attributes of.
 */
export function labelCell(cell: HTMLTableCellElement): void {
    if (cell.hasAttribute(TOGGLE_ATTRIBUTE) || cell.tagName !== 'TD') return;

    const header = cell.closest('table')?.tHead?.rows[0]?.cells[cell.cellIndex];
    const label = header === undefined || header.hasAttribute(TOGGLE_ATTRIBUTE) ? '' : headerLabelOf(header);
    const priority = header?.dataset.priority;

    if (cell.dataset.label !== label) cell.dataset.label = label;
    if (priority === undefined) delete cell.dataset.priority;
    else if (cell.dataset.priority !== priority) cell.dataset.priority = priority;
}
