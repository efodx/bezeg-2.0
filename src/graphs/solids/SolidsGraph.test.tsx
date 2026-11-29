import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {readFileSync, readdirSync} from 'node:fs';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {formatNumber} from '../../analysis/format';
import {renderMessage, setLanguage, t} from '../../localization';
import {en} from '../../localization/en';
import {sl} from '../../localization/sl';
import {isClosed, type Solid} from '../../solids/solid';
import {DEFAULT_SOLIDS_STATE, MODES, MODE_SOLIDS, SOLID_IDS, type SolidsMode} from '../../solids/solidsModel';
import {GraphHost} from '../base/GraphHost';
import {installBoardShims, puckControl, typePuck, waitForPucks} from '../base/realGraphTestHarness';
import {runAs} from '../base/writes/writeSource';
import {FakeSurfaceView} from '../patches/FakeSurfaceView';
import {assertFiniteScene} from '../patches/surface-view/surfaceScene';
import {SolidsDisplayPanel} from './SolidsPanels';
import {fitCameraTo} from '../patches/surface-view/surfaceMath';
import SolidsGraph from './SolidsGraph';
import {SOLIDS_CURSOR_KEY, SOLIDS_DISCS_KEY, SOLIDS_NORMAL_KEYS, SOLIDS_OFFSET_KEY, SOLIDS_SHEAR_KEY} from './solidsDeclaration';
import {solidsPresetCollection} from './solidsPresetCollection';
import {drawSolids} from './solidsScene';
import {declaredReading} from '../base/declare/declaredReading.testutil';

vi.mock('./solidsScene', async importOriginal => {
    const actual = await importOriginal<typeof import('./solidsScene')>();
    return {...actual, drawSolids: vi.fn(actual.drawSolids)};
});

beforeAll(installBoardShims);
afterEach(() => setLanguage('sl'));

class ExposedGraph extends SolidsGraph {
    get isReady() { return this.graphSession?.isReady === true; }
}

let current: ExposedGraph;
function mount(view = new FakeSurfaceView()) {
    const graph = new ExposedGraph({viewFactory: () => view, typeset: async () => undefined});
    current = graph;
    const rendered = render(<MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>);
    return {graph, view, rendered};
}

const fmt = (value: number, digits: number) => formatNumber(value, 'sl', digits);
const value = (id: string): string => {
    const text = declaredReading(current).valueWithUnit(id);
    if (text === undefined) throw new Error(`no readout row ${id}`);
    return text;
};
const label = (id: string): string => {
    const text = declaredReading(current).name(id);
    if (text === undefined) throw new Error(`no readout row ${id}`);
    return text;
};
/** The message keys of the declared legend, which carries the "Kaj vidiš" captions. */
const captionKeys = (): string[] => (current.getDeclaration()!.legend ?? []).map(entry => entry.label.key);
const captionText = (key: string): string | undefined => {
    const entry = (current.getDeclaration()!.legend ?? []).find(candidate => candidate.label.key === key);
    return entry ? renderMessage(entry.label) : undefined;
};
const slider = (name: string) => screen.getByRole<HTMLInputElement>('slider', {name});
const field = (name: string) => screen.getByRole<HTMLInputElement>('spinbutton', {name: t('number_field_label', {value0: name})});

/** Every triangle of the scene mesh, to check it is drawn from closed solids only (the drawing keeps the solids). */
const setMode = (graph: SolidsGraph, mode: SolidsMode) => act(() => graph.setMode(mode));
/** A write of a declared value outside a puck (the old panel's setter calls) is the learner's. */
const learn = (change: () => void) => act(() => runAs('learner', change));
const pressPuck = (key: string, press: string) => act(() => { fireEvent.keyDown(puckControl(key), {key: press}); });
const drawnSolids = (graph: SolidsGraph): readonly Solid[] => drawSolids(graph.state).solids;

