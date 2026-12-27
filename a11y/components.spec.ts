import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';

import { faultsOf, LAPTOP, PHONE, useBrowser } from './browser.js';

interface Screen {
    name: string;
    address: string;
    /** The languages the screen is written in. */
    languages?: readonly string[];
    sizes?: readonly (typeof PHONE)[];
    /** Brings the screen to the state it is checked in: a dialog opened, a form refused. */
    prepare?: (page: Page) => Promise<void>;
}

const press = (page: Page, name: string | RegExp): Promise<void> => page.getByRole('button', { name }).first().click();

const SCREENS: readonly Screen[] = [
    { name: 'the gallery', address: '?', languages: ['en'] },
    { name: 'every other component', address: '?parts', languages: ['ka', 'ru', 'en'] },
    { name: 'sign-in that cannot be reached', address: '?parts=unavailable' },
    { name: 'the charts', address: '?chart' },
    { name: 'the product frame', address: '?shell' },
    { name: 'the admin frame', address: '?shell=admin' },
    { name: 'a site with a header of its own', address: '?pages', languages: ['ka', 'ru'] },
    {
        name: 'a question in the page',
        address: '?pages',
        languages: ['ka', 'ru'],
        prepare: async (page) => {
            await page.locator('[data-notes] button').nth(1).click();
            await page.getByRole('alertdialog').waitFor();
        },
    },
    { name: 'tabs and a table at their longest', address: '?layout', languages: ['ka', 'ru'] },
    { name: 'a page that failed', address: '?page-error' },
    { name: 'a page that failed in the admin frame', address: '?page-error=admin' },
    {
        name: 'the second step of signing in',
        address: '?two-factor',
        prepare: (page) => press(page, /ask for a code/u),
    },
    { name: 'the required setup', address: '?two-factor', prepare: (page) => press(page, /requires setup/u) },
    { name: 'the two-step settings', address: '?two-factor=settings' },
    { name: 'the two-step settings, unconfirmed', address: '?two-factor=settings-unconfirmed' },
    { name: 'the workspace rule', address: '?two-factor=workspace' },
    { name: 'the workspace rule, locked', address: '?two-factor=workspace-locked' },
    { name: 'a dialog with a form', address: '?dialog', prepare: (page) => press(page, 'კლიენტის დამატება') },
    { name: 'a confirmation', address: '?dialog', prepare: (page) => press(page, 'კლიენტის წაშლა') },
    {
        name: 'a sign-out that failed',
        address: '?sign-out',
        prepare: async (page) => {
            await press(page, /Nino|ანგარიში/u);
            await press(page, 'გასვლა');
            await page.getByRole('button', { name: 'სისტემაში დარჩენა' }).waitFor({ timeout: 15_000 });
        },
    },
    {
        name: 'the account menu',
        address: '?shell',
        prepare: (page) => press(page, /Nino|ანგარიში/u),
    },
    { name: 'the phone bar’s More', address: '?shell', sizes: [PHONE], prepare: (page) => press(page, 'მეტი') },
    { name: 'the laptop bar’s More', address: '?layout', sizes: [LAPTOP], prepare: (page) => press(page, 'მეტი') },
    { name: 'the drawer', address: '?shell=admin', sizes: [PHONE], prepare: (page) => press(page, 'მენიუ') },
    {
        name: 'the command palette',
        address: '?shell=admin',
        prepare: async (page) => {
            await page.keyboard.press('ControlOrMeta+k');
            await page.getByRole('dialog').waitFor();
        },
    },
    {
        name: 'the details under a table row',
        address: '?layout',
        sizes: [LAPTOP],
        prepare: async (page) => {
            const toggle = page.getByRole('button', { name: 'დეტალების ჩვენება' }).first();
            if (await toggle.isVisible()) await toggle.click();
        },
    },
];

describe('axe over the preview', () => {
    const open = useBrowser();
    const cases = SCREENS.flatMap(({ languages = ['ka'], sizes = [PHONE, LAPTOP], ...screen }) =>
        languages.flatMap((language) => sizes.map((size) => ({ ...screen, language, size, width: size.width }))),
    );

    it.each(cases)('finds nothing in $name, $language at $width', async ({ address, language, size, prepare }) => {
        const page = await open(`${address}&lang=${language}`, { size });
        await prepare?.(page);
        await page.waitForTimeout(300);

        expect(await faultsOf(page)).toEqual([]);
        await page.close();
    });
});
