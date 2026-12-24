/** What the tab of one app says, gathered from the frame, the open page and whatever counts something unread. */
export interface PageTitles {
    /** The product's name; until it is here, and after it is taken back, the document keeps the title it came with. */
    open: (productName: string) => () => void;
    /** What the navigation calls this place, for a page that says nothing itself. */
    setPlace: (label: string) => () => void;
    setHeading: (order: number, heading: string) => () => void;
    setCount: (count: string) => () => void;
}

export function createPageTitles(): PageTitles {
    const headings = new Map<number, string>();
    let productName: string | null = null;
    let place: string | null = null;
    let count: string | null = null;

    function write(): void {
        if (productName === null) return;

        // Of two pages one inside the other the inner was drawn later, whichever of them spoke last.
        const heading = headings.size === 0 ? place : headings.get(Math.max(...headings.keys()));
        const name = heading === null || heading === productName ? productName : `${heading ?? ''} · ${productName}`;

        document.title = count === null ? name : `(${count}) ${name}`;
    }

    return {
        open: (name) => {
            const original = document.title;
            productName = name;
            write();

            return (): void => {
                productName = null;
                document.title = original;
            };
        },
        setPlace: (label) => {
            place = label;
            write();

            return (): void => {
                place = null;
                write();
            };
        },
        setHeading: (order, heading) => {
            headings.set(order, heading);
            write();

            return (): void => {
                headings.delete(order);
                write();
            };
        },
        setCount: (text) => {
            count = text;
            write();

            return (): void => {
                count = null;
                write();
            };
        },
    };
}
