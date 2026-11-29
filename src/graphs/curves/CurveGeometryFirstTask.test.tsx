/**
 * Geometry-of-curves routes, first task first (graph-control first use, batch 2): each changed route's own first task is the first
 * control of the Edit panel on a fresh visit; the controls the plan places after it follow.
 */
import {within} from '@testing-library/react';
import {installBoardShims, mountGraph, openTools, REAL_GRAPH_TEST_TIMEOUT, waitForPucks, waitUntil} from '../base/realGraphTestHarness';
import {appStorage} from '../../storage/appStorage';
import {setLanguage, t} from '../../localization';
import CurveCombGraph from './comb/CurveCombGraph';
import CurvatureBezierCurveGraph from './bezier/CurvatureBezierCurveGraph';
import CurveEvoluteGraph from './bezier/CurveEvoluteGraph';
import CurveOffsetGraph from './offset/CurveOffsetGraph';
import ParametricCurveGraph from './parametric/ParametricCurveGraph';
import CurveEnvelopeGraph from './envelope/CurveEnvelopeGraph';
import KinematicsGraph from './kinematics/KinematicsGraph';
import DescentGraph from '../mechanics/DescentGraph';
import BaseGraph, {BaseGraphState} from '../base/BaseGraph';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => { appStorage.clear(); setLanguage('sl'); });

type Label = () => string;

const routes: Record<string, () => BaseGraph<BaseGraphState>> = {
    comb: () => new CurveCombGraph(),
    offset: () => new CurveOffsetGraph(),
    kinematics: () => new KinematicsGraph(),
    descent: () => new DescentGraph(),
};

/** `first` is a label prefix of the first control; `later` are label prefixes of controls the plan places after it. */
const plan: Record<string, {first: Label; later: Label[]}> = {
    // The comb switch and the gain are pucks on the board (task 08): Orodja opens with the count of teeth.
    comb: {first: () => t('comb_count'), later: [() => t('parametric_curve_label')]},
    // The distance d and the offset switch are pucks on the board (task 08): the sample count is one too: Orodja opens with the curve choice.
    offset: {first: () => t('parametric_curve_label'), later: [() => t('offset_cusps_shown'), () => t('offset_speed_plot_shown')]},
    // The evolute has no row here: t, the trace and the normal are all pucks (task 08), so its Edit panel holds only the point editing, which has no named control to lead.
    // The envelope has no row here either: the line count, the three switches and t are all pucks (task 08), so its Edit panel holds only the point editing.
    // The time and the number fields are pucks on the board (task 08): Orodja keeps the playback buttons first and then the motion list.
    kinematics: {first: () => 'action:play-pause', later: [() => t('kinematics_graph_motion_label')]},
    // The time, the radius and the two switches are pucks on the board (task 08): Orodja keeps the playback buttons first and then the experiment choice.
    descent: {first: () => 'action:play-pause', later: [() => t('descent_graph_mode_label')]},
};

/** The Edit panel's controls in document order, by accessible name. */
const editControls = (): string[] => {
    const edit = document.querySelector('#inspector-edit')!;
    return [...edit.querySelectorAll('input:not([type="hidden"]), select, button, [role="slider"]')].map(element => {
        const labelled = element.getAttribute('aria-labelledby')?.split(' ').map(id => document.getElementById(id)?.textContent).join(' ');
        const action = element.getAttribute('data-action'); if (action) return 'action:' + action;
        return element.getAttribute('aria-label') ?? labelled ?? (element.id && document.querySelector(`label[for="${element.id}"]`)?.textContent) ?? element.textContent ?? '';
    });
};

describe.each(Object.keys(routes))('%s', key => {
    test('the first task leads the Edit panel', () => {
        mountGraph(routes[key]());
        const names = editControls();
        const at = (label: Label) => names.findIndex(name => name.startsWith(label()));
        const {first, later} = plan[key];
        expect(at(first)).toBe(0);
        for (const label of later) expect(at(label), label()).toBeGreaterThan(0);
    });
});

describe('curve-comb pucks', () => {
    // The comb switch and the gain are pucks on the board (task 08): there once, and not in Orodja, which keeps the count and the curve choice.
    test('the comb switch and the gain are pucks and Orodja holds no second copy', async () => {
        mountGraph(new CurveCombGraph());
        await waitForPucks('comb-gain');
        await openTools();
        const root = document.querySelector('#board-card-tools') as HTMLElement;
        const strip = document.querySelector('.puck-strip') as HTMLElement;
        for (const key of ['comb-shown', 'comb-gain']) expect(strip.querySelector(`[data-puck-key="${key}"]`), key).not.toBeNull();
        expect(within(root).queryAllByLabelText(new RegExp(`^${t('comb_shown')}`))).toEqual([]);
        expect(within(root).queryAllByLabelText(new RegExp(`^${t('comb_gain')}`))).toEqual([]);
        expect(within(root).getAllByLabelText(new RegExp(`^${t('comb_count')}`)).length).toBeGreaterThan(0);
    });
});

