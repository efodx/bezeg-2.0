// @vitest-environment jsdom
// The graph's outcome status lines on the phone sheet (docs/specs/parameter-semantics-and-sweep-fixes.md, C2 and C3), over the real Taylor
// graph whose declaration is given status lines. They live once: in Parametri while exploring, in Razlaga in a lesson, never in Odčitki.
import {useCallback, useState} from 'react';
import {createPortal} from 'react-dom';
import {MemoryRouter} from 'react-router-dom';
import {act, cleanup, fireEvent, render} from '@testing-library/react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {allGraphFactories as graphFactories} from '../../graphs/allGraphFactories';
import {appStorage} from '../../storage/appStorage';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT, waitForPucks} from '../../graphs/base/realGraphTestHarness';
import type {FrameDeclaration, StatusLine} from '../../graphs/base/declare/graphDeclaration';
import {GuidedLesson, type LessonController} from '../../learning/runtime/GuidedLesson';
import {getLessonForDemonstration} from '../../learning/runtime/lessonCatalog';
import {message, setLanguage} from '../../localization';
import type {WorkspaceCardHost} from '../presenter/cardHost';
import {buildCardSpecs, READOUTS_ID, type PresentedGraph} from '../presenter/cardSpecs';
import {PhonePresenter} from './PhonePresenter';

vi.mock('../../mathjax/loadMathJax', () => ({typesetMath: vi.fn(() => Promise.resolve()), loadMathJax: () => Promise.resolve({})}));
vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(() => {
    installBoardShims();
    const context = new Proxy({}, {get: (_target, name) => name === 'measureText' ? () => ({width: 0}) : () => undefined});
    HTMLCanvasElement.prototype.getContext = (() => context) as unknown as HTMLCanvasElement['getContext'];
});
beforeEach(() => { appStorage.clear(); localStorage.clear(); setLanguage('sl'); });
afterEach(cleanup);

const lesson = getLessonForDemonstration('taylor')!;
const WARNING: StatusLine = {id: 'test-warning', text: message('shell_card_tools'), tone: 'warning'};
const SUCCESS: StatusLine = {id: 'test-success', text: message('shell_card_legend'), tone: 'success'};
const MUTED: StatusLine = {id: 'test-muted', text: message('shell_card_readouts'), tone: 'muted'};

/** The real graph, its declaration carrying the given status lines. */
async function mount(status: readonly StatusLine[]) {
    const {graph} = mountGraph(graphFactories.taylor());
    await waitForPucks();
    const real = graph.getDeclaration.bind(graph);
    vi.spyOn(graph, 'getDeclaration').mockImplementation(() => {
        const declaration = real();
        return declaration && {...declaration, status};
    });
    return graph as unknown as PresentedGraph & {getLessonCapabilities(): never};
}

function baseHost(slot: HTMLElement, controller?: LessonController, frame?: FrameDeclaration, active = false): WorkspaceCardHost {
    return {
        tools: {panels: {edit: <div>edit</div>, display: <div>display</div>, save: <div>save</div>}, section: 'edit', setSection: () => undefined, locked: false},
        lesson: {slot, active, mode: 'content', foldRequest: undefined, reportCardFolded: () => undefined, controller},
        frame, view: {surface: false, onDirector: () => undefined, frameTick: 0},
        fullScreen: false, toolsFolded: undefined, setToolsFolded: () => undefined,
    };
}

function Exploring({graph}: {graph: PresentedGraph}) {
    const [slot] = useState(() => document.createElement('div'));
    return <MemoryRouter><div className="workspace-board-stage"><PhonePresenter graph={graph} host={baseHost(slot)}/></div></MemoryRouter>;
}

function InLesson({graph}: {graph: PresentedGraph & {getLessonCapabilities(): never}}) {
    const [controller, setController] = useState<LessonController>();
    const [frame, setFrame] = useState<FrameDeclaration>();
    const [tick, setTick] = useState(0);
    const registerFrame = useCallback((declaration: FrameDeclaration | undefined) => { setFrame(declaration); setTick(value => value + 1); }, []);
    const [slot] = useState(() => { const element = document.createElement('div'); element.className = 'guided-lesson-slot'; return element; });
    const host = baseHost(slot, controller, frame, true);
    host.view = {surface: false, onDirector: () => undefined, frameTick: tick};
    return <MemoryRouter>
        <div className="workspace-board-stage"><PhonePresenter graph={graph} host={host}/></div>
        {createPortal(<GuidedLesson lesson={lesson} capabilities={graph.getLessonCapabilities()} onClose={() => undefined} presentation="card"
            registerController={setController} registerFrameDeclaration={registerFrame}/>, slot)}
    </MemoryRouter>;
}