describe('mount, state change, unmount', () => {
    it('draws the default cube section as a mesh with finite coordinates and finishes ready', async () => {
        const {graph, view} = mount();
        await waitFor(() => expect(graph.isReady).toBe(true));
        expect(view.last.mesh!.faces.length).toBeGreaterThan(0);
        expect(view.last.interaction.editable).toBe(false);
        assertFiniteScene(view.last);
        expect(graph.state.mode).toBe('section');
    });

    it('rebuilds the mesh when the plane moves, and reuses the drawing when only the camera moves', () => {
        const {graph, view} = mount();
        const first = view.last;
        learn(() => graph.setOffset(3));
        expect(view.last.revision).toBeGreaterThan(first.revision);
        expect(view.last.mesh).not.toBe(first.mesh);
        const moved = view.last;
        act(() => graph.setCameraAngle('az', 30));
        expect(view.last.mesh!.positions).toBe(moved.mesh!.positions);
        expect(view.last.camera.az).toBeCloseTo(30 * Math.PI / 180, 12);
        act(() => graph.resetView());
        assertFiniteScene(view.last);
    });

    it('draws the solids once for a geometry and not again for an orbit, a view reset or a rerender', () => {
        const {graph} = mount();
        const draws = () => vi.mocked(drawSolids).mock.calls.length;
        learn(() => graph.setOffset(3));
        const base = draws();
        act(() => { graph.setCameraAngle('az', 30); graph.setCameraAngle('el', 20); graph.applyCameraPreset('top'); });
        act(() => graph.resetView());
        expect(draws(), 'the camera is not a geometry field').toBe(base);
        learn(() => graph.setOffset(4));
        expect(draws(), 'a plane move draws again, once for the scene and the readouts').toBe(base + 1);
    });

    it('unmounting disposes the view', () => {
        const {graph, view, rendered} = mount();
        expect(view.disposed).toBe(0);
        rendered.unmount();
        expect(view.disposed).toBeGreaterThan(0);
        expect(() => graph.setOffset(5)).not.toThrow();
    });
});

describe('the four modes draw only closed meshes (acceptance 1, 2)', () => {
    const cases: Array<[SolidsMode, string]> = MODES.flatMap(mode => MODE_SOLIDS[mode].map((solid): [SolidsMode, string] => [mode, solid]));
    it.each(cases)('%s of %s: closed solids, a finite scene', (mode, solid) => {
        const {graph, view} = mount();
        learn(() => graph.setState({mode, solid: solid as typeof SOLID_IDS[number]}));
        for (const drawn of drawnSolids(graph)) expect(isClosed(drawn), `${mode} ${solid}`).toBe(true);
        expect(drawnSolids(graph).length).toBeGreaterThan(0);
        expect(view.last.mesh!.faces.length).toBeGreaterThan(0);
        assertFiniteScene(view.last);
    });

    it('draws no mesh for an empty section and still keeps a finite scene', () => {
        const {graph, view} = mount();
        learn(() => graph.setState({normal: [1, 1, 1], offset: 100}));
        assertFiniteScene(view.last);
        for (const drawn of drawnSolids(graph)) expect(isClosed(drawn)).toBe(true);
    });

    it('the mode select falls back to the first solid of the mode and a solid change keeps a consistent mode', () => {
        const {graph} = mount();
        act(() => graph.setSolid('sphere'));
        expect(graph.state).toMatchObject({solid: 'sphere', mode: 'volume'});
        act(() => graph.setMode('section'));
        expect(graph.state).toMatchObject({mode: 'section', solid: 'cube'});
        act(() => graph.setMode('stack'));
        expect(graph.state).toMatchObject({mode: 'stack', solid: 'cube'}); // the cube stays in stack mode
        act(() => graph.setSolid('cone'));
        expect(graph.state.mode).toBe('stack'); // the cone is the failing pair
        act(() => graph.setMode('revolve'));
        expect(graph.state.solid).toBe('cone');
        learn(() => graph.setAxis('y'));
        expect(graph.state.axis).toBe('y');
        learn(() => graph.setSolid('sphere'));
        expect(graph.state).toMatchObject({mode: 'revolve', axis: 'x'});
        act(() => graph.setMode('nonsense' as SolidsMode));
        expect(graph.state.mode).toBe('revolve');
    });

    it('the select in the panel changes the mode and offers only its solids', () => {
        const {graph} = mount();
        const mode = screen.getByRole<HTMLSelectElement>('combobox', {name: t('solids_graph_mode')});
        fireEvent.change(mode, {target: {value: 'revolve'}});
        expect(graph.state.mode).toBe('revolve');
        const solid = screen.getByRole<HTMLSelectElement>('combobox', {name: t('solids_graph_solid')});
        expect(Array.from(solid.options).map(o => o.value)).toEqual([...MODE_SOLIDS.revolve]);
    });
});

