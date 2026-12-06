// The phone presenter (docs/specs/phone-graph-workspace.md, P1 to P3): top bar, board rectangle and sheet from one pure layout.
// Slice 3a: the frame only. The sheet holds a heading; its tabs, the parameter rows and the lesson come in later slices.
//
// Board placement without a remount: the presenter is rendered inside the board stage (a sibling of the board, like the desktop
// card layer). While it shows, `.workspace-board-stage` is a fixed full-window layer (phone.css) and the board element stays
// where React put it, positioned by custom properties set here from the layout's board rectangle. Swapping presenters changes
// only those properties and this subtree, so the board, the scene and playback are never remounted or restarted. The board's
// size change goes through the existing GraphSession resize observer, the view's one tagged resize path.
import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {Link, useLocation} from 'react-router-dom';
import {setLanguage, useLanguage, useT, type Language} from '../../localization';
import {useTypesetMath} from '../../learning/useTypesetMath';
import {findDemonstration} from '../../demonstrations';
import {readDemonstrationReturnContext} from '../../demonstrationNavigation';
import {withoutBezierHandoff} from '../../bezierHandoff';
import {levelNames, useLearningLevel} from '../../learning/levelPreference';
import {useOpenLearningLevelChooser} from '../../learning/LearningLevelChooserContext';
import type {WorkspaceCardHost} from '../presenter/cardHost';
import type {PresentedGraph} from '../presenter/cardSpecs';
import {useViewDirector} from '../presenter/useViewDirector';
import {phoneLayout, type PhoneLayoutInput, type Rect, type SafeArea, type SheetHeight} from './phoneLayout';
import {PhoneSheet, type SheetTab} from './PhoneSheet';
import {PhoneReadouts, PhoneStatus, PhoneTools} from './PhoneTabPanels';
import {PhoneParameterList} from './params/PhoneParameterList';
import {frameNeeds, PhoneLessonPanel, PhoneNavRow} from './PhoneLesson';
import type {ViewDirector} from '../view/viewDirector';
import {readSheetView, writeSheetView, type SheetTabId, type SheetView} from './sheetState';
import './phone.css';

interface Environment {width: number; height: number; safeArea: SafeArea; textScale: number}
const NO_RECTS: readonly Rect[] = [];
const LESSON_START_VIEW: SheetView = {tab: 'lesson', height: 'half'};

function measure(probe: HTMLElement | null): Environment {
    const style = probe ? getComputedStyle(probe) : undefined;
    const px = (value: string | undefined) => Number.parseFloat(value ?? '') || 0;
    const rootSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return {
        width: window.innerWidth, height: window.innerHeight,
        safeArea: {top: px(style?.paddingTop), right: px(style?.paddingRight), bottom: px(style?.paddingBottom), left: px(style?.paddingLeft)},
        textScale: rootSize / 16,
    };
}
const sameEnvironment = (a: Environment, b: Environment) => a.width === b.width && a.height === b.height && a.textScale === b.textScale
    && a.safeArea.top === b.safeArea.top && a.safeArea.right === b.safeArea.right && a.safeArea.bottom === b.safeArea.bottom && a.safeArea.left === b.safeArea.left;

const cssRect = (rect: Rect) => ({left: rect.x, top: rect.y, width: rect.width, height: rect.height});

