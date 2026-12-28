import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';

import { LAPTOP, PHONE, useBrowser } from './browser.js';

interface Stop {
    /** The element's name as a person knows it, cut short. */
    name: string;
    role: string;
    hasMark: boolean;
    isReachable: boolean;
}

/** Where focus is, whether the screen shows it, and whether something else is drawn over it. */
async function currentStop(page: Page): Promise<Stop | null> {
    const stop = await page.evaluate(() => {
        const element = document.activeElement;
        if (!(element instanceof HTMLElement) || element === document.body) return null;

        // The kit marks a radio's label, since the radio itself is not drawn.
        const marked = element.matches('input[type="radio"]') ? (element.closest('label') ?? element) : element;
        const box = marked.getBoundingClientRect();
        // Three points across its middle: a corner may be rounded, and a long row may run under a badge.
        const onTop = [0.25, 0.5, 0.75].some((part) => {
            const top = document.elementFromPoint(box.left + box.width * part, box.top + box.height / 2);

            return top !== null && (marked.contains(top) || top.contains(marked));
        });
        const left = Math.max(0, box.left - 6);
        const top = Math.max(0, box.top - 6);

        return {
            name: (element.getAttribute('aria-label') ?? element.textContent).trim().slice(0, 40),
            role: element.getAttribute('role') ?? element.tagName.toLowerCase(),
            isReachable: onTop && box.width > 0 && box.height > 0,
            clip: {
                x: left,
                y: top,
                width: Math.max(1, Math.min(window.innerWidth, box.right + 6) - left),
                height: Math.max(1, Math.min(window.innerHeight, box.bottom + 6) - top),
            },
        };
    });
    if (stop === null) return null;

    // Pictures, not styles: a ring that a rounded list cuts off is there in the styles and not on the screen.
    const { clip, ...rest } = stop;
    const focused = await page.screenshot({ clip });
    const element = await page.evaluateHandle(() => document.activeElement as HTMLElement);
    await element.evaluate((node) => {
        node.blur();
    });
    const blurred = await page.screenshot({ clip });
    await element.evaluate((node) => {
        node.focus({ preventScroll: true });
    });

    return { ...rest, hasMark: !focused.equals(blurred) };
}

/** Tab from the top of the page until it leaves the page or comes round again. */
async function walk(page: Page, key: 'Tab' | 'Shift+Tab' = 'Tab', limit = 120): Promise<Stop[]> {
    const stops: Stop[] = [];
    for (let presses = 0; presses < limit; presses += 1) {
        await page.keyboard.press(key);
        const isKnown = await page.evaluate(() => {
            const element = document.activeElement;
            if (element === null || element === document.body) return true;
            if (element.hasAttribute('data-walked')) return true;
            element.setAttribute('data-walked', '');

            return false;
        });
        if (isKnown) break;

        const stop = await currentStop(page);
        if (stop !== null) stops.push(stop);
    }

    return stops;
}

const focusedName = (page: Page): Promise<string> =>
    page.evaluate(() => {
        const element = document.activeElement;

        return element === null || element === document.body
            ? ''
            : (element.getAttribute('aria-label') ?? element.textContent).trim();
    });

const isFocusIn = (page: Page, selector: string): Promise<boolean> =>
    page.evaluate((inside) => document.activeElement?.closest(inside) !== null, selector);

/** Chrome sends the second `down` of a key that is still down as a repeat, as a slow release does. */
async function hold(page: Page, key = 'Enter'): Promise<void> {
    for (let repeats = 0; repeats < 12; repeats += 1) await page.keyboard.down(key);
    await page.keyboard.up(key);
}

/** Presses Tab until focus is on the control of that name. */
async function tabTo(page: Page, name: string | RegExp): Promise<void> {
    for (let presses = 0; presses < 80; presses += 1) {
        await page.keyboard.press('Tab');
        const focused = await focusedName(page);
        if (typeof name === 'string' ? focused === name : name.test(focused)) return;
    }
    throw new Error(`Tab never reached ${String(name)}`);
}

