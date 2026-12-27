import { useEffect } from 'react';

import { ignoreHeldEnter } from './held-enter.js';

/** How long after the press a form may still be drawn, such as one that has to fetch something first. */
const OPENS_WITHIN_MS = 1000;

const FIELD = 'input:not([type="hidden"], :disabled), select:not(:disabled), textarea:not(:disabled)';

/** A press by key, or by a screen reader, on a button that is no tab and sends no form of its own. */
function isOpener(event: MouseEvent): boolean {
    if (event.detail !== 0 || !(event.target instanceof Element)) return false;

    const button = event.target.closest('button');

    return button !== null && button.getAttribute('role') !== 'tab' && button.closest('form, dialog') === null;
}

function openedForm(changes: readonly MutationRecord[]): HTMLFormElement | undefined {
    return changes
        .flatMap(({ addedNodes }) => [...addedNodes])
        .filter((node) => node instanceof Element)
        .map((node) => (node.matches('form') ? node : node.querySelector('form')))
        .find((form): form is HTMLFormElement => form?.isConnected === true && form.closest('dialog') === null);
}

/**
 * Takes somebody without a mouse into the form their press has opened in the page, which can be some way from the button.
 * Used once, at the root of the site. A press by mouse or finger moves nothing.
 *
 * It leaves alone a dialog, which does this itself, a form that has put the focus on one of its own fields, and another
 * page, which begins at its heading.
 */
export function useOpenedForm(): void {
    useEffect(() => {
        let openedUntil = 0;
        let address = '';

        const press = (event: MouseEvent): void => {
            openedUntil = isOpener(event) ? performance.now() + OPENS_WITHIN_MS : 0;
            address = window.location.pathname;
        };
        const observer = new MutationObserver((changes) => {
            if (performance.now() > openedUntil || address !== window.location.pathname) return;

            const form = openedForm(changes);
            const field = form?.querySelector<HTMLElement>(FIELD) ?? null;
            if (form === undefined || field === null) return;

            openedUntil = 0;
            ignoreHeldEnter();
            if (!form.contains(document.activeElement)) field.focus();
        });

        observer.observe(document.body, { childList: true, subtree: true });
        document.addEventListener('click', press, true);

        return (): void => {
            observer.disconnect();
            document.removeEventListener('click', press, true);
        };
    }, []);
}