// The lesson controls are pucks on the board (`SolidsGraph.declaration`); their Orodja sliders give way to them.
describe('the pucks: keyboard steps, typed snaps and refusals', () => {

    it('steps the disc count by keyboard on its puck and never leaves 1 to 60', async () => {
        const {graph} = mount();
        setMode(graph, 'revolve');
        await waitForPucks(SOLIDS_DISCS_KEY);
        expect(graph.state.discs).toBe(10);
        pressPuck(SOLIDS_DISCS_KEY, 'ArrowUp');
        expect(graph.state.discs).toBe(11);
        pressPuck(SOLIDS_DISCS_KEY, 'ArrowDown');
        pressPuck(SOLIDS_DISCS_KEY, 'ArrowDown');
        expect(graph.state.discs).toBe(9);
        pressPuck(SOLIDS_DISCS_KEY, 'End');
        expect(graph.state.discs).toBe(60);
        pressPuck(SOLIDS_DISCS_KEY, 'ArrowUp');
        expect(graph.state.discs, 'the maximum is 60 and is never passed').toBe(60);
        pressPuck(SOLIDS_DISCS_KEY, 'Home');
        expect(graph.state.discs).toBe(1);
        pressPuck(SOLIDS_DISCS_KEY, 'ArrowDown');
        expect(graph.state.discs).toBe(1);
        expect(puckControl(SOLIDS_DISCS_KEY).getAttribute('aria-valuemin')).toBe('1');
        expect(puckControl(SOLIDS_DISCS_KEY).getAttribute('aria-valuemax')).toBe('60');
    });

    it('steps the plane offset by a quarter and the slice height by 2,5 percent', async () => {
        const {graph} = mount();
        await waitForPucks(SOLIDS_OFFSET_KEY);
        pressPuck(SOLIDS_OFFSET_KEY, 'ArrowUp');
        expect(graph.state.offset).toBe(3);
        expect(puckControl(SOLIDS_OFFSET_KEY).getAttribute('aria-valuenow')).toBe('0.75');
        pressPuck(SOLIDS_OFFSET_KEY, 'PageDown');
        expect(graph.state.offset).toBe(3 - 10);
        setMode(graph, 'stack');
        await waitForPucks(SOLIDS_CURSOR_KEY);
        expect(puckControl(SOLIDS_CURSOR_KEY).getAttribute('aria-valuenow')).toBe('50');
        pressPuck(SOLIDS_CURSOR_KEY, 'ArrowUp');
        expect(graph.state.cursor).toBe(21);
        expect(puckControl(SOLIDS_CURSOR_KEY).getAttribute('aria-valuenow')).toBe('52.5');
    });

    it('refuses the zero normal with its reason and leaves the state', async () => {
        const {graph} = mount();
        await waitForPucks(SOLIDS_NORMAL_KEYS[2]);
        typePuck(SOLIDS_NORMAL_KEYS[2], '0');
        expect(graph.state.normal).toEqual([0, 0, 1]);
        expect(document.body.textContent).toContain(t('solids_graph_normal_zero'));
        typePuck(SOLIDS_NORMAL_KEYS[2], '3');
        expect(graph.state.normal).toEqual([0, 0, 3]);
        typePuck(SOLIDS_NORMAL_KEYS[0], '-4');
        expect(graph.state.normal).toEqual([-4, 0, 3]);
    });

    it('snaps a typed value to the grid and refuses one outside the range', async () => {
        const {graph} = mount();
        await waitForPucks(SOLIDS_NORMAL_KEYS[0]);
        typePuck(SOLIDS_NORMAL_KEYS[0], '5');
        expect(graph.state.normal).toEqual([0, 0, 1]);
        typePuck(SOLIDS_NORMAL_KEYS[0], '1,4'); // the integer grid: snapped to 1, not stored as 1,4
        expect(graph.state.normal).toEqual([1, 0, 1]);
        typePuck(SOLIDS_NORMAL_KEYS[2], '4');
        expect(graph.state.normal[2]).toBe(4);
        typePuck(SOLIDS_OFFSET_KEY, '0,3'); // not on the grid: snapped to the nearest quarter, not stored as 0,3
        expect(graph.state.offset).toBe(1);
        typePuck(SOLIDS_OFFSET_KEY, '40');
        expect(graph.state.offset).toBe(1);
        setMode(graph, 'revolve');
        await waitForPucks(SOLIDS_DISCS_KEY);
        typePuck(SOLIDS_DISCS_KEY, '61');
        expect(graph.state.discs).toBe(10);
        typePuck(SOLIDS_DISCS_KEY, '0');
        expect(graph.state.discs).toBe(10);
        typePuck(SOLIDS_DISCS_KEY, '12');
        expect(graph.state.discs).toBe(12);
    });

    it('drops the shear puck for the failing pair (the cone) and keeps the slice height and the slabs', async () => {
        const {graph} = mount();
        setMode(graph, 'stack');
        await waitForPucks(SOLIDS_SHEAR_KEY);
        act(() => graph.setSolid('cone'));
        expect(graph.state.mode).toBe('stack');
        await waitForPucks(SOLIDS_CURSOR_KEY);
        expect(document.querySelector(`.puck-strip [data-puck-key="${SOLIDS_SHEAR_KEY}"]`)).toBeNull();
        expect(document.querySelector(`.puck-strip [data-puck-key="${SOLIDS_DISCS_KEY}"]`)).not.toBeNull();
        act(() => graph.setSolid('cube'));
        learn(() => graph.setShear(5));
        await waitForPucks(SOLIDS_SHEAR_KEY);
        expect(graph.state.shear).toBe(5);
        expect(puckControl(SOLIDS_SHEAR_KEY).getAttribute('aria-valuenow')).toBe('1.25');
    });

    it('ignores setters called with off-grid, out-of-range or non-integer values', () => {
        const {graph} = mount();
        const before = graph.state;
        learn(() => { graph.setOffset(1.5); graph.setOffset(145); graph.setShear(13); graph.setCursor(0); graph.setCursor(40); graph.setDiscs(0); graph.setDiscs(61); graph.setDiscs(2.5); });
        expect(graph.state).toBe(before);
        expect(graph.setNormal(0, 5)).toBe(false);
        expect(graph.setNormal(2, 0)).toBe(false);
        expect(graph.state).toBe(before);
        learn(() => graph.setAxis('y'));
        expect(graph.state.axis, 'the cube has no y-axis solid').toBe('x');
    });
});

