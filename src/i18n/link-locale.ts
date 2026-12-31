/** The word a link in the platform's emails uses for the language that email is written in. */
export const LINK_LOCALE_PARAMETER = 'lang';

/**
 * The language a link asks its page to open in (`/confirm-email?workspace=…&token=…&lang=ru`), or null when it names none,
 * one this site does not have, or more than one, which then changes nothing.
 *
 * For a site whose language is in the path, which redirects a link without one. A site that remembers the language under a
 * storage key passes `readsLinkLocale` to `LocaleProvider` instead.
 */
export const linkLocale = <Code extends string>(search: string, known: Iterable<Code>): Code | null => {
    const named = new URLSearchParams(search).getAll(LINK_LOCALE_PARAMETER);
    const asked = named.length === 1 ? named[0]?.toLowerCase() : undefined;

    for (const code of known) {
        if (code === asked) return code;
    }

    return null;
};

/** The same query without the language, every other character as it was: a token must not be written anew. */
export const withoutLinkLocale = (search: string): string => {
    const kept = search
        .replace(/^\?/, '')
        .split('&')
        .filter((part) => part.length > 0 && part.split('=')[0] !== LINK_LOCALE_PARAMETER);

    return kept.length > 0 ? `?${kept.join('&')}` : '';
};
