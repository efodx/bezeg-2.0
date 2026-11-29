/**
 * A graph declaration rendered to plain text, for tests that assert what a declared inspector shows. Test support only.
 */
import {formatNumber} from '../../../analysis/format';
import {isMessageNumber, renderMessage, type Message, type MessageNumber} from '../../../localization';
import type {FormattedValue, GraphDeclaration} from './graphDeclaration';

/** Whitespace collapsed (non-breaking and thin spaces included) and the minus sign unified. */
export const normalise = (text: string): string =>
    text.replace(/[\s   ]+/g, ' ').replace(/[−–‒]/g, '-').trim();

/** Text of a declared value: a number in the language's format, a message rendered. */
export const valueText = (value: MessageNumber | Message | FormattedValue): string => {
    if ('kind' in value && value.kind === 'formatted') return normalise(value.text);
    return normalise(isMessageNumber(value as never) ? formatNumber((value as MessageNumber).value, 'sl', (value as MessageNumber).maxDecimals) : renderMessage(value as Message));
};

/** A declaration as the text a presenter would show. */
export interface RenderedDeclaration {
    /** `name symbol value unit` per row. */
    readonly rows: readonly {readonly id: string; readonly name: string; readonly symbol: string; readonly value: string; readonly unit: string; readonly text: string}[];
    readonly notes: readonly string[];
    readonly formula: string;
    /** Declared parameters' symbols. */
    readonly parameterSymbols: readonly string[];
}

export function renderDeclaration(declaration: GraphDeclaration | undefined): RenderedDeclaration {
    const rows = (declaration?.readouts ?? []).flatMap(group => group.rows).map(row => {
        const name = row.name ? normalise(renderMessage(row.name)) : '';
        const symbol = row.symbol ?? '';
        const value = valueText(row.value);
        const unit = row.unit ? normalise(renderMessage(row.unit)) : '';
        return {id: String(row.id), name, symbol, value, unit, text: normalise(`${name} ${symbol} ${value} ${unit}`)};
    });
    const notes = [
        ...(declaration?.notes ?? []).map(note => normalise(renderMessage(note.text))),
        ...(declaration?.readoutHelp ? [normalise(renderMessage(declaration.readoutHelp))] : []),
    ];
    const formula = declaration?.formula ? normalise(`${renderMessage(declaration.formula.label)} ${declaration.formula.tex}`) : '';
    const parameterSymbols = (declaration?.parameters ?? []).flatMap(parameter => parameter.symbol ? [normalise(parameter.symbol)] : []);
    return {rows, notes, formula, parameterSymbols};
}
