// The phone rows use the shared range semantics (stops, cyclic ranges, typed-entry decimals), through real graph declarations.
import {act, cleanup, fireEvent, render, within} from '@testing-library/react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {SimsonLineGraph} from '../../../graphs/compgeo/SimsonLineGraph';
import {BinomialNormalGraph} from '../../../graphs/functions/BinomialNormalGraph';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from '../../../graphs/base/realGraphTestHarness';
import {SIMSON_OFFSETS} from '../../../compgeo/simsonLineModel';
import {setLanguage} from '../../../localization';
import type BaseGraph from '../../../graphs/base/BaseGraph';
import type {BaseGraphState} from '../../../graphs/base/BaseGraph';
import {PhoneParameterList} from './PhoneParameterList';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => setLanguage('sl'));
afterEach(cleanup);

function rows(graph: BaseGraph<BaseGraphState>) {
    const {container} = render(<PhoneParameterList graph={graph}/>);
    const row = (key: string) => {
        const element = container.querySelector<HTMLElement>(`[data-param-key="${key}"]`)!;
        return {
            slider: within(element).getByRole('slider'),
            field: within(element).getByRole('textbox') as HTMLInputElement,
            buttons: within(element).getAllByRole('button'),
        };
    };
    return row;
}
const write = (graph: BaseGraph<BaseGraphState>, key: string, value: number) => act(() => { graph.parameters!.write(key, value, 'learner'); });
const read = (graph: BaseGraph<BaseGraphState>, key: string) => Number(graph.parameters!.read(key));

describe('phone rows with shared range semantics', () => {
    it('a stops parameter moves one stop per key and per plus and minus', () => {
        const graph = new SimsonLineGraph();
        mountGraph(graph);
        const row = rows(graph)('simson-epsilon');
        expect(read(graph, 'simson-epsilon')).toBe(0);
        fireEvent.keyDown(row.slider, {key: 'ArrowRight'});
        expect(read(graph, 'simson-epsilon')).toBe(SIMSON_OFFSETS[5]);
        fireEvent.click(row.buttons[1]);
        expect(read(graph, 'simson-epsilon')).toBe(SIMSON_OFFSETS[6]);
        fireEvent.click(row.buttons[0]);
        fireEvent.keyDown(row.slider, {key: 'ArrowLeft'});
        expect(read(graph, 'simson-epsilon')).toBe(SIMSON_OFFSETS[4]);
        fireEvent.keyDown(row.slider, {key: 'End'});
        expect(read(graph, 'simson-epsilon')).toBe(0.2);
    });

    it('a cyclic parameter wraps on plus at max and on minus at min, and its buttons stay enabled', () => {
        const graph = new SimsonLineGraph();
        mountGraph(graph);
        const row = rows(graph)('simson-t');
        write(graph, 'simson-t', 360);
        expect(row.buttons[1]).not.toHaveAttribute('aria-disabled');
        fireEvent.click(row.buttons[1]);
        expect(read(graph, 'simson-t')).toBe(1);
        write(graph, 'simson-t', 0);
        fireEvent.click(row.buttons[0]);
        expect(read(graph, 'simson-t')).toBe(359);
        write(graph, 'simson-t', 355);
        fireEvent.keyDown(row.slider, {key: 'PageUp'});
        expect(read(graph, 'simson-t')).toBe(5);
    });

    it('a drag on a cyclic range clamps at the ends instead of wrapping under the finger', () => {
        const graph = new SimsonLineGraph();
        mountGraph(graph);
        const row = rows(graph)('simson-t');
        write(graph, 'simson-t', 350);
        const fire = (type: string, x: number) => act(() => { row.slider.dispatchEvent(new MouseEvent(type, {bubbles: true, cancelable: true, clientX: x})); });
        fire('pointerdown', 100);
        fire('pointermove', 5000);
        // The graph stores the end 360 as its twin 0; a wrapped drag would have stopped at some middle angle.
        expect(read(graph, 'simson-t')).toBe(0);
        fire('pointerup', 5000);
    });

    it('typed entry takes the declared entry decimals', () => {
        const graph = new BinomialNormalGraph();
        mountGraph(graph);
        const field = rows(graph)('binomial-p').field;
        fireEvent.focus(field);
        fireEvent.change(field, {target: {value: '0,1234'}});
        fireEvent.keyDown(field, {key: 'Enter'});
        expect(read(graph, 'binomial-p')).toBeCloseTo(0.1234, 6);
        expect(rows(graph)('binomial-p').field.value).toBe('0,1234');
    });

    it('typed entry on a stops parameter goes to the nearest stop', () => {
        const graph = new SimsonLineGraph();
        mountGraph(graph);
        const field = rows(graph)('simson-epsilon').field;
        fireEvent.focus(field);
        fireEvent.change(field, {target: {value: '0,04'}});
        fireEvent.keyDown(field, {key: 'Enter'});
        expect(read(graph, 'simson-epsilon')).toBe(0.05);
    });
});
