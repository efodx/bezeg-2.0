// @vitest-environment jsdom
// The phone lesson (task 09 slice 3d) over the real Taylor graph and its real guided lesson, mounted as the workspace does: the lesson is
// portalled into the host's persistent slot, which Razlaga holds, and the phone presenter drives it through the lesson's controller.
import {useCallback, useState} from 'react';
import {createPortal} from 'react-dom';
import {MemoryRouter} from 'react-router-dom';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {allGraphFactories as graphFactories} from '../../graphs/allGraphFactories';
import {appStorage} from '../../storage/appStorage';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT, waitForPucks} from '../../graphs/base/realGraphTestHarness';
import type {FrameDeclaration} from '../../graphs/base/declare/graphDeclaration';
import {GuidedLesson, type LessonController} from '../../learning/runtime/GuidedLesson';
import {getLessonForDemonstration} from '../../learning/runtime/lessonCatalog';
import {setLanguage} from '../../localization';
import type {WorkspaceCardHost} from '../presenter/cardHost';
import type {PresentedGraph} from '../presenter/cardSpecs';
import type {ViewDirector} from '../view/viewDirector';
import {PhonePresenter} from './PhonePresenter';

const typeset = vi.hoisted(() => vi.fn((..._args: unknown[]) => Promise.resolve()));
vi.mock('../../mathjax/loadMathJax', () => ({typesetMath: typeset, loadMathJax: () => Promise.resolve({})}));
vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(() => {
    installBoardShims();
    const context = new Proxy({}, {get: (_target, name) => name === 'measureText' ? () => ({width: 0}) : () => undefined});
    HTMLCanvasElement.prototype.getContext = (() => context) as unknown as HTMLCanvasElement['getContext'];
});
beforeEach(() => { appStorage.clear(); localStorage.clear(); setLanguage('sl'); });
afterEach(cleanup);

const lesson = getLessonForDemonstration('taylor')!;

function Workspace({graph, onDirector}: {graph: PresentedGraph & {getLessonCapabilities(): never}; onDirector?: (director: ViewDirector | undefined) => void}) {
    const [controller, setController] = useState<LessonController>();
    const [frame, setFrame] = useState<FrameDeclaration>();
    const [tick, setTick] = useState(0);
    // Stable, as the workspace's own: the lesson re-reports whenever the callback changes.
    const registerFrame = useCallback((declaration: FrameDeclaration | undefined) => { setFrame(declaration); setTick(value => value + 1); }, []);
    const [section, setSection] = useState<'edit' | 'display' | 'save'>('edit');
    const [slot] = useState(() => { const element = document.createElement('div'); element.className = 'guided-lesson-slot'; return element; });
    const host: WorkspaceCardHost = {
        tools: {panels: {edit: <div>edit panel</div>, display: <div>display panel</div>, save: <div>save panel</div>}, section, setSection, locked: false},
        lesson: {slot, active: true, mode: 'content', foldRequest: undefined, reportCardFolded: () => undefined, controller},
        frame,
        view: {surface: false, onDirector: onDirector ?? (() => undefined), frameTick: tick},
        fullScreen: false, toolsFolded: undefined, setToolsFolded: () => undefined,
    };
    return <MemoryRouter>
        <div className="workspace-board-stage"><PhonePresenter graph={graph} host={host}/></div>
        {createPortal(<GuidedLesson lesson={lesson} capabilities={graph.getLessonCapabilities()} onClose={() => undefined} presentation="card"
            registerController={setController} registerFrameDeclaration={registerFrame}/>, slot)}
    </MemoryRouter>;
}

async function open(onDirector?: (director: ViewDirector | undefined) => void) {
    const {graph} = mountGraph(graphFactories.taylor());
    await waitForPucks();
    render(<Workspace graph={graph as never} onDirector={onDirector}/>);
    return graph;
}
const phone = (name: string) => document.querySelector<HTMLElement>(`[data-phone="${name}"]`)!;
const press = (name: 'next' | 'prev') => act(() => { fireEvent.click(phone(name)); });
const sheetHeight = () => phone('sheet').getAttribute('data-height');
const openTab = () => document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')!.getAttribute('data-phone');
const rows = () => [...document.querySelectorAll('[data-phone="lesson-uses"] [data-param-key]')].map(row => row.getAttribute('data-param-key'));
const slider = () => document.querySelector<HTMLElement>('[data-phone="lesson-uses"] [data-param-key] [role="slider"]');
/** Naprej until a frame that uses controls shows (a slider among them when asked). */
const toUsedControls = (withSlider = false) => { for (let step = 0; step < 60 && (withSlider ? !slider() : rows().length === 0); step++) press('next'); };

