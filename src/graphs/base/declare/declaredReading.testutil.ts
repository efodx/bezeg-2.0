/**
 * What a graph's declaration says in the Odčitki card, as plain strings, for tests that used to read the old per-graph readout panel.
 * Values keep their typography (minus signs, spaces); `renderDeclaration` normalises both. Test support only.
 */
import {formatNumber} from '../../../analysis/format';
import {currentLanguage, isMessageNumber, renderMessage, type Message, type MessageNumber} from '../../../localization';
import type {FormattedValue, GraphDeclaration} from './graphDeclaration';

interface Declared {
    getDeclaration(): GraphDeclaration | undefined;
}

const valueText = (value: MessageNumber | Message | FormattedValue): string => {
    if ('kind' in value && value.kind === 'formatted') return value.text;
    return isMessageNumber(value as never)
        ? formatNumber((value as MessageNumber).value, currentLanguage(), (value as MessageNumber).maxDecimals)
        : renderMessage(value as Message);
};

export function declaredReading(graph: Declared) {
    const declaration = graph.getDeclaration();
    const rows = (declaration?.readouts ?? []).flatMap(group => group.rows);
    const find = (id: string) => rows.find(row => String(row.id) === id);
    const notes = [
        ...(declaration?.notes ?? []).map(note => renderMessage(note.text)),
        ...(declaration?.readoutHelp ? [renderMessage(declaration.readoutHelp)] : []),
    ];
    return {
        ids: rows.map(row => String(row.id)),
        has: (id: string) => find(id) !== undefined,
        value: (id: string): string | undefined => { const row = find(id); return row ? valueText(row.value) : undefined; },
        /** The value followed by its unit, as the old panel's value cell read. */
        valueWithUnit: (id: string): string | undefined => { const row = find(id); return row ? `${valueText(row.value)}${row.unit ? ` ${renderMessage(row.unit)}` : ''}` : undefined; },
        name: (id: string): string | undefined => { const row = find(id); return row ? (row.name ? renderMessage(row.name) : '') : undefined; },
        /** The first note (the status sentence on most graphs), else the first declared status line. */
        status: (): string => notes[0] ?? (declaration?.status?.[0] ? renderMessage(declaration.status[0].text) : ''),
        notes,
    };
}

/** The rows as the old function readout panel took them: label (name, else symbol, else id) and value with its unit. */
export function declaredRows(graph: Declared): {id: string; label: string; value: string}[] {
    const rows = (graph.getDeclaration()?.readouts ?? []).flatMap(group => group.rows);
    return rows.map(row => ({
        id: String(row.id),
        label: row.name ? renderMessage(row.name) : row.symbol ?? String(row.id),
        value: `${valueText(row.value)}${row.unit ? ` ${renderMessage(row.unit)}` : ''}`,
    }));
}

/** The notes and help under the rows, or undefined when there are none (the old panel's `note` prop). */
export function declaredNotes(graph: Declared): string[] | undefined {
    const notes = declaredReading(graph).notes;
    return notes.length > 0 ? notes : undefined;
}

/** The declared status lines as the old status group took them. */
export function declaredStatusLines(graph: Declared): {id: string; text: string}[] {
    return (graph.getDeclaration()?.status ?? []).map(line => ({id: String(line.id), text: renderMessage(line.text)}));
}
