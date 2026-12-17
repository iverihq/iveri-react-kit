import { useState } from 'react';
import { MemoryRouter } from 'react-router';

import {
    Badge,
    Button,
    LocaleProvider,
    LocaleSelect,
    Panel,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeaderCell,
    TableRow,
    Tabs,
    useTranslation,
} from '../src/index.js';
import { ProductShell } from '../src/shell/index.js';

/** The page's words in the three languages the fleet ships, Georgian and Russian at their longest. */
const WORDS: Record<string, Record<string, string>> = {
    en: {
        'shell.more': 'More',
        'shell.section.workspace': 'Workspace',
        'shell.language': 'Language',
        'shell.table.show-details': 'Show details',
        'shell.table.hide-details': 'Hide details',
        'shell.table.details': 'Details',
        'nav.0': 'My rides',
        'nav.1': 'Request a ride',
        'nav.2': 'Saved places',
        'nav.3': 'Drive',
        'nav.4': 'My work',
        'nav.5': 'Time off and absences',
        'nav.6': 'Development',
        'nav.7': 'Security',
        'tab.0': 'Overview',
        'tab.1': 'Leave requests',
        'tab.2': 'Planned holidays',
        'tab.3': 'Calendar subscriptions',
        'tab.4': 'Stand-ins',
        'tab.5': 'Rules and exceptions',
        'tab.6': 'History',
        'col.0': 'Ride',
        'col.1': 'Passenger',
        'col.2': 'Pickup',
        'col.3': 'Drop-off',
        'col.4': 'Status',
        'col.5': 'Driver',
        'col.6': 'Requested',
        'col.7': 'Fare',
        'col.8': 'Actions',
        open: 'Open',
        'status.done': 'Completed',
        'status.way': 'Driver on the way',
        'status.cancel': 'Cancelled by the passenger',
        primary: 'Request a ride',
    },
    ru: {
        'shell.more': 'Ещё',
        'shell.section.workspace': 'Рабочее пространство',
        'shell.language': 'Язык',
        'shell.table.show-details': 'Показать подробности',
        'shell.table.hide-details': 'Скрыть подробности',
        'shell.table.details': 'Подробности',
        'nav.0': 'Мои поездки',
        'nav.1': 'Заказать поездку',
        'nav.2': 'Сохранённые места',
        'nav.3': 'Водитель',
        'nav.4': 'Моя работа',
        'nav.5': 'Отпуска и отсутствия',
        'nav.6': 'Профессиональное развитие',
        'nav.7': 'Безопасность',
        'tab.0': 'Обзор',
        'tab.1': 'Заявки на отпуск',
        'tab.2': 'Запланированные отпуска',
        'tab.3': 'Подписки на календарь',
        'tab.4': 'Заместители',
        'tab.5': 'Правила отсутствий и исключения',
        'tab.6': 'История',
        'col.0': 'Поездка',
        'col.1': 'Пассажир',
        'col.2': 'Откуда',
        'col.3': 'Куда',
        'col.4': 'Статус',
        'col.5': 'Водитель',
        'col.6': 'Заказана',
        'col.7': 'Стоимость',
        'col.8': 'Действия',
        open: 'Открыть',
        'status.done': 'Завершена',
        'status.way': 'Водитель в пути',
        'status.cancel': 'Отменена пассажиром',
        primary: 'Заказать поездку',
    },
    ka: {
        'shell.more': 'მეტი',
        'shell.section.workspace': 'სამუშაო სივრცე',
        'shell.language': 'ენა',
        'shell.table.show-details': 'დეტალების ჩვენება',
        'shell.table.hide-details': 'დეტალების დამალვა',
        'shell.table.details': 'დეტალები',
        'nav.0': 'ჩემი მგზავრობები',
        'nav.1': 'მგზავრობის შეკვეთა',
        'nav.2': 'შენახული ადგილები',
        'nav.3': 'მძღოლი',
        'nav.4': 'ჩემი სამუშაო',
        'nav.5': 'შვებულებები და გაცდენები',
        'nav.6': 'პროფესიული განვითარება',
        'nav.7': 'უსაფრთხოება',
        'tab.0': 'მიმოხილვა',
        'tab.1': 'შვებულების მოთხოვნები',
        'tab.2': 'დაგეგმილი შვებულებები',
        'tab.3': 'კალენდრის გამოწერები',
        'tab.4': 'შემცვლელები',
        'tab.5': 'შვებულების წესები და გამონაკლისები',
        'tab.6': 'ისტორია',
        'col.0': 'მგზავრობა',
        'col.1': 'მგზავრი',
        'col.2': 'საიდან',
        'col.3': 'სად',
        'col.4': 'სტატუსი',
        'col.5': 'მძღოლი',
        'col.6': 'შეკვეთილია',
        'col.7': 'ღირებულება',
        'col.8': 'მოქმედებები',
        open: 'გახსნა',
        'status.done': 'დასრულებულია',
        'status.way': 'მძღოლი გზაშია',
        'status.cancel': 'გააუქმა მგზავრმა',
        primary: 'მგზავრობის შეკვეთა',
    },
};

