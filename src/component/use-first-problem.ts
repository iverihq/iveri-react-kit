import { useEffect, useRef, useState, type RefObject } from 'react';

const WRONG = '[aria-invalid="true"], [data-invalid="true"]';
const CONTROL = 'input, select, textarea, button';

interface FirstProblem<TForm extends HTMLElement> {
    /** Put it on the form, or on whatever holds its fields. */
    formRef: RefObject<TForm | null>;
    /** Call it together with the state change that shows what is wrong. */
    showFirst: () => void;
}

/**
 * Takes the person to the first field with something wrong in it, after a form was refused. The button they pressed may
 * be far below it, out of sight on a phone, and a screen reader hears nothing of a red border.
 *
 * A closed `<details>` around the field is opened first. The kit's fields mark themselves. A field of your own needs
 * `aria-invalid` on its control, or `data-invalid="true"` around several.
 */
export function useFirstProblem<TForm extends HTMLElement = HTMLFormElement>(): FirstProblem<TForm> {
    const formRef = useRef<TForm>(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (attempt === 0) return;

        const wrong = formRef.current?.querySelector<HTMLElement>(WRONG);
        if (wrong === undefined || wrong === null) return;

        // A field in a folded part cannot take the focus before the part is open.
        for (
            let part = wrong.closest('details');
            part !== null;
            part = part.parentElement?.closest('details') ?? null
        ) {
            part.open = true;
        }

        const control = wrong.matches(CONTROL) ? wrong : wrong.querySelector<HTMLElement>(CONTROL);
        // Its label and its refusal are around it, so the middle of the window and not its edge.
        wrong.scrollIntoView({ block: 'center' });
        control?.focus({ preventScroll: true });
    }, [attempt]);

    return {
        formRef,
        showFirst: (): void => {
            setAttempt((count) => count + 1);
        },
    };
}
