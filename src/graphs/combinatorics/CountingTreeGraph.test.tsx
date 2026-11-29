import React from 'react';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {GraphHost} from '../base/GraphHost';
import {installBoardShims, openTools, puckControl, typePuck, waitForPucks} from '../base/realGraphTestHarness';
import {runAs} from '../base/writes/writeSource';
import {renderDeclaration} from '../base/declare/declarationRender';
import {setLanguage, t} from '../../localization';
import {enterNumber} from '../../inputs/testEntry';
import {expectTypedRefusals} from '../base/typedRefusalBehaviour';
import {CB5_SCENES} from '../../learning/content/combinatoricsRowGuidedLessons';
import {countText} from './combinatoricsText';
import {BAR_BASE, BAR_CAP_PX, BAR_HEIGHT, BAR_LABEL_MARGIN_PX, CountingTreeGraph, LETTER_POOL, TABLE_FIRST_ROW_Y, TREE_BOTTOM, TREE_LEFT, TREE_TOP, TREE_WIDTH, VIEW_BOX} from './CountingTreeGraph';

beforeAll(installBoardShims);
beforeEach(() => setLanguage('sl'));

/** Exposes the board and the protected disposal the scene replacement calls. */
class ObservedGraph extends CountingTreeGraph {
    liveBoard() { return this.board; }
    disposeNow() { this.disposeFigureScene(); }
}

function mountGraph(strict = false) {
    const graph = new ObservedGraph();
    current = graph;
    const tree = <MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>;
    const view = render(strict ? <React.StrictMode>{tree}</React.StrictMode> : tree);
    return {graph, view};
}

type Probe = {elType: string; evalVisProp(name: string): unknown; X?: () => number; Y?: () => number; dataX?: number[]; dataY?: number[]};
const probes = (graph: ObservedGraph) => graph.liveBoard().objectsList as unknown as Probe[];
const shown = (graph: ObservedGraph) => probes(graph).filter(o => o.elType === 'text' && o.evalVisProp('visible'));
const shownCaptions = (graph: ObservedGraph) => shown(graph).map(o => (o as unknown as {plaintext: string}).plaintext);
const curves = (graph: ObservedGraph) => probes(graph).filter(o => o.elType === 'curve').map(o => ({
    x: o.dataX ?? [], y: o.dataY ?? [], shown: Boolean(o.evalVisProp('visible')),
    polylines: (o.dataX ?? []).length === 0 ? 0 : (o.dataX ?? []).filter(Number.isNaN).length + 1,
}));
const finite = (values: number[]) => values.filter(Number.isFinite);

const digits = (text: string | null | undefined) => (text ?? '').replace(/\s/g, '');
/** The typed field of a control: a slider's exact field is named "<label>, vrednost" and shares the label with its range input. */
const field = (label: string) => (screen.queryAllByRole('spinbutton', {name: name => name === label || name.startsWith(`${label}, `)})[0] ?? screen.getByLabelText(label)) as HTMLInputElement;
/** The graph under test, so the readouts and the status are read from its declaration (what the Odčitki card shows). */
let current: CountingTreeGraph | undefined;
const declared = () => renderDeclaration(current!.getDeclaration());
const readout = (id: string) => declared().rows.find(row => row.id === id)?.value;
const status = () => declared().notes[0];
const choose = (label: string, value: string) => act(() => { fireEvent.change(field(label), {target: {value}}); });
const chooseView = (view: 'choices' | 'multiset' | 'row') => choose(t('combinatorics_view_label'), view);
const set = (graph: ObservedGraph, patch: Parameters<ObservedGraph['setState']>[0]) => act(() => runAs('learner', () => { graph.setState(patch); }));
const pressKey = (label: string, key: string) => act(() => { fireEvent.keyDown(field(label), {key}); });
/** The parameter pucks of the graph (n, k and the weight t) and its two switch pucks: the learner's typed entry, key and click. */
const typeN = (text: string) => typePuck('counting-n', text);
const typeK = (text: string) => typePuck('counting-k', text);
const typeT = (text: string) => typePuck('counting-t', text);
const pressPuck = (key: string, press: string) => act(() => { fireEvent.keyDown(puckControl(key), {key: press}); });
const flip = (key: 'ordered' | 'repetition') => act(() => { fireEvent.click(puckControl(key)); });
const tools = () => document.querySelector<HTMLElement>('#board-card-tools')!;
const pucksOf = async (...keys: string[]) => { for (const key of keys) await waitForPucks(key); };
const noBadText = () => expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/);
const nLabel = () => t('combinatorics_counting_n_label');
const kLabel = () => t('combinatorics_counting_k_label');
const rowNLabel = () => t('combinatorics_counting_row_n_label');
const rowKLabel = () => t('combinatorics_counting_row_k_label');
const tLabel = () => t('combinatorics_counting_t_label');
const letterLabel = (letter: string) => t('combinatorics_counting_letter_count', {value0: letter});
const exampleLabel = () => t('combinatorics_example_label');

/** An independent count by plain products: the falling factorial and the power. */
const falling = (n: number, k: number) => { let r = 1n; for (let i = 0; i < k; i++) r *= BigInt(n - i); return r; };
const fact = (n: number) => falling(n, n);

describe('choices: the table above the tree limit', () => {
    test('the default V(6, 3) = 120 opens as a table of the four kinds with the marker on the current kind', () => {
        const {graph} = mountGraph();
        expect(graph.drawnKey()).toBe('choices-table');
        expect(falling(6, 3)).toBe(120n);
        expect(digits(readout('count'))).toBe('120');
        expect(readout('kind')).toBe('Variacije');
        expect(digits(readout('leaves'))).toBe('120');
        expect(readout('product')).toBe('6 · 5 · 4 = 120');
        expect(status()).toBe('Variacije pri n = 6, k = 3: 120.');
        expect(graph.table().map(row => row.count)).toEqual([120n, 216n, 20n, 56n]); // 6!/3!, 6^3, C(6, 3), C(8, 3)
        const captions = shownCaptions(graph);
        for (const text of ['120', '216', '20', '56']) expect(captions.some(caption => caption.endsWith(` = ${text}`))).toBe(true);
        const markers = shown(graph).filter(o => (o as unknown as {plaintext: string}).plaintext === '▶');
        expect(markers.length).toBe(1);
        expect(markers[0].Y!()).toBe(TABLE_FIRST_ROW_Y);
        expect(captions.join(' ')).toContain(t('combinatorics_counting_table_note', {value0: '64'})); // wrapped into lines
        expect(curves(graph).length).toBe(0);
        noBadText();
    });

    test('the limit is the leaf count 64: 4^3 = 64 draws the tree, 5^3 = 125 and V(6, 3) = 120 do not', () => {
        const {graph} = mountGraph();
        set(graph, {n: 4, k: 3, repetition: true});
        expect(graph.drawnKey()).toBe('choices-tree');
        expect(4 ** 3).toBe(64);
        expect(shownCaptions(graph).join(' ')).not.toContain(t('combinatorics_counting_table_note', {value0: '64'}));
        set(graph, {n: 5});
        expect(graph.drawnKey()).toBe('choices-table');
        expect(digits(readout('count'))).toBe('125');
        expect(shownCaptions(graph).join(' ')).toContain(t('combinatorics_counting_table_note', {value0: '64'}));
        set(graph, {n: 4});
        expect(graph.drawnKey()).toBe('choices-tree');
        set(graph, {repetition: false, n: 5, k: 3}); // V(5, 3) = 60
        expect(graph.drawnKey()).toBe('choices-tree');
        expect(digits(readout('count'))).toBe('60');
        set(graph, {n: 6}); // V(6, 3) = 120
        expect(graph.drawnKey()).toBe('choices-table');
    });

    test('the books example 5! = 120 is a table; combinations C(6, 3) = 20 show 3! = 6 orderings and 120 / 6', () => {
        const {graph} = mountGraph();
        choose(exampleLabel(), 'books');
        expect([graph.state.n, graph.state.k]).toEqual([5, 5]);
        expect(fact(5)).toBe(120n);
        expect(digits(readout('count'))).toBe('120');
        expect(readout('product')).toBe('5 · 4 · 3 · 2 · 1 = 120');
        choose(exampleLabel(), 'combinations');
        expect(graph.counting().kind).toBe('combinations');
        expect(digits(readout('count'))).toBe('20');
        expect(readout('orderings')).toBe('3! = 6');
        expect(digits(readout('division'))).toBe('120/6=20');
        expect(readout('orderings-list')).toBe('123, 132, 213, 231, 312, 321');
        expect(shown(graph).filter(o => (o as unknown as {plaintext: string}).plaintext === '▶')[0].Y!()).toBe(TABLE_FIRST_ROW_Y - 2 * 3);
    });

    test('combinations with repetition C(8, 3) = 56 have no product and no orderings row; k! rows vanish for k = 0', () => {
        const {graph} = mountGraph();
        set(graph, {ordered: false, repetition: true});
        expect(digits(readout('count'))).toBe('56');
        expect(readout('product')).toBeUndefined();
        expect(readout('orderings')).toBeUndefined();
        set(graph, {ordered: false, repetition: false, k: 0});
        expect(digits(readout('count'))).toBe('1');
        expect(readout('orderings-list')).toBeUndefined();
        expect(readout('product')).toBe('1 = 1');
    });

    test('large values stay exact: V(20, 20) = 20! and 20^20, with the language separator', () => {
        const {graph} = mountGraph();
        set(graph, {n: 20, k: 20});
        expect(fact(20)).toBe(2432902008176640000n);
        expect(digits(readout('count'))).toBe('2432902008176640000');
        set(graph, {repetition: true});
        expect(digits(readout('count'))).toBe('104857600000000000000000000'); // 2^20 * 10^20
        act(() => { setLanguage('en'); });
        expect(readout('count')).toBe('104,857,600,000,000,000,000,000,000');
        noBadText();
    });
});

