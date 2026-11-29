import {useT} from "../../localization";
import React, {useCallback,useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore} from "react";
import {Link, useLocation, useNavigate} from "react-router-dom";
import {createPortal} from "react-dom";
import {SiteContext} from "../context/react/SiteContext";
import {PresetLockContext, type UserActionMode, type UserActionPolicy} from "../context/react/PresetLockContext";
import {JGBox} from "../../JGBox";
import {findDemonstration, getDemonstrationCatalog, NavigationAction, Demonstration} from "../../demonstrations";
import {DemonstrationPicker} from '../../DemonstrationPicker';
import {readDemonstrationReturnContext} from '../../demonstrationNavigation';
import {withoutBezierHandoff} from '../../bezierHandoff';
import "./DemonstrationWorkspace.css";
import "./WorkspaceControls.css";
import "./DemonstrationWorkspaceIdentity.css";
import {LearningPrompt} from './LearningPrompt';
import {PlaybackSlotContext, type PlaybackSlot} from './PlaybackSlotContext';
import {useGraphAdjacentPlayback} from './useGraphAdjacentPlayback';
import {GuidedLesson, type LessonController} from '../../learning/runtime/GuidedLesson';
import {getLessonForDemonstration} from '../../learning/runtime/lessonCatalog';
import type {LessonGraphCapabilities} from '../../learning/model';
import {useChapterActivity} from '../../learning/chapter/useChapterActivity';
import {chapterActivityVisit} from '../../learning/chapter/ChapterActivityVisit';
import '../../learning/chapter/ActivityContext.css';
import {guidedLessonReturnPath, resolveGuidedLessonOwner} from '../../learning/chapter/guidedLessonOwnership';
import {resolveGuidedExample} from '../../learning/chapter/guidedExamples';
import {readFamilyInvestigation, removeFamilyInvestigation} from '../../learning/chapter/familyInvestigation';
import {WorkspaceElder} from './WorkspaceElder';
import type {ToolsSection, WorkspaceCardHost} from '../../workspace/presenter/cardHost';
import type {FrameDeclaration} from './declare/graphDeclaration';
import {StaticToolsCard} from '../../workspace/presenter/StaticToolsCard';
import type {ViewDirector} from '../../workspace/view/viewDirector';
import {autofitSwitch} from '../../workspace/view/autofitSwitch';
import {usePhonePresenter} from '../../workspace/phone/phoneEnabled';

type Section = ToolsSection;
type LessonMode = "content" | "explore" | "complete" | "closed";


