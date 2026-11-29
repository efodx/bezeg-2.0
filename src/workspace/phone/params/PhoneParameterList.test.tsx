// The phone parameter rows over a graph with a fake arbiter and declaration (task 09 slice 3c).
import {act, cleanup, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {ActionDeclaration, GraphDeclaration, ParameterDeclaration} from '../../../graphs/base/declare/graphDeclaration';
import type BaseGraph from '../../../graphs/base/BaseGraph';
import type {BaseGraphState} from '../../../graphs/base/BaseGraph';
import {message} from '../../../localization';
import {PhoneParameterList} from './PhoneParameterList';

const range: ParameterDeclaration = {kind: 'range', key: 'a', label: message('shell_card_tools'), placement: 'board', min: 0, max: 10, step: 1};
const count: ParameterDeclaration = {kind: 'count', key: 'n', label: message('shell_card_legend'), placement: 'board', min: 1, max: 9};
const tools: ParameterDeclaration = {kind: 'range', key: 'z', label: message('shell_card_tools'), placement: 'tools', min: 0, max: 1, step: 0.5};
const play: ActionDeclaration = {id: 'play', label: message('shell_card_tools'), placement: 'board', enabled: true, pressed: false};
const reset: ActionDeclaration = {id: 'reset', label: message('shell_card_legend'), placement: 'board', enabled: true};

/** A graph whose arbiter holds the values; `refuse` makes a write a domain refusal. */
function fakeGraph(parameters: ParameterDeclaration[], actions: ActionDeclaration[] = [], refuse?: (value: number) => boolean) {
    const values: Record<string, number> = {a: 3, n: 4, z: 0, 'decasteljau-t': 0.5};
    const listeners = new Set<() => void>();
    const write = vi.fn((key: string, value: unknown, source: string) => {
        void source;
        if (refuse?.(Number(value))) return {status: 'refused-domain' as const, error: new Error('Stopnja je prevelika.')};
        values[key] = Number(value);
        listeners.forEach(listener => listener());
        return {status: 'applied' as const};
    });
    const release = vi.fn();
    const hold = vi.fn(() => release);
    const performAction = vi.fn();
    const declaration: GraphDeclaration = {parameters, actions} as unknown as GraphDeclaration;
    const graph = {
        store: {subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; }},
        parameters: {keys: () => Object.keys(values), read: (key: string) => values[key], write, hold},
        getDeclaration: () => declaration, performAction,
    } as unknown as BaseGraph<BaseGraphState>;
    return {graph, write, hold, release, performAction};
}

function pointer(target: Element, type: string, init: MouseEventInit = {}) {
    act(() => { target.dispatchEvent(new MouseEvent(type, {bubbles: true, cancelable: true, ...init})); });
}

afterEach(cleanup);

