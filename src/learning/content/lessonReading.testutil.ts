/**
 * What a lesson test reads of the graph it mounted, from the graph's declaration (the Odčitki card's content), for tests that used to read the old per-graph
 * readout panel (`[data-readout]` rows and the status line). `trackGraph` is called where the test mounts its graph. Test support only.
 */
import {declaredReading, declaredRows, declaredStatusLines} from '../../graphs/base/declare/declaredReading.testutil';
import {renderMessage} from '../../localization';
import type {GraphDeclaration} from '../../graphs/base/declare/graphDeclaration';

interface Declared {
    getDeclaration(): GraphDeclaration | undefined;
}

let tracked: Declared | undefined;

/** The graph the test just mounted; returned for chaining. */
export function trackGraph<G extends Declared>(graph: G): G {
    tracked = graph;
    return graph;
}

const graph = (): Declared => {
    if (!tracked) throw new Error('trackGraph(graph) must be called where the test mounts its graph.');
    return tracked;
};

/** A readout row's value with its unit, else a declared status line with that id; null when the declaration has neither. */
export const readout = (id: string): string | null => declaredReading(graph()).valueWithUnit(id) ?? declaredStatusLines(graph()).find(line => line.id === id)?.text ?? null;

/** A readout row's label (name, else symbol, else id). */
export const readoutLabel = (id: string): string | null => declaredRows(graph()).find(row => row.id === id)?.label ?? null;

/** The ids of every declared readout row, in order. */
export const readoutIds = (): string[] => declaredRows(graph()).map(row => row.id);

/** The labels of every declared readout row, in order. */
export const readoutLabels = (): string[] => declaredRows(graph()).map(row => row.label);

/** The status sentence (first note, else the first status line). */
export const status = (): string => declaredReading(graph()).status();

/** The notes under the rows other than the status sentence. */
export const notes = (): string[] => (graph().getDeclaration()?.notes ?? []).filter(note => String(note.id) !== 'status').map(note => renderMessage(note.text));

/** Every declared status line's text. */
export const statusTexts = (): string[] => declaredStatusLines(graph()).map(line => line.text);
