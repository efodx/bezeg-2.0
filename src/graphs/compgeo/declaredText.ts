/**
 * Test support: the text a declared graph shows in the Odčitki card, read from its declaration (the old per-graph panels are gone).
 * A test calls `showing(graph)` once after it creates the graph; the helpers read that graph's current declaration.
 */
import {isMessageNumber, renderMessage, type Message, type MessageNumber} from '../../localization';
import {formatNumber} from '../../analysis/format';
import type {FormattedValue, GraphDeclaration} from '../base/declare/graphDeclaration';

interface Declares {getDeclaration(): GraphDeclaration | undefined}

let current: Declares | undefined;

/** Makes `graph` the one the helpers read; returns it. */
export function showing<G extends Declares>(graph: G): G {
    current = graph;
    return graph;
}

/** The graph the helpers read (the last one passed to `showing`). */
export function shownGraph<G extends Declares>(): G {
    if (!current) throw new Error('no graph is shown: call showing(graph) first');
    return current as G;
}

const declaration = ():GraphDeclaration | undefined => current?.getDeclaration();

/** The sentence of the note `id`, or `undefined` when the declaration has no such note now. */
export function noteText(id: string): string | undefined {
    const note = declaration()?.notes?.find(candidate => String(candidate.id) === id);
    return note ? renderMessage(note.text) : undefined;
}

/** The ids of the notes now declared, in order. */
export const noteIds = (): string[] => (declaration()?.notes ?? []).map(note => String(note.id));

/** All note sentences joined by a newline. */
export const allNotes = (): string => (declaration()?.notes ?? []).map(note => renderMessage(note.text)).join('\n');

const valueOf = (value: MessageNumber | Message | FormattedValue): string => {
    if ('kind' in value && value.kind === 'formatted') return value.text;
    return isMessageNumber(value as never) ? formatNumber((value as MessageNumber).value, 'sl', (value as MessageNumber).maxDecimals) : renderMessage(value as Message);
};

/** The value text of the readout row `id`, or `undefined` when there is no such row now. */
export function rowValue(id: string): string | undefined {
    const row = (declaration()?.readouts ?? []).flatMap(group => group.rows).find(candidate => String(candidate.id) === id);
    return row ? valueOf(row.value) : undefined;
}

/** The ids of the readout rows now declared, in order. */
export const rowIds = (): string[] => (declaration()?.readouts ?? []).flatMap(group => group.rows).map(row => String(row.id));

/** The name text of the readout row `id` (what the old panel showed as its label), or `undefined` when the row has none now. */
export function rowName(id: string): string | undefined {
    const row = (declaration()?.readouts ?? []).flatMap(group => group.rows).find(candidate => String(candidate.id) === id);
    return row?.name ? renderMessage(row.name) : undefined;
}
