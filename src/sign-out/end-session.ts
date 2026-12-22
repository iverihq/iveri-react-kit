/** How long to wait before the second and third tries: long enough for a dropped connection or a restarting server. */
const RETRY_DELAYS_MS = [500, 1_500];

/**
 * How long a person waits before being told. A BFF gives identity five seconds before it answers without it, so a
 * healthy one always answers inside this.
 */
const DEADLINE_MS = 10_000;

interface EndSessionOptions {
    /** Stops the retries: the session ended another way, and the next sign-out would be somebody else's. */
    signal: AbortSignal;
    /** Told when a request answers after this gave up on it: the session is gone after all. */
    onLateEnd: () => void;
}

type Outcome = 'ended' | 'refused' | 'unanswered';

/**
 * Ends the session at the app's BFF, trying again briefly. Answers whether it is over; never throws.
 *
 * - Any success is the end, and so is a **401**: there was no session left to end.
 * - No answer (a client's status 0, or an error without a status) and a 5xx are tried again.
 * - Any other 4xx (the BFF's CSRF refusal, a rate limit) would be refused again at once, so it is not.
 */
export async function endSession(
    request: () => Promise<unknown>,
    { signal, onLateEnd }: EndSessionOptions,
): Promise<boolean> {
    let hasGivenUp = false;

    const attempt = async (): Promise<Outcome> => {
        const outcome = await outcomeOf(request);

        if (outcome === 'ended' && hasGivenUp) onLateEnd();

        return outcome;
    };

    const attempts = async (): Promise<boolean> => {
        for (const delayMs of [...RETRY_DELAYS_MS, null]) {
            const outcome = await attempt();

            if (outcome !== 'unanswered' || delayMs === null) return outcome === 'ended';

            await new Promise((resolve) => setTimeout(resolve, delayMs));

            if (hasGivenUp || signal.aborted) return false;
        }

        return false;
    };

    let deadline: ReturnType<typeof setTimeout> | undefined;
    const isOver = await Promise.race([
        attempts(),
        new Promise<false>((resolve) => {
            deadline = setTimeout(() => {
                hasGivenUp = true;
                resolve(false);
            }, DEADLINE_MS);
        }),
    ]);

    clearTimeout(deadline);

    return isOver;
}

async function outcomeOf(request: () => Promise<unknown>): Promise<Outcome> {
    try {
        await request();

        return 'ended';
    } catch (error: unknown) {
        const status = statusOf(error);

        if (status === 401) return 'ended';

        return status !== null && status >= 400 && status < 500 ? 'refused' : 'unanswered';
    }
}

/** Every app's client puts the answer's status on its error, 0 when no server was reached. */
function statusOf(error: unknown): number | null {
    return typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number'
        ? error.status
        : null;
}
