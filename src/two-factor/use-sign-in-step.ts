import { useCallback, useState } from 'react';

import { signInStepOf, type SignInStep, type TwoFactorEnrollmentAnswer } from './sign-in-step.js';
import type { TwoFactorChallenge } from './two-factor.type.js';

type PendingStep = Exclude<SignInStep<never>, { kind: 'signed-in' }>;

/** The `web-shell` heading for the step a sign-in is on, for `SignInLayout`'s `heading`. */
const HEADING_KEY: Readonly<Record<PendingStep['kind'], string>> = {
    'two-factor': 'shell.two-factor.challenge.heading',
    'two-factor-enrollment': 'shell.two-factor.enrollment.heading',
};

/**
 * The sign-in page's memory of where it is: the password form, or a second step it has been sent to.
 *
 * `take(answer)` reads what the BFF answered the password with and returns the principal when that signed the person
 * in, or null when a second step is now showing. `restart()` goes back to the password.
 */
export function useSignInStep<TPrincipal extends object>(): {
    pending: PendingStep | null;
    headingKey: string | null;
    take: (
        answer: TPrincipal | { twoFactor: TwoFactorChallenge } | { twoFactorEnrollment: TwoFactorEnrollmentAnswer },
    ) => TPrincipal | null;
    restart: () => void;
} {
    const [pending, setPending] = useState<PendingStep | null>(null);

    const take = useCallback(
        (
            answer: TPrincipal | { twoFactor: TwoFactorChallenge } | { twoFactorEnrollment: TwoFactorEnrollmentAnswer },
        ): TPrincipal | null => {
            const step = signInStepOf<TPrincipal>(answer);

            if (step.kind === 'signed-in') {
                setPending(null);

                return step.principal;
            }

            setPending(step);

            return null;
        },
        [],
    );

    const restart = useCallback((): void => setPending(null), []);

    return { pending, headingKey: pending === null ? null : HEADING_KEY[pending.kind], take, restart };
}