describe('choices: the tree', () => {
    test('the leaf labels never overlap on a narrow tree (the lesson board is about 130 px for the tree): they stagger, then every m-th leaf is named', () => {
        const {graph} = mountGraph();
        for (const [state, unitX] of [[{n: 4, k: 3, repetition: true}, 5.6], [{n: 4, k: 3, repetition: false}, 5.6], [{n: 4, k: 3, repetition: true}, 14], [{n: 3, k: 3, repetition: true}, 4]] as const) {
            set(graph, state);
            const board = graph.liveBoard() as unknown as {unitX: number; update(): void};
            board.unitX = unitX;
            act(() => { board.update(); });
            const labels = probes(graph).filter(o => o.elType === 'text' && o.evalVisProp('visible') && /^[1-4]{3}$/.test((o as unknown as {plaintext: string}).plaintext))
                .map(o => ({x: o.X!() * unitX, y: o.Y!(), width: 3 * Number(o.evalVisProp('fontsize')) * 0.6}));
            expect(labels.length, JSON.stringify(state)).toBeGreaterThan(5);
            const byRow = new Map<number, typeof labels>();
            for (const label of labels) byRow.set(label.y, [...(byRow.get(label.y) ?? []), label]);
            for (const row of byRow.values()) {
                row.sort((a, b) => a.x - b.x);
                for (let i = 0; i + 1 < row.length; i++) expect(row[i + 1].x - row[i].x, `${JSON.stringify(state)} at ${unitX} px/unit`).toBeGreaterThanOrEqual(row[i].width);
            }
        }
    });

    test('4^3: 64 leaves, 4 + 16 + 64 = 84 edges from the root, the leaf strings 111 .. 444', () => {
        const {graph} = mountGraph();
        set(graph, {n: 4, k: 3, repetition: true});
        const tree = graph.tree();
        expect(tree.leaves.length).toBe(64);
        expect(new Set(tree.leaves.map(leaf => leaf.join(''))).size).toBe(64);
        expect(tree.leaves[0]).toEqual([1, 1, 1]);
        expect(tree.leaves[63]).toEqual([4, 4, 4]);
        const [edges] = curves(graph);
        expect(edges.polylines).toBe(4 + 16 + 64);
        expect(edges.x[0]).toBeCloseTo(TREE_LEFT + TREE_WIDTH / 2, 9); // the first edge starts at the root
        expect(edges.y[0]).toBe(TREE_TOP);
        expect(edges.y[1]).toBeCloseTo(TREE_TOP - (TREE_TOP - TREE_BOTTOM) / 3, 9);
        const leafTexts = shownCaptions(graph).filter(text => /^[1-4]{3}$/.test(text));
        expect(leafTexts.length).toBeGreaterThanOrEqual(16); // the labels are thinned where the board is too narrow for 64 (the test board is)
        expect(leafTexts[0]).toBe('111');
        expect(new Set(leafTexts).size).toBe(leafTexts.length);
        expect(digits(readout('leaves'))).toBe('64');
        expect(shownCaptions(graph)).toContain(t('combinatorics_counting_cap_tree'));
    });

    test('V(5, 3) = 60 has 5 + 20 + 60 edges and V(4, 4) = 24 has 4 + 12 + 24 + 24', () => {
        const {graph} = mountGraph();
        set(graph, {n: 5, k: 3});
        expect(graph.tree().leaves.length).toBe(60);
        expect(curves(graph)[0].polylines).toBe(85);
        set(graph, {n: 4, k: 4});
        expect(graph.tree().leaves.length).toBe(24);
        expect(curves(graph)[0].polylines).toBe(64);
        expect(readout('product')).toBe('4 · 3 · 2 · 1 = 24');
    });

    test('a leaf of the tree without repetition never repeats an item and the unordered kinds draw no tree', () => {
        const {graph} = mountGraph();
        set(graph, {n: 4, k: 3});
        for (const leaf of graph.tree().leaves) expect(new Set(leaf).size).toBe(3);
        set(graph, {ordered: false});
        expect(graph.drawnKey()).toBe('choices-table');
        expect(graph.tree().leaves.length).toBe(0);
    });

    test('n = 1, k = 20 with repetition is a single chain and n = 0, k = 0 a single empty leaf; neither draws bad text', () => {
        const {graph} = mountGraph();
        set(graph, {n: 1, k: 20, repetition: true});
        expect(graph.drawnKey()).toBe('choices-tree');
        expect(graph.tree().leaves.length).toBe(1);
        expect(curves(graph)[0].polylines).toBe(20);
        set(graph, {n: 0, k: 0});
        expect(graph.tree().leaves.length).toBe(1);
        expect(digits(readout('count'))).toBe('1');
        set(graph, {n: 0, k: 3});
        expect(graph.tree().leaves.length).toBe(0);
        expect(digits(readout('count'))).toBe('0');
        noBadText();
    });
});

