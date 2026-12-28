import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes, useNavigate, useParams } from 'react-router';

import {
    Button,
    InlineConfirm,
    LocaleProvider,
    PageHeader,
    Panel,
    TextField,
    useKeptFocus,
    useOpenedForm,
    useTranslation,
} from '../src/index.js';
import { ButtonLink, MainContent, PageTop, SkipLink } from '../src/shell/index.js';

import { previewCatalog, previewLocale } from './preview-catalog.js';

const WORDS = {
    ka: {
        notes: 'შენიშვნები',
        campaigns: 'კამპანიები',
        campaign: 'ახალი კამპანია',
        loading: 'იტვირთება',
        add: 'შენიშვნის დამატება',
        text: 'ტექსტი',
        save: 'შენახვა',
        remove: 'წაშლა',
        question: 'წავშალოთ ეს შენიშვნა? ამ მოქმედებას ვეღარ გააუქმებთ.',
        refused: 'შენიშვნა ვერ წაიშალა. სცადეთ თავიდან.',
        back: 'უკან',
        first: 'დარეკვა ორშაბათს',
        second: 'დოკუმენტების გაგზავნა',
        third: 'შეხვედრის დანიშვნა',
        filter: 'მხოლოდ ღია',
        messages: 'შეტყობინებები',
        nino: 'ნინო ბერიძე',
        dato: 'დათო გელაშვილი',
        choose: 'აირჩიეთ საუბარი',
        hello: 'გამარჯობა, როდის ხართ ღია?',
    },
    ru: {
        notes: 'Заметки',
        campaigns: 'Кампании',
        campaign: 'Новая кампания',
        loading: 'Загрузка',
        add: 'Добавить заметку',
        text: 'Текст',
        save: 'Сохранить',
        remove: 'Удалить',
        question: 'Удалить эту заметку? Отменить это действие нельзя.',
        refused: 'Не удалось удалить заметку. Попробуйте ещё раз.',
        back: 'Назад',
        first: 'Позвонить в понедельник',
        second: 'Отправить документы',
        third: 'Назначить встречу',
        filter: 'Только открытые',
        messages: 'Сообщения',
        nino: 'Нино Беридзе',
        dato: 'Дато Гелашвили',
        choose: 'Выберите переписку',
        hello: 'Здравствуйте, когда вы открыты?',
    },
};

/** A question somebody drew by hand, whose first button is the answer. */
function PlainQuestion({
    onRemove,
    onBack,
}: Readonly<{ onRemove: () => void; onBack: () => void }>): React.JSX.Element {
    const { t } = useTranslation();

    return (
        <div className="flex flex-wrap gap-2" data-question>
            <Button variant="danger" size="sm" onClick={onRemove}>
                {t('remove')}
            </Button>
            <Button variant="ghost" size="sm" onClick={onBack}>
                {t('back')}
            </Button>
        </div>
    );
}

function Note({
    name,
    isPlain,
    onRemove,
}: Readonly<{ name: string; isPlain: boolean; onRemove: () => void }>): React.JSX.Element {
    const { t } = useTranslation();
    const [step, setStep] = useState<'read' | 'asked' | 'pending' | 'refused'>('read');
    const back = (): void => {
        setStep('read');
    };

    return (
        <li className="flex flex-col gap-2 border-b border-line py-3">
            <span className="text-body text-ink">{name}</span>
            {step === 'read' && (
                <span>
                    <Button
                        size="sm"
                        aria-label={`${t('remove')}: ${name}`}
                        onClick={() => {
                            setStep('asked');
                        }}
                    >
                        {t('remove')}
                    </Button>
                </span>
            )}
            {step !== 'read' && isPlain && <PlainQuestion onRemove={onRemove} onBack={back} />}
            {step !== 'read' && !isPlain && (
                <InlineConfirm
                    confirmLabel={t('remove')}
                    cancelLabel={t('back')}
                    isDanger
                    isPending={step === 'pending'}
                    error={step === 'refused' ? t('refused') : undefined}
                    onConfirm={() => {
                        setStep('pending');
                        setTimeout(() => {
                            // The last one is refused, to show how that looks.
                            if (name === t('third')) setStep('refused');
                            else onRemove();
                        }, 300);
                    }}
                    onClose={back}
                >
                    {t('question')}
                </InlineConfirm>
            )}
        </li>
    );
}

function Notes(): React.JSX.Element {
    const { t } = useTranslation();
    const [isAdding, setIsAdding] = useState(false);
    const [names, setNames] = useState([t('first'), t('second'), t('third')]);

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t('notes')}
                actions={
                    <>
                        <ButtonLink to="/campaigns/new" variant="primary">
                            {t('campaign')}
                        </ButtonLink>
                        <ButtonLink to="?open" size="sm">
                            {t('filter')}
                        </ButtonLink>
                    </>
                }
            />
            <span>
                <Button
                    onClick={() => {
                        setIsAdding(!isAdding);
                    }}
                >
                    {t('add')}
                </Button>
            </span>
            <Panel title={t('notes')}>
                <ul data-notes>
                    {names.map((name) => (
                        <Note
                            key={name}
                            name={name}
                            isPlain={name === t('first')}
                            onRemove={() => {
                                setNames(names.filter((other) => other !== name));
                            }}
                        />
                    ))}
                </ul>
            </Panel>
            {isAdding && (
                <form
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        setIsAdding(false);
                    }}
                >
                    <TextField label={t('text')} />
                    <span>
                        <Button type="submit">{t('save')}</Button>
                    </span>
                </form>
            )}
            {/* Long, so that another page has somewhere to come up from. */}
            <div className="h-[120rem]" />
        </div>
    );
}

