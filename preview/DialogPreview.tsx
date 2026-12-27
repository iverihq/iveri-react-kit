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

import { previewCatalog, previewLocale } from './preview-catalog.js';

const WORDS = {
    ka: {
        title: 'კლიენტები',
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
        archive: 'კლიენტის არქივში გადატანა',
        archiveTitle: 'გადავიტანოთ ნინო ბერიძე არქივში?',
        archiveBody: 'კლიენტი სიაში აღარ გამოჩნდება. არქივიდან ნებისმიერ დროს დააბრუნებთ.',
        archived: 'არქივშია:',
        loading: 'იტვირთება კლიენტები',
    },
    ru: {
        title: 'Клиенты',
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
        archive: 'Перенести клиента в архив',
        archiveTitle: 'Перенести Нино Беридзе в архив?',
        archiveBody: 'Клиент исчезнет из списка. Вернуть его из архива можно в любое время.',
        archived: 'В архиве:',
        loading: 'Загружаются клиенты',
    },
};

type Language = keyof typeof WORDS;

function Clients({ language }: Readonly<{ language: Language }>): React.JSX.Element {
    const words = WORDS[language];
    const [open, setOpen] = useState<'none' | 'form' | 'remove' | 'archive'>('none');
    const [removal, setRemoval] = useState<'asked' | 'pending' | 'refused'>('asked');
    const [presses, setPresses] = useState(0);
    const [archived, setArchived] = useState(0);
    const close = (): void => {
        setOpen('none');
        setRemoval('asked');
    };

    return (
        <main className="mx-auto flex max-w-4xl flex-col gap-6 p-4">
            <h1 className="text-h1 font-bold">{words.title}</h1>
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
                <Button
                    onClick={() => {
                        setOpen('archive');
                    }}
                >
                    {words.archive}
                </Button>
            </div>
            <p role="status" className="text-small text-muted">
                {words.archived} {archived}
            </p>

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
            {open === 'archive' && (
                <ConfirmDialog
                    title={words.archiveTitle}
                    confirmLabel={words.archive}
                    cancelLabel={words.keep}
                    onConfirm={() => {
                        setArchived(archived + 1);
                        close();
                    }}
                    onClose={close}
                >
                    <p>{words.archiveBody}</p>
                </ConfirmDialog>
            )}
        </main>
    );
}

/** `?dialog`: a long form, a question that is refused, one that is not, and rows that are loading. `&lang=ru` for Russian. */
export function DialogPreview(): React.JSX.Element {
    const language = previewLocale() === 'ru' ? 'ru' : 'ka';

    return (
        <LocaleProvider catalog={previewCatalog()} initialLocale={language}>
            <Clients language={language} />
        </LocaleProvider>
    );
}