describe('multiset view', () => {
    test('MISSISSIPPI: 11! / (1! 4! 4! 2!) = 34 650 and 11! = 39 916 800 if all letters were different', () => {
        const {graph} = mountGraph();
        choose(t('combinatorics_view_label'), 'multiset');
        expect(graph.drawnKey()).toBe('multiset');
        expect(fact(11) / (fact(1) * fact(4) * fact(4) * fact(2))).toBe(34650n);
        expect(readout('letters')).toBe('11');
        expect(digits(readout('arrangements'))).toBe('11!/(1!·4!·4!·2!)=34650');
        expect(digits(readout('all-different'))).toBe('11!=39916800');
        expect(shownCaptions(graph).filter(text => text.includes('!'))).toEqual([]); // the rows carry both formulas, the board only the letters and the note
        expect(shownCaptions(graph)).toContain(t('combinatorics_counting_cap_multiset'));
        expect(status()).toContain('Razporeditve 11 črk, med katerimi se nekatere ponavljajo: ');
        expect(digits(status())).toMatch(/34650\.$/);
        const letters = shown(graph).map(o => (o as unknown as {plaintext: string}).plaintext).filter(text => /^[MISP]$/.test(text));
        expect(letters.join('')).toBe('MIIIISSSSPP');
        expect(curves(graph).map(c => c.polylines)).toEqual([1, 1, 1, 1]);
        expect(field(exampleLabel()).value).toBe('mississippi');
    });

    test('changing a letter count redraws: 9 letters give 9! / (1! 4! 4!) = 630; a kind of zero letters has no bar', () => {
        const {graph} = mountGraph();
        chooseView('multiset');
        enterNumber(field(letterLabel('P')), '0');
        expect(graph.state.counts).toEqual([1, 4, 4, 0]);
        expect(362880n / (fact(1) * fact(4) * fact(4))).toBe(630n);
        expect(digits(readout('arrangements'))).toBe('9!/(1!·4!·4!·0!)=630');
        expect(curves(graph).map(c => c.polylines)).toEqual([1, 1, 1, 0]);
        expect(field(exampleLabel()).value).toBe('custom');
    });

    test('the largest case, twelve letters of each kind, fits the letter pool and stays exact', () => {
        const {graph} = mountGraph();
        chooseView('multiset');
        for (const letter of ['M', 'I', 'S', 'P']) enterNumber(field(letterLabel(letter)), '12');
        expect(graph.state.counts).toEqual([12, 12, 12, 12]);
        expect(LETTER_POOL).toBe(48);
        const letters = shown(graph).map(o => (o as unknown as {plaintext: string}).plaintext).filter(text => /^[MISP]$/.test(text));
        expect(letters.length).toBe(48);
        expect(graph.multiset().count).toBe(fact(48) / (fact(12) ** 4n));
        expect(graph.multiset().total).toBe(48);
        noBadText();
    });

    test('no letters at all: 0! = 1 arrangement, no bad text', () => {
        const {graph} = mountGraph();
        set(graph, {view: 'multiset', counts: [0, 0, 0, 0]});
        expect(digits(readout('arrangements'))).toBe('0!/(0!·0!·0!·0!)=1');
        expect(curves(graph).map(c => c.polylines)).toEqual([0, 0, 0, 0]);
        noBadText();
    });
});

describe('row view', () => {
    test('row 10: 1, 10, 45, 120, 210, 252, 210, 120, 45, 10, 1 sums to 1024 = 2^10 and alternates to 0', () => {
        const {graph} = mountGraph();
        chooseView('row');
        choose(exampleLabel(), 'row10');
        expect(graph.drawnKey()).toBe('row');
        expect(graph.row().row).toEqual([1n, 10n, 45n, 120n, 210n, 252n, 210n, 120n, 45n, 10n, 1n]);
        expect(digits(readout('row-sum'))).toBe('1024=2¹⁰');
        expect(readout('alternating')).toBe('0');
        expect(digits(status())).toBe('Vrstica10:vsota1024,izmeničnavsota0.');
        const captions = shownCaptions(graph);
        for (const text of ['1', '10', '45', '120', '210', '252']) expect(captions).toContain(text);
        const [, plain, selected] = curves(graph);
        expect(plain.polylines).toBe(10);
        expect(selected.polylines).toBe(1);
        expect(selected.y[0]).toBe(BAR_BASE);
        expect(selected.y[1]).toBeCloseTo(BAR_BASE + BAR_HEIGHT, 9); // k = 5 is the tallest bar at t = 1/2
        expect(plain.y[1]).toBeCloseTo(BAR_BASE + BAR_HEIGHT / 252, 9); // C(10, 0) / C(10, 5)
        expect(shownCaptions(graph)).toContain(t('combinatorics_counting_cap_row', {value0: '10'}));
    });

    test('the hockey stick 1 + 4 + 10 + 20 + 35 = 70 = C(8, 4) for n = 7, k = 3', () => {
        const {graph} = mountGraph();
        chooseView('row');
        choose(exampleLabel(), 'hockey');
        expect([graph.state.n, graph.state.k]).toEqual([7, 3]);
        expect(1 + 4 + 10 + 20 + 35).toBe(70);
        expect(graph.row().hockeyStick).toBe(70n);
        expect(readout('hockey')).toContain('= 70 = ');
        expect(digits(readout('hockey'))).toBe('(3nad3)+(4nad3)+(5nad3)+(6nad3)+(7nad3)=70=(8nad4)');
        set(graph, {n: 12, k: 2}); // C(2,2) + .. + C(12,2) = C(13, 3) = 286
        expect(digits(readout('hockey'))).toContain('(2nad2)+(3nad2)+…+(12nad2)=286=(13nad3)');
    });

    test('weights: n = 5, k = 2, t = 1/2 gives 10/32 = 0,3125; t = 1/4 gives 270/1024; they sum to 1', async () => {
        const {graph} = mountGraph();
        set(graph, {view: 'row', n: 5, k: 2, t: 50});
        await pucksOf('counting-t');
        expect(10 / 32).toBe(0.3125);
        expect(readout('weight')).toBe('0,3125 (izračunano)');
        expect(readout('weight-sum')).toBe('1 (izračunano)');
        typeT('0,25');
        expect(graph.state.t).toBe(25);
        expect(270 / 1024).toBeCloseTo(0.263671875, 12);
        expect(readout('weight')).toBe('0,263672 (izračunano)');
        expect(Math.abs(graph.row().weightSum - 1)).toBeLessThan(1e-12);
        withElementSize(1000, 432, () => {
            const wrapped = mountGraph().graph;
            set(wrapped, {view: 'row', n: 5, k: 2, t: 25});
            act(() => { runAs('learner', () => { wrapped.liveBoard().setBoundingBox([...VIEW_BOX], false); }); });
            // the caption wraps at spaces into lines of the board width
            expect(shownCaptions(wrapped).filter(text => text !== '').join(' ')).toContain(t('combinatorics_counting_cap_weights', {value0: '0,25'}));
        });
    });

    test('n = 20, k = 10, t = 1/2: C(20, 10) = 184 756 and the weight 184756 / 2^20 = 0,176197', () => {
        const {graph} = mountGraph();
        set(graph, {view: 'row', n: 20, k: 10, t: 50});
        expect(184756 / 2 ** 20).toBeCloseTo(0.176197, 6);
        expect(readout('weight')).toBe('0,176197 (izračunano)');
        expect(digits(readout('row-sum'))).toBe('1048576=2²⁰');
        expect(shownCaptions(graph).map(digits)).toContain('184756');
        expect(curves(graph)[1].polylines).toBe(20);
    });

    test('t = 0 and t = 1 put all the weight on the first and the last bar; n = 0 is a single entry', () => {
        const {graph} = mountGraph();
        set(graph, {view: 'row', n: 4, k: 0, t: 0});
        expect(graph.row().weights).toEqual([1, 0, 0, 0, 0]);
        expect(readout('weight')).toBe('1 (izračunano)');
        set(graph, {k: 4, t: 100});
        expect(graph.row().weights).toEqual([0, 0, 0, 0, 1]);
        set(graph, {n: 0, k: 0, t: 30});
        expect(readout('alternating')).toBe('1');
        expect(digits(readout('row-sum'))).toBe('1=2⁰');
        noBadText();
    });

    test('a place past the end of the row is shown as the last place and the sums stay exact for n <= 20', async () => {
        const {graph} = mountGraph();
        set(graph, {view: 'row', n: 3, k: 9});
        await pucksOf('counting-k');
        expect(graph.rowPlace()).toBe(3);
        expect(puckControl('counting-k').getAttribute('aria-valuenow')).toBe('3');
        for (let n = 0; n <= 20; n++) {
            set(graph, {n, k: 0});
            expect(graph.row().sum).toBe(2n ** BigInt(n));
            expect(graph.row().alternatingSum).toBe(n === 0 ? 1n : 0n);
        }
        noBadText();
    });
});