export function PhonePresenter({graph, host}: {graph: PresentedGraph; host: WorkspaceCardHost}) {
    const t = useT();
    const root = useRef<HTMLDivElement>(null);
    const probe = useRef<HTMLDivElement>(null);
    const [environment, setEnvironment] = useState<Environment>(() => measure(null));
    useSyncExternalStore(graph.store.subscribe, () => graph.store.getVersion());
    const lessonActive = host.lesson.active;
    // The exploring tab and height are stored (P4); a lesson keeps its own, unstored view: it opens on Razlaga at half height.
    const [exploring, setExploring] = useState<SheetView>(readSheetView);
    const [lessonView, setLessonView] = useState<SheetView>(LESSON_START_VIEW);
    const [seenActive, setSeenActive] = useState(lessonActive);
    if (seenActive !== lessonActive) { setSeenActive(lessonActive); if (lessonActive) setLessonView(LESSON_START_VIEW); }
    const view = lessonActive ? lessonView : exploring;
    const setView = lessonActive ? setLessonView : setExploring;
    const sheet = view.height;
    useEffect(() => { writeSheetView(exploring); }, [exploring]);
    const setHeight = useCallback((height: SheetHeight) => setView(previous => ({...previous, height})), [setView]);
    // Choosing a tab at peek raises the sheet to half so the tab shows something.
    const setTab = useCallback((tab: string) => setView(previous => ({tab: tab as SheetTabId, height: previous.height === 'peek' ? 'half' : previous.height})), [setView]);

    useLayoutEffect(() => {
        const update = () => setEnvironment(previous => {
            const next = measure(probe.current);
            return sameEnvironment(previous, next) ? previous : next;
        });
        update();
        window.addEventListener('resize', update);
        window.addEventListener('orientationchange', update);
        return () => { window.removeEventListener('resize', update); window.removeEventListener('orientationchange', update); };
    }, []);

    const layout = useMemo(() => phoneLayout({...environment, sheet, lesson: lessonActive} satisfies PhoneLayoutInput),
        [environment, sheet, lessonActive]);
    const tops = useMemo(() => {
        const top = (height: SheetHeight) => phoneLayout({...environment, sheet: height, lesson: lessonActive}).sheet.y;
        return {peek: top('peek'), half: top('half'), full: top('full')};
    }, [environment, lessonActive]);

    // The stage is the presenter's parent: it becomes the fixed window layer, and the board rectangle goes to it as properties.
    const {x, y, width, height} = layout.board;
    useLayoutEffect(() => {
        const stage = root.current?.parentElement;
        if (!stage) return undefined;
        stage.setAttribute('data-phone-stage', '');
        stage.style.setProperty('--phone-board-x', `${x}px`);
        stage.style.setProperty('--phone-board-y', `${y}px`);
        stage.style.setProperty('--phone-board-w', `${width}px`);
        stage.style.setProperty('--phone-board-h', `${height}px`);
        return () => {
            stage.removeAttribute('data-phone-stage');
            for (const name of ['x', 'y', 'w', 'h']) stage.style.removeProperty(`--phone-board-${name}`);
        };
    }, [x, y, width, height]);

    // The view director fits into the board rectangle, as on the desktop (A4, A5): the whole board is free, nothing covers it.
    const geometry = useMemo(() => width > 0 && height > 0 ? {canvas: {width, height}, free: {x: 0, y: 0, width, height}, obstacles: NO_RECTS} : null, [width, height]);
    const declaration = graph.getDeclaration();
    const director = useViewDirector({graph, host: host.view, geometry, boardSize: {w: width, h: height}, frameTick: host.view?.frameTick ?? 0,
        marks: declaration?.marks, followView: declaration?.followView, dragging: false});

    // The top bar comes first in the document (focus order: top bar, board, sheet): it is portalled into a host placed before the board.
    const [barHost, setBarHost] = useState<HTMLElement | null>(null);
    useLayoutEffect(() => {
        const stage = root.current?.parentElement;
        if (!stage) return undefined;
        const element = document.createElement('div');
        element.className = 'phone-top-bar-host';
        stage.insertBefore(element, stage.firstChild);
        setBarHost(element);
        return () => { element.remove(); setBarHost(null); };
    }, []);

    // Razlaga comes first in a lesson. A frame that opens Orodja shows its section there, so Orodja's own tab gives it up meanwhile
    // (the panels exist once in the document).
    const needs = frameNeeds(graph, host);
    const lessonTab = lessonActive && view.tab === 'lesson';
    const tabs: SheetTab[] = [
        ...(lessonActive ? [{id: 'lesson', label: t('guided_lesson_explanation'), content: <PhoneLessonPanel graph={graph} host={host} toolsHere={lessonTab}/>}] : []),
        {id: 'params', label: t('phone_tab_parameters'), content: <>
            {!lessonActive && <PhoneStatus graph={graph}/>}
            <PhoneParameterList graph={graph}/>
            {!lessonActive && <PhoneViewControls host={host}/>}
        </>},
        {id: 'readouts', label: t('shell_card_readouts'), content: <PhoneReadouts graph={graph} host={host}/>},
        {id: 'tools', label: t('shell_card_tools'), content: needs.showsTools && lessonTab ? null : <PhoneTools graph={graph} host={host}/>},
    ];
    const tab = tabs.some(entry => entry.id === view.tab) ? view.tab : tabs[0].id;

    // The section a frame's used Orodja controls live in is the one Orodja shows, as on the desktop.
    const setToolsSection = host.tools.setSection;
    const frame = host.frame;
    useEffect(() => { if (lessonActive && needs.toolsSection) setToolsSection(needs.toolsSection); }, [lessonActive, frame, needs.toolsSection, setToolsSection]);

    // Nazaj/Naprej: the sheet's height and the board stay as they are; another open tab returns to Razlaga. A new frame starts at the top of the text.
    const navigate = useCallback((go: () => void) => {
        setLessonView(previous => previous.tab === 'lesson' ? previous : {...previous, tab: 'lesson'});
        go();
        root.current?.querySelector<HTMLElement>('.phone-panels')?.scrollTo?.({top: 0});
    }, []);
    // Končaj asks the lesson to confirm: its dialog is in Razlaga, so that tab opens first.
    const exitPending = useRef(false);
    const controller = host.lesson.controller;
    useEffect(() => {
        if (!exitPending.current || !controller || view.tab !== 'lesson') return;
        exitPending.current = false;
        controller.exit();
    }, [controller, view.tab]);
    const requestExit = useCallback(() => {
        if (lessonTab && controller) { controller.exit(); return; }
        exitPending.current = true;
        setLessonView(previous => ({...previous, tab: 'lesson'}));
    }, [lessonTab, controller]);
    const hide = useCallback(() => setHeight('peek'), [setHeight]);

    return <div ref={root} className="phone-presenter" data-phone="root">
        <div ref={probe} className="phone-safe-probe" aria-hidden="true"/>
        {barHost && createPortal(<TopBar rect={layout.topBar} host={host} t={t} director={director} onHide={layout.landscape ? undefined : hide} onExit={requestExit}/>, barHost)}
        <PhoneSheet rect={layout.sheet} landscape={layout.landscape} height={sheet} tops={tops} onHeight={setHeight} tabs={tabs} tab={tab} onTab={setTab}/>
        {layout.nav && <PhoneNavRow host={host} style={cssRect(layout.nav)} onNavigate={navigate} onExit={requestExit}/>}
    </div>;
}

