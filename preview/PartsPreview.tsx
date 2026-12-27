import { IveriProduct, LicenceKind, LicenceStatus, type ProductLicence } from '@iveri/contracts/platform';
import { useState, type ReactNode } from 'react';

import {
    Avatar,
    Badge,
    Button,
    CheckboxField,
    CityRouteArt,
    DeleteAccountForm,
    EmptyState,
    Field,
    LocaleProvider,
    LocaleSelect,
    Meter,
    PageHeader,
    Pagination,
    Panel,
    PasswordResetConfirmForm,
    PasswordResetRequestForm,
    RecoveryCodesList,
    SearchField,
    SegmentedControl,
    SelectField,
    SessionUnavailable,
    SkeletonRows,
    SkeletonText,
    Sparkline,
    Spinner,
    StackedBar,
    StatCard,
    StatusSteps,
    TextAreaField,
    TextField,
    useFirstProblem,
    useTranslation,
} from '../src/index.js';
import { LicenceBadge, LicencePanel } from '../src/licence/index.js';
import { RouteMap } from '../src/map/index.js';

import { previewCatalog, previewLocale } from './preview-catalog.js';

const WORDS = {
    ka: {
        title: 'კლიენტები',
        intro: 'კლინიკის ყველა კლიენტი ერთ სიაში.',
        add: 'კლიენტის დამატება',
        search: 'კლიენტის ძებნა',
        clear: 'ძებნის გასუფთავება',
        filter: 'სტატუსი',
        all: 'ყველა',
        active: 'აქტიური',
        closed: 'დახურული',
        name: 'სახელი და გვარი',
        nameError: 'სახელი აუცილებელია.',
        folded: 'დამატებით',
        save: 'შენახვა',
        note: 'შენიშვნა',
        noteHint: 'ამას მხოლოდ თანამშრომლები ხედავენ.',
        language: 'სასურველი ენა',
        choose: 'აირჩიეთ ენა',
        remind: 'ვიზიტის შეხსენება',
        remindHint: 'შეტყობინება ერთი დღით ადრე.',
        colour: 'ფერი',
        range: '21–40, სულ 134',
        previous: 'წინა',
        next: 'შემდეგი',
        visits: 'ვიზიტები',
        done: 'შესრულებული',
        planned: 'დაგეგმილი',
        missed: 'გამოტოვებული',
        more: '12%-ით მეტი',
        ordered: 'შეკვეთილია',
        way: 'გზაშია',
        arrived: 'მიტანილია',
        returned: 'დაბრუნდა',
        empty: 'კლიენტები ჯერ არ არის',
        emptyHint: 'დამატებული კლიენტი აქ გამოჩნდება.',
        loading: 'იტვირთება კლიენტები',
        kept: 'ვიზიტების ჩანაწერები კლინიკაში დარჩება.',
        signIn: 'შესვლა',
        forgot: 'დაგავიწყდათ პაროლი?',
        map: 'მარშრუტი რუკაზე',
    },
    ru: {
        title: 'Клиенты',
        intro: 'Все клиенты клиники в одном списке.',
        add: 'Добавить клиента',
        search: 'Поиск клиента',
        clear: 'Очистить поиск',
        filter: 'Статус',
        all: 'Все',
        active: 'Активные',
        closed: 'Закрытые',
        name: 'Имя и фамилия',
        nameError: 'Имя обязательно.',
        folded: 'Дополнительно',
        save: 'Сохранить',
        note: 'Заметка',
        noteHint: 'Её видят только сотрудники.',
        language: 'Предпочитаемый язык',
        choose: 'Выберите язык',
        remind: 'Напоминание о визите',
        remindHint: 'Сообщение за день до визита.',
        colour: 'Цвет',
        range: '21–40 из 134',
        previous: 'Назад',
        next: 'Далее',
        visits: 'Визиты',
        done: 'Состоялись',
        planned: 'Запланированы',
        missed: 'Пропущены',
        more: 'На 12% больше',
        ordered: 'Заказано',
        way: 'В пути',
        arrived: 'Доставлено',
        returned: 'Возвращено',
        empty: 'Клиентов пока нет',
        emptyHint: 'Добавленный клиент появится здесь.',
        loading: 'Загружаются клиенты',
        kept: 'Записи о визитах останутся в клинике.',
        signIn: 'Войти',
        forgot: 'Забыли пароль?',
        map: 'Маршрут на карте',
    },
    en: {
        title: 'Clients',
        intro: 'Every client of the clinic in one list.',
        add: 'Add a client',
        search: 'Find a client',
        clear: 'Clear the search',
        filter: 'Status',
        all: 'All',
        active: 'Active',
        closed: 'Closed',
        name: 'Full name',
        nameError: 'A name is required.',
        folded: 'More details',
        save: 'Save',
        note: 'Note',
        noteHint: 'Only staff see this.',
        language: 'Preferred language',
        choose: 'Choose a language',
        remind: 'Remind about the visit',
        remindHint: 'A message one day before.',
        colour: 'Colour',
        range: '21–40 of 134',
        previous: 'Previous',
        next: 'Next',
        visits: 'Visits',
        done: 'Done',
        planned: 'Planned',
        missed: 'Missed',
        more: '12% more',
        ordered: 'Ordered',
        way: 'On its way',
        arrived: 'Delivered',
        returned: 'Returned',
        empty: 'No clients yet',
        emptyHint: 'A client you add appears here.',
        loading: 'Loading the clients',
        kept: 'The records of your visits stay with the clinic.',
        signIn: 'Sign in',
        forgot: 'Forgot your password?',
        map: 'The route on a map',
    },
};

