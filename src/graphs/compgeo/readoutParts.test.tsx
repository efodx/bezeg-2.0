import React from 'react';
import {render} from '@testing-library/react';
import {EarClippingControls} from './EarClippingControls';
import {NotablePointsPanel} from './NotablePointsPanel';
import {TriangulationControls} from './TriangulationControls';
import {setLanguage} from '../../localization';

beforeEach(() => {
    window.localStorage.clear();
    setLanguage('sl');
});

const noop = () => undefined;

test('Triangulation: its announcement is the one LiveReadout, not a hand-written status paragraph', () => {
    const view = render(<TriangulationControls refusal={undefined} edges={[]} selected={undefined} triangulationShown
                                               event={{kind: 'rebuilt'} as never} actions={{selectEdge: noop, flip: noop}}/>);
    expect(view.container.querySelector('[data-triangulation="live"]')).toBeNull();
    expect(view.container.querySelectorAll('[data-readout-live]')).toHaveLength(1);
    expect(view.container.querySelector('[data-triangulation-live]')!.textContent)
        .toBe('Triangulacija je ponovno zgrajena po začetnem pravilu (vstavljanje točk po vrsti, od leve proti desni), ker prejšnja ni več veljavna.');
});

test('Notable points: the panel is only the LiveReadout carrying the state sentence', () => {
    const view = render(<NotablePointsPanel analysis={{kind: 'missing', have: 1} as never} outsideView={new Set()}/>);
    expect(view.container.querySelector('.pointset-status')).toBeNull();
    expect(view.container.querySelectorAll('[data-readout-live]')).toHaveLength(1);
    expect(view.container.querySelector('[data-notable-live]')!.textContent).not.toBe('');
});

test('Ear clipping: the reversed-orientation sentence is announced through the one LiveReadout', () => {
    const view = render(<EarClippingControls refusal={undefined} reversed step={0} length={4} playing={false} event={undefined}
                                             trianglesSoFar={0} summary={undefined} exampleId={undefined}
                                             actions={{nextStep: noop, playPause: noop, reset: noop, loadExample: noop}}/>);
    expect(view.container.querySelector('[data-ear-clipping="reversed"]')).toBeNull();
    expect(view.container.querySelectorAll('[data-readout-live]')).toHaveLength(1);
    expect(view.container.querySelector('[data-ear-clipping-live]')!.textContent).toContain('Večkotnik je v smeri urinega kazalca');
});