interface MenuContext {director?: ViewDirector; onHide?: () => void; onExit: () => void}

function TopBar({rect, host, t, director, onHide, onExit}: {rect: Rect; host: WorkspaceCardHost; t: ReturnType<typeof useT>} & MenuContext) {
    const location = useLocation();
    const returnContext = readDemonstrationReturnContext(location.state);
    const demonstration = findDemonstration(location.pathname);
    return <header className="phone-top-bar" data-phone="top-bar" style={cssRect(rect)}>
        <Link className="phone-back" to={returnContext?.location ?? '/bezeg-2.0/demonstrations'} state={withoutBezierHandoff(location.state)} title={t('demonstrations')}>
            <svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true" focusable="false"><path d="M12.5 4l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span className="visually-hidden">{t('demonstrations')}</span>
        </Link>
        <h1 className="phone-title" title={demonstration?.workspaceTitle}>{demonstration?.workspaceTitle ?? 'Bezeg'}</h1>
        <MoreMenu host={host} t={t} director={director} onHide={onHide} onExit={onExit}/>
    </header>;
}

/** The lesson title as an accessible name: TeX delimiters dropped. */
const plainTitle = (title: string) => title.replace(/\\[()[\]]/g, '');

/** The lesson title, typeset as the lesson's own heading is. */
function MenuHeading({title}: {title: string}) {
    const ref = useRef<HTMLDivElement>(null);
    useTypesetMath(ref, title);
    return <div ref={ref} className="phone-menu-heading" role="presentation" data-phone="menu-heading">{title}</div>;
}

