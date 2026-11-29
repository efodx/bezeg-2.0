/** What a projective graph's declaration says in the Odčitki card as `data-projective-line` sentences, for tests that used to read the old panel. Test support only. */
import {renderMessage} from '../../localization';
import type {GraphDeclaration} from '../base/declare/graphDeclaration';

interface Declared {
    getDeclaration(): GraphDeclaration | undefined;
}

/** The sentence of that declared note or status line id, or '' when it is not declared. */
export function declaredLine(graph: Declared, name: string): string {
    const declaration = graph.getDeclaration();
    const entry = declaration?.notes?.find(note => note.id === name) ?? declaration?.status?.find(line => line.id === name);
    return entry ? renderMessage(entry.text) : '';
}

/** Every declared sentence as `id=text`, notes then status lines. */
export function declaredLines(graph: Declared): string[] {
    const declaration = graph.getDeclaration();
    return [...(declaration?.notes ?? []), ...(declaration?.status ?? [])].map(entry => `${entry.id}=${renderMessage(entry.text)}`);
}
