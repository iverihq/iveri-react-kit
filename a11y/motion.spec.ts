import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';

import { LAPTOP, useBrowser } from './browser.js';

const NARROW = { width: 900, height: 800 };

declare global {
    interface Window {
        menuFrames: string[];
    }
}

/** Where the menu ends and where the page begins, whenever either changes: "256 256", or "0 0" for a closed drawer. */
async function watch(page: Page): Promise<void> {
    await page.evaluate(() => {
        window.menuFrames = [];
        const read = (): void => {
            const menu = document.querySelector('[role="complementary"], [role="dialog"]');
            const content = document.querySelector('main')?.parentElement;
            if (menu instanceof HTMLElement && content instanceof HTMLElement) {
                const right = Math.max(0, Math.round(menu.getBoundingClientRect().right));
                const state = `${right} ${Math.round(Number.parseFloat(getComputedStyle(content).paddingLeft))}`;
                if (window.menuFrames.at(-1) !== state) window.menuFrames.push(state);
            }
            requestAnimationFrame(read);
        };
        requestAnimationFrame(read);
    });
    await page.waitForTimeout(100);
}

const framesAfter = async (page: Page, act: () => Promise<void>): Promise<string[]> => {
    await page.evaluate(() => {
        window.menuFrames = [];
    });
    await act();
    await page.waitForTimeout(500);

    return page.evaluate(() => window.menuFrames);
};

describe('the admin frame’s menu', () => {
    const open = useBrowser();

    it('is in place at the first paint, with nothing moving', async () => {
        const page = await open('?shell=admin', { hasMotion: true });
        const moving = await page.evaluate(() =>
            document.getAnimations().map((animation) => (animation as CSSTransition).transitionProperty),
        );
        expect(moving).toEqual([]);
        await page.close();
    });

    it('never lies over the page while the window crosses 1024 pixels', async () => {
        const page = await open('?shell=admin', { size: NARROW, hasMotion: true });
        await watch(page);

        const wider = await framesAfter(page, () => page.setViewportSize(LAPTOP));
        const narrower = await framesAfter(page, () => page.setViewportSize(NARROW));

        expect(wider.at(-1)).toBe('256 256');
        expect(narrower.at(-1)).toBe('0 0');
        for (const frame of [...wider, ...narrower]) expect(['0 0', '256 256']).toContain(frame);
        await page.close();
    });

    it('still folds smoothly when somebody presses the button, the page moving with it', async () => {
        const page = await open('?shell=admin', { hasMotion: true });
        await watch(page);
        const frames = await framesAfter(page, () => page.locator('button[aria-pressed]').click());

        expect(frames.at(-1)).toBe('72 72');
        expect(frames.length).toBeGreaterThan(3);
        for (const frame of frames) {
            const [menu = 0, content = 0] = frame.split(' ').map(Number);
            expect(Math.abs(menu - content)).toBeLessThanOrEqual(1);
        }
        await page.close();
    });

    it('folds at once for somebody who asked for less motion', async () => {
        const page = await open('?shell=admin');
        await watch(page);
        const frames = await framesAfter(page, () => page.locator('button[aria-pressed]').click());

        expect(frames.filter((frame) => frame !== '256 256')).toEqual(['72 72']);
        await page.close();
    });
});