describe('PhoneParameterList', () => {
    it('renders the board parameters only, a range as slider with value text and a count as spinbutton', () => {
        const {graph} = fakeGraph([range, count, tools]);
        render(<PhoneParameterList graph={graph}/>);
        const slider = screen.getByRole('slider');
        expect(slider).toHaveAttribute('aria-valuenow', '3');
        expect(slider).toHaveAttribute('aria-valuetext', '3');
        expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuenow', '4');
        expect(screen.getAllByRole('slider')).toHaveLength(1);
    });

    it('keys select exactly those parameters, any placement, in that order', () => {
        const {graph} = fakeGraph([range, count, tools]);
        const {container} = render(<PhoneParameterList graph={graph} keys={['z', 'a']}/>);
        expect([...container.querySelectorAll('[data-param-key]')].map(row => row.getAttribute('data-param-key'))).toEqual(['z', 'a']);
    });

    it('arrows, PageUp, Home and End write as the learner and reach min and max', () => {
        const {graph, write} = fakeGraph([range]);
        render(<PhoneParameterList graph={graph}/>);
        const slider = screen.getByRole('slider');
        fireEvent.keyDown(slider, {key: 'ArrowRight'});
        expect(write).toHaveBeenLastCalledWith('a', 4, 'learner');
        fireEvent.keyDown(slider, {key: 'PageUp'});
        expect(write).toHaveBeenLastCalledWith('a', 10, 'learner');
        fireEvent.keyDown(slider, {key: 'Home'});
        expect(write).toHaveBeenLastCalledWith('a', 0, 'learner');
        expect(slider).toHaveAttribute('aria-valuenow', '0');
        fireEvent.keyDown(slider, {key: 'End'});
        expect(slider).toHaveAttribute('aria-valuenow', '10');
    });

    it('a typed value commits on Enter; an out-of-range one is refused with the range and not written; Escape reverts', () => {
        const {graph, write} = fakeGraph([range]);
        render(<PhoneParameterList graph={graph}/>);
        const input = screen.getByRole('textbox');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: '7'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(write).toHaveBeenCalledWith('a', 7, 'learner');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: '99'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(write).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('status')).toHaveTextContent('10');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: '2'}});
        fireEvent.keyDown(input, {key: 'Escape'});
        expect(write).toHaveBeenCalledTimes(1);
        expect(input).toHaveValue('7');
    });

    it('Escape in a really focused field reverts: the blur it causes does not commit the typed value', () => {
        const {graph, write} = fakeGraph([range]);
        render(<PhoneParameterList graph={graph}/>);
        const input = screen.getByRole('textbox');
        act(() => { input.focus(); });
        expect(document.activeElement).toBe(input);
        const stored = (input as HTMLInputElement).value;
        fireEvent.change(input, {target: {value: '2'}});
        fireEvent.keyDown(input, {key: 'Escape'});
        expect(document.activeElement).not.toBe(input);
        expect(write).not.toHaveBeenCalled();
        expect(input).toHaveValue(stored);
    });

    it('count buttons step by one and stop at the bounds; a refused write shows the refusal', () => {
        const {graph, write} = fakeGraph([count], [], value => value === 6);
        render(<PhoneParameterList graph={graph}/>);
        const row = within(document.querySelector('[data-param-key="n"]') as HTMLElement);
        fireEvent.click(row.getAllByRole('button')[1]);
        expect(write).toHaveBeenLastCalledWith('n', 5, 'learner');
        fireEvent.click(row.getAllByRole('button')[1]);
        expect(write).toHaveBeenLastCalledWith('n', 6, 'learner');
        expect(screen.getByRole('status')).toHaveTextContent('Stopnja je prevelika.');
        expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuenow', '5');
        fireEvent.keyDown(screen.getByRole('spinbutton'), {key: 'Home'});
        expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuenow', '1');
    });

    it('has Play and Reset only for decasteljau-t', () => {
        const withT: ParameterDeclaration = {...range, key: 'decasteljau-t'} as ParameterDeclaration;
        const {graph, performAction} = fakeGraph([range], [play, reset]);
        const plain = render(<PhoneParameterList graph={graph}/>);
        expect(screen.queryByRole('group', {name: /./})).toBeNull();
        plain.unmount();
        const playing = fakeGraph([withT], [play, reset]);
        render(<PhoneParameterList graph={playing.graph}/>);
        const group = screen.getByRole('group');
        expect(within(group).getAllByRole('button')).toHaveLength(2);
        fireEvent.click(within(group).getAllByRole('button')[0]);
        expect(playing.performAction).toHaveBeenCalledWith('play');
        expect(performAction).not.toHaveBeenCalled();
    });

    it('a 40 px drag changes at most a sixth of the span, holds the key while dragging and releases it', () => {
        const {graph, write, hold, release} = fakeGraph([range]);
        render(<PhoneParameterList graph={graph}/>);
        const slider = screen.getByRole('slider');
        pointer(slider, 'pointerdown', {clientX: 100, clientY: 100, button: 0});
        expect(hold).toHaveBeenCalledWith('a');
        pointer(slider, 'pointermove', {clientX: 140, clientY: 100});
        const moved = Number(slider.getAttribute('aria-valuenow')) - 3;
        expect(moved).toBeGreaterThanOrEqual(0);
        expect(moved).toBeLessThanOrEqual(10 / 6);
        pointer(slider, 'pointermove', {clientX: 540, clientY: 100});
        expect(Number(slider.getAttribute('aria-valuenow'))).toBeGreaterThan(3);
        expect(write).toHaveBeenCalled();
        expect(document.querySelector('.phone-param-bubble')).not.toBeNull();
        pointer(slider, 'pointerup', {clientX: 140, clientY: 100});
        expect(release).toHaveBeenCalled();
        expect(document.querySelector('.phone-param-bubble')).toBeNull();
    });

    it('a locked row says why and points its control at the text; it does not write', () => {
        const lockedRange = {...range, locked: true} as ParameterDeclaration;
        const lockedCount = {...count, locked: true} as ParameterDeclaration;
        const {graph, write} = fakeGraph([lockedRange, lockedCount]);
        render(<PhoneParameterList graph={graph}/>);
        const locks = document.querySelectorAll('[data-phone-lock]');
        expect(locks).toHaveLength(2);
        expect(locks[0]).toHaveTextContent('Zaklenjeno v tem koraku razlage.');
        expect(screen.getByRole('slider')).toHaveAttribute('aria-describedby', locks[0].id);
        expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-describedby', locks[1].id);
        fireEvent.keyDown(screen.getByRole('slider'), {key: 'ArrowRight'});
        fireEvent.click(screen.getByRole('spinbutton'));
        fireEvent.keyDown(screen.getByRole('spinbutton'), {key: '5'});
        expect(write).not.toHaveBeenCalled();
        expect(screen.queryByLabelText(/./, {selector: 'input.phone-param-count-input'})).toBeNull();
    });

    it('an unlocked row has no lock text', () => {
        const {graph} = fakeGraph([range, count]);
        render(<PhoneParameterList graph={graph}/>);
        expect(document.querySelector('[data-phone-lock]')).toBeNull();
    });

    it('count typed entry: tap opens a field, Enter commits as the learner holding the key, a bad entry is refused and Escape reverts', () => {
        const {graph, write, hold, release} = fakeGraph([count]);
        render(<PhoneParameterList graph={graph}/>);
        fireEvent.click(screen.getByRole('spinbutton'));
        let input = screen.getByRole('textbox');
        expect(input).toHaveValue('4');
        expect(hold).toHaveBeenCalledWith('n');
        fireEvent.change(input, {target: {value: '7'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(write).toHaveBeenLastCalledWith('n', 7, 'learner');
        expect(release).toHaveBeenCalled();
        expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuenow', '7');
        fireEvent.click(screen.getByRole('spinbutton'));
        input = screen.getByRole('textbox');
        fireEvent.change(input, {target: {value: '99'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(write).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('status')).toHaveTextContent('1');
        expect(screen.getByRole('textbox')).toBeInTheDocument();
        fireEvent.change(screen.getByRole('textbox'), {target: {value: '2,5'}});
        fireEvent.keyDown(screen.getByRole('textbox'), {key: 'Enter'});
        expect(write).toHaveBeenCalledTimes(1);
        fireEvent.keyDown(screen.getByRole('textbox'), {key: 'Escape'});
        expect(screen.queryByRole('textbox')).toBeNull();
        expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuenow', '7');
    });

    it('count typed entry: a digit key on the focused value starts an entry; a refused write shows its refusal', () => {
        const {graph, write} = fakeGraph([count], [], value => value === 8);
        render(<PhoneParameterList graph={graph}/>);
        fireEvent.keyDown(screen.getByRole('spinbutton'), {key: '8'});
        const input = screen.getByRole('textbox');
        expect(input).toHaveValue('8');
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(write).toHaveBeenLastCalledWith('n', 8, 'learner');
        expect(screen.getByRole('status')).toHaveTextContent('Stopnja je prevelika.');
    });
});