describe('rebuild and state change', () => {
    test('a change of the kind of scene really rebuilds it; a change inside a scene does not', () => {
        const {graph} = mountGraph();
        const owned = graph.ownedObjectCount();
        const first = probes(graph)[probes(graph).length - 1];
        set(graph, {n: 6, k: 2});
        expect(graph.drawnKey()).toBe('choices-tree'); // V(6, 2) = 30
        expect(graph.liveBoard().objectsList.includes(first as unknown as JXG.GeometryElement)).toBe(false);
        const tree = probes(graph)[probes(graph).length - 1];
        set(graph, {n: 5, k: 2});
        expect(graph.liveBoard().objectsList.includes(tree as unknown as JXG.GeometryElement)).toBe(true);
        chooseView('multiset');
        expect(graph.drawnKey()).toBe('multiset');
        expect(graph.liveBoard().objectsList.includes(tree as unknown as JXG.GeometryElement)).toBe(false);
        chooseView('row');
        expect(graph.drawnKey()).toBe('row');
        chooseView('choices');
        set(graph, {n: 6, k: 3});
        expect(graph.drawnKey()).toBe('choices-table');
        expect(graph.ownedObjectCount()).toBe(owned);
    });

    test('every drawn curve lies inside the view box in every view and size', () => {
        const {graph} = mountGraph();
        const [left, top, right, bottom] = VIEW_BOX;
        act(() => { runAs('learner', () => { graph.liveBoard().setBoundingBox([...VIEW_BOX], false); }); }); // a board wider than VIEW_BOX spreads the row view over its visible range
        const states: Parameters<ObservedGraph['setState']>[0][] = [
            {view: 'choices', n: 4, k: 3, repetition: true}, {view: 'choices', n: 5, k: 3, repetition: false}, {view: 'choices', n: 1, k: 20, repetition: true},
            {view: 'multiset', counts: [12, 12, 12, 12]}, {view: 'multiset', counts: [1, 4, 4, 2]}, {view: 'row', n: 20, k: 10, t: 50},
            {view: 'row', n: 0, k: 0, t: 100}, {view: 'row', n: 7, k: 3, t: 5},
        ];
        for (const state of states) {
            set(graph, state);
            for (const o of probes(graph).filter(p => p.elType === 'curve')) {
                for (const x of finite(o.dataX ?? [])) { expect(x).toBeGreaterThanOrEqual(left); expect(x).toBeLessThanOrEqual(right); }
                for (const y of finite(o.dataY ?? [])) { expect(y).toBeGreaterThanOrEqual(bottom); expect(y).toBeLessThanOrEqual(top); }
            }
            for (const text of shown(graph)) {
                expect(text.X!()).toBeGreaterThanOrEqual(left);
                expect(text.X!()).toBeLessThanOrEqual(right);
                expect(text.Y!()).toBeGreaterThanOrEqual(bottom);
                expect(text.Y!()).toBeLessThanOrEqual(graph.liveBoard().getBoundingBox()[1]); // the caption rows stand in pixels from the board's own top edge
            }
        }
    });

    test('the derived numbers are cached on the state object: the same state does not recompute, a new one does', () => {
        const {graph} = mountGraph();
        const first = graph.counting();
        expect(graph.counting()).toBe(first);
        expect(graph.table()).toBe(graph.table());
        set(graph, {k: 2});
        expect(graph.counting()).not.toBe(first);
    });

    test('there is no draggable handle: every board point is fixed and no listener is owned', () => {
        const {graph} = mountGraph();
        for (const state of [{view: 'choices' as const, n: 4, k: 3, repetition: true}, {view: 'row' as const}, {view: 'multiset' as const}]) {
            set(graph, state);
            for (const point of probes(graph).slice(-graph.ownedObjectCount()).filter(o => o.elType === 'point')) expect(point.evalVisProp('fixed')).toBe(true);
            expect(graph.ownedListenerCount()).toBe(0);
        }
    });
});

describe('numeric input and keyboard', () => {
    test('n and k (count pucks) are refused outside their range or when not whole, and k never exceeds n without repetition', async () => {
        const {graph} = mountGraph();
        await pucksOf('counting-n', 'counting-k');
        typeN('8');
        expect(graph.state.n).toBe(8);
        typeK('9');
        expect(graph.state.k).toBe(3); // k > n without repetition is refused by the puck, the state is unchanged
        typeK('8');
        expect(graph.state.k).toBe(8);
        typeN('5');
        expect([graph.state.n, graph.state.k]).toEqual([5, 5]); // n below k pulls k down
        typeN('tri');
        expect(graph.state.n).toBe(5);
        flip('repetition');
        expect(graph.state.repetition).toBe(true);
        typeK('20');
        expect(graph.state.k).toBe(20); // with repetition k may exceed n
        flip('repetition');
        expect([graph.state.repetition, graph.state.k]).toEqual([false, 5]);
        flip('ordered');
        expect(graph.state.ordered).toBe(false);
        // Refused by the puck, not clamped; the ranges are this graph's. Here n is 5 and k is 5 without repetition.
        const edits = graph as unknown as {editN(value: number): boolean; editK(value: number): boolean};
        expectTypedRefusals((key, text) => typePuck(key, text), [
            {field: 'counting-n', read: () => graph.state.n, min: 0, max: 20, whole: true, edit: value => runAs('learner', () => edits.editN(value))},
            {field: 'counting-k', read: () => graph.state.k, min: 0, max: 5, whole: true, edit: value => runAs('learner', () => edits.editK(value))},
        ]);
        expect([graph.state.n, graph.state.k]).toEqual([5, 5]);
        expect([runAs('learner', () => edits.editN(8)), runAs('learner', () => edits.editK(2))]).toEqual([true, true]);
    });

    test('letter counts (in Orodja), the row n and k and t (pucks) are refused outside their range; t snaps to 0,01', async () => {
        const {graph} = mountGraph();
        chooseView('multiset');
        enterNumber(field(letterLabel('S')), '7');
        expect(graph.state.counts).toEqual([1, 4, 7, 2]);
        expectTypedRefusals((label, text) => enterNumber(field(label), text), [
            {field: letterLabel('S'), read: () => graph.state.counts, min: 0, max: 12, whole: true},
            {field: letterLabel('M'), read: () => graph.state.counts, min: 0, max: 12, whole: true},
        ]);
        chooseView('row');
        await pucksOf('counting-n', 'counting-k', 'counting-t');
        typeN('14');
        typeK('15');
        expect([graph.state.n, graph.state.k]).toEqual([14, 3]); // k = 15 > n is refused, the state is unchanged
        typeK('14');
        typeN('9');
        expect([graph.state.n, graph.state.k]).toEqual([9, 9]);
        expectTypedRefusals((key, text) => typePuck(key, text), [{field: 'counting-n', read: () => graph.state.n, min: 0, max: 20, whole: true}]);
        typeT('1,5');
        expect(graph.state.t).toBe(50); // 1,5 is outside 0..1: refused, unchanged
        typeT('0,07');
        expect(graph.state.t).toBe(7);
        typeT('0,333');
        expect(graph.state.t).toBe(33); // the puck snaps the weight to 0,01
    });

    test('arrow keys step the count pucks by 1 and the weight puck by 0,01; its Page keys step by 0,05; letter counts keep their Page step of 3', async () => {
        const {graph} = mountGraph();
        await pucksOf('counting-n', 'counting-k');
        pressPuck('counting-n', 'ArrowUp');
        expect(graph.state.n).toBe(7);
        pressPuck('counting-k', 'ArrowDown');
        expect(graph.state.k).toBe(2);
        // The count puck has no Page step (CountSetter's big step is not a puck property): five arrow steps replace the old PageUp.
        for (let i = 0; i < 5; i++) pressPuck('counting-n', 'ArrowUp');
        expect(graph.state.n).toBe(12);
        await openTools();
        chooseView('multiset');
        pressKey(letterLabel('I'), 'PageUp');
        expect(graph.state.counts).toEqual([1, 7, 4, 2]);
        pressKey(letterLabel('P'), 'ArrowDown');
        expect(graph.state.counts).toEqual([1, 7, 4, 1]);
        chooseView('row');
        await pucksOf('counting-t');
        pressPuck('counting-t', 'ArrowUp');
        expect(graph.state.t).toBe(51);
        pressPuck('counting-t', 'PageUp');
        expect(graph.state.t).toBe(56);
        for (let i = 0; i < 5; i++) pressPuck('counting-k', 'ArrowUp');
        expect(graph.state.k).toBe(7); // 2 + 5 within the row of 12
    });
});

