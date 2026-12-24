import { isGeorgian } from './is-georgian.js';

/**
 * Names or words joined into one phrase in the reader's language: `ნინო, გიორგი და ანა`. Georgian in every browser. One
 * item reads as itself, and none as an empty string.
 */
export function formatList(items: Iterable<string>, locale: string): string {
    if (!isGeorgian(locale)) return new Intl.ListFormat(locale, { type: 'conjunction' }).format(items);

    const words = [...items];
    const last = words.pop() ?? '';

    return words.length === 0 ? last : `${words.join(', ')} და ${last}`;
}