describe('the kit by keyboard alone', () => {
    const open = useBrowser();

    it.each(
        [
            '?',
            '?parts',
            '?shell',
            '?shell=admin',
            '?layout&lang=ka',
            '?dialog',
            '?chart',
            '?page-error=admin',
            '?pages',
        ].flatMap((address) => [PHONE, LAPTOP].map((size) => ({ address, size, width: size.width }))),
    )('marks every stop of $address at $width and hides none behind a bar', async ({ address, size }) => {
        const page = await open(address, { size });
        const forwards = await walk(page);
        await page.evaluate(() => {
            for (const element of document.querySelectorAll('[data-walked]')) element.removeAttribute('data-walked');
        });
        const backwards = await walk(page, 'Shift+Tab');

        expect(forwards.length).toBeGreaterThan(1);
        expect([...forwards, ...backwards].filter((stop) => !stop.hasMark || !stop.isReachable)).toEqual([]);
        await page.close();
    });

    it.each([
        ['?shell', PHONE],
        ['?shell', LAPTOP],
        ['?shell=admin', PHONE],
        ['?shell=admin', LAPTOP],
        ['?pages', PHONE],
    ])('offers to skip the menu first in %s, and goes to the page', async (address, size) => {
        const page = await open(address, { size });
        await page.keyboard.press('Tab');
        expect(await focusedName(page)).toBe('გვერდის შიგთავსზე გადასვლა');

        await page.keyboard.press('Enter');
        expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('MAIN');
        expect(page.url()).not.toContain('#');
        await page.close();
    });

    it.each([
        ['?shell', 'მთავარი · HR'],
        ['?shell=admin', 'შვებულების წესები და გამონაკლისები · კლინიკის მართვის პანელი'],
    ])('names the tab in %s after the open page', async (address, title) => {
        const page = await open(address);
        await expect.poll(() => page.title()).toBe(title);
        await page.close();
    });

    it.each([PHONE, LAPTOP])('opens the account menu, walks it and gives focus back', async (size) => {
        const page = await open('?shell', { size });
        await tabTo(page, /ანგარიში/u);
        const button = await focusedName(page);
        await page.keyboard.press('Enter');
        await page.keyboard.press('Tab');
        expect(await focusedName(page)).toBe('ენა');
        await page.keyboard.press('Tab');
        expect(await focusedName(page)).toBe('გასვლა');

        await page.keyboard.press('Escape');
        expect(await focusedName(page)).toBe(button);
        expect(await page.getByRole('button', { name: 'გასვლა' }).count()).toBe(0);

        await page.keyboard.press('Enter');
        await page.keyboard.press('Shift+Tab');
        expect(await page.getByRole('button', { name: 'გასვლა' }).count()).toBe(0);
        await page.close();
    });

    it('drives the search box with the arrows and gives focus back to its button', async () => {
        const page = await open('?shell=admin');
        await tabTo(page, /^ძებნა/u);
        await page.keyboard.press('Enter');
        const active = (): Promise<string | undefined> =>
            page.evaluate(() => {
                const id = document.activeElement?.getAttribute('aria-activedescendant');

                return document.getElementById(id ?? '')?.textContent;
            });
        const first = await active();
        await page.keyboard.press('ArrowDown');
        expect(await active()).not.toBe(first);

        await page.keyboard.press('Tab');
        expect(await isFocusIn(page, '[role="dialog"]')).toBe(true);

        await page.keyboard.press('Escape');
        expect(await page.getByRole('dialog').count()).toBe(0);
        expect(await focusedName(page)).toMatch(/^ძებნა/u);
        await page.close();
    });

    it('chooses nothing in the search box with an Enter that is still held from opening it', async () => {
        const page = await open('?shell=admin');
        const title = await page.title();
        await tabTo(page, /^ძებნა/u);
        await hold(page);
        expect(await page.getByRole('dialog').count()).toBe(1);
        expect(await page.title()).toBe(title);

        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await hold(page);
        await expect.poll(() => page.title()).toContain('Правила отсутствий');
        expect(await page.getByRole('dialog').count()).toBe(0);
        await page.close();
    });

    it('keeps the menu button whole beside a long page name', async () => {
        const page = await open('?shell=admin', { size: { width: 320, height: 700 } });
        const width = await page.getByRole('button', { name: 'მენიუ' }).evaluate((button) => {
            const name = button.nextElementSibling?.querySelector('span:last-child');
            if (name) name.textContent = 'მაგიდები და კოდები და შეტყობინებები';

            return button.getBoundingClientRect().width;
        });
        expect(width).toBe(40);
        await page.close();
    });

    it('keeps focus in the drawer and gives it back to the menu button', async () => {
        const page = await open('?shell=admin', { size: PHONE });
        await tabTo(page, 'მენიუ');
        await page.keyboard.press('Enter');
        for (let presses = 0; presses < 12; presses += 1) {
            expect(await isFocusIn(page, '[role="dialog"]')).toBe(true);
            await page.keyboard.press('Tab');
        }
        await page.keyboard.press('Escape');
        expect(await page.getByRole('dialog').count()).toBe(0);
        expect(await focusedName(page)).toBe('მენიუ');
        await page.close();
    });

    it('keeps focus in the phone bar’s More and gives it back', async () => {
        const page = await open('?shell', { size: PHONE });
        await tabTo(page, 'მეტი');
        await page.keyboard.press('Enter');
        for (let presses = 0; presses < 5; presses += 1) {
            expect(await isFocusIn(page, '[role="dialog"]')).toBe(true);
            await page.keyboard.press('Tab');
        }
        await page.keyboard.press('Escape');
        expect(await focusedName(page)).toBe('მეტი');
        await page.close();
    });

    it.each([
        { name: 'a form', button: 'კლიენტის დამატება' },
        { name: 'a confirmation', button: 'კლიენტის წაშლა' },
    ])('keeps focus in the dialog of $name, shows it, and gives it back to the button', async ({ button }) => {
        const page = await open('?dialog');
        await tabTo(page, button);
        await page.keyboard.press('Enter');
        await page.locator('dialog[open]').waitFor();
        const stops: Stop[] = [];
        for (let presses = 0; presses < 12; presses += 1) {
            // Between the last control and the first the browser itself takes a turn, which is not the page behind.
            const stop = await currentStop(page);
            if (stop !== null && stop.role !== 'dialog' && stop.role !== 'alertdialog') {
                expect(await isFocusIn(page, 'dialog[open]')).toBe(true);
                stops.push(stop);
            }
            await page.keyboard.press('Tab');
        }
        expect(stops.length).toBeGreaterThan(2);
        expect(stops.filter((stop) => !stop.hasMark || !stop.isReachable)).toEqual([]);

        await page.keyboard.press('Escape');
        expect(await page.locator('dialog[open]').count()).toBe(0);
        expect(await focusedName(page)).toBe(button);
        await page.close();
    });

    it('keeps the place of a button that waits for its answer', async () => {
        const page = await open('?dialog');
        await tabTo(page, 'კლიენტის წაშლა');
        await page.keyboard.press('Enter');
        const confirm = page.locator('dialog[open]').getByRole('button', { name: 'კლიენტის წაშლა' });
        await confirm.focus();
        await page.keyboard.press('Enter');

        expect(await confirm.getAttribute('aria-busy')).toBe('true');
        expect(await focusedName(page)).toBe('კლიენტის წაშლა');

        await page.getByRole('alert').waitFor();
        expect(await focusedName(page)).toBe('კლიენტის წაშლა');
        await page.close();
    });

    it('goes to the other button at either end of a list', async () => {
        const page = await open('?parts');
        await tabTo(page, 'შემდეგი');
        await page.keyboard.press('Enter');
        await expect.poll(() => focusedName(page)).toBe('წინა');
        await page.keyboard.press('Enter');
        await expect.poll(() => focusedName(page)).toBe('შემდეგი');
        await page.close();
    });

    it('takes a held Enter for the one press it is, when a window opens and when it closes', async () => {
        const page = await open('?dialog');
        const question = page.locator('dialog[open]');
        const archived = page.getByRole('status').filter({ hasText: 'არქივშია' });

        await tabTo(page, 'კლიენტის არქივში გადატანა');
        await hold(page);
        expect(await question.count()).toBe(1);
        expect(await archived.textContent()).toContain('0');

        await hold(page);
        expect(await question.count()).toBe(0);
        expect(await archived.textContent()).toContain('1');

        await tabTo(page, 'კლიენტის წაშლა');
        await hold(page);
        expect(await question.count()).toBe(1);
        expect(await focusedName(page)).toBe('დატოვება');
        await hold(page);
        expect(await question.count()).toBe(0);

        // A new press in a field of several lines is held as long as the person likes.
        await page.getByRole('button', { name: 'კლიენტის დამატება' }).click();
        const note = question.locator('textarea').first();
        await note.focus();
        await hold(page);
        expect(await note.inputValue()).toBe('\n'.repeat(12));
        await page.close();
    });

    describe('from page to page', () => {
        const place = (page: Page): Promise<string> =>
            page.evaluate(
                () => `${document.activeElement?.tagName} ${document.activeElement?.textContent.slice(0, 40)}`,
            );
        const scrolled = (page: Page): Promise<number> => page.evaluate(() => Math.round(window.scrollY));

        it('begins at the heading when the link that opened the page stays', async () => {
            const page = await open('?pages');
            await page.evaluate(() => {
                window.scrollTo(0, 600);
            });
            await tabTo(page, 'ახალი კამპანია');
            await page.keyboard.press('Enter');
            // The page draws one heading while it loads and another one after that.
            await expect.poll(() => place(page)).toBe('H1 იტვირთება');
            await expect.poll(() => place(page)).toBe('H1 ახალი კამპანია');
            expect(await scrolled(page)).toBe(0);

            await page.keyboard.press('Shift+Tab');
            expect(await focusedName(page)).toBe('კამპანიები');
            await page.close();
        });

        it('waits at the page for a heading that comes late', async () => {
            const page = await open('?pages');
            await tabTo(page, 'კამპანიები');
            await page.keyboard.press('Enter');
            await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('MAIN');
            await expect.poll(() => place(page)).toBe('H1 კამპანიები');
            await page.close();
        });

        it('leaves the reader where they were after a filter and after Back', async () => {
            const page = await open('?pages');
            await tabTo(page, 'მხოლოდ ღია');
            await page.keyboard.press('Enter');
            expect(page.url()).toMatch(/\?open$/u);
            expect(await focusedName(page)).toBe('მხოლოდ ღია');

            const link = page.locator('header').getByRole('link', { name: 'კამპანიები' });
            await link.focus();
            await page.keyboard.press('Enter');
            await expect.poll(() => place(page)).toBe('H1 კამპანიები');
            await link.focus();
            await page.goBack();
            await page.getByRole('heading', { level: 1, name: 'შენიშვნები' }).waitFor();
            expect(await focusedName(page)).toBe('კამპანიები');
            await page.close();
        });

        it('begins at the page when the pressed row and the heading are hidden with their list', async () => {
            const page = await open('?pages', { size: PHONE });
            await tabTo(page, 'შეტყობინებები');
            await page.keyboard.press('Enter');
            await expect.poll(() => place(page)).toBe('H1 შეტყობინებები');

            await tabTo(page, 'ნინო ბერიძე');
            await page.keyboard.press('Enter');
            await page.getByText('გამარჯობა').waitFor();
            expect(await page.locator('[data-list]').isVisible()).toBe(false);
            expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('MAIN');
            await page.keyboard.press('Tab');
            expect(await focusedName(page)).toBe('უკან');

            await page.keyboard.press('Enter');
            await expect.poll(() => place(page)).toBe('H1 შეტყობინებები');
            await page.close();
        });

        it('leaves the focus on a row whose list stays beside what it opened', async () => {
            const page = await open('?pages');
            await tabTo(page, 'შეტყობინებები');
            await page.keyboard.press('Enter');
            await tabTo(page, 'ნინო ბერიძე');
            await page.keyboard.press('Enter');
            await page.getByText('გამარჯობა').waitFor();
            expect(await focusedName(page)).toBe('ნინო ბერიძე');
            await page.close();
        });

        it('begins at the heading for a page opened from the search box and from the phone bar’s More', async () => {
            const admin = await open('?shell=admin');
            await tabTo(admin, /^ძებნა/u);
            await admin.keyboard.press('Enter');
            await admin.keyboard.press('Enter');
            await expect.poll(() => place(admin)).toBe('H1 მიმოხილვა');
            await admin.close();

            const phone = await open('?shell', { size: PHONE });
            await tabTo(phone, 'მეტი');
            await phone.keyboard.press('Enter');
            await phone.keyboard.press('Enter');
            await expect.poll(() => place(phone)).toBe('H1 მთავარი');
            await phone.close();
        });
    });

    describe('a question in the page', () => {
        const notes = (page: Page): Promise<number> => page.locator('[data-notes] > li').count();

        it('is not answered by a held Enter, whichever button comes first', async () => {
            const page = await open('?pages');
            await tabTo(page, 'წაშლა: დარეკვა ორშაბათს');
            await hold(page);
            expect(await page.locator('[data-question]').count()).toBe(1);
            expect(await notes(page)).toBe(3);
            await page.close();
        });

        it('starts on the way out, and gives the place back to the button', async () => {
            const page = await open('?pages');
            const button = 'წაშლა: დოკუმენტების გაგზავნა';
            await tabTo(page, button);
            await hold(page);
            const question = page.getByRole('alertdialog');
            expect(await question.count()).toBe(1);
            expect(await focusedName(page)).toBe('უკან');

            await hold(page);
            expect(await question.count()).toBe(0);
            await expect.poll(() => focusedName(page)).toBe(button);

            await page.keyboard.press('Enter');
            await page.keyboard.press('Escape');
            expect(await question.count()).toBe(0);
            expect(await notes(page)).toBe(3);

            await page.keyboard.press('Enter');
            await page.keyboard.press('Shift+Tab');
            await page.keyboard.press('Enter');
            await expect.poll(() => notes(page)).toBe(2);
            await expect.poll(() => focusedName(page)).toBe('წაშლა: შეხვედრის დანიშვნა');
            await page.close();
        });

        it('stays with the reason when it did not work', async () => {
            const page = await open('?pages');
            await tabTo(page, 'წაშლა: შეხვედრის დანიშვნა');
            await page.keyboard.press('Enter');
            await page.keyboard.press('Shift+Tab');
            await page.keyboard.press('Enter');
            await page.getByRole('alert').waitFor();
            expect(await focusedName(page)).toBe('წაშლა');
            await page.close();
        });

        it('is not answered by the second press of a double one', async () => {
            const page = await open('?pages');
            await page.getByRole('button', { name: 'წაშლა: დოკუმენტების გაგზავნა' }).click();
            // The second click of two, on the answer that is drawn where the button was.
            await page
                .getByRole('alertdialog')
                .getByRole('button', { name: 'წაშლა' })
                .dispatchEvent('click', { detail: 2 });
            await page.waitForTimeout(500);
            expect(await notes(page)).toBe(3);
            await page.close();
        });
    });

    it('goes into a form that a key has opened in the page, and not into one that a finger has', async () => {
        const page = await open('?pages', { size: PHONE });
        await tabTo(page, 'შენიშვნის დამატება');
        await hold(page);
        const form = page.locator('form');
        expect(await form.count()).toBe(1);
        await expect.poll(() => isFocusIn(page, 'form')).toBe(true);

        // The next Enter is a new press, and sends it.
        await page.keyboard.press('Enter');
        expect(await form.count()).toBe(0);

        await page.getByRole('button', { name: 'შენიშვნის დამატება' }).click();
        await form.waitFor();
        await page.waitForTimeout(100);
        expect(await isFocusIn(page, 'form')).toBe(false);
        await page.close();
    });

    it.each(
        [320, 360, 375].flatMap((width) =>
            [
                ['?shell', 'ka'],
                ['?shell=finance', 'ka'],
                ['?shell=finance', 'ru'],
            ].map(([address, language]) => ({ width, address, language })),
        ),
    )('breaks no word of the phone bar in $address, $language at $width', async ({ width, address, language }) => {
        const page = await open(`${address}&lang=${language}`, { size: { width, height: 700 } });
        const broken = await page.locator('nav.fixed span[title]').evaluateAll((labels) =>
            labels
                .filter((label) => {
                    const text = document.createRange();
                    text.selectNodeContents(label);
                    const lines = new Set(Array.from(text.getClientRects(), (box) => Math.round(box.top))).size;

                    return lines > label.textContent.split(' ').length;
                })
                .map((label) => label.textContent),
        );
        expect(broken).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        await page.close();
    });

    it('opens the folded part around a refused field and goes into the field', async () => {
        const page = await open('?parts', { size: PHONE });
        await tabTo(page, 'შენახვა');
        await page.keyboard.press('Enter');

        await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-invalid'))).toBe('true');
        expect(await page.locator('details').first().getAttribute('open')).not.toBeNull();
        await page.close();
    });

    it('presses a table row that has something to open', async () => {
        const page = await open('?layout&lang=ka');
        for (let presses = 0; presses < 80; presses += 1) {
            await page.keyboard.press('Tab');
            if (await page.evaluate(() => document.activeElement?.tagName === 'TR')) break;
        }
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-selected'))).toBe('true');
        await page.close();
    });

    it('leaves the error page by keyboard', async () => {
        const page = await open('?page-error');
        await tabTo(page, 'მთავარ გვერდზე გადასვლა');
        await page.keyboard.press('Enter');
        await page.getByText('This page works.').waitFor();
        await page.close();
    });

    it.each(['ka', 'ru', 'en'])('gives the link under the sign-in form room for a finger, in %s', async (language) => {
        const page = await open(`?two-factor&lang=${language}`, { size: PHONE });
        const box = await page.locator('main a[href="#"]').boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(24);
        await page.close();
    });
});
