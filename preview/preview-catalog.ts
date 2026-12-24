import type { TranslationCatalog } from '../src/i18n/index.js';

// Every `web-shell` text as seeded, so a screen can be looked at in all three languages without the localization
// service. An app reads them from its own pulled catalogue instead.
import webShell from './web-shell-catalog.json' with { type: 'json' };

type Words = Partial<Record<'en' | 'ru' | 'ka', Record<string, string>>>;

/** The shell's texts, and whatever words a page adds of its own. */
export function previewCatalog(words: Words = {}): TranslationCatalog {
    return {
        ...webShell,
        messages: {
            en: { ...webShell.messages.en, ...words.en },
            ru: { ...webShell.messages.ru, ...words.ru },
            ka: { ...webShell.messages.ka, ...words.ka },
        },
    };
}

/** `&lang=en|ru|ka` in the address. */
export function previewLocale(fallback = 'ka'): string {
    return new URLSearchParams(window.location.search).get('lang') ?? fallback;
}
