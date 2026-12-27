import { MemoryRouter } from 'react-router';

import { LocaleProvider } from '../src/i18n/index.js';
import { PageTitleProvider } from '../src/page-title/index.js';
import { AdminShell, PageTop, ProductShell } from '../src/shell/index.js';

import { previewCatalog, previewLocale } from './preview-catalog.js';

const icon = (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M3 5h14M3 10h14M3 15h9" strokeLinecap="round" />
    </svg>
);

/** Growth is the label too long for a fifth of a phone, so it carries the short word the bar shows instead. */
const ITEMS = [
    { label: 'მთავარი' },
    { label: 'დასწრება' },
    { label: 'შვებულებები', shortLabel: 'შვებულება' },
    { label: 'განვითარება', shortLabel: 'ზრდა' },
    { label: 'ჩემი გუნდი' },
    { label: 'თანამშრომლები' },
].map((names, index) => ({
    to: `/${index}`,
    ...names,
    icon,
    badge: index === 4 ? 2 : undefined,
}));

/** A client's site of the finance product: on a phone 320 wide four of these words are wider than a fifth of it. */
const FINANCE_LABELS: Record<string, string[]> = {
    ka: ['მთავარი', 'თხოვნები', 'საბუთები', 'მიმოწერა', 'ჩაბარებული', 'საფასური'],
    ru: ['Главная', 'Просьбы', 'Документы', 'Сообщения', 'Сдано', 'Оплата'],
};

const financeItems = (): typeof ITEMS =>
    (FINANCE_LABELS[previewLocale()] ?? []).map((label, index) => ({ to: `/${index}`, label, icon, badge: undefined }));

/** Admin labels and names as long as the fleet ships, in Georgian and Russian, which the sidebar must wrap, not cut. */
const ADMIN_SECTIONS = [
    {
        label: 'სამუშაო დღეები და დასწრება',
        items: [
            { to: '/0', label: 'მიმოხილვა', icon },
            { to: '/1', label: 'შვებულების წესები და გამონაკლისები', icon, badge: 3 },
            { to: '/2', label: 'Правила отсутствий и исключения', icon },
            { to: '/3', label: 'Испытательный срок', icon },
        ],
    },
];

const ADMIN_PRODUCT = 'კლინიკის მართვის პანელი';

function AdminShellPreview(): React.JSX.Element {
    return (
        <AdminShell
            productName={ADMIN_PRODUCT}
            sections={ADMIN_SECTIONS}
            user={{ name: 'ალექსანდრე ჯავახიშვილი-ორბელიანი', detail: 'ჯანმრთელობის ცენტრი „მედიკლინიკა"' }}
            onSignOut={() => undefined}
        >
            <h1 className="p-4 text-body text-ink">მიმოხილვა</h1>
        </AdminShell>
    );
}

/**
 * The product frame with Georgian labels, the longest the fleet ships, at `?shell`; the admin frame at `?shell=admin`;
 * the words of a finance client's site at `?shell=finance`.
 */
export function ShellPreview(): React.JSX.Element {
    const kind = new URLSearchParams(window.location.search).get('shell');

    if (kind === 'admin') {
        return (
            <LocaleProvider catalog={previewCatalog()} initialLocale={previewLocale()}>
                <PageTitleProvider productName={ADMIN_PRODUCT}>
                    <MemoryRouter initialEntries={['/1']}>
                        <PageTop movesFocus />
                        <AdminShellPreview />
                    </MemoryRouter>
                </PageTitleProvider>
            </LocaleProvider>
        );
    }

    return (
        <LocaleProvider catalog={previewCatalog()} initialLocale={previewLocale()}>
            <PageTitleProvider productName="HR">
                <MemoryRouter initialEntries={['/0']}>
                    <PageTop movesFocus />
                    <ProductShell
                        productName="HR"
                        items={kind === 'finance' ? financeItems() : ITEMS}
                        primaryAction={{ to: '/new', label: 'შვებულების მოთხოვნა' }}
                        user={{ name: 'Nino Beridze' }}
                        onSignOut={() => undefined}
                    >
                        <h1 className="p-4 text-body text-ink">მთავარი</h1>
                    </ProductShell>
                </MemoryRouter>
            </PageTitleProvider>
        </LocaleProvider>
    );
}