export function DemonstrationWorkspace(props: {
    description: string, edit: React.ReactNode, display: React.ReactNode,
    save: React.ReactNode, navigate: (action: string) => void, lessonCapabilities?: LessonGraphCapabilities,
    graphBusy?: boolean, pickerUnavailable?: boolean, pausePlayback?: () => void, viewDirectorChanged?: (director: ViewDirector | undefined) => void, graphContainerRef?: React.Ref<HTMLDivElement>,
    beforeDispose?: React.MutableRefObject<(() => void) | undefined>,
    disposeFailedGraph?: () => void,
    /** Gives the graph the workspace's decision reader, for commits that arrive through callbacks retained from an earlier render. Returns the release. */
    bindUserActions?: (current: () => UserActionMode) => () => void,
    /** The card layer (task 03/04), given what the workspace owns (Orodja's panels, Presentation's fold). A sibling of the board container, never inside it, so figure export does not see it. Absent: a bare Orodja card in the board's corner. */
    boardOverlay?: (host: WorkspaceCardHost) => React.ReactNode,
    /** The card layer places the lesson slot in a lesson card, so the lesson drops its own drag, dock and hide controls (task 04 slice 3b). */
    lessonCard?: boolean,
}) {
    const t = useT();
    const closeLesson = useRef<(() => void) | undefined>();
    const registerLessonClose = useCallback((close: (() => void) | undefined) => { closeLesson.current = close; }, []);
    const exitLesson = useRef<(() => void) | undefined>();
    const registerLessonExit = useCallback((exit: (() => void) | undefined) => { exitLesson.current = exit; }, []);
    const [lessonGraphActions, setLessonGraphActions] = useState<{animationControls?: React.ReactNode}>();
    const location = useLocation();
    const {pathname, search, hash} = location;
    // The one-shot Bezier handoff (ADR 0038) is never forwarded: GraphRoute consumes it, and a replace carrying a stale copy
    // would bring it back for the next reload.
    const forwardedState = useMemo(() => withoutBezierHandoff(location.state), [location.state]);
    const returnContext = readDemonstrationReturnContext(location.state);
    const navigateRoute = useNavigate();
    const {families} = getDemonstrationCatalog();
    const demonstration = findDemonstration(pathname);
    const demonstrationId = demonstration?.id;
    const guidedExample = demonstrationId && resolveGuidedExample(search, demonstrationId);
    const lesson = guidedExample?.lesson ?? (demonstrationId && getLessonForDemonstration(demonstrationId));
    const lessonOwner = guidedExample?.owner ?? (demonstrationId && resolveGuidedLessonOwner(search, demonstrationId));
    const lessonOpen = Boolean(guidedExample);
    const chapter = useChapterActivity(props.lessonCapabilities, props.beforeDispose, closeLesson, props.disposeFailedGraph, undefined, lessonOpen);
    const familyInvestigation = readFamilyInvestigation(search, pathname);
    useEffect(() => {
        if (!familyInvestigation.invalid || lessonOpen) return;
        navigateRoute({pathname, search: removeFamilyInvestigation(search), hash}, {replace: true, state: forwardedState});
    }, [familyInvestigation.invalid, hash, lessonOpen, forwardedState, navigateRoute, pathname, search]);
    const family = families.find(entry => entry.id === demonstration?.family);
    const [pickerOpen, setPickerOpen] = useState(false);
    const switchButton = useRef<HTMLButtonElement>(null);
    const closePicker = (restoreFocus = true) => {
        setPickerOpen(false);
        // The phone presenter hides the header button: focus returns to the top bar's "⋯" button that opened the picker.
        if (restoreFocus) requestAnimationFrame(() => {
            const visible = switchButton.current && switchButton.current.getClientRects().length > 0;
            (visible ? switchButton.current : document.querySelector<HTMLElement>('[data-phone="more-button"]') ?? switchButton.current)?.focus({preventScroll: true});
        });
    };
    const selectDemonstration = (entry: Demonstration, startLesson: boolean) => {
        closePicker(entry.path === pathname && (!startLesson || lessonOpen));
        if (entry.path === pathname) {
            if (chapter.activity && !startLesson) { chapter.freeExplore(); return; }
            if (startLesson && !lessonOpen) openGuidedLesson();
            return;
        }
        closeLesson.current?.();
        navigateRoute(entry.path + (startLesson ? '?learn=1' : ''), {state: forwardedState});
    };
    const navigationLabels: Record<Exclude<NavigationAction, 'fit'>, [string, string]> = {
        left: ['←', t('pan_left')], up: ['↑', t('pan_up')], down: ['↓', t('pan_down')],
        right: ['→', t('pan_right')], in: ['+', t('zoom_in')], out: ['−', t('zoom_out')],
    };
    const actions = demonstration?.navigationActions ?? ['left', 'up', 'down', 'right', 'in', 'out'] as const;
    const {fullScreen: presentation} = useContext(SiteContext);
    const [section, setSection] = useState<Section>("edit");
    const [presentationControls, setPresentationControls] = useState(false);
    const [lessonMode, setLessonMode] = useState<LessonMode>(() => lessonOpen ? 'content' : 'closed');
    const workspaceRoot = useRef<HTMLElement>(null);
    const learnButton = useRef<HTMLButtonElement>(null);
    const openGuidedLesson = () => {
        if (!demonstration || !lessonOwner) return;
        const query = new URLSearchParams(search);
        query.delete('chapter'); query.delete('activity'); query.delete('explore');
        query.set('learn', '1');
        query.set('learnChapter', lessonOwner.chapterId);
        query.set('learnSection', lessonOwner.sectionId);
        navigateRoute({pathname, search: `?${query.toString()}`, hash}, {replace: true, state: forwardedState});
        setLessonMode('content');
    };
    useEffect(() => {
        if (!lesson || !demonstration || new URLSearchParams(search).get('learn') !== '1' || !lessonOwner) return;
        const query = new URLSearchParams(search);
        query.delete('chapter'); query.delete('activity'); query.delete('explore');
        query.set('learnChapter', lessonOwner.chapterId);
        query.set('learnSection', lessonOwner.sectionId);
        const nextSearch = `?${query.toString()}`;
        if (nextSearch !== search) navigateRoute({pathname, search: nextSearch, hash}, {replace: true, state: forwardedState});
    }, [demonstration, hash, lesson, lessonOwner, forwardedState, navigateRoute, pathname, search]);
    // The graph container is shared with the host (which mounts the board on it) and with the lesson overlay (which
    // keeps its prompt inside it).
    const graphContainer = useRef<HTMLDivElement | null>(null);
    const hostContainerRef = props.graphContainerRef;
    const setGraphContainer = useCallback((element: HTMLDivElement | null) => {
        graphContainer.current = element;
        if (typeof hostContainerRef === "function") hostContainerRef(element);
        else if (hostContainerRef) (hostContainerRef as React.MutableRefObject<HTMLDivElement | null>).current = element;
    }, [hostContainerRef]);
    const fullScreen = presentation.fullScreen;
    // The phone presenter (src/workspace/phone) owns the whole window: the page header and graph chrome are hidden by `is-phone-presenter`.
    const phonePresenter = usePhonePresenter();
    // Graph-adjacent playback slot (docs/specs/mobile-graph-playback.md): active on narrow or short viewports, never in Presentation.
    const slotWanted = useGraphAdjacentPlayback() && !fullScreen;
    const [slotElement, setSlotElement] = useState<HTMLDivElement | null>(null);
    const graphSection = useRef<HTMLElement>(null);
    const headerElement = useRef<HTMLElement>(null);
    const slotClaimed = useRef(false);
    const slotElementActive = slotWanted ? slotElement : null;
    const playbackSlot = useMemo<PlaybackSlot>(() => ({
        element: slotElementActive,
        claim: () => {
            if (slotClaimed.current) return undefined;
            slotClaimed.current = true;
            return () => { slotClaimed.current = false; };
        },
    }), [slotElementActive]);
    // Sizing: the board takes the viewport below its top minus the filled slot. The board itself resizes through the existing
    // GraphSession.observeResize (a ResizeObserver on #jgbox); this only sets CSS custom properties.
    useEffect(() => {
        const section = graphSection.current;
        const slot = slotElementActive;
        if (!section || !slot || typeof ResizeObserver === "undefined") return;
        const update = () => {
            const slotHeight = slot.getBoundingClientRect().height;
            const board = graphContainer.current;
            if (slotHeight <= 0 || !board) {
                section.removeAttribute("data-playback-filled");
                section.style.removeProperty("--playback-slot-height");
                return;
            }
            section.style.setProperty("--playback-slot-height", `${slotHeight}px`);
            section.style.setProperty("--playback-board-top", `${board.getBoundingClientRect().top + window.scrollY}px`);
            section.setAttribute("data-playback-filled", "true");
        };
        const observer = new ResizeObserver(update);
        observer.observe(slot);
        if (headerElement.current) observer.observe(headerElement.current);
        if (workspaceRoot.current) observer.observe(workspaceRoot.current);
        update();
        return () => {
            observer.disconnect();
            section.removeAttribute("data-playback-filled");
            section.style.removeProperty("--playback-slot-height");
            section.style.removeProperty("--playback-board-top");
        };
    }, [slotElementActive]);
    const workspaceTitle = demonstration?.workspaceTitle ?? 'Bezeg';
    // A requested lesson may arrive before a graph has finished creating its
    // board. Keep the normal workspace interactive until the graph-owned
    // capability is available; BaseGraph will provide it on the next render.
    const lessonActive = lessonOpen && Boolean(lesson && props.lessonCapabilities);
    // The one decision about user commands (Preset writes, playback), from the lesson state this workspace owns. The ref is what
    // `current()` reads at the moment of a commit; the render value only drives what controls show.
    // A lesson card folded to its chip is explore: the graph is handed back as the old hide button did.
    const [lessonCardFolded, setLessonCardFolded] = useState(false);
    const shownLessonMode: LessonMode = lessonActive && lessonCardFolded ? 'explore' : lessonMode;
    const userActionMode: UserActionMode = !lessonActive ? 'free' : shownLessonMode === 'content' ? 'lesson-card' : 'lesson-observe';
    const userActionModeRef = useRef(userActionMode);
    useLayoutEffect(() => { userActionModeRef.current = userActionMode; }, [userActionMode]);
    const userActions = useMemo<UserActionPolicy>(() => ({mode: userActionMode, current: () => userActionModeRef.current}), [userActionMode]);
    const bindUserActions = props.bindUserActions;
    useLayoutEffect(() => bindUserActions?.(() => userActionModeRef.current), [bindUserActions]);
    // What the card layer needs from this workspace. Presentation: Orodja is folded until the header button unfolds it (not stored).
    // The lesson is portalled into one persistent element, so it mounts once wherever the card layer puts it. Until the lesson
    // card appends the slot into itself, the slot stays in the workspace where the lesson has always rendered.
    const [lessonSlot] = useState(() => {
        const slot = document.createElement('div');
        slot.className = 'guided-lesson-slot';
        return slot;
    });
    const lessonRendered = lessonActive;
    // With a lesson card the card layer appends the slot into the card and the workspace never places it (the lesson mounts there once).
    useLayoutEffect(() => {
        if (props.lessonCard) return;
        if (lessonRendered) {
            if (!lessonSlot.isConnected) workspaceRoot.current?.insertBefore(lessonSlot, graphSection.current);
        } else if (lessonSlot.parentElement === workspaceRoot.current) lessonSlot.remove();
    }, [lessonRendered, lessonSlot, props.lessonCard]);
    useLayoutEffect(() => () => { lessonSlot.remove(); }, [lessonSlot]);
    const [frameDeclaration, setFrameDeclaration] = useState<FrameDeclaration>();
    // The card layer's view director, when the board has one (task 07): the fit button and Samodejno are its controls.
    const [viewDirector, setViewDirectorState] = useState<ViewDirector>();
    const directorChanged = props.viewDirectorChanged;
    const setViewDirector = useCallback((director: ViewDirector | undefined) => { setViewDirectorState(director); directorChanged?.(director); }, [directorChanged]);
    // One tick per lesson step: the lesson re-registers its declaration (clearing it first) on every frame change, declared or not.
    const [frameTick, setFrameTick] = useState(0);
    const registerFrame = useCallback((declaration: FrameDeclaration | undefined) => { setFrameDeclaration(declaration); setFrameTick(tick => tick + 1); }, []);
    const autofit = useSyncExternalStore(autofitSwitch.subscribe, autofitSwitch.get);
    // The lesson's controls, for a presenter that draws its own navigation (the phone's). Registered by the lesson, cleared with it.
    const [lessonController, setLessonController] = useState<LessonController>();
    const [lessonFoldRequest, setLessonFoldRequest] = useState<{folded: boolean; seq: number}>();
    const requestLessonFold = useCallback((folded: boolean) => setLessonFoldRequest(previous => ({folded, seq: (previous?.seq ?? 0) + 1})), []);
    const cardHost: WorkspaceCardHost = {
        // Reading frames leave the graph and the tools operable; "Povrni" in the lesson restores the frame's prepared state.
        tools: {panels: {edit: props.edit, display: props.display, save: props.save}, section, setSection, locked: false},
        lesson: {slot: lessonSlot, active: lessonActive, mode: shownLessonMode, foldRequest: lessonFoldRequest, reportCardFolded: setLessonCardFolded, controller: lessonController},
        frame: lessonActive ? frameDeclaration : undefined,
        // The pan, zoom and fit actions the board's toolbar offers; the phone presenter shows them while exploring (a learner action, as the toolbar's).
        navigation: {actions: actions as readonly string[], labels: Object.fromEntries(Object.entries(navigationLabels).map(([action, [text, label]]) => [action, {text, label}])), navigate: props.navigate},
        view: {surface: demonstration?.view === 'surface', onDirector: setViewDirector, frameTick},
        switchDemonstration: demonstration && !props.pickerUnavailable ? () => {
            if (props.graphBusy) return;
            props.pausePlayback?.();
            setPickerOpen(true);
        } : undefined,
        fullScreen,
        toolsFolded: fullScreen ? !presentationControls : undefined,
        setToolsFolded: folded => setPresentationControls(!folded),
    };
    useLayoutEffect(() => {
        const element = workspaceRoot.current as (HTMLElement & {inert?: boolean}) | null;
        if (element) element.inert = Boolean(props.graphBusy);
    }, [props.graphBusy]);
    return <PresetLockContext.Provider value={userActions}><PlaybackSlotContext.Provider value={playbackSlot}><main ref={workspaceRoot} aria-busy={props.graphBusy || undefined}
        className={`demonstration-workspace ${phonePresenter ? "is-phone-presenter" : fullScreen ? "is-presenting" : ""} ${lessonActive ? `lesson-open lesson-${shownLessonMode}` : ""}`}>
        <header ref={headerElement} className="workspace-heading">
            <div className="workspace-heading-copy"><nav className="workspace-breadcrumb" aria-label={t('library_breadcrumb')}>
                <Link to={returnContext?.location ?? '/bezeg-2.0/demonstrations'} state={forwardedState}>{t('demonstrations')}</Link>
                {family && <><span aria-hidden="true"> / </span><Link to={'/bezeg-2.0/demonstrations?topic=' + encodeURIComponent(family.id)}>{family.title}</Link></>}
                {demonstration && <><span aria-hidden="true"> / </span><span aria-current="page">{demonstration.catalogTitle}</span></>}
            </nav>
                {/* One slim row: the description stays reachable as the title's tooltip and as its accessible description. */}
                <h1 title={props.description || undefined} aria-describedby="workspace-description">{workspaceTitle}</h1>
                <p id="workspace-description" className="visually-hidden">{props.description}</p>
            </div>
            <div className="workspace-actions">
                {chapter.readAbout && !lessonActive && !chapter.activity && <button disabled={props.pickerUnavailable} onClick={chapter.readAbout}>{t('chapter_read_about')}</button>}
                {!lessonActive && !chapter.activity && chapterActivityVisit.hasChapterReturn() && <Link to={chapterActivityVisit.readingReturnPath()} state={forwardedState}>{t('chapter_return')}</Link>}
                {demonstration && <button ref={switchButton} aria-disabled={props.graphBusy || props.pickerUnavailable || undefined}
                    aria-describedby={props.pickerUnavailable ? 'workspace-picker-unavailable' : undefined}
                    title={props.pickerUnavailable ? t('library_picker_busy') : undefined}
                    aria-haspopup="dialog" aria-expanded={pickerOpen} onClick={() => {
                        if (props.graphBusy || props.pickerUnavailable) return;
                        props.pausePlayback?.();
                        setPickerOpen(true);
                    }}>{t('library_switch')}</button>}
                {props.pickerUnavailable && <span id="workspace-picker-unavailable" role="status">{t('library_picker_busy')}</span>}
                {lesson && props.lessonCapabilities && !lessonActive && <button ref={learnButton} className="workspace-action-lesson" onClick={openGuidedLesson} aria-expanded={lessonOpen}>{t('learn_this_demonstration')}</button>}
                {lessonActive && shownLessonMode === 'explore' && <>
                    {lessonGraphActions?.animationControls}
                </>}
                {fullScreen && <button onClick={() => setPresentationControls(!presentationControls)}
                    aria-expanded={presentationControls} aria-controls="board-card-tools">{presentationControls ? t("hide_tools") : t("open_tools")}</button>}
                <button onClick={() => presentation.setFullScreen(!fullScreen)} aria-pressed={fullScreen}>
                    {fullScreen ? t("exit_presentation") : t("presentation_mode")}</button>
                {!fullScreen && <WorkspaceElder/>}
            </div>
        </header>
        {(chapter.invalidNotice || chapter.error || chapter.restarted) && <p className="activity-notice" role="status">
            {chapter.error ? t('chapter_scene_error') : chapter.invalidNotice ? t('chapter_invalid_context') : t('chapter_restarted')}
            {chapter.error && <>
                {!chapter.fatal && <button onClick={chapter.retry}>{t('chapter_retry')}</button>}
                <Link to={chapterActivityVisit.readingReturnPath()}>{t('chapter_return')}</Link>
                <a href={pathname}>{t('chapter_free_exploration')}</a>
            </>}
        </p>}
        {lessonOpen && lesson && props.lessonCapabilities && createPortal(<GuidedLesson lesson={lesson} capabilities={props.lessonCapabilities}
            visiblePageTitle={workspaceTitle}
            registerClose={registerLessonClose}
            registerExit={registerLessonExit}
            registerGraphActions={setLessonGraphActions}
            registerFrameDeclaration={registerFrame}
            registerController={phonePresenter ? setLessonController : undefined}
            presentation={props.lessonCard ? 'card' : undefined}
            onRequestFold={requestLessonFold}
            cardFolded={lessonCardFolded}
            chapterOwner={lessonOwner ? {
                returnPath: guidedLessonReturnPath(lessonOwner),
                returnLabel: t('chapter_return'),
                onReturn: () => navigateRoute(guidedLessonReturnPath(lessonOwner), {state: forwardedState}),
            } : undefined}
            onModeChange={setLessonMode}
            onClose={() => {
                setLessonMode('closed');
                const query = new URLSearchParams(search);
                if (['learn', 'example', 'explore', 'chapter', 'activity'].some(key => query.has(key))) {
                    for (const key of ['learn', 'example', 'explore', 'chapter', 'activity']) query.delete(key);
                    navigateRoute({pathname, search: query.toString() ? `?${query.toString()}` : '', hash}, {replace: true, state: forwardedState});
                }
                setTimeout(() => learnButton.current?.focus(), 0);
            }}/>, lessonSlot)}
        <section ref={graphSection} className="workspace-graph" aria-label={t("interactive_graph")}>
            <div className="workspace-graph-heading"><span className="workspace-eyebrow">{t("graph_eyebrow")}</span></div>
            <div className="workspace-board-stage"><JGBox ref={setGraphContainer}/>{props.boardOverlay ? props.boardOverlay(cardHost) : <StaticToolsCard host={cardHost}/>}</div>
            <div ref={setSlotElement} data-playback-slot=""/>
            <div className="workspace-toolbar">
                {actions.length > 0 && <div className="workspace-navigation" role="group" aria-label={t("graph_pan_and_zoom")}>
                    {actions.map(action => {
                        if (action === 'fit') return <React.Fragment key={action}>
                            <button data-navigation={action} onClick={() => viewDirector ? viewDirector.fitNow() : props.navigate(action)}>{t('fit_points')}</button>
                            {viewDirector && <button data-navigation="autofit" aria-pressed={autofit} onClick={() => autofitSwitch.set(!autofit)}>{t('view_autofit')}</button>}
                        </React.Fragment>;
                        const [text, label] = navigationLabels[action];
                        // A pan or zoom button is learner input: the view adapter reports it as the learner's, and the director steps back.
                        return <button key={action} data-navigation={action} aria-label={label} title={label} onClick={() => props.navigate(action)}>{text}</button>;
                    })}
                </div>}
                <p className="workspace-gesture-hint">{demonstration?.view === 'surface' ? t("surface_gesture_hint") : t("pan_shift_drag_zoom_shift_mouse_wheel")}</p>
            </div>
        </section>
        <LearningPrompt key={pathname} pathname={pathname}/>
    </main>{pickerOpen && demonstration && <DemonstrationPicker current={demonstration} onClose={closePicker} onSelect={selectDemonstration}/>}</PlaybackSlotContext.Provider></PresetLockContext.Provider>;
}
