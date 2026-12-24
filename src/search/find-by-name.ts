import { matchName } from './match-name.js';

/** The items a search means: those with a word that starts so first, and otherwise in the order they came. */
export function findByName<T>(items: readonly T[], search: string, namesOf: (item: T) => readonly string[]): T[] {
    const starting: T[] = [];
    const holding: T[] = [];

    for (const item of items) {
        const match = matchName(namesOf(item), search);

        if (match === 'start') starting.push(item);
        else if (match === 'inside') holding.push(item);
    }

    return [...starting, ...holding];
}
