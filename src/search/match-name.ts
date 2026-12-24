import { sounds } from './sounds.js';

/** `start`: a word of the name begins with what was typed. `inside`: it only holds it. */
export type NameMatch = 'start' | 'inside';

const plain = (text: string): string => text.trim().toLocaleLowerCase();

const startsAWord = (text: string, start: string): boolean =>
    text.startsWith(start) || text.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(start));

/**
 * Whether a search means the thing with these names, `null` when it does not. Give every language a name was written
 * in: the reader's keyboard does not follow the language of the page. A name is typed from its beginning, so a list
 * puts `start` first.
 *
 * An empty search means everything.
 */
export function matchName(names: readonly string[], search: string): NameMatch | null {
    const written = plain(search);

    if (written === '') return 'start';

    const heard = sounds(search);
    const pairs = names.flatMap((name): (readonly [string, string])[] => [
        [plain(name), written],
        // What is left of a lone sign would be found in everything.
        ...(heard === '' ? [] : [[sounds(name), heard] as const]),
    ]);

    if (pairs.some(([name, wanted]) => startsAWord(name, wanted))) return 'start';

    return pairs.some(([name, wanted]) => name.includes(wanted)) ? 'inside' : null;
}