describe('the readouts', () => {
    it('labels every row and gives side count and area of the section as text', () => {
        mount();
        expect(label('sides')).toBe(t('solids_graph_row_sides'));
        expect(value('sides')).toBe('4');
        expect(label('area')).toBe(t('solids_graph_row_area'));
        expect(value('area')).toBe('1');
        expect(label('kept-volume')).toBe(t('solids_graph_row_kept_volume'));
        expect(value('kept-volume')).toBe('0,5');
        for (const id of declaredReading(current).ids) {
            expect(label(id).trim().length, id).toBeGreaterThan(0);
            expect(value(id).trim().length, id).toBeGreaterThan(0);
        }
        expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/);
    });

    it('shows the mesh volume next to the exact one, with decimal comma', () => {
        const {graph} = mount();
        learn(() => graph.setState({mode: 'volume', solid: 'sphere'}));
        const readouts = drawSolids(graph.state).readouts;
        if (readouts.mode !== 'volume') throw new Error('mode');
        expect(label('volume-mesh')).toBe(t('solids_graph_row_mesh_volume'));
        expect(label('volume-exact')).toBe(t('solids_graph_row_exact_volume'));
        expect(value('volume-exact')).toBe(fmt(36 * Math.PI, 5));
        expect(value('volume-exact')).toBe('113,09734');
        expect(value('volume-mesh')).toBe(fmt(readouts.meshVolume, 5));
        expect(value('volume-mesh')).not.toBe(value('volume-exact')); // a k-gon sphere is smaller; both are shown
        expect(value('volume-mesh')).toMatch(/^\d{3},\d{5}$/);
        const rows = declaredReading(current).ids;
        expect(rows.indexOf('volume-exact') - rows.indexOf('volume-mesh')).toBe(1);
        expect(declaredReading(current).notes).toContain(t('solids_graph_mesh_note'));
    });

    it('writes a true minus for a negative number', () => {
        expect(fmt(-0.5, 2)).toBe('−0,5');
        expect(formatNumber(-0.5, 'en', 2)).toBe('−0.5');
    });

    it('labels the stack rows by the pair and shows both exact volumes', () => {
        const {graph} = mount();
        learn(() => graph.setState({mode: 'stack', solid: 'cone'}));
        expect(label('volume-0')).toBe(t('solids_graph_row_volume_of_mesh', {value0: t('solids_graph_name_cone')}));
        expect(label('exact-1')).toBe(t('solids_graph_row_volume_of_exact', {value0: t('solids_graph_name_cylinder')}));
        expect(value('exact-0')).toBe(fmt(12 * Math.PI, 5)); // the cone of radius 3 and height 4
        learn(() => graph.setState({solid: 'cube'}));
        expect(label('volume-1')).toBe(t('solids_graph_row_volume_of_mesh', {value0: t('solids_graph_name_sheared')}));
    });

    it('follows a language switch in labels and number format', () => {
        const {graph} = mount();
        learn(() => graph.setState({mode: 'volume', solid: 'sphere'}));
        expect(label('volume-exact')).toBe(sl.solids_graph_row_exact_volume);
        act(() => setLanguage('en'));
        expect(label('volume-exact')).toBe(en.solids_graph_row_exact_volume);
        expect(value('volume-exact')).toBe('113.09734');
        expect(screen.getByRole('combobox', {name: en.solids_graph_mode})).toBeTruthy();
        act(() => setLanguage('sl'));
        expect(value('volume-exact')).toBe('113,09734');
    });
});