/** The "⋯" menu button pattern: Escape closes and returns focus to the button, arrows move, Tab and a press outside close; no overlay. */
function MoreMenu({host, t, director, onHide, onExit}: {host: WorkspaceCardHost; t: ReturnType<typeof useT>} & MenuContext) {
    const {language, locked} = useLanguage();
    const level = useLearningLevel();
    const openLevelChooser = useOpenLearningLevelChooser();
    const [open, setOpen] = useState(false);
    const button = useRef<HTMLButtonElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    const close = useCallback((restoreFocus: boolean) => {
        setOpen(false);
        if (restoreFocus) button.current?.focus({preventScroll: true});
    }, []);
    const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])') ?? []);

    useLayoutEffect(() => { if (open) items()[0]?.focus({preventScroll: true}); }, [open]);
    useLayoutEffect(() => {
        if (!open) return undefined;
        const outside = (event: PointerEvent) => {
            if (event.target instanceof Node && !menu.current?.contains(event.target) && !button.current?.contains(event.target)) close(false);
        };
        document.addEventListener('pointerdown', outside, true);
        return () => document.removeEventListener('pointerdown', outside, true);
    }, [open, close]);

    const onKeyDown = (event: KeyboardEvent) => {
        const list = items();
        const at = list.indexOf(document.activeElement as HTMLElement);
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); }
        else if (event.key === 'ArrowDown') { event.preventDefault(); list[(at + 1) % list.length]?.focus(); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); list[(at - 1 + list.length) % list.length]?.focus(); }
        else if (event.key === 'Home') { event.preventDefault(); list[0]?.focus(); }
        else if (event.key === 'End') { event.preventDefault(); list[list.length - 1]?.focus(); }
        else if (event.key === 'Tab') close(false);
    };
    const controller = host.lesson.active ? host.lesson.controller : undefined;
    const act = (action: () => void) => () => { close(false); action(); };
    const choose = (language: Language) => { setLanguage(language); close(true); };

    return <div className="phone-menu-wrap">
        <button ref={button} type="button" className="phone-menu-button" aria-haspopup="menu" aria-expanded={open}
            data-phone="more-button" aria-label={t('phone_more_actions')} title={t('phone_more_actions')} onClick={() => open ? close(true) : setOpen(true)}>
            <span aria-hidden="true">⋯</span>
        </button>
        {open && <div ref={menu} className="phone-menu" role="menu" aria-label={controller ? plainTitle(controller.title) : t('phone_more_actions')} onKeyDown={onKeyDown}>
            {controller && <MenuHeading title={controller.title}/>}
            {controller && <div role="none" className="phone-menu-section">
                {onHide && <button type="button" role="menuitem" data-phone="menu-hide" onClick={act(onHide)}>{t('hide_lesson_short')}</button>}
                <button type="button" role="menuitem" data-phone="menu-exit" onClick={act(onExit)}>{t('exit_lesson_short')}</button>
                {controller.hasChapter && <button type="button" role="menuitem" data-phone="menu-chapter" onClick={act(controller.returnToChapter)}>{t('chapter_return')}</button>}
            </div>}
            {(director || host.switchDemonstration) && <div role="none" className="phone-menu-section">
                {director && <button type="button" role="menuitem" data-phone="menu-reset-view" onClick={act(() => director.resetView())}>{t('phone_view_reset')}</button>}
                {host.switchDemonstration && <button type="button" role="menuitem" onClick={() => { close(false); host.switchDemonstration?.(); }}>{t('library_switch')}</button>}
            </div>}
            <div role="group" aria-label={t('learning_level')} className="phone-menu-section">
                <span className="phone-menu-label">{t('learning_level')}</span>
                <button type="button" role="menuitem" aria-label={`${t('learning_level')}: ${level ? t(levelNames[level]) : t('learning_level_not_selected')}`}
                    onClick={() => { close(false); openLevelChooser(button.current); }}>
                    {level ? t(levelNames[level]) : t('learning_level_not_selected')}
                </button>
            </div>
            <div role="group" aria-label={t('language')} className="phone-menu-section">
                <span className="phone-menu-label" aria-hidden="true">{t('language')}</span>
                {(['sl', 'en'] as const).map(code => <button key={code} type="button" role="menuitemradio" aria-checked={language === code}
                    aria-disabled={locked || undefined} lang={code} onClick={() => { if (!locked) choose(code); }}>
                    {code === 'sl' ? 'Slovenščina' : 'English'}
                </button>)}
            </div>
        </div>}
    </div>;
}

/** Pan, zoom and fit while exploring: the board toolbar's actions as 44 px buttons (a lesson hides them: drag and pinch, and "Ponastavi pogled"). */
function PhoneViewControls({host}: {host: WorkspaceCardHost}) {
    const t = useT();
    const navigation = host.navigation;
    if (!navigation || navigation.actions.length === 0) return null;
    return <div className="phone-view-controls" data-phone="view-controls" role="group" aria-label={t('graph_pan_and_zoom')}>
        {navigation.actions.map(action => {
            const shown = navigation.labels[action];
            return action === 'fit'
                ? <button key={action} type="button" data-navigation={action} onClick={() => navigation.navigate(action)}>{t('fit_points')}</button>
                : shown && <button key={action} type="button" data-navigation={action} aria-label={shown.label} title={shown.label} onClick={() => navigation.navigate(action)}>{shown.text}</button>;
        })}
    </div>;
}
