import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { StrictMode } from 'react';
import { describe, expect, it, beforeEach, vi } from 'vitest';

import { LocaleProvider } from './LocaleProvider.js';
import { LocaleSelect } from './LocaleSelect.js';
import type { TranslationCatalog } from './translation-catalog.type.js';
import { useTranslation } from './use-translation.js';

const catalog: TranslationCatalog = {
    generatedAt: '2026-08-06T00:00:00.000Z',
    sourceLocale: 'en',
    locales: [
        { code: 'en', englishName: 'English', nativeName: 'English' },
        { code: 'ru', englishName: 'Russian', nativeName: 'Русский' },
        { code: 'ka', englishName: 'Georgian', nativeName: 'ქართული' },
    ],
    messages: {
        en: {
            'nav.inbox': 'Inbox',
            'shell.greeting': 'Hello {name}',
            'inbox.unread': '{count, plural, one {# unread} other {# unread}}',
        },
        ru: {
            'nav.inbox': 'Входящие',
            'inbox.unread': '{count, plural, one {# непрочитанное} few {# непрочитанных} other {# непрочитанных}}',
        },
        ka: { 'nav.inbox': 'შემოსული' },
    },
    versions: { 'web-shell': 1 },
};

function Probe({
    messageKey,
    values,
}: {
    messageKey: string;
    values?: Record<string, string | number>;
}): React.JSX.Element {
    const { t, locale } = useTranslation();

    return (
        <>
            <span data-testid="locale">{locale}</span>
            <span data-testid="value">{t(messageKey, values)}</span>
        </>
    );
}