describe('the lesson on the phone presenter', () => {
    it('opens on Razlaga at half height, with the lesson text and a counter, and no lesson chrome of its own', async () => {
        await open();
        expect(openTab()).toBe('tab-lesson');
        expect(sheetHeight()).toBe('half');
        expect(phone('lesson-text').querySelector('h3')?.textContent).toBeTruthy();
        expect(phone('counter').textContent).toMatch(/Korak 1\/\d+ · del 1\/\d+/);
        expect((phone('prev') as HTMLButtonElement).disabled).toBe(true);
        expect(phone('nav').getAttribute('style')).toContain('height');
    });

    it('puts the lesson summary after the step heading on the phone', async () => {
        await open();
        const text = phone('lesson-text');
        const heading = text.querySelector('h3')!;
        const summary = text.querySelector('.guided-lesson-summary')!;
        expect(heading.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('keeps the summary before the step heading where no controller is registered, as on the desktop', async () => {
        const {graph} = mountGraph(graphFactories.taylor());
        await waitForPucks();
        const {container} = render(<MemoryRouter><GuidedLesson lesson={lesson} capabilities={(graph as never as {getLessonCapabilities(): never}).getLessonCapabilities()} onClose={() => undefined} presentation="card"/></MemoryRouter>);
        const heading = container.querySelector('.guided-lesson-reading h3')!;
        const summary = container.querySelector('.guided-lesson-summary')!;
        expect(summary.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('Naprej and Nazaj keep the sheet height, return to Razlaga from another tab, and drive the lesson session', async () => {
        await open();
        const before = phone('counter').textContent;
        act(() => { fireEvent.click(phone('tab-params')); });
        expect(openTab()).toBe('tab-params');
        press('next');
        expect(phone('counter').textContent).not.toBe(before);
        expect(openTab()).toBe('tab-lesson');
        expect(sheetHeight()).toBe('half');
        act(() => { fireEvent.click(document.querySelector<HTMLElement>('[data-phone="sheet-taller"]')!); });
        expect(sheetHeight()).toBe('full');
        press('prev');
        expect(phone('counter').textContent).toBe(before);
        expect(sheetHeight()).toBe('full');
    });

    it('renders the frame\'s used controls under its text and keeps them operable', async () => {
        await open();
        toUsedControls();
        const keys = rows();
        expect(keys.length).toBeGreaterThan(0);
        expect(keys.every(Boolean)).toBe(true);
        // The text, then the rows, in that order.
        const text = phone('lesson-text');
        const uses = phone('lesson-uses');
        expect(text.compareDocumentPosition(uses) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('offers Povrni after a write and restores the frame with it', async () => {
        const graph = await open();
        toUsedControls(true);
        expect(document.querySelector('[data-phone="restore"]')).toBeNull();
        const handle = slider()!;
        expect(handle).toBeTruthy();
        const key = handle.closest('[data-param-key]')!.getAttribute('data-param-key')!;
        const initial = Number(graph.parameters!.read(key));
        act(() => { fireEvent.keyDown(handle, {key: Number(handle.getAttribute('aria-valuenow')) < Number(handle.getAttribute('aria-valuemax')) ? 'End' : 'Home'}); fireEvent.keyUp(handle, {key: 'End'}); });
        expect(Number(graph.parameters!.read(key))).not.toBe(initial);
        await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
        expect(phone('restore')).toBeTruthy();
        act(() => { fireEvent.click(phone('restore')); });
        expect(Number(graph.parameters!.read(key))).toBe(initial);
        await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
        expect(document.querySelector('[data-phone="restore"]')).toBeNull();
    });

    it('the menu names the lesson and offers Skrij, Končaj and Ponastavi pogled; Skrij lowers the sheet to peek and the Razlaga tab raises it', async () => {
        let director: ViewDirector | undefined;
        await open(made => { director = made; });
        act(() => { fireEvent.click(phone('more-button')); });
        const menu = screen.getByRole('menu');
        expect(phone('menu-heading').textContent).toBe(menu.getAttribute('aria-label'));
        for (const name of ['menu-hide', 'menu-exit']) expect(phone(name)).toBeTruthy();
        expect(director !== undefined ? phone('menu-reset-view') : null).toBeTruthy();
        expect(document.querySelector('[data-phone="menu-chapter"]')).toBeNull(); // not opened from a chapter
        act(() => { fireEvent.click(phone('menu-hide')); });
        expect(sheetHeight()).toBe('peek');
        act(() => { fireEvent.click(phone('tab-lesson')); });
        expect(sheetHeight()).toBe('half');
    });

    it('typesets the menu heading, so a lesson title with math is not shown as raw TeX', async () => {
        await open();
        act(() => { fireEvent.click(phone('more-button')); });
        const calls = typeset.mock.calls.map(call => call[0]);
        expect(calls).toContain(phone('menu-heading'));
        expect(screen.getByRole('menu').getAttribute('aria-label')).not.toMatch(/\\[()]/);
    });

    it('Končaj in the menu opens Razlaga and asks the lesson to confirm', async () => {
        await open();
        act(() => { fireEvent.click(phone('tab-params')); });
        act(() => { fireEvent.click(phone('more-button')); });
        act(() => { fireEvent.click(phone('menu-exit')); });
        expect(openTab()).toBe('tab-lesson');
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    });

    it('the last frame\'s Naprej finishes the lesson as the desktop\'s does, and only an exit remains', async () => {
        await open();
        for (let step = 0; step < 80 && !document.querySelector('[data-phone="next"][aria-label^="Končaj"]'); step++) press('next');
        expect(phone('next').getAttribute('aria-label')).toBe('Končaj in raziskuj graf');
        press('next');
        expect(phone('next').textContent).toBe('Končaj');
        expect(document.querySelector('[data-phone="prev"]')).toBeNull();
    });

    it('shows no pan or zoom buttons in a lesson', async () => {
        await open();
        expect(document.querySelector('[data-phone="view-controls"]')).toBeNull();
    });
});
