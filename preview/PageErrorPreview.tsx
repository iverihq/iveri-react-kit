import { Link, MemoryRouter, Route, Routes } from 'react-router';

import { LocaleProvider } from '../src/i18n/index.js';
import { AdminShell, PageErrorBoundary, ProductShell } from '../src/shell/index.js';

const CATALOG = {
    generatedAt: '2026-12-24T00:00:00.000Z',
    sourceLocale: 'ka',
    versions: {},
    locales: [
        { code: 'ka', englishName: 'Georgian', nativeName: 'ქართული' },
        { code: 'ru', englishName: 'Russian', nativeName: 'Русский' },
    ],
    messages: {
        ka: {
            'shell.account': 'ანგარიში',
            'shell.language': 'ენა',
            'shell.menu': 'მენიუ',
            'shell.search': 'ძებნა',
            'shell.sign-out': 'გასვლა',
            'shell.page-error.title': 'გვერდი ვერ გაიხსნა',
            'shell.page-error.body':
                'რაც შენახული იყო, არ დაკარგულა. შესაძლებელია ხელახლა ცდა ან მთავარ გვერდზე გადასვლა.',
            'shell.page-error.retry': 'ხელახლა ცდა',
            'shell.page-error.home': 'მთავარ გვერდზე გადასვლა',
        },
        ru: {
            'shell.account': 'Аккаунт',
            'shell.language': 'Язык',
            'shell.menu': 'Меню',
            'shell.search': 'Поиск',
            'shell.sign-out': 'Выйти',
            'shell.page-error.title': 'Не удалось показать страницу',
            'shell.page-error.body':
                'Всё, что вы сохранили, на месте. Попробуйте ещё раз или перейдите на главную страницу.',
            'shell.page-error.retry': 'Повторить',
            'shell.page-error.home': 'На главную страницу',
        },
    },
};

const icon = (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M3 5h14M3 10h14M3 15h9" strokeLinecap="round" />
    </svg>
);

const ITEMS = [
    { to: '/', label: 'Works', icon },
    { to: '/broken', label: 'Broken', icon },
];

function BrokenPage(): React.JSX.Element {
    throw new Error('A technical message nobody should read');
}

function Pages(): React.JSX.Element {
    return (
        <PageErrorBoundary>
            <Routes>
                <Route path="/broken" element={<BrokenPage />} />
                <Route
                    path="*"
                    element={
                        <p className="p-4 text-body text-ink">
                            This page works. <Link to="/broken">Open the broken one</Link>
                        </p>
                    }
                />
            </Routes>
        </PageErrorBoundary>
    );
}

/** A page that fails inside the product frame at `?page-error`, and inside the admin frame at `?page-error=admin`. */
export function PageErrorPreview(): React.JSX.Element {
    const isAdmin = new URLSearchParams(window.location.search).get('page-error') === 'admin';

    return (
        <LocaleProvider catalog={CATALOG} storageKey="page-error-preview">
            <MemoryRouter initialEntries={['/broken']}>
                {isAdmin ? (
                    <AdminShell
                        productName="Iveri"
                        sections={[{ items: ITEMS }]}
                        user={{ name: 'Nino' }}
                        onSignOut={() => undefined}
                    >
                        <Pages />
                    </AdminShell>
                ) : (
                    <ProductShell productName="Iveri" items={ITEMS} user={{ name: 'Nino' }} onSignOut={() => undefined}>
                        <Pages />
                    </ProductShell>
                )}
            </MemoryRouter>
        </LocaleProvider>
    );
}
