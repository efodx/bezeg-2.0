/** Folds case and diacritics so "sirjenje" matches "Širjenje". */
export function normalizeSearchText(value: string) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

/** Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions). */
export function damerauLevenshtein(a: string, b: string) {
    const rows = a.length + 1;
    const cols = b.length + 1;
    const d: number[][] = Array.from({length: rows}, (_, i) => Array.from({length: cols}, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
    for (let i = 1; i < rows; i++) {
        for (let j = 1; j < cols; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
    }
    return d[a.length][b.length];
}

/** Allowed typos for a term: none under 4 letters, one under 8, otherwise two. */
export function allowedTypos(term: string) {
    return term.length >= 8 ? 2 : term.length >= 4 ? 1 : 0;
}

/** 0 = plain substring (current behaviour), 1 = fuzzy, null = no match. */
function termMatch(term: string, haystack: string, words: string[]): 0 | 1 | null {
    if (haystack.includes(term)) return 0;
    const max = allowedTypos(term);
    if (max === 0) return null;
    for (const word of words) {
        // A word, or a word prefix of the term's length (so a half-typed word still matches).
        if (Math.abs(word.length - term.length) <= max && damerauLevenshtein(term, word) <= max) return 1;
        if (word.length > term.length && damerauLevenshtein(term, word.slice(0, term.length)) <= max) return 1;
    }
    return null;
}

/**
 * Filters items whose text matches every query term, exact/prefix matches first, then fuzzy ones.
 * Input order is kept within each group. An empty query returns all items.
 */
export function searchEntries<T>(items: readonly T[], query: string, getText: (item: T) => string): T[] {
    const terms = normalizeSearchText(query.trim()).split(/\s+/).filter(Boolean);
    const exact: T[] = [];
    const fuzzy: T[] = [];
    for (const item of items) {
        const haystack = normalizeSearchText(getText(item));
        const words = haystack.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
        let isFuzzy = false;
        let ok = true;
        for (const term of terms) {
            const m = termMatch(term, haystack, words);
            if (m === null) { ok = false; break; }
            if (m === 1) isFuzzy = true;
        }
        if (ok) (isFuzzy ? fuzzy : exact).push(item);
    }
    return [...exact, ...fuzzy];
}