describe('LocaleProvider', () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.history.replaceState(null, '', '/');
    });

    it('renders the active locale', () => {
        render(
            <LocaleProvider catalog={catalog} initialLocale="ka">
                <Probe messageKey="nav.inbox" />
            </LocaleProvider>,
        );

        expect(screen.getByTestId('value').textContent).toBe('შემოსული');
    });

    it('falls back to the source locale for a key the active locale lacks', () => {
        render(
            <LocaleProvider catalog={catalog} initialLocale="ka">
                <Probe messageKey="shell.greeting" values={{ name: 'Dana' }} />
            </LocaleProvider>,
        );

        expect(screen.getByTestId('value').textContent).toBe('Hello Dana');
    });

    it('formats a fallback with the plural rules of the locale that supplied the text', () => {
        // The bug this pins: formatting English under `ka` would take whichever branch Georgian's
        // single plural category selects, which is not the branch the English author wrote.
        // `ka` has no `inbox.unread`, so the English pattern must be formatted as English.
        render(
            <LocaleProvider catalog={catalog} initialLocale="ka">
                <Probe messageKey="inbox.unread" values={{ count: 1 }} />
            </LocaleProvider>,
        );

        expect(screen.getByTestId('value').textContent).toBe('1 unread');
    });

    it('uses the active locale’s own plural categories', () => {
        render(
            <LocaleProvider catalog={catalog} initialLocale="ru">
                <Probe messageKey="inbox.unread" values={{ count: 3 }} />
            </LocaleProvider>,
        );

        expect(screen.getByTestId('value').textContent).toBe('3 непрочитанных');
    });

    it('returns the key when nothing in the catalogue defines it', () => {
        render(
            <LocaleProvider catalog={catalog} initialLocale="en">
                <Probe messageKey="nav.nowhere" />
            </LocaleProvider>,
        );

        expect(screen.getByTestId('value').textContent).toBe('nav.nowhere');
    });

    it('remembers a chosen locale under the given storage key', async () => {
        const user = userEvent.setup();
        render(
            <LocaleProvider catalog={catalog} initialLocale="en" storageKey="test.locale">
                <LocaleSelect label="Language" />
                <Probe messageKey="nav.inbox" />
            </LocaleProvider>,
        );

        await user.selectOptions(screen.getByLabelText('Language'), 'ru');

        expect(screen.getByTestId('value').textContent).toBe('Входящие');
        expect(window.localStorage.getItem('test.locale')).toBe('ru');
    });

    it('discards a stored locale the catalogue no longer holds', () => {
        window.localStorage.setItem('test.locale', 'de');

        render(
            <LocaleProvider catalog={catalog} initialLocale="ru" storageKey="test.locale">
                <Probe messageKey="nav.inbox" />
            </LocaleProvider>,
        );

        expect(screen.getByTestId('locale').textContent).toBe('ru');
    });

    describe('a link that names a language', () => {
        const open = (address: string, readsLinkLocale = true): void => {
            window.history.replaceState({ idx: 3 }, '', address);
            render(
                <StrictMode>
                    <LocaleProvider catalog={catalog} storageKey="test.locale" readsLinkLocale={readsLinkLocale}>
                        <LocaleSelect label="Language" />
                        <Probe messageKey="nav.inbox" />
                    </LocaleProvider>
                </StrictMode>,
            );
        };

        it('opens in it over a remembered one, and is remembered', () => {
            window.localStorage.setItem('test.locale', 'ka');
            open('/confirm-email?workspace=ezo&token=a%2Bb&lang=ru#top');

            expect(screen.getByTestId('locale').textContent).toBe('ru');
            expect(window.localStorage.getItem('test.locale')).toBe('ru');
        });

        it('takes only the language out of the address, and keeps the history entry', () => {
            open('/confirm-email?workspace=ezo&token=a%2Bb&lang=ru#top');

            expect(window.location.pathname + window.location.search + window.location.hash).toBe(
                '/confirm-email?workspace=ezo&token=a%2Bb#top',
            );
            expect(window.history.state).toEqual({ idx: 3 });
        });

        it('gives way to a language chosen afterwards', async () => {
            open('/confirm-email?token=one&lang=ru');
            await userEvent.setup().selectOptions(screen.getByLabelText('Language'), 'ka');

            expect(screen.getByTestId('locale').textContent).toBe('ka');
            expect(window.localStorage.getItem('test.locale')).toBe('ka');
        });

        it('changes nothing for a language the catalogue does not hold', () => {
            window.localStorage.setItem('test.locale', 'ka');
            open('/confirm-email?token=one&lang=de');

            expect(screen.getByTestId('locale').textContent).toBe('ka');
            expect(window.localStorage.getItem('test.locale')).toBe('ka');
            expect(window.location.search).toBe('?token=one&lang=de');
        });

        it('opens in it where the browser keeps nothing', () => {
            const refuse = (): never => {
                throw new DOMException('denied', 'SecurityError');
            };
            const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
            const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);

            try {
                open('/confirm-email?token=one&lang=ru');

                expect(screen.getByTestId('locale').textContent).toBe('ru');
                expect(window.location.search).toBe('?token=one');
                expect(write).toHaveBeenCalled();
            } finally {
                read.mockRestore();
                write.mockRestore();
            }
        });

        it('is not read where the site did not ask for it', () => {
            window.localStorage.setItem('test.locale', 'ka');
            open('/confirm-email?token=one&lang=ru', false);

            expect(screen.getByTestId('locale').textContent).toBe('ka');
            expect(window.location.search).toBe('?token=one&lang=ru');
        });
    });

    it('labels every option with its flag and its own language', () => {
        render(
            <LocaleProvider catalog={catalog} initialLocale="en">
                <LocaleSelect label="Language" />
            </LocaleProvider>,
        );

        // The name is never dropped in favour of the flag: on a platform with no flag glyphs the
        // option would otherwise read as two letters, and a language is not a country regardless.
        expect(
            [...screen.getByLabelText<HTMLSelectElement>('Language').options].map((option) => option.textContent),
        ).toEqual(['🇬🇧 English', '🇷🇺 Русский', '🇬🇪 ქართული']);
    });

    it('throws when useTranslation is called outside a provider', () => {
        expect(() => render(<Probe messageKey="nav.inbox" />)).toThrow(/outside a LocaleProvider/);
    });
});