describe('curve-curvature pucks', () => {
    // The parameter t is a puck on the board (task 08): there once, and not in Orodja, which keeps the structured point editing.
    test('the parameter t is a puck and Orodja holds no second copy', async () => {
        mountGraph(new CurvatureBezierCurveGraph());
        await waitUntil(() => document.querySelector('.puck-strip [data-puck-key="curvature-t"]') !== null); // the strip stays hidden without a board layout in this jsdom
        await openTools();
        const root = document.querySelector('#board-card-tools') as HTMLElement;
        const strip = document.querySelector('.puck-strip') as HTMLElement;
        expect(strip.querySelector('[data-puck-key="curvature-t"]')).not.toBeNull();
        expect(within(root).queryAllByLabelText(new RegExp(`^${t('curvature_parameter_t')}`))).toEqual([]);
    });
});

describe('curve-evolute pucks', () => {
    // The parameter t, the trace choice and the normal switch are pucks on the board (task 08): there once, and not in Orodja.
    test('the parameter t, the trace and the normal are pucks and Orodja holds no second copy', async () => {
        mountGraph(new CurveEvoluteGraph());
        await waitUntil(() => document.querySelector('.puck-strip [data-puck-key="curvature-t"]') !== null); // the strip stays hidden without a board layout in this jsdom
        await openTools();
        const root = document.querySelector('#board-card-tools') as HTMLElement;
        const strip = document.querySelector('.puck-strip') as HTMLElement;
        for (const key of ['curvature-t', 'evolute-trace', 'evolute-normal']) expect(strip.querySelector(`[data-puck-key="${key}"]`), key).not.toBeNull();
        for (const label of ['curvature_parameter_t', 'evolute_trace_label', 'evolute_normal_label'] as const) {
            expect(within(root).queryAllByLabelText(new RegExp(`^${t(label)}`)), label).toEqual([]);
        }
    });
});

describe('curve-envelope pucks', () => {
    // The line count, the curve switch and t are pucks on the board (task 08): there once, and not in Orodja, and the whole Edit group holds only the help text.
    test('the line count, the curve switch and t are pucks and Orodja holds no second copy', async () => {
        mountGraph(new CurveEnvelopeGraph());
        await waitUntil(() => document.querySelector('.puck-strip [data-puck-key="envelope-t"]') !== null); // the strip stays hidden without a board layout in this jsdom
        await openTools();
        const root = document.querySelector('#board-card-tools') as HTMLElement;
        const strip = document.querySelector('.puck-strip') as HTMLElement;
        for (const key of ['envelope-t', 'envelope-lines', 'envelope-curve', 'envelope-touch', 'envelope-family']) expect(strip.querySelector(`[data-puck-key="${key}"]`), key).not.toBeNull();
        for (const label of ['envelope_line_count', 'envelope_curve_shown', 'envelope_touch_shown', 'envelope_lines_shown', 'envelope_parameter_t'] as const) {
            expect(within(root).queryAllByLabelText(new RegExp(`^${t(label)}`)), label).toEqual([]);
        }
    });
});

describe('curve-offset pucks', () => {
    // The distance d and the offset switch are pucks on the board (task 08): there once, and not in Orodja, which keeps the curve choice, the cusps and the plot switch.
    test('the distance and the offset switch are pucks and Orodja holds no second copy', async () => {
        mountGraph(new CurveOffsetGraph());
        await waitUntil(() => document.querySelector('.puck-strip [data-puck-key="offset-d"]') !== null); // the strip stays hidden without a board layout in this jsdom
        await openTools();
        const root = document.querySelector('#board-card-tools') as HTMLElement;
        const strip = document.querySelector('.puck-strip') as HTMLElement;
        for (const key of ['offset-d', 'offset-shown', 'offset-samples']) expect(strip.querySelector(`[data-puck-key="${key}"]`), key).not.toBeNull();
        for (const label of ['offset_distance', 'offset_shown', 'offset_samples'] as const) expect(within(root).queryAllByLabelText(new RegExp(`^${t(label)}`)), label).toEqual([]);
        expect(within(root).getAllByLabelText(new RegExp(`^${t('offset_speed_plot_shown')}`)).length).toBeGreaterThan(0);
    });
});

describe('curve-parametric pucks', () => {
    // The parameter t and the cycloid radius are pucks on the board (task 08): there once, and not in Orodja, which keeps the curve choice and the roll.
    test('the parameter and the radius are pucks and Orodja holds no second copy', async () => {
        mountGraph(new ParametricCurveGraph());
        await waitUntil(() => document.querySelector('.puck-strip [data-puck-key="parametric-t"]') !== null); // the strip stays hidden without a board layout in this jsdom
        await openTools();
        const root = document.querySelector('#board-card-tools') as HTMLElement;
        const strip = document.querySelector('.puck-strip') as HTMLElement;
        for (const key of ['parametric-t', 'parametric-radius']) expect(strip.querySelector(`[data-puck-key="${key}"]`), key).not.toBeNull();
        for (const label of ['parametric_slider_t', 'parametric_radius_label'] as const) expect(within(root).queryAllByLabelText(new RegExp(`^${t(label)}`)), label).toEqual([]);
        expect(within(root).getAllByLabelText(new RegExp(`^${t('parametric_curve_label')}`)).length).toBeGreaterThan(0);
    });
});