describe('controls', () => {
    test('n, k and t are pucks (absent from Orodja), the letter counts are counters there: the control shows the range, no shared help repeats it', async () => {
        mountGraph();
        await pucksOf('counting-n', 'counting-k');
        expect(document.getElementById('combinatorics-counting-input-help')).toBeNull();
        const range = (key: string) => [puckControl(key).getAttribute('aria-valuemin'), puckControl(key).getAttribute('aria-valuemax')];
        expect(range('counting-n')).toEqual(['0', '20']);
        expect(range('counting-k')).toEqual(['0', '6']);
        expect(puckControl('ordered').getAttribute('role')).toBe('switch');
        expect(puckControl('repetition').getAttribute('role')).toBe('switch');
        for (const label of [nLabel(), kLabel()]) expect(within(tools()).queryByRole('group', {name: label})).toBeNull();
        await openTools();
        chooseView('multiset');
        for (const letter of ['M', 'I', 'S', 'P']) expect(screen.getByRole('group', {name: letterLabel(letter)})).toBeTruthy();
        chooseView('row');
        await pucksOf('counting-t');
        for (const label of [rowNLabel(), rowKLabel()]) expect(within(tools()).queryByRole('group', {name: label})).toBeNull();
        expect(range('counting-n')).toEqual(['0', '20']);
        expect(within(tools()).queryByRole('slider', {name: tLabel()})).toBeNull();
        // The step of 0,01 is asserted by the arrow-key test above; the puck's slider reports its range.
        const weight = puckControl('counting-t');
        expect([weight.getAttribute('aria-valuemin'), weight.getAttribute('aria-valuemax')]).toEqual(['0', '1']);
    });

    test('examples are a select that lists only the examples of the view and shows custom while none matches', async () => {
        const {graph} = mountGraph();
        await pucksOf('counting-k');
        expect(field(exampleLabel()).value).toBe('variations');
        expect([...field(exampleLabel()).querySelectorAll('option')].map(o => o.value)).toEqual(['books', 'variations', 'variations_repetition', 'combinations']);
        choose(exampleLabel(), 'variations_repetition');
        expect([graph.state.ordered, graph.state.repetition, graph.state.n, graph.state.k]).toEqual([true, true, 6, 3]);
        expect(digits(readout('count'))).toBe('216');
        typeK('4');
        expect(field(exampleLabel()).value).toBe('custom');
        expect([...field(exampleLabel()).querySelectorAll('option')][0].value).toBe('custom');
        chooseView('row');
        expect([...field(exampleLabel()).querySelectorAll('option')].map(o => o.value)).toEqual(['custom', 'row10', 'hockey']);
        expect(graph.state.k).toBe(4);
    });

    test('a switch to the row view clamps k to n and the readout names each value once', () => {
        const {graph} = mountGraph();
        set(graph, {repetition: true, n: 3, k: 9});
        chooseView('row');
        expect([graph.state.n, graph.state.k]).toEqual([3, 3]);
        for (const id of ['row-sum', 'alternating', 'hockey', 'weight', 'weight-sum']) expect(declared().rows.filter(row => row.id === id).length).toBe(1);
    });
});

describe('ownership', () => {
    test('mount, state change, view change, rebuild and unmount: objects are owned and released', () => {
        const {graph, view} = mountGraph();
        const board = graph.liveBoard();
        const owned = graph.ownedObjectCount();
        const base = board.objectsList.length - owned;
        expect(base).toBeGreaterThanOrEqual(0);
        expect(graph.ownedListenerCount()).toBe(0);
        set(graph, {n: 4, k: 3, repetition: true});
        expect(board.objectsList.length).toBe(base + graph.ownedObjectCount());
        chooseView('multiset');
        expect(board.objectsList.length).toBe(base + graph.ownedObjectCount());
        chooseView('row');
        expect(board.objectsList.length).toBe(base + graph.ownedObjectCount());
        chooseView('choices');
        set(graph, {n: 6, k: 3, repetition: false});
        expect(graph.ownedObjectCount()).toBe(owned);
        expect(board.objectsList.length).toBe(base + owned);

        graph.disposeNow();
        expect(graph.ownedObjectCount()).toBe(0);
        expect(board.objectsList.length).toBe(base);
        graph.initialize(); // a rebuild builds the same scene again
        expect(graph.ownedObjectCount()).toBe(owned);
        expect(board.objectsList.length).toBe(base + owned);

        view.unmount();
        expect(graph.ownedObjectCount()).toBe(0);
        expect(graph.ownedListenerCount()).toBe(0);
    });

    test('unmount releases the objects and the board label of a live scene', () => {
        const {graph, view} = mountGraph();
        expect(document.querySelector(`[aria-label="${t('combinatorics_counting_board_label')}"]`)).not.toBeNull();
        view.unmount();
        expect(graph.ownedObjectCount()).toBe(0);
        expect(document.querySelector(`[aria-label="${t('combinatorics_counting_board_label')}"]`)).toBeNull();
    });

});

describe('language', () => {
    test('a language switch retranslates the status, the board label, the captions, the kinds and the formatted numbers', () => {
        const {graph} = mountGraph();
        expect(shownCaptions(graph)).toContain('Variacije');
        act(() => { setLanguage('en'); });
        expect(status()).toBe('Variations for n = 6, k = 3: 120.');
        expect(shownCaptions(graph)).toContain('Variations');
        expect(shownCaptions(graph)).toContain('Combinations with repetition');
        expect(shownCaptions(graph).filter(text => /Variacije|Kombinacije|Vrsta/.test(text))).toEqual([]);
        expect(document.querySelector(`[aria-label="${t('combinatorics_counting_board_label')}"]`)).not.toBeNull();
        expect(readout('kind')).toBe('Variations');
        chooseView('row');
        set(graph, {n: 5, k: 2, t: 50});
        expect(readout('weight')).toBe('0.3125 (computed)');
        act(() => { setLanguage('sl'); });
        expect(readout('weight')).toBe('0,3125 (izračunano)');
        expect(digits(status())).toBe('Vrstica5:vsota32,izmeničnavsota0.');
    });
});