describe('Preset', () => {
    it('round-trips a changed state through export, the collection check and import', () => {
        const {graph} = mount();
        learn(() => graph.setState({mode: 'revolve', solid: 'parabola', axis: 'y', discs: 17}));
        const exported = JSON.parse(JSON.stringify(graph.exportPresetData()));
        const checked = solidsPresetCollection.check(exported);
        expect('data' in checked).toBe(true);
        const other = mount().graph;
        learn(() => other.importPresetData('data' in checked ? checked.data : []));
        expect(other.state).toMatchObject({mode: 'revolve', solid: 'parabola', axis: 'y', discs: 17});
        expect(other.exportPresetData()).toEqual(graph.exportPresetData());
    });

    it('keeps the stored camera when a Preset file with non-default data is imported', () => {
        const {graph} = mount();
        learn(() => graph.setState({mode: 'volume', solid: 'sphere'}));
        act(() => graph.setCameraAngle('az', 63));
        const preset = JSON.parse(JSON.stringify(graph.exportPreset()));
        const storedCamera = JSON.parse(JSON.stringify(graph.state.camera));
        const other = mount().graph;
        expect(other.state.camera).not.toEqual(storedCamera);
        act(() => other.importPreset(preset));
        expect(other.state).toMatchObject({mode: 'volume', solid: 'sphere'});
        expect(other.state.camera).toEqual(storedCamera);
    });

    it('exports the default preset unchanged on a fresh graph', () => {
        const {graph} = mount();
        expect(graph.exportPresetData()[0][1]).toEqual({...graph.defaultPreset()[0][1], camera: graph.state.camera}); // the camera is fitted to the host
        expect(graph.state.cursor).toBe(DEFAULT_SOLIDS_STATE.cursor);
    });

    it('rejects an invalid import with a message that names the field and the accepted range', () => {
        const render_ = (data: unknown) => {
            const result = solidsPresetCollection.check(data);
            if (!('rejection' in result)) throw new Error('accepted');
            return renderMessage(result.rejection);
        };
        const good = JSON.parse(JSON.stringify(mount().graph.defaultPreset()));
        const bad = (patch: Record<string, unknown>) => [['Solids', {...good[0][1], ...patch}]];
        expect(render_(bad({offset: 1000}))).toBe(t('solids_graph_error_out_of_range', {value0: t('solids_graph_field_offset'), value1: '−144', value2: '144'}));
        expect(render_(bad({discs: 2.5}))).toContain(t('solids_graph_field_discs'));
        expect(render_(bad({normal: [0, 0, 0]}))).toBe(t('solids_graph_error_zero_normal'));
        expect(render_(bad({solid: 'torus'}))).toContain(t('solids_graph_field_solid'));
        expect(render_(bad({mode: 'section', solid: 'sphere'}))).toBe(t('solids_graph_error_inconsistent', {value0: t('solids_graph_field_mode'), value1: 'cube, triangular-prism, square-prism, square-pyramid'})); // the file values are the ids
        expect(render_('nonsense')).toBe(t('solids_graph_error_preset_shape'));
        expect(render_([])).toBe(t('solids_graph_error_preset_entries'));
        expect(render_([['Other', good[0][1]]])).toBe(t('solids_graph_error_preset_shape'));
        expect(solidsPresetCollection.checkGraphState!({initialized: true, mode: 'x'})).toBeDefined();
        expect(solidsPresetCollection.checkGraphState!({initialized: true})).toBeUndefined();
    });

    it('does not change the state when the graph is given an invalid state directly', () => {
        const {graph} = mount();
        const before = graph.state;
        act(() => graph.importPresetData([['Solids', {...DEFAULT_SOLIDS_STATE, offset: 1000}]]));
        expect(graph.state).toBe(before);
    });
});