const licence = (status: LicenceStatus, endsOn: string | null): ProductLicence => ({
    id: '11111111-1111-4111-8111-111111111111',
    tenantId: '22222222-2222-4222-8222-222222222222',
    product: IveriProduct.CLINIC,
    kind: LicenceKind.PAID,
    seats: 25,
    startsOn: '2026-01-01',
    endsOn,
    status,
    note: null,
    cancelledAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
});

const LICENCES = [
    licence(LicenceStatus.SCHEDULED, null),
    licence(LicenceStatus.ACTIVE, null),
    licence(LicenceStatus.ACTIVE, '2027-01-05'),
    licence(LicenceStatus.EXPIRED, '2026-12-01'),
    licence(LicenceStatus.CANCELLED, null),
    null,
    undefined,
];

/** A map style of one plain colour, so the map needs no provider and no network. */
const PLAIN_MAP = `data:application/json,${encodeURIComponent(
    JSON.stringify({
        version: 8,
        sources: {},
        layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#edeff5' } }],
    }),
)}`;

const STOPS = [
    { id: 'from', latitude: 41.6938, longitude: 44.8015, color: '#1b2d72' },
    { id: 'to', latitude: 41.7151, longitude: 44.7711, color: '#157a4b' },
];

function Group({ children }: Readonly<{ children: ReactNode }>): React.JSX.Element {
    return <div className="grid gap-4 lg:grid-cols-2">{children}</div>;
}

/** Its one refused field is in a folded part, which only a real browser keeps out of reach. */
function FoldedForm(): React.JSX.Element {
    const { t } = useTranslation();
    const { formRef, showFirst } = useFirstProblem();
    const [isRefused, setIsRefused] = useState(false);

    return (
        <form
            ref={formRef}
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                setIsRefused(true);
                showFirst();
            }}
        >
            <details>
                <summary className="cursor-pointer py-2 text-label font-medium text-ink">{t('folded')}</summary>
                <TextField label={t('name')} error={isRefused ? t('nameError') : undefined} />
            </details>
            <Button type="submit">{t('save')}</Button>
        </form>
    );
}