describe('review repairs', () => {
    const textOf = (o: Probe) => (o as unknown as {plaintext: string}).plaintext;
    const orderingTexts = (graph: ObservedGraph, group: number[]) => {
        const perms = (items: number[]): number[][] => (items.length <= 1 ? [items] : items.flatMap((item, i) => perms([...items.slice(0, i), ...items.slice(i + 1)]).map(rest => [item, ...rest])));
        return perms(group).map(order => order.join('')).filter(text => shownCaptions(graph).includes(text));
    };
    const groupLabels = (graph: ObservedGraph) => shownCaptions(graph).filter(text => text.startsWith('Kombinacija '));

    test('combinations C(6, 3) = 20 draw three groups of 3! = 6 orderings and the caption "x 20 groups = 120 / 6"', () => {
        const {graph} = mountGraph();
        set(graph, {ordered: false});
        const captions = shownCaptions(graph);
        expect(groupLabels(graph)).toEqual(['Kombinacija 123', 'Kombinacija 124', 'Kombinacija 125']);
        expect(orderingTexts(graph, [1, 2, 3]).length).toBe(6);
        expect(orderingTexts(graph, [1, 2, 4]).length).toBe(6);
        expect(orderingTexts(graph, [1, 2, 5]).length).toBe(6);
        expect(captions).toContain('521');
        expect(captions).not.toContain('Kombinacija 126');
        expect(falling(6, 3) / fact(3)).toBe(20n);
        expect(captions.map(digits)).toContain('×20skupin=120/6');
        expect(captions).not.toContain(t('combinatorics_counting_cap_groups_range'));
    });

    test('hand values: n = 4, k = 3 gives x 4 groups = 24 / 6; n = 5, k = 2 gives groups of 2 and x 10 = 20 / 2', () => {
        const {graph} = mountGraph();
        set(graph, {ordered: false, n: 4, k: 3});
        expect(groupLabels(graph).length).toBe(3);
        expect(shownCaptions(graph).map(digits)).toContain('×4skupin=24/6');
        expect(orderingTexts(graph, [1, 3, 4]).length).toBe(6);
        set(graph, {n: 5, k: 2});
        expect(shownCaptions(graph).map(digits)).toContain('×10skupin=20/2');
        expect(orderingTexts(graph, [1, 4]).length).toBe(2);
        act(() => { setLanguage('en'); });
        expect(shownCaptions(graph).map(digits)).toContain('×10groups=20/2');
        expect(shownCaptions(graph)).toContain('Combination 12');
    });

    test('k outside 2..4, the ordered kinds and repetition draw no groups; k > 4 and k < 2 say for which k they are drawn', () => {
        const {graph} = mountGraph();
        const rangeNote = t('combinatorics_counting_cap_groups_range');
        for (const k of [1, 5, 0]) {
            set(graph, {ordered: false, repetition: false, n: 6, k});
            expect(groupLabels(graph).length).toBe(0);
            expect(shownCaptions(graph)).toContain(rangeNote);
        }
        set(graph, {ordered: true, k: 3});
        expect(shownCaptions(graph).some(text => text.startsWith('Kombinacija ') || text.startsWith('×'))).toBe(false);
        expect(shownCaptions(graph)).not.toContain(rangeNote);
        set(graph, {ordered: false, repetition: true, k: 3});
        expect(groupLabels(graph).length).toBe(0);
        expect(shownCaptions(graph)).not.toContain(rangeNote);
    });

    test('lowering n below k, or turning repetition off, says that k was lowered', async () => {
        const {graph} = mountGraph();
        await pucksOf('counting-n', 'counting-k');
        typeN('2');
        expect(graph.state.k).toBe(2);
        expect(status()).toContain('k je znižan na 2.');
        typeN('4');
        expect(status()).not.toContain('znižan');
        flip('repetition');
        typeK('9');
        expect(graph.state.k).toBe(9);
        flip('repetition');
        expect(graph.state.k).toBe(4);
        expect(graph.statusText()).toContain('k je znižan na 4.');
        expect(status()).toContain('k je znižan na 4.');
        act(() => { setLanguage('en'); });
        expect(status()).toContain('k was lowered to 4.');
    });

    test('the row view keeps k in 0..n in the state and says so when n drops or the view is entered', async () => {
        const {graph} = mountGraph();
        set(graph, {n: 9, k: 8});
        chooseView('row');
        expect([graph.state.n, graph.state.k]).toEqual([9, 8]);
        expect(status()).not.toContain('znižan');
        set(graph, {view: 'choices', n: 5, k: 9, repetition: true});
        chooseView('row');
        expect(graph.state.k).toBe(5);
        expect(status()).toContain('k je znižan na 5.');
        await pucksOf('counting-n');
        typeN('3');
        expect([graph.state.n, graph.state.k]).toEqual([3, 3]);
        expect(status()).toContain('k je znižan na 3.');
    });

    test('a nonzero weight that rounds to zero shows "< 0,000001"; the labels say 6 decimals', () => {
        const {graph} = mountGraph();
        set(graph, {view: 'row', n: 20, k: 0, t: 99});
        expect(graph.row().weights[0]).toBeGreaterThan(0);
        expect(readout('weight')).toBe('< 0,000001 (izračunano)');
        expect(declared().rows.find(row => row.id === 'weight')?.name).toContain('6 decimalk');
        set(graph, {k: 1, t: 0});
        expect(readout('weight')).toBe('0 (izračunano)');
        act(() => { setLanguage('en'); });
        set(graph, {k: 0, t: 99});
        expect(readout('weight')).toBe('< 0.000001 (computed)');
        expect(declared().rows.find(row => row.id === 'weight')?.name).toContain('6 decimals');
    });

    test('the captions of the bars name their scale', () => {
        expect(t('combinatorics_counting_cap_weights', {value0: '0,5'})).toContain('merilo: največja utež');
        setLanguage('en');
        expect(t('combinatorics_counting_cap_weights', {value0: '0.5'})).toContain('scale: largest weight');
        expect(t('combinatorics_lattice_cap_expansion')).toContain('scale: largest |coefficient|');
    });

    test('the chosen bar carries the text "k = 5" above its top, not only the accent colour', () => withElementSize(600, 400, () => {
        const {graph} = mountGraph();
        chooseView('row');
        choose(exampleLabel(), 'row10');
        act(() => { runAs('learner', () => { graph.liveBoard().setBoundingBox([...VIEW_BOX], false); }); });
        const marks = shown(graph).filter(o => textOf(o) === 'k = 5');
        expect(marks.length).toBe(1);
        expect(marks[0].X!()).toBeCloseTo(0.9 + (22.6 / 10) * 5, 9);
        const top = BAR_BASE + BAR_HEIGHT;
        const gap = marks[0].Y!() - top;
        expect(gap).toBeGreaterThan(0);
        expect(gap).toBeLessThan(1);
        const lift = (BAR_CAP_PX + BAR_LABEL_MARGIN_PX) / graph.liveBoard().unitY;
        const tallest = marks[0].Y!() - lift - BAR_BASE; // the bars give way to the captions: the tallest is at most BAR_HEIGHT
        set(graph, {k: 2});
        expect(shown(graph).filter(o => textOf(o) === 'k = 5').length).toBe(0);
        const low = shown(graph).filter(o => textOf(o) === 'k = 2');
        expect(low.length).toBe(1);
        expect(low[0].Y!()).toBeCloseTo(BAR_BASE + (45 / 252) * tallest + lift, 9); // C(10, 2) / C(10, 5)
    }));
});