describe('localization', () => {
    const keysOf = (catalog: Record<string, string>) => Object.keys(catalog).filter(key => key.startsWith('solids_graph_'));
    const placeholders = (text: string) => Array.from(new Set(Array.from(text.matchAll(/\{(\w+)\}/g), m => m[1]))).sort();
    const slText = sl as Record<string, string>;
    const enText = en as Record<string, string>;

    it('has the same solids_graph keys in the same order, with the same placeholder names, in both languages', () => {
        const keys = keysOf(slText);
        expect(keys.length).toBeGreaterThan(50);
        expect(keysOf(enText)).toEqual(keys);
        for (const key of keys) {
            expect(placeholders(enText[key]), key).toEqual(placeholders(slText[key]));
            expect(enText[key].length, key).toBeGreaterThan(0);
            expect(slText[key].length, key).toBeGreaterThan(0);
        }
    });

    it('uses every solids_graph key in the graph sources, and every key those sources name exists', () => {
        const dir = 'src/graphs/solids';
        const source = readdirSync(dir).filter(f => /\.tsx?$/.test(f) && !f.includes('.test.')).map(f => readFileSync(`${dir}/${f}`, 'utf8')).join('\n');
        const literals = new Set(Array.from(source.matchAll(/solids_graph_\w+/g), m => m[0]));
        const prefixes = Array.from(source.matchAll(/solids_graph_(\w*)\$\{/g), m => `solids_graph_${m[1]}`);
        const keys = keysOf(slText);
        const unused = keys.filter(key => !literals.has(key) && !prefixes.some(prefix => key.startsWith(prefix) && key.length > prefix.length));
        expect(unused).toEqual([]);
        const missing = Array.from(literals).filter(key => !prefixes.includes(key) && !(key in slText));
        expect(missing).toEqual([]);
        for (const id of SOLID_IDS) expect(slText[`solids_graph_solid_${id}`], id).toBeDefined();
        for (const mode of MODES) expect(slText[`solids_graph_mode_${mode}`], mode).toBeDefined();
    });
});

describe('review repairs', () => {
    const notes = () => (document.body.textContent ?? '') + ' ' + declaredReading(current).notes.join(' ');

    it('states no direction for the mesh volume of a curved profile and the direction only for the cone', () => {
        const {graph} = mount();
        learn(() => graph.setState({mode: 'volume', solid: 'parabola'}));
        const readouts = drawSolids(graph.state).readouts;
        if (readouts.mode !== 'volume') throw new Error('mode');
        expect(readouts.meshVolume, 'the parabola mesh lies above the exact volume').toBeGreaterThan(readouts.exact);
        expect(notes()).toContain(t('solids_graph_mesh_note'));
        expect(notes()).not.toContain(t('solids_graph_mesh_note_below'));
        learn(() => graph.setState({mode: 'volume', solid: 'cone'}));
        const cone = drawSolids(graph.state).readouts;
        if (cone.mode !== 'volume') throw new Error('mode');
        expect(cone.meshVolume).toBeLessThan(cone.exact);
        expect(notes()).toContain(t('solids_graph_mesh_note_below'));
        learn(() => graph.setState({mode: 'revolve', solid: 'parabola', axis: 'y'}));
        expect(notes()).toContain(t('solids_graph_mesh_note'));
        expect(notes()).not.toContain(t('solids_graph_mesh_note_below'));
    });

    it('says why the shear is missing for the cone and why the sphere has one axis', () => {
        const {graph} = mount();
        learn(() => graph.setState({mode: 'stack', solid: 'cone'}));
        expect(notes()).toContain(t('solids_graph_shear_unavailable'));
        learn(() => graph.setState({solid: 'cube'}));
        expect(notes()).not.toContain(t('solids_graph_shear_unavailable'));
        learn(() => graph.setState({mode: 'revolve', solid: 'sphere'}));
        expect(notes()).toContain(t('solids_graph_axis_sphere_only_x'));
        learn(() => graph.setState({solid: 'parabola'}));
        expect(notes()).not.toContain(t('solids_graph_axis_sphere_only_x'));
    });

    it('states the shear conclusion only once the stack is sheared (SV3 predicts it at shear 0)', () => {
        const {graph} = mount();
        learn(() => graph.setState({mode: 'stack', solid: 'square-prism', shear: 0}));
        expect(notes()).not.toContain(t('solids_graph_sheared_note'));
        learn(() => graph.setState({shear: 6}));
        expect(notes()).toContain(t('solids_graph_sheared_note'));
        learn(() => graph.setState({shear: -6}));
        expect(notes()).toContain(t('solids_graph_sheared_note'));
        learn(() => graph.setState({solid: 'cone'}));
        expect(notes()).toContain(t('solids_graph_failing_note'));
    });

    it('gives the slice height puck a value text with a percent sign and a decimal comma', async () => {
        const {graph} = mount();
        setMode(graph, 'stack');
        await waitForPucks(SOLIDS_CURSOR_KEY);
        expect(puckControl(SOLIDS_CURSOR_KEY).getAttribute('aria-valuetext')).toBe('50 %');
        learn(() => graph.setCursor(3));
        expect(puckControl(SOLIDS_CURSOR_KEY).getAttribute('aria-valuetext')).toBe('7,5 %');
    });

    it('announces the axis in revolve mode, once, without the repeated word', async () => {
        const {graph} = mount();
        learn(() => graph.setState({mode: 'revolve', solid: 'parabola', axis: 'y'}));
        const live = () => document.querySelector('[data-solids-live]')!.textContent!;
        await waitFor(() => expect(live()).toContain(`${t('solids_graph_axis_y')}`));
        expect(live()).toContain('Os vrtenja');
        expect(live()).not.toMatch(/Vrtenina: Vrtenina/);
        learn(() => graph.setState({axis: 'x'}));
        await waitFor(() => expect(live()).toContain(t('solids_graph_axis_x')));
    });

    it('writes the section summary with a count-neutral Slovenian phrase', () => {
        expect(sl.solids_graph_summary_polygon).toBe('Stranice preseka: {value0}; ploščina: {value1}.');
        expect(Object.keys(en).includes('solids_graph_summary_polygon')).toBe(true);
    });

    it('drops the captions of the section edge and the cut points when the plane misses the solid', () => {
        const {graph} = mount();
        expect(captionKeys()).toContain('solids_graph_caption_section');
        learn(() => graph.setState({normal: [0, 0, 1], offset: 40}));
        const readouts = drawSolids(graph.state).readouts;
        if (readouts.mode !== 'section') throw new Error('mode');
        expect(readouts.kind).toBe('empty');
        expect(captionKeys()).not.toContain('solids_graph_caption_section');
        expect(captionKeys()).not.toContain('solids_graph_caption_cut');
        expect(captionKeys()).toContain('solids_graph_caption_kept');
    });

    it('captions the axial triangle for the pyramid in section mode and not for the cube', () => {
        const axial = () => captionText('solids_graph_caption_axial');
        const {graph} = mount();
        learn(() => graph.setState({mode: 'section', solid: 'cube'}));
        expect(axial()).toBeUndefined();
        learn(() => graph.setState({solid: 'square-pyramid'}));
        expect(axial()).toBe(sl.solids_graph_caption_axial);
        expect(sl.solids_graph_caption_axial).toContain('osni presek');
        learn(() => graph.setState({normal: [0, 0, 1], offset: 40})); // the plane misses the solid: the triangle is still drawn
        expect(axial()).toBeDefined();
        learn(() => graph.setState({solid: 'square-prism'}));
        expect(axial()).toBeUndefined();
        expect(Object.keys(en).includes('solids_graph_caption_axial')).toBe(true);
    });
});

describe('smoke repairs: the view of each mode and the camera panel', () => {
    it('frames the camera for the solid of the mode it switches to and keeps the viewing angles', () => {
        const {graph} = mount();
        act(() => graph.setCameraAngle('az', 40));
        for (const mode of ['revolve', 'volume', 'stack', 'section'] as const) {
            const before = graph.state.camera;
            setMode(graph, mode);
            const framed = drawSolids(graph.state).framed.map((p): [number, number, number] => [p[0], p[1], p[2]]);
            // The host of the test has a 600 x 400 size (the board shims), so the aspect is 3 : 2.
            const expected = fitCameraTo(framed, 600 / 400, before);
            expect(graph.state.camera.distance, mode).toBeCloseTo(expected.distance, 6);
            expect([...graph.state.camera.target], mode).toEqual(expected.target);
            expect(graph.state.camera.az, mode).toBe(before.az);
            expect(graph.state.camera.el, mode).toBe(before.el);
        }
    });

    it('frames the camera again when the solid or the revolve axis changes', () => {
        const {graph} = mount();
        setMode(graph, 'revolve');
        for (const change of [() => graph.setSolid('sphere'), () => graph.setSolid('cone'), () => graph.setAxis('y')]) {
            learn(change);
            const framed = drawSolids(graph.state).framed.map((p): [number, number, number] => [p[0], p[1], p[2]]);
            const expected = fitCameraTo(framed, 600 / 400, graph.state.camera);
            expect(graph.state.camera.distance).toBeCloseTo(expected.distance, 6);
            expect([...graph.state.camera.target]).toEqual(expected.target);
        }
    });

    it('frames the section plane with the solid, so the opening view does not cut it', () => {
        const drawing = drawSolids(DEFAULT_SOLIDS_STATE);
        const plane = drawing.scene.planes?.[0];
        expect(plane).toBeDefined();
        for (const corner of plane!.corners) expect(drawing.framed.some(p => p[0] === corner[0] && p[1] === corner[1] && p[2] === corner[2])).toBe(true);
    });

    it('shows a half-open azimuth range, so Home and End differ, and an elevation that the slider holds', () => {
        const actions = {applyCameraPreset: vi.fn(), resetView: vi.fn(), setCameraAngle: vi.fn()};
        render(<SolidsDisplayPanel state={{camera: {az: Math.PI, el: 0.502, distance: 9, projection: 'perspective', target: [0, 0, 0]}}} actions={actions}/>);
        const azimuth = slider(t('patch_camera_azimuth'));
        expect(Number(azimuth.min)).toBe(-180);
        expect(Number(azimuth.max)).toBe(179);
        // A turn of 180 degrees is the start of the range, so the two ends are two different directions.
        expect(Number(azimuth.value)).toBe(-180);
        // 28,76 degrees is held as 28,8 in the slider and read as 28,8 in the field.
        const elevation = slider(t('patch_camera_elevation'));
        expect(Number(elevation.value)).toBe(28.8);
        expect(field(t('patch_camera_elevation')).value).toBe('28,8');
    });
});
