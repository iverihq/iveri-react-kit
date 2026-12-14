import { render, type RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';

import { LocaleProvider } from '../i18n/LocaleProvider.js';

// A catalogue with only the messages that carry a value: every other key renders as itself, which is what these
// assertions read.
const CATALOG = {
    generatedAt: '2026-12-14T00:00:00.000Z',
    sourceLocale: 'en',
    versions: {},
    locales: [{ code: 'en', englishName: 'English', nativeName: 'English' }],
    messages: {
        en: {
            'shell.two-factor.challenge.email.sent-wait': 'wait {seconds}',
            'shell.two-factor.refusal.code-incorrect-attempts': 'wrong, {count} left',
            'shell.two-factor.settings.recovery-codes.left': '{count} codes left',
            'shell.two-factor.settings.totp.on-since': 'on since {date}',
        },
    },
};

export function renderWithLocale(node: ReactNode): RenderResult {
    return render(
        <LocaleProvider catalog={CATALOG} storageKey="two-factor-spec">
            {node}
        </LocaleProvider>,
    );
}

/** What an app's client throws for a refusal: a status and identity's details. */
export function refusal(status: number, reason?: string, details: Record<string, unknown> = {}): object {
    return { status, details: reason === undefined ? details : { reason, ...details } };
}

export const LATER = '2099-01-01T00:00:00.000Z';