const CATALOG = {
    generatedAt: '2026-12-17T00:00:00.000Z',
    sourceLocale: 'en',
    versions: {},
    locales: [
        { code: 'en', englishName: 'English', nativeName: 'English' },
        { code: 'ru', englishName: 'Russian', nativeName: 'Русский' },
        { code: 'ka', englishName: 'Georgian', nativeName: 'ქართული' },
    ],
    messages: WORDS,
};

const icon = (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M3 5h14M3 10h14M3 15h9" strokeLinecap="round" />
    </svg>
);

const RIDES = [
    {
        id: 'R-2049',
        passenger: 'ალექსანდრე ჯავახიშვილი-ორბელიანი',
        from: 'რუსთაველის გამზირი 12, თბილისი',
        to: 'შოთა რუსთაველის სახელობის საერთაშორისო აეროპორტი',
        status: 'status.done',
        tone: 'positive',
        driver: 'Giorgi Abashidze',
        when: '17.12.2026 09:42',
        fare: '24.50 ₾',
    },
    {
        id: 'R-2048',
        passenger: 'Мария Цикаури',
        from: 'Vake Park, Chavchavadze Avenue',
        to: 'https://maps.example.com/place/very-long-identifier-without-spaces-0123456789',
        status: 'status.way',
        tone: 'info',
        driver: 'Nikoloz Kapanadze',
        when: '17.12.2026 10:05',
        fare: '12.00 ₾',
    },
    {
        id: 'R-2047',
        passenger: 'Nino Beridze',
        from: 'Freedom Square',
        to: 'Tbilisi Central Station',
        status: 'status.cancel',
        tone: 'neutral',
        driver: '—',
        when: '16.12.2026 22:18',
        fare: '0.00 ₾',
    },
] as const;

function Page(): React.JSX.Element {
    const { t } = useTranslation();
    const [tab, setTab] = useState('tab.1');
    const [selected, setSelected] = useState<string | null>('R-2048');

    return (
        <ProductShell
            productName="Taxi"
            items={Array.from({ length: 8 }, (_, index) => ({
                to: `/${index}`,
                label: t(`nav.${index}`),
                icon,
                badge: index === 6 ? 2 : undefined,
                end: true,
            }))}
            primaryAction={{ to: '/new', label: t('primary') }}
            user={{ name: 'Nino Beridze' }}
            onSignOut={() => undefined}
        >
            <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6">
                <div className="w-48">
                    <LocaleSelect label={t('shell.language')} />
                </div>
                <Tabs
                    label="Time off"
                    tabs={Array.from({ length: 7 }, (_, index) => ({
                        value: `tab.${index}`,
                        label: t(`tab.${index}`),
                        count: index === 1 ? 4 : undefined,
                    }))}
                    value={tab}
                    onChange={setTab}
                />
                <section>
                    <Panel title={t('nav.0')} isFlush>
                        <Table caption={t('nav.0')}>
                            <TableHead>
                                <TableRow>
                                    <TableHeaderCell>{t('col.0')}</TableHeaderCell>
                                    <TableHeaderCell>{t('col.1')}</TableHeaderCell>
                                    <TableHeaderCell>{t('col.2')}</TableHeaderCell>
                                    <TableHeaderCell>{t('col.3')}</TableHeaderCell>
                                    <TableHeaderCell>{t('col.4')}</TableHeaderCell>
                                    <TableHeaderCell priority="low">{t('col.5')}</TableHeaderCell>
                                    <TableHeaderCell priority="low">{t('col.6')}</TableHeaderCell>
                                    <TableHeaderCell isNumeric>{t('col.7')}</TableHeaderCell>
                                    <TableHeaderCell>
                                        <span className="sr-only">{t('col.8')}</span>
                                    </TableHeaderCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {RIDES.map((ride) => (
                                    <TableRow
                                        key={ride.id}
                                        isSelected={ride.id === selected}
                                        onClick={() => {
                                            setSelected(ride.id);
                                        }}
                                    >
                                        <TableCell isPrimary>{ride.id}</TableCell>
                                        <TableCell>{ride.passenger}</TableCell>
                                        <TableCell>{ride.from}</TableCell>
                                        <TableCell>{ride.to}</TableCell>
                                        <TableCell>
                                            <Badge hasDot tone={ride.tone}>
                                                {t(ride.status)}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>{ride.driver}</TableCell>
                                        <TableCell className="whitespace-nowrap">{ride.when}</TableCell>
                                        <TableCell isNumeric>{ride.fare}</TableCell>
                                        <TableCell>
                                            <Button size="sm" variant="secondary">
                                                {t('open')}
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </Panel>
                </section>
            </div>
        </ProductShell>
    );
}

/**
 * `?layout` (and `&lang=ru|ka`): the frame, a row of tabs and a nine-column table at their longest, for checking that
 * nothing on the page scrolls sideways at any width. `document.documentElement.scrollWidth` should equal the window's.
 */
export function LayoutPreview(): React.JSX.Element {
    const lang = new URLSearchParams(window.location.search).get('lang') ?? 'en';

    return (
        <LocaleProvider catalog={CATALOG} initialLocale={lang}>
            <MemoryRouter initialEntries={['/5']}>
                <Page />
            </MemoryRouter>
        </LocaleProvider>
    );
}