describe('the table is legible: no text runs into another', () => {
    const PX_PER_UNIT = 9; // the narrowest board (390 px wide): the 27 units of the view box, with the fit margin, are about 250 px tall
    const PX_PER_UNIT_Y = 9;
    const boxes = (graph: ObservedGraph) => shown(graph).map(o => {
        const text = (o as unknown as {plaintext: string}).plaintext;
        const size = Number(o.evalVisProp('fontsize'));
        const x = o.X!();
        const y = o.Y!();
        return {text, left: x, right: x + (text.length * size * 0.6) / PX_PER_UNIT, bottom: y - size / 2 / PX_PER_UNIT_Y, top: y + size / 2 / PX_PER_UNIT_Y};
    });
    const overlaps = (graph: ObservedGraph) => {
        const all = boxes(graph).filter(box => box.text.length > 0);
        const found: string[] = [];
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
            const a = all[i];
            const b = all[j];
            if (a.left < b.right && b.left < a.right && a.bottom < b.top && b.bottom < a.top) found.push(`${a.text} | ${b.text}`);
        }
        return found;
    };

    test.each(['sl', 'en'] as const)('the four rows do not overlap each other or the captions in %s', language => {
        setLanguage(language);
        const {graph} = mountGraph();
        expect(graph.drawnKey()).toBe('choices-table');
        expect(overlaps(graph)).toEqual([]);
        for (const text of ['120', '216', '20', '56']) expect(shownCaptions(graph).some(caption => caption.endsWith(` = ${text}`))).toBe(true);
    });

    test('the table fits inside the view box width in both languages', () => {
        for (const language of ['sl', 'en'] as const) {
            setLanguage(language);
            const {graph, view} = mountGraph();
            const widest = Math.max(...boxes(graph).map(box => box.right));
            expect((widest - VIEW_BOX[0]) * PX_PER_UNIT).toBeLessThanOrEqual(330); // the narrowest board is about 340 px wide
            view.unmount();
        }
    });

    test('the axes are off by default: the board is not a coordinate plane', () => {
        const {graph} = mountGraph();
        expect(graph.displaySettings.getAxisSelect()).toBe('none');
    });
});

describe('tree captions', () => {
    test.each([[24.5, 'a board of about 17 px per unit'], [40, 'a stress board of about 10 px per unit']])(
        'the one caption row stays and no title repeats the kind, n and k (view box right %d, %s)', (right) => {
            const {graph} = mountGraph();
            set(graph, {view: 'choices', n: 3, k: 2, repetition: false});
            act(() => { runAs('learner', () => { graph.liveBoard().setBoundingBox([-0.5, 24.5, right, -2.5], true); }); });
            const texts = shownCaptions(graph);
            expect(texts.filter(text => text === t('combinatorics_counting_cap_tree'))).toHaveLength(1);
            expect(texts.filter(text => text.includes('n = 3, k = 2'))).toEqual([]);
            expect(readout('kind')).not.toBe('');
        });
});


/** The shims give every element 600 x 400 px; runs `body` with elements (so the board) of `width` x `height` px, then restores the shim size. */
function withElementSize(width: number, height: number, body: () => void): void {
    const apply = (w: number, h: number) => {
        for (const [name, size] of [['clientWidth', w], ['clientHeight', h], ['offsetWidth', w], ['offsetHeight', h]] as const) Object.defineProperty(HTMLElement.prototype, name, {configurable: true, get: () => size});
        HTMLElement.prototype.getBoundingClientRect = () => ({x: 0, y: 0, left: 0, top: 0, right: w, bottom: h, width: w, height: h, toJSON: () => ({})}) as DOMRect;
    };
    apply(width, height);
    try { body(); } finally { apply(600, 400); }
}

describe('tree caption placement', () => {
    // 600 x 400 is the shim board, 360 x 295 the phone board of the 390 px screenshots (the title ran under the root dot there), 840 x 520 the card.
    test.each([[600, 400], [360, 295], [840, 520]])('on a %d x %d px board every caption row is clear of the root dot, the branches, the leaf numbers and the edges', (width, height) => withElementSize(width, height, () => {
        const {graph} = mountGraph();
        set(graph, {view: 'choices', n: 3, k: 2, repetition: false});
        act(() => {
            runAs('learner', () => { graph.liveBoard().setBoundingBox([-0.5, 24.5, 24.5, -2.5], false); });
        });
        const board = graph.liveBoard();
        const [left, top] = board.getBoundingBox();
        const px = (x: number, y: number): [number, number] => [(x - left) * board.unitX, (top - y) * board.unitY];
        const boxes = shown(graph).filter(o => (o as unknown as {plaintext: string}).plaintext !== '').map(o => {
            const text = (o as unknown as {plaintext: string}).plaintext;
            const fontSize = Number(o.evalVisProp('fontSize'));
            const [x, y] = px(o.X!(), o.Y!());
            const w = text.length * fontSize * 0.55, h = fontSize * 1.25;
            const x0 = o.evalVisProp('anchorX') === 'middle' ? x - w / 2 : x;
            const y0 = o.evalVisProp('anchorY') === 'top' ? y : y - h / 2;
            return {text, box: {x0, x1: x0 + w, y0, y1: y0 + h}};
        });
        const captions = boxes.filter(b => b.text === t('combinatorics_counting_cap_tree') || b.text.includes('n = 3, k = 2'));
        expect(captions.map(c => c.text)).toEqual([t('combinatorics_counting_cap_tree')]);
        const hit = (a: {x0: number; x1: number; y0: number; y1: number}, [x, y]: [number, number], pad: number) => x > a.x0 - pad && x < a.x1 + pad && y > a.y0 - pad && y < a.y1 + pad;
        const root = probes(graph).find(o => o.elType === 'point' && Math.abs(o.X!() - (TREE_LEFT + TREE_WIDTH / 2)) < 1e-9 && o.Y!() === TREE_TOP)!;
        const edges = curves(graph)[0];
        for (const c of captions) {
            expect([c.text, hit(c.box, px(root.X!(), root.Y!()), 5 + 1)]).toEqual([c.text, false]);
            for (let i = 0; i + 1 < edges.x.length; i++) {
                if (!Number.isFinite(edges.x[i]) || !Number.isFinite(edges.x[i + 1])) continue;
                for (let s = 0; s <= 20; s++) {
                    const point = px(edges.x[i] + ((edges.x[i + 1] - edges.x[i]) * s) / 20, edges.y[i] + ((edges.y[i + 1] - edges.y[i]) * s) / 20);
                    expect([c.text, hit(c.box, point, 2)]).toEqual([c.text, false]);
                }
            }
            expect([c.text, c.box.x0 >= 0 && c.box.x1 <= width && c.box.y0 >= 0 && c.box.y1 <= height]).toEqual([c.text, true]);
            for (const other of boxes) if (other !== c && other.text !== '0,0') { // '0,0' is the axis origin label of the shim, not drawn on the app board
                const a = c.box, b = other.box;
                expect([c.text, other.text, a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0]).toEqual([c.text, other.text, false]);
            }
        }
    }));
});