function Parts(): React.JSX.Element {
    const { t } = useTranslation();
    const [query, setQuery] = useState('ნინო');
    const [status, setStatus] = useState('all');
    const [isReminded, setIsReminded] = useState(true);
    const [page, setPage] = useState(1);

    return (
        <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6">
            <PageHeader
                title={t('title')}
                eyebrow="Iveri"
                description={t('intro')}
                actions={<Button variant="primary">{t('add')}</Button>}
                toolbar={
                    <div className="flex flex-wrap items-end gap-3">
                        <SearchField
                            label={t('search')}
                            clearLabel={t('clear')}
                            value={query}
                            onChange={setQuery}
                            className="w-64"
                        />
                        <SegmentedControl
                            label={t('filter')}
                            value={status}
                            onChange={setStatus}
                            segments={[
                                { value: 'all', label: t('all'), count: 134 },
                                { value: 'active', label: t('active'), count: 120 },
                                { value: 'closed', label: t('closed') },
                            ]}
                        />
                        <LocaleSelect label={t('shell.language')} />
                    </div>
                }
            />

            <Group>
                <StatCard
                    label={t('visits')}
                    value="1 208"
                    hint={t('planned')}
                    delta={{ label: t('more'), trend: 'up' }}
                />
                <Panel title={t('visits')}>
                    <div className="flex flex-col gap-5">
                        <Sparkline label={t('visits')} values={[3, 5, 4, 8, 7, 11]} />
                        <Meter label={t('done')} detail="84 / 100" value={84} max={100} tone="positive" />
                        <StackedBar
                            caption={t('visits')}
                            segments={[
                                { label: t('done'), value: 84, tone: 'positive' },
                                { label: t('planned'), value: 12, tone: 'neutral' },
                                { label: t('missed'), value: 4, tone: 'critical' },
                            ]}
                        />
                    </div>
                </Panel>
            </Group>

            <Panel title={t('title')} isFlush footer={<Avatar name="ანა ბერიძე" />}>
                <SkeletonRows label={t('loading')} rows={2} />
                <EmptyState
                    title={t('empty')}
                    description={t('emptyHint')}
                    size="compact"
                    action={<Button size="sm">{t('add')}</Button>}
                />
                <Pagination
                    className="border-t border-line p-4"
                    summary={t('range')}
                    previousLabel={t('previous')}
                    nextLabel={t('next')}
                    hasPrevious={page > 1}
                    hasNext={page < 2}
                    onPrevious={() => {
                        setPage(1);
                    }}
                    onNext={() => {
                        setPage(2);
                    }}
                />
            </Panel>

            <Group>
                <Panel title={t('note')}>
                    <div className="flex flex-col gap-4">
                        <TextField label={t('name')} error={t('nameError')} />
                        <TextAreaField label={t('note')} hint={t('noteHint')} />
                        <SelectField
                            label={t('language')}
                            placeholder={t('choose')}
                            options={[{ value: 'ka', label: 'ქართული' }]}
                        />
                        <CheckboxField
                            label={t('remind')}
                            hint={t('remindHint')}
                            checked={isReminded}
                            onChange={setIsReminded}
                        />
                        <Field label={t('colour')}>
                            {(id) => <input id={id} type="color" defaultValue="#1b2d72" className="h-10 w-20" />}
                        </Field>
                        <div className="flex flex-wrap gap-2">
                            {(['primary', 'secondary', 'ghost', 'danger', 'link'] as const).map((variant) => (
                                <Button key={variant} variant={variant}>
                                    {t('add')}
                                </Button>
                            ))}
                            <Button disabled>{t('add')}</Button>
                        </div>
                    </div>
                </Panel>
                <Panel title={t('ordered')}>
                    <div className="flex flex-col gap-6">
                        <StatusSteps
                            steps={[
                                { key: 'ordered', label: t('ordered'), state: 'done' },
                                { key: 'way', label: t('way'), state: 'current' },
                                { key: 'arrived', label: t('arrived'), state: 'upcoming' },
                            ]}
                        />
                        <StatusSteps
                            steps={[
                                { key: 'ordered', label: t('ordered'), state: 'done' },
                                { key: 'returned', label: t('returned'), state: 'stopped' },
                            ]}
                        />
                        <div className="flex flex-wrap gap-2">
                            {(['neutral', 'positive', 'caution', 'critical', 'info', 'accent'] as const).map((tone) => (
                                <Badge key={tone} tone={tone} hasDot>
                                    {t('active')}
                                </Badge>
                            ))}
                        </div>
                        <SkeletonText lines={2} />
                        <Spinner />
                    </div>
                </Panel>
            </Group>

            <Group>
                <LicencePanel licence={LICENCES[1]} />
                <Panel title={t('shell.licence.title')}>
                    <div className="flex flex-wrap gap-2">
                        {LICENCES.map((held, index) => (
                            <LicenceBadge key={index} licence={held} today="2026-12-24" />
                        ))}
                    </div>
                </Panel>
            </Group>

            <Group>
                <Panel title={t('forgot')}>
                    <PasswordResetRequestForm
                        onSubmit={() => Promise.resolve()}
                        backToSignIn={
                            <a href="#sign-in" className="text-link underline">
                                {t('signIn')}
                            </a>
                        }
                    />
                </Panel>
                <Panel title={t('signIn')}>
                    <PasswordResetConfirmForm
                        hasLink
                        onSubmit={() => Promise.resolve('failed')}
                        toSignIn={
                            <a href="#sign-in" className="text-link underline">
                                {t('signIn')}
                            </a>
                        }
                        toForgotPassword={
                            <a href="#forgot" className="text-link underline">
                                {t('forgot')}
                            </a>
                        }
                    />
                </Panel>
            </Group>

            <Group>
                <DeleteAccountForm
                    keptNotice={t('kept')}
                    onDelete={() => new Promise((resolve) => setTimeout(resolve, 200, 'password-incorrect'))}
                />
                <Panel title={t('shell.two-factor.recovery-codes.title')}>
                    <RecoveryCodesList
                        codes={['7f3k-9q2m', 'h8d2-p4xa', 'm2n7-c6vb']}
                        productName="Iveri"
                        onDone={() => undefined}
                    />
                </Panel>
                <Panel title={t('folded')}>
                    <FoldedForm />
                </Panel>
            </Group>

            <Group>
                <div className="h-64 bg-hero">
                    <CityRouteArt />
                </div>
                <div className="h-64">
                    <RouteMap
                        styleUrl={PLAIN_MAP}
                        stops={STOPS}
                        center={STOPS[0] ?? { latitude: 41.7, longitude: 44.8 }}
                        ariaLabel={t('map')}
                    />
                </div>
            </Group>
        </main>
    );
}

/** `?parts`: every component that no other page here draws, and the everyday ones in Georgian or `&lang=ru|en`. */
export function PartsPreview(): React.JSX.Element {
    const isUnavailable = new URLSearchParams(window.location.search).get('parts') === 'unavailable';

    return (
        <LocaleProvider catalog={previewCatalog(WORDS)} initialLocale={previewLocale()}>
            {isUnavailable ? (
                <SessionUnavailable onRetry={() => new Promise((resolve) => setTimeout(resolve, 200))} />
            ) : (
                <Parts />
            )}
        </LocaleProvider>
    );
}
