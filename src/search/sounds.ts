/**
 * Letters that sound alike, written as one. Somebody types „ხინკალი“, "хинкали", "khinkali" or "xinkali", whichever
 * keyboard is on; the sounds Latin letters cannot tell apart (ც, ჩ, წ, ჭ) are deliberately one.
 */
const LETTERS: Readonly<Record<string, string>> = {
    ...{ ა: 'a', ბ: 'b', გ: 'g', დ: 'd', ე: 'e', ვ: 'v', ზ: 'z', თ: 't', ი: 'i', კ: 'k', ლ: 'l', მ: 'm', ნ: 'n' },
    ...{ ო: 'o', პ: 'p', ჟ: 'z', რ: 'r', ს: 's', ტ: 't', უ: 'u', ფ: 'p', ქ: 'k', ღ: 'g', ყ: 'k', შ: 's', ჩ: 'c' },
    ...{ ც: 'c', ძ: 'z', წ: 'c', ჭ: 'c', ხ: 'h', ჯ: 'j', ჰ: 'h' },
    ...{ а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'z', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l' },
    ...{ м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'p', х: 'h', ц: 'c', ч: 'c', ш: 's' },
    ...{ щ: 's', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'iu', я: 'ia' },
    ...{ x: 'h', w: 'c', q: 'k', f: 'p', y: 'i' },
};

const PAIRS: Readonly<Record<string, string>> = {
    ...{ kh: 'h', gh: 'g', ch: 'c', sh: 's', zh: 'z', dz: 'z', ts: 'c', tz: 'c', ph: 'p', th: 't', dj: 'j', дж: 'j' },
    ...{ дз: 'z' },
};

/** What a text sounds like, whichever of the three alphabets it is written in. Only for comparing, never for showing. */
export function sounds(text: string): string {
    return text
        .trim()
        .toLocaleLowerCase()
        .replace(/kh|gh|ch|sh|zh|dz|ts|tz|ph|th|dj|дж|дз/gu, (pair) => PAIRS[pair] ?? pair)
        .replace(/./gu, (letter) => LETTERS[letter] ?? letter)
        .replace(/(\p{L})\1+/gu, '$1');
}
