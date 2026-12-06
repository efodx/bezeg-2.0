export const MATURA_RETURN_SEARCH = '?from=matura';
export const MATURA_PATH_RETURN = '/bezeg-2.0/learn?path=matura#functions';

/** Only this known marker may be carried into Guided example reading history. */
export function hasMaturaReturn(search: string): boolean {
    return new URLSearchParams(search).get('from') === 'matura';
}

export function chapterReadingPath(pathname: string, search: string, hash: string): string {
    return `${pathname}${hasMaturaReturn(search) ? MATURA_RETURN_SEARCH : ''}${hash}`;
}

/** Carry the one recognized curriculum-return marker through an authored Guided example launch. */
export function withMaturaReturn(path: string, sourceSearch: string): string {
    if (!hasMaturaReturn(sourceSearch)) return path;
    const hashIndex = path.indexOf('#');
    const hash = hashIndex < 0 ? '' : path.slice(hashIndex);
    const beforeHash = hashIndex < 0 ? path : path.slice(0, hashIndex);
    const queryIndex = beforeHash.indexOf('?');
    const pathname = queryIndex < 0 ? beforeHash : beforeHash.slice(0, queryIndex);
    const query = new URLSearchParams(queryIndex < 0 ? '' : beforeHash.slice(queryIndex + 1));
    query.set('from', 'matura');
    return `${pathname}?${query.toString()}${hash}`;
}