const statusIn = (root: ParentNode | null) => root?.querySelectorAll('[data-phone="status"]').length ?? 0;
const lineIds = (root: ParentNode) => [...root.querySelectorAll('[data-status-line]')].map(line => line.getAttribute('data-status-line'));
const phoneRoot = () => document.querySelector<HTMLElement>('[data-phone="root"]')!;
const phone = (name: string) => document.querySelector<HTMLElement>(`[data-phone="${name}"]`);
const tabPanels = () => [...document.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
/** The tab panel that belongs to the tab with this `data-phone` name (`tab-lesson`, `tab-params`, ...). */
const panelOf = (tab: string) => document.getElementById(phone(tab)!.getAttribute('aria-controls')!)!;

describe('the outcome status lines on the phone sheet', () => {
    it('while exploring, show once at the top of Parametri, only the outcome lines', async () => {
        const graph = await mount([WARNING, MUTED, SUCCESS]);
        render(<Exploring graph={graph}/>);
        const params = panelOf('tab-params');
        expect(statusIn(phoneRoot())).toBe(1);
        expect(params.firstElementChild?.getAttribute('data-phone')).toBe('status');
        expect(lineIds(params)).toEqual(['test-warning', 'test-success']);
        expect(tabPanels().length).toBeGreaterThan(1);
    });

    it('never put a second copy in Odčitki', async () => {
        const graph = await mount([WARNING, SUCCESS]);
        render(<Exploring graph={graph}/>);
        expect(panelOf('tab-readouts').querySelector('[data-card-status]')).toBeNull();
        expect(phoneRoot().querySelectorAll('[data-card-status]')).toHaveLength(1);
    });

    it('show nothing without an outcome line', async () => {
        const graph = await mount([MUTED]);
        render(<Exploring graph={graph}/>);
        expect(document.querySelector('[data-phone="status"]')).toBeNull();
        expect(phoneRoot().querySelector('[data-card-status]')).toBeNull();
    });

    it('in a lesson, show at the top of Razlaga and not in Parametri', async () => {
        const graph = await mount([WARNING, SUCCESS]);
        render(<InLesson graph={graph}/>);
        const razlaga = panelOf('tab-lesson');
        const lessonPanel = razlaga.querySelector('.phone-lesson')!;
        expect(lessonPanel.firstElementChild?.getAttribute('data-phone')).toBe('status');
        expect(lineIds(lessonPanel)).toEqual(['test-warning', 'test-success']);
        expect(statusIn(panelOf('tab-params'))).toBe(0);
        expect(panelOf('tab-readouts').querySelector('[data-card-status]')).toBeNull();
        expect(phoneRoot().querySelectorAll('[data-card-status]')).toHaveLength(1);
    });

    it('in a lesson, are gone once the lesson is complete', async () => {
        const graph = await mount([WARNING]);
        render(<InLesson graph={graph}/>);
        for (let step = 0; step < 80 && phone('prev'); step++) act(() => { fireEvent.click(phone('next')!); });
        expect(phone('prev')).toBeNull();
        expect(phoneRoot().querySelector('[data-card-status]')).toBeNull();
    });
});

describe('the desktop readouts card', () => {
    it('still gets the status lines unless the option leaves them out', async () => {
        const graph = await mount([WARNING, MUTED]);
        const declaration = graph.getDeclaration()!;
        const readouts = (options?: {withStatus?: boolean}) => buildCardSpecs(graph, declaration, [], options).find(card => card.id === READOUTS_ID);
        const {container} = render(<MemoryRouter>{readouts()?.body}</MemoryRouter>);
        expect(lineIds(container)).toEqual(['test-warning']);
        cleanup();
        const bare = render(<MemoryRouter>{readouts({withStatus: false})?.body}</MemoryRouter>);
        expect(lineIds(bare.container)).toEqual([]);
    });
});
