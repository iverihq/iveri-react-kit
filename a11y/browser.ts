import axe from 'axe-core';
import { chromium, type Browser, type Page } from 'playwright-core';
import { afterAll, beforeAll, inject } from 'vitest';

export const PHONE = { width: 375, height: 812 };
export const LAPTOP = { width: 1280, height: 800 };

interface OpenOptions {
    size?: { width: number; height: number };
    /** Off by default, so nothing is read or measured in the middle of a transition. */
    hasMotion?: boolean;
}

/** One Chrome for a spec file, and a clean page for each `open`. */
export function useBrowser(): (address: string, options?: OpenOptions) => Promise<Page> {
    let browser: Browser | undefined;

    beforeAll(async () => {
        browser = await chromium.launch({ channel: 'chrome' });
    });

    afterAll(async () => {
        await browser?.close();
    });

    return async (address, { size = LAPTOP, hasMotion = false } = {}) => {
        if (browser === undefined) throw new Error('Chrome is not open yet');

        const page = await browser.newPage({
            viewport: size,
            reducedMotion: hasMotion ? 'no-preference' : 'reduce',
        });
        page.setDefaultTimeout(5_000);
        await page.goto(`${inject('previewUrl')}${address}`, { waitUntil: 'load' });
        await page.locator('#root > *').first().waitFor();
        await page.evaluate(async () => {
            await document.fonts.ready;
        });

        return page;
    };
}

/** What axe finds on the page as it is now, one line for each element, short enough to act on. */
export async function faultsOf(page: Page): Promise<string[]> {
    await page.evaluate(axe.source);

    return page.evaluate(async () => {
        const { axe: loaded } = window as unknown as { axe: typeof axe };
        const result = await loaded.run(document, { resultTypes: ['violations'] });

        return result.violations.flatMap((violation) =>
            violation.nodes.map((node) => {
                const why = [...node.any, ...node.all, ...node.none].map((check) => check.message).join(' ');

                return `${violation.id}: ${node.html.slice(0, 160)} (${why.slice(0, 200)})`;
            }),
        );
    });
}
