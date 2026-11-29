// The phone presenter (docs/specs/phone-graph-workspace.md, P1 to P3): top bar, board rectangle and sheet from one pure layout.
// Slice 3a: the frame only. The sheet holds a heading; its tabs, the parameter rows and the lesson come in later slices.
//
// Board placement without a remount: the presenter is rendered inside the board stage (a sibling of the board, like the desktop
// card layer). While it shows, `.workspace-board-stage` is a fixed full-window layer (phone.css) and the board element stays
// where React put it, positioned by custom properties set here from the layout's board rectangle. Swapping presenters changes
// only those properties and this subtree, so the board, the scene and playback are never remounted or restarted. The board's
// size change goes through the existing GraphSession resize observer, the view's one tagged resize path.
import {useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {setLanguage, useLanguage, useT, type Language} from '../../localization';
import {findDemonstration} from '../../demonstrations';
import {readDemonstrationReturnContext} from '../../demonstrationNavigation';
import {withoutBezierHandoff} from '../../bezierHandoff';
import type {WorkspaceCardHost} from '../presenter/cardHost';
import type {PresentedGraph} from '../presenter/cardSpecs';
import {useViewDirector} from '../presenter/useViewDirector';
import {phoneLayout, type PhoneLayoutInput, type Rect, type SafeArea, type SheetHeight} from './phoneLayout';
import './phone.css';

interface Environment {width: number; height: number; safeArea: SafeArea; textScale: number}
const NO_RECTS: readonly Rect[] = [];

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
    const [sheet] = useState<SheetHeight>('half'); // slice 3b makes it a state the handle changes
    useSyncExternalStore(graph.store.subscribe, () => graph.store.getVersion());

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

    const lessonActive = host.lesson.active;
    const layout = useMemo(() => phoneLayout({...environment, sheet, lesson: lessonActive} satisfies PhoneLayoutInput),
        [environment, sheet, lessonActive]);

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
    useViewDirector({graph, host: host.view, geometry, boardSize: {w: width, h: height}, frameTick: host.view?.frameTick ?? 0,
        marks: declaration?.marks, followView: declaration?.followView, dragging: false});

    return <div ref={root} className="phone-presenter" data-phone="root">
        <div ref={probe} className="phone-safe-probe" aria-hidden="true"/>
        <TopBar rect={layout.topBar} host={host} t={t}/>
        <section className="phone-sheet" data-phone="sheet" aria-labelledby="phone-sheet-heading" style={cssRect(layout.sheet)}>
            <h2 id="phone-sheet-heading">{t('phone_sheet_heading')}</h2>
        </section>
        {layout.nav && <div className="phone-nav" data-phone="nav" style={cssRect(layout.nav)}/>}
    </div>;
}

function TopBar({rect, host, t}: {rect: Rect; host: WorkspaceCardHost; t: ReturnType<typeof useT>}) {
    const location = useLocation();
    const returnContext = readDemonstrationReturnContext(location.state);
    const demonstration = findDemonstration(location.pathname);
    return <header className="phone-top-bar" data-phone="top-bar" style={cssRect(rect)}>
        <Link className="phone-back" to={returnContext?.location ?? '/bezeg-2.0/demonstrations'} state={withoutBezierHandoff(location.state)}>
            <span aria-hidden="true">‹ </span>{t('demonstrations')}
        </Link>
        <h1 className="phone-title">{demonstration?.workspaceTitle ?? 'Bezeg'}</h1>
        <MoreMenu host={host} t={t}/>
    </header>;
}

/** The "⋯" menu button pattern: Escape closes and returns focus to the button, arrows move, Tab and a press outside close; no overlay. */
function MoreMenu({host, t}: {host: WorkspaceCardHost; t: ReturnType<typeof useT>}) {
    const {language, locked} = useLanguage();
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
    const choose = (language: Language) => { setLanguage(language); close(true); };

    return <div className="phone-menu-wrap">
        <button ref={button} type="button" className="phone-menu-button" aria-haspopup="menu" aria-expanded={open}
            aria-label={t('phone_more_actions')} title={t('phone_more_actions')} onClick={() => open ? close(true) : setOpen(true)}>
            <span aria-hidden="true">⋯</span>
        </button>
        {open && <div ref={menu} className="phone-menu" role="menu" aria-label={t('phone_more_actions')} onKeyDown={onKeyDown}>
            {host.switchDemonstration && <button type="button" role="menuitem" onClick={() => { close(false); host.switchDemonstration?.(); }}>{t('library_switch')}</button>}
            <div role="group" aria-label={t('language')}>
                {(['sl', 'en'] as const).map(code => <button key={code} type="button" role="menuitemradio" aria-checked={language === code}
                    aria-disabled={locked || undefined} lang={code} onClick={() => { if (!locked) choose(code); }}>
                    {code === 'sl' ? 'Slovenščina' : 'English'}
                </button>)}
            </div>
        </div>}
    </div>;
}
