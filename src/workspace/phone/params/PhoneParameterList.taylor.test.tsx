// The phone parameter rows over the real Taylor graph (task 09 slice 3c): its declared board parameters and the toggle action.
import {act, fireEvent, render, screen} from '@testing-library/react';
import {allGraphFactories as graphFactories} from '../../../graphs/allGraphFactories';
import {appStorage} from '../../../storage/appStorage';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT, waitForPucks} from '../../../graphs/base/realGraphTestHarness';
import {PhoneParameterList} from './PhoneParameterList';

vi.mock('../../../mathjax/loadMathJax', () => ({typesetMath: () => Promise.resolve(), loadMathJax: () => Promise.resolve({})}));
vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(() => {
    installBoardShims();
    const context = new Proxy({}, {get: (_target, name) => name === 'measureText' ? () => ({width: 0}) : () => undefined});
    HTMLCanvasElement.prototype.getContext = (() => context) as unknown as HTMLCanvasElement['getContext'];
});
beforeEach(() => appStorage.clear());

test('Taylor: the board parameters are rows; a count button and Home/End on the range reach the bounds through the arbiter', async () => {
    const {graph} = mountGraph(graphFactories.taylor());
    await waitForPucks();
    const list = render(<PhoneParameterList graph={graph}/>);
    const keys = [...list.container.querySelectorAll('[data-param-key]')].map(row => row.getAttribute('data-param-key'));
    expect(keys).toEqual(expect.arrayContaining(['taylor-example', 'taylor-degree', 'taylor-x', 'show-error']));
    const degree = list.container.querySelector('[data-param-key="taylor-degree"]') as HTMLElement;
    const before = Number(graph.parameters!.read('taylor-degree'));
    act(() => { fireEvent.click(degree.querySelectorAll('button')[1]); });
    expect(graph.parameters!.read('taylor-degree')).toBe(before + 1);
    const x = list.container.querySelector('[data-param-key="taylor-x"] [role="slider"]') as HTMLElement;
    act(() => { fireEvent.keyDown(x, {key: 'End'}); });
    const max = Number(x.getAttribute('aria-valuemax'));
    expect(graph.parameters!.read('taylor-x')).toBe(max);
    act(() => { fireEvent.keyDown(x, {key: 'Home'}); });
    expect(graph.parameters!.read('taylor-x')).toBe(Number(x.getAttribute('aria-valuemin')));
    expect(list.container.querySelector('.phone-param-playback')).toBeNull();
    expect(screen.getAllByRole('switch').length).toBeGreaterThan(0);
});
