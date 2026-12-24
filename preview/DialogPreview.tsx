import { useState } from 'react';

import {
    Button,
    ConfirmDialog,
    Dialog,
    LocaleProvider,
    Panel,
    SelectField,
    SkeletonRows,
    Table,
    TableBody,
    TableCell,
    TableRow,
    TextAreaField,
    TextField,
} from '../src/index.js';

const WORDS = {
    ka: {
        open: 'კლიენტის დამატება',
        description: 'სახელი და ტელეფონი საკმარისია, დანარჩენს მოგვიანებით შეავსებთ.',
        name: 'სახელი და გვარი',
        phone: 'ტელეფონი',
        language: 'სასურველი ენა',
        note: 'შენიშვნა',
        save: 'კლიენტის შენახვა',
        saveAndBook: 'შენახვა და ვიზიტზე ჩაწერა',
        cancel: 'გაუქმება',
        remove: 'კლიენტის წაშლა',
        removeTitle: 'წავშალოთ ნინო ბერიძე?',
        removeBody: 'წაიშლება კლიენტის მონაცემები და შენიშვნები. ამ მოქმედებას ვეღარ გააუქმებთ.',
        refused: 'კლიენტს დაგეგმილი ვიზიტი აქვს. ჯერ ვიზიტი გააუქმეთ.',
        keep: 'დატოვება',
        loading: 'იტვირთება კლიენტები',
    },
    ru: {
        open: 'Добавить клиента',
        description: 'Достаточно имени и телефона, остальное можно заполнить позже.',
        name: 'Имя и фамилия',
        phone: 'Телефон',
        language: 'Предпочитаемый язык',
        note: 'Заметка',
        save: 'Сохранить клиента',
        saveAndBook: 'Сохранить и записать на визит',
        cancel: 'Отмена',
        remove: 'Удалить клиента',
        removeTitle: 'Удалить Нино Беридзе?',
        removeBody: 'Будут удалены данные клиента и заметки. Отменить это действие нельзя.',
        refused: 'У клиента есть запланированный визит. Сначала отмените его.',
        keep: 'Оставить',
        loading: 'Загружаются клиенты',
    },
};

type Language = keyof typeof WORDS;

const CATALOG = {
    generatedAt: '2026-12-24T00:00:00.000Z',
    sourceLocale: 'ka',
    versions: {},
    locales: [
        { code: 'ka', englishName: 'Georgian', nativeName: 'ქართული' },
        { code: 'ru', englishName: 'Russian', nativeName: 'Русский' },
    ],
    messages: { ka: { 'shell.close': 'დახურვა' }, ru: { 'shell.close': 'Закрыть' } },
};

function Clients({ language }: Readonly<{ language: Language }>): React.JSX.Element {
    const words = WORDS[language];
    const [open, setOpen] = useState<'none' | 'form' | 'remove'>('none');
    const [removal, setRemoval] = useState<'asked' | 'pending' | 'refused'>('asked');
    const [presses, setPresses] = useState(0);
    const close = (): void => {
        setOpen('none');
        setRemoval('asked');
    };

    return (
        <main className="mx-auto flex max-w-4xl flex-col gap-6 p-4">
            <div className="flex flex-wrap gap-2">
                <Button
                    variant="primary"
                    onClick={() => {
                        setOpen('form');
                    }}
                >
                    {words.open}
                </Button>
                <Button
                    variant="danger"
                    onClick={() => {
                        setOpen('remove');
                    }}
                >
                    {words.remove}
                </Button>
            </div>

            <Panel title={words.loading} isFlush>
                <SkeletonRows label={words.loading} />
            </Panel>
            <div className="max-w-sm">
                <Panel title={words.loading} isFlush>
                    <SkeletonRows label={words.loading} rows={3} />
                </Panel>
            </div>
            {/* The page has to be longer than the window, to see that it stays still behind the dialog. */}
            <Table caption="A long page">
                <TableBody>
                    {Array.from({ length: 30 }, (_, index) => (
                        <TableRow key={index}>
                            <TableCell isPrimary>{index + 1}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>

            {open === 'form' && (
                <Dialog
                    title={words.open}
                    description={words.description}
                    onClose={close}
                    onSubmit={close}
                    footer={
                        <>
                            <Button variant="ghost" onClick={close}>
                                {words.cancel}
                            </Button>
                            <Button
                                onClick={() => {
                                    setPresses(presses + 1);
                                }}
                            >
                                {words.saveAndBook}
                            </Button>
                            <Button type="submit" variant="primary">
                                {words.save}
                            </Button>
                        </>
                    }
                >
                    <div className="flex flex-col gap-4">
                        <TextField label={words.name} autoFocus />
                        <TextField label={words.phone} />
                        <SelectField
                            label={words.language}
                            options={[
                                { value: 'ka', label: 'ქართული' },
                                { value: 'ru', label: 'Русский' },
                            ]}
                        />
                        <TextAreaField label={words.note} rows={5} />
                        <TextAreaField label={words.note} rows={5} />
                    </div>
                </Dialog>
            )}
            {open === 'remove' && (
                <ConfirmDialog
                    title={words.removeTitle}
                    confirmLabel={words.remove}
                    cancelLabel={words.keep}
                    isDanger
                    isPending={removal === 'pending'}
                    error={removal === 'refused' ? words.refused : undefined}
                    onConfirm={() => {
                        setRemoval('pending');
                        setTimeout(() => {
                            setRemoval('refused');
                        }, 1500);
                    }}
                    onClose={close}
                >
                    <p>{words.removeBody}</p>
                </ConfirmDialog>
            )}
        </main>
    );
}

/** `?dialog`: a long form, a question that is refused, and rows that are loading. `&lang=ru` for Russian. */
export function DialogPreview(): React.JSX.Element {
    const language = new URLSearchParams(window.location.search).get('lang') === 'ru' ? 'ru' : 'ka';

    return (
        <LocaleProvider catalog={CATALOG} storageKey={`dialog-preview-${language}`} initialLocale={language}>
            <Clients language={language} />
        </LocaleProvider>
    );
}