describe('row view layout', () => {
    // 600 x 400 is the shim board, 360 x 295 the phone board of the 390 px screenshots.
    const sizes: Array<[number, number]> = [[600, 400], [360, 295]];
    const lessonKs = [...new Set(Object.values(CB5_SCENES).map(scene => scene.spec.k))];

    const rowBoxes = (graph: ObservedGraph) => {
        const board = graph.liveBoard();
        const [left, top] = board.getBoundingBox();
        const px = (x: number, y: number): [number, number] => [(x - left) * board.unitX, (top - y) * board.unitY];
        const boxes = shown(graph).filter(o => (o as unknown as {plaintext: string}).plaintext !== '').map(o => {
            const text = (o as unknown as {plaintext: string}).plaintext;
            const fontSize = Number(o.evalVisProp('fontSize'));
            const [x, y] = px(o.X!(), o.Y!());
            const w = text.length * fontSize * 0.55, h = fontSize * 1.25;
            const x0 = o.evalVisProp('anchorX') === 'middle' ? x - w / 2 : x;
            const y0 = o.evalVisProp('anchorY') === 'top' ? y : o.evalVisProp('anchorY') === 'bottom' ? y - h : y - h / 2;
            return {text, box: {x0, x1: x0 + w, y0, y1: y0 + h}};
        });
        return {px, boxes};
    };
    const mountRow = (n: number, k: number) => {
        const {graph} = mountGraph();
        set(graph, {view: 'row', n, k, t: 0.5});
        act(() => { runAs('learner', () => { graph.liveBoard().setBoundingBox([...VIEW_BOX], false); }); });
        return graph;
    };

    test('the bars of a short row spread over the board; every bar and label of row 20 is inside it', () => withElementSize(600, 400, () => {
        const graph = mountRow(4, 2);
        const [, plain, selected] = curves(graph);
        const xs = finite([...plain.x, ...selected.x]);
        expect((Math.max(...xs) - Math.min(...xs)) / (VIEW_BOX[2] - VIEW_BOX[0])).toBeGreaterThanOrEqual(0.7);
        const full = mountRow(20, 10);
        const [baseline, plain20, selected20] = curves(full);
        for (const x of finite([...baseline.x, ...plain20.x, ...selected20.x])) expect(x >= VIEW_BOX[0] && x <= VIEW_BOX[2]).toBe(true);
        const {boxes} = rowBoxes(full);
        for (const c of boxes) if (/^(\d+|k = \d+)$/.test(c.text)) expect([c.text, c.box.x0 >= 0 && c.box.x1 <= 600]).toEqual([c.text, true]);
        const numbers = boxes.filter(c => /^\d+$/.test(c.text) && c.box.y0 > 0);
        for (const a of numbers) for (const b of numbers) if (a !== b) expect([a.text, b.text, a.box.x0 < b.box.x1 && a.box.x1 > b.box.x0 && a.box.y0 < b.box.y1 && a.box.y1 > b.box.y0]).toEqual([a.text, b.text, false]);
    }));

    // 400 x 432 and 230 x 250 are boards with square units as on the 1366 px and 390 px screens.
    const measured: Array<[number, number]> = [...sizes, [400, 432], [230, 250]];
    const choose = (n: number, k: number): bigint => { let r = 1n; for (let i = 1; i <= k; i++) r = r * BigInt(n - k + i) / BigInt(i); return r; };
    const overlap = (a: {x0: number; x1: number; y0: number; y1: number}, b: {x0: number; x1: number; y0: number; y1: number}) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

    test.each(measured)('on a %d x %d px board the row numbers are disjoint and clear of the place indices, the bars and the baseline, for rows 10, 14, 17 and 20', (width, height) => withElementSize(width, height, () => {
        for (const n of [10, 14, 17, 20]) for (const k of [3, 10]) {
            const graph = mountRow(n, k);
            const {px, boxes} = rowBoxes(graph);
            const numbers = boxes.filter(c => /^[\d\s  ]+$/.test(c.text) && c.box.y0 > px(0, BAR_BASE)[1]);
            const indices = boxes.filter(c => /^\d+$/.test(c.text) && c.box.y0 > px(0, BAR_BASE)[1] + 1 && Math.abs((c.box.y0 + c.box.y1) / 2 - px(0, 4.6)[1]) < 1);
            const numbersOnly = numbers.filter(c => !indices.includes(c));
            for (const a of numbersOnly) {
                expect([n, k, a.text, a.box.y0 >= px(0, BAR_BASE)[1]]).toEqual([n, k, a.text, true]);
                for (const b of [...numbersOnly, ...indices]) if (a !== b) expect([n, k, a.text, b.text, overlap(a.box, b.box)]).toEqual([n, k, a.text, b.text, false]);
            }
            const below = boxes.filter(c => c.box.y0 > px(0, BAR_BASE)[1] && c.text !== '0,0'); // '0,0' is the shim's axis origin label
            for (const a of below) {
                expect([n, k, a.text, a.box.y1 <= height]).toEqual([n, k, a.text, true]);
                for (const b of below) if (a !== b) expect([n, k, a.text, b.text, overlap(a.box, b.box)]).toEqual([n, k, a.text, b.text, false]);
            }
            expect([n, k, numbersOnly.some(c => c.text === countText(choose(n, k)))]).toEqual([n, k, true]);
        }
    }));

    test.each(measured)('on a %d x %d px board the three top captions are disjoint and stay below the "k = ..." text and the bars', (width, height) => withElementSize(width, height, () => {
        for (const n of [10, 20]) {
            const graph = mountRow(n, 3);
            const {px, boxes} = rowBoxes(graph);
            const top = boxes.filter(c => c.box.y0 < px(0, 17.5)[1] && c.text !== t('combinatorics_counting_cap_bar_k', {value0: '3'}) && !/^[\d\s  ]+$/.test(c.text));
            expect(top.length).toBeGreaterThanOrEqual(2); // the row title and the chosen k; the weights line is dropped on the smallest boards
            for (const a of top) for (const b of top) if (a !== b) expect([n, a.text, b.text, overlap(a.box, b.box)]).toEqual([n, a.text, b.text, false]);
            const label = boxes.find(c => c.text === t('combinatorics_counting_cap_bar_k', {value0: '3'}))!;
            const [, plain, selected] = curves(graph);
            const tallest = Math.min(...finite([...plain.y, ...selected.y]).map(y => px(0, y)[1]));
            for (const a of top) expect([n, a.text, a.box.y1 <= Math.min(label.box.y0, tallest - BAR_CAP_PX) + 1e-6]).toEqual([n, a.text, true]);
        }
    }));

    test.each(measured)('on a %d x %d px board the "k = 3" text of row 10 is clear of the neighbouring bars and their caps', (width, height) => withElementSize(width, height, () => {
        const graph = mountRow(10, 3);
        set(graph, {t: 50});
        const {px, boxes} = rowBoxes(graph);
        const label = boxes.find(c => c.text === t('combinatorics_counting_cap_bar_k', {value0: '3'}))!;
        const [, plain, selected] = curves(graph);
        const bars: Array<[number, number]> = [];
        for (const c of [plain, selected]) for (let i = 0; i + 1 < c.x.length; i += 3) if (Number.isFinite(c.x[i])) bars.push([px(c.x[i], 0)[0], px(0, c.y[i + 1])[1] - BAR_CAP_PX]);
        for (const [bx, capTop] of bars) expect([bx, overlap(label.box, {x0: bx - BAR_CAP_PX, x1: bx + BAR_CAP_PX, y0: capTop, y1: capTop + 400})]).toEqual([bx, false]);
    }));

    test.each(sizes)('on a %d x %d px board the "k = ..." text is clear of the bar cap and of the captions at the top, for rows 0 to 20', (width, height) => withElementSize(width, height, () => {
        for (const n of [0, 1, 4, 10, 20]) for (const k of lessonKs) {
            const place = Math.min(k, n);
            const graph = mountRow(n, k);
            const {px, boxes} = rowBoxes(graph);
            const label = boxes.find(c => c.text === t('combinatorics_counting_cap_bar_k', {value0: String(place)}))!;
            expect(label).toBeDefined();
            const [, plain, selected] = curves(graph);
            const [, topY] = [selected.x[1], selected.y[1]];
            const capTop = px(selected.x[1], topY)[1] - BAR_CAP_PX;
            expect([n, k, label.box.y1 <= capTop - BAR_LABEL_MARGIN_PX + 1e-6]).toEqual([n, k, true]);
            for (const caption of [t('combinatorics_counting_cap_row', {value0: String(n)}), t('combinatorics_counting_cap_weights', {value0: '0,5'}), t('combinatorics_counting_cap_selected', {value0: String(place), value1: ''})]) {
                for (const other of boxes.filter(c => c.text.startsWith(caption.slice(0, 8)) && c !== label)) {
                    const a = label.box, b = other.box;
                    expect([n, k, other.text, a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0]).toEqual([n, k, other.text, false]);
                }
            }
            expect(plain).toBeDefined();
        }
    }));
});