/** Draws its heading while it loads, and another one when its answer has come. */
function NewCampaign(): React.JSX.Element {
    const { t } = useTranslation();
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        const answer = setTimeout(() => {
            setIsLoaded(true);
        }, 200);

        return (): void => {
            clearTimeout(answer);
        };
    }, []);

    if (!isLoaded) {
        return (
            <section>
                <ButtonLink to="/campaigns">{t('campaigns')}</ButtonLink>
                <h1 className="text-h1 font-bold">{t('loading')}</h1>
            </section>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <span>
                <ButtonLink to="/campaigns">{t('campaigns')}</ButtonLink>
            </span>
            <PageHeader title={t('campaign')} />
            <div className="h-[120rem]" />
        </div>
    );
}

/** Has no heading until its answer has come. */
function Campaigns(): React.JSX.Element {
    const { t } = useTranslation();
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        const answer = setTimeout(() => {
            setIsLoaded(true);
        }, 200);

        return (): void => {
            clearTimeout(answer);
        };
    }, []);

    return isLoaded ? <PageHeader title={t('campaigns')} /> : <p>{t('loading')}</p>;
}

/** What somebody wrote, once the answer has come. It has no heading of the page. */
function Conversation({ name }: Readonly<{ name: string }>): React.JSX.Element {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        const answer = setTimeout(() => {
            setIsLoaded(true);
        }, 200);

        return (): void => {
            clearTimeout(answer);
        };
    }, []);

    return (
        <section aria-label={name} className="flex flex-col items-start gap-3">
            <Button size="sm" className="md:hidden" onClick={() => void navigate('/messages')}>
                {t('back')}
            </Button>
            <p className="text-body text-ink">{isLoaded ? t('hello') : t('loading')}</p>
        </section>
    );
}

/** A list that stays beside the open conversation on a laptop. On a phone the conversation takes its place, heading and all. */
function Messages(): React.JSX.Element {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { who } = useParams();

    return (
        <div className="grid gap-6 md:grid-cols-2">
            <div data-list className={who === undefined ? '' : 'hidden md:block'}>
                <PageHeader title={t('messages')} />
                <ul className="mt-4 flex flex-col items-start gap-2">
                    {['nino', 'dato'].map((name) => (
                        <li key={name}>
                            <Button onClick={() => void navigate(`/messages/${name}`)}>{t(name)}</Button>
                        </li>
                    ))}
                </ul>
            </div>
            {who === undefined ? (
                <p className="hidden text-body text-muted md:block">{t('choose')}</p>
            ) : (
                <Conversation key={who} name={t(who)} />
            )}
        </div>
    );
}

/** A site with a header of its own, in the place of the kit's two shells. */
function Site(): React.JSX.Element {
    const { t } = useTranslation();
    useKeptFocus();
    useOpenedForm();

    return (
        <div className="min-h-screen bg-canvas text-ink">
            <SkipLink />
            <PageTop movesFocus />
            <header className="sticky top-0 z-10 border-b border-line bg-surface p-4">
                <nav aria-label={t('shell.section.workspace')} className="flex flex-wrap gap-4 text-label">
                    <NavLink to="/" className="py-1 text-link underline">
                        {t('notes')}
                    </NavLink>
                    <NavLink to="/campaigns" end className="py-1 text-link underline">
                        {t('campaigns')}
                    </NavLink>
                    <NavLink to="/campaigns/new" className="py-1 text-link underline">
                        {t('campaign')}
                    </NavLink>
                    <NavLink to="/messages" className="py-1 text-link underline">
                        {t('messages')}
                    </NavLink>
                </nav>
            </header>
            <MainContent className="mx-auto max-w-4xl p-4">
                <Routes>
                    <Route path="/campaigns" element={<Campaigns />} />
                    <Route path="/campaigns/new" element={<NewCampaign />} />
                    <Route path="/messages/:who?" element={<Messages />} />
                    <Route path="*" element={<Notes />} />
                </Routes>
            </MainContent>
        </div>
    );
}

/** `?pages`: a small site, for what happens to the keyboard's place from page to page. `&lang=ru` for Russian. */
export function PagesPreview(): React.JSX.Element {
    return (
        <LocaleProvider catalog={previewCatalog(WORDS)} initialLocale={previewLocale()}>
            <BrowserRouter>
                <Site />
            </BrowserRouter>
        </LocaleProvider>
    );
}
