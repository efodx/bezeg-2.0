import {bindMovablePointCursor} from "../base/bindMovablePointCursor";
import React, {useSyncExternalStore} from "react";
import BaseGraph, {BaseGraphState} from "../base/BaseGraph";
import type {TransientState} from "../base/BaseGraph";
import {GraphSession} from "../base/GraphSession";
import type {LessonAction} from "../../learning/model";
import type {LessonActionRegistry} from "../base/lesson/LessonActionRegistry";
import {PresetCollection} from "../base/presets/PresetCollection";
import {Preset} from "../base/presets/Presets";
import {phasePortraitPresetCollection} from "./dynamicsPresetCollection";
import {currentLanguage, message, messageNumber, onLanguageChange, t, useT, type Message} from "../../localization";
import type {ActionDeclaration, GraphDeclaration, ParameterDeclaration, ReadoutRow, StatusLine, ViewMarks} from "../base/declare/graphDeclaration";
import {runAs} from "../base/writes/writeSource";
import type {PreviewGeometry} from "../base/preview/previewGeometry";
import {phasePortraitPreview} from "./phasePortraitPreview";
import {formatNumber} from "../../analysis/format";
import {ChoiceSelect} from "../../inputs/ChoiceSelect";
import {CountSetter} from "../../inputs/CountSetter";
import {NumberGrid, type NumberGridCell} from "../../inputs/NumberGrid";
import {PointListInput} from "../../inputs/PointListInput";
import {PuckOwned} from "../base/controls/PuckOwnership";
import Slider from "../../inputs/Slider";
import {ReadoutHeading, ReadoutList, ReadoutListRow} from "../base/controls/ReadoutParts";
import {LiveReadout, SettledReadout} from "../base/controls/LiveReadout";
import {PlaybackButtons, playbackBlocks} from "../base/controls/PlaybackButtons";
import {prefersReducedMotion, useReducedMotion} from "../base/controls/reducedMotion";
import {GraphPalette} from "../styles/GraphPalette";
import {LEGEND_BACKDROP} from "../legend/legendBackdrop";
import {SceneObjects} from "../recursion/SceneObjects";
import {AnimationDriver, AnimationScheduler} from "../../learning/runtime/animation";
import {DomainError} from "../functions/BaseFunctionGraph";
import type {ParameterBinding} from "../base/writes/parameterArbiter";
import type {Vec2} from "../../linear/matrix2";
import {classifyEigen, type EigenClassification} from "../../linear/eigen2";
import type {PlaneType} from "../../dynamics/classify2";
import {RK4_STEP, type StopReason} from "../../dynamics/rk4";
import {SYSTEM_IDS, type SystemId} from "../../dynamics/systems2";
import {
    DEFAULT_PHASE_STATE, derivePhase, ENTRY_RANGE, ENTRY_SCALE, entryOf, equilibriumChoices, halfWidthOf, ORBIT_DURATION, parsePhaseState, PhaseDerived, PhaseState, serializePhaseState,
    SEEDS_MAX, SEEDS_MIN, SEED_RANGE, SEED_SCALE, seedOf, snapDragInteger, typedInteger, withSystem, ZOOM_RANGE, EnergyStatus, Orbit, SeedState,
} from "../../dynamics/phaseModel";

/** The scene state: the stored fields of `PhaseState`, nothing derived. The time and the playing flag are host state, never stored. */
export interface PhasePortraitGraphState extends BaseGraphState, PhaseState {}

/** One frame advances the time by at most this many milliseconds, so a stalled tab does not jump. */
export const MAX_FRAME_MS = 100;
/** The grid of the time slider and of typed times (seconds): the integration step, so a time is a whole number of steps. */
export const TIME_STEP = RK4_STEP;
const TIME_BIG_STEP = 1;
/** Samples kept per orbit half in the declared view marks. */
const ORBIT_MARK_SAMPLES = 40;
const TIME_SLACK = 1e-9;
/** Pointer tolerance in screen pixels around a handle; JSXGraph adds a slack of 2 and tests both sides, so a touch zone is over 44 px across. */
export const HANDLE_TOUCH_RADIUS = 26;
export const HANDLE_MOUSE_RADIUS = 8;
export const HIT_SLACK = 2;
/** The (tau, delta) inset shows tau in [-TAU_MAX, TAU_MAX] and delta in [-DELTA_MAX, DELTA_MAX]: every matrix of the grid fits, so nothing is clipped. */
export const INSET_TAU_MAX = 8;
export const INSET_DELTA_MAX = 32;
let helpInstances = 0;

/** Every stored field: derived from the defaults; a test compares it with the keys of `PhaseState` so a new field cannot miss the pause rule. */
export const STORED_FIELDS = Object.keys(DEFAULT_PHASE_STATE) as (keyof PhaseState)[];

/** New seeds are taken from this list in order, skipping the ones already present. */
const SEED_CANDIDATES: readonly SeedState[] = [
    {X: 20, Y: 0}, {X: 0, Y: 20}, {X: -20, Y: 0}, {X: 0, Y: -20}, {X: 20, Y: 20}, {X: -20, Y: -20},
    {X: 20, Y: -20}, {X: -20, Y: 20}, {X: 40, Y: 0}, {X: 0, Y: 40}, {X: -40, Y: 0}, {X: 0, Y: -40},
];

const dec = (value: number, digits = 3): string => formatNumber(value, currentLanguage(), digits);
const point = (x: number, y: number): string => t("phase_graph_point_format", {value0: dec(x), value1: dec(y)});

const SYSTEM_KEYS = {
    linear: "phase_graph_system_linear", pendulum: "phase_graph_system_pendulum", "weak-spiral": "phase_graph_system_weak_spiral",
} as const;

const STABILITY_KEYS = {
    node: {stable: "phase_graph_type_node_stable", unstable: "phase_graph_type_node_unstable"},
    "star-node": {stable: "phase_graph_type_star_stable", unstable: "phase_graph_type_star_unstable"},
    "degenerate-node": {stable: "phase_graph_type_degenerate_stable", unstable: "phase_graph_type_degenerate_unstable"},
    spiral: {stable: "phase_graph_type_spiral_stable", unstable: "phase_graph_type_spiral_unstable"},
} as const;

const NON_ISOLATED_KEYS = {
    "line-of-equilibria": "phase_graph_type_line_of_equilibria", "shear-flow": "phase_graph_type_shear_flow", "all-fixed": "phase_graph_type_all_fixed",
} as const;

/** The exact type of a classification as a message (what the declaration shows). */
function typeMessage(type: PlaneType): Message {
    switch (type.kind) {
        case "saddle": return message("phase_graph_type_saddle");
        case "centre": return message("phase_graph_type_centre");
        case "non-isolated": return message(NON_ISOLATED_KEYS[type.case]);
        default: return message(STABILITY_KEYS[type.kind][type.stability]);
    }
}

/** The ids of the phase portrait's declaration (`DeclarationIds`): parameters by arbiter key, the readout rows of `readoutRows`, legend entries and actions. */
type SeedNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type PhasePortraitIds = {
    param: "phase-system" | "phase-equilibrium" | "phase-a" | "phase-b" | "phase-c" | "phase-d" | "phase-seed-count" | "phase-zoom" | "phase-time";
    row: "time" | "system" | "centre" | "type" | "tau" | "delta" | "discriminant" | "jacobian" | "hyperbolic" | "decision" | "eigen" | "view"
        | `seed-${SeedNumber}` | `energy-${SeedNumber}` | "ring" | "ring-linear";
    note: never;
    legend: "trajectories" | "moving" | "ring" | "ring-linear" | "eigen" | "separatrix" | "wrap" | "frame" | "equilibrium" | "seeds" | "columns";
    section: never;
    action: "play-pause" | "reset-time";
};

/** The tools section that holds the seed count (a frame that uses it opens Orodja there). */
const SEEDS_SECTION = "seeds";

/** The exact type of a classification as a label in the current language. */
export function typeLabel(type: PlaneType): string {
    switch (type.kind) {
        case "saddle": return t("phase_graph_type_saddle");
        case "centre": return t("phase_graph_type_centre");
        case "non-isolated": return t(NON_ISOLATED_KEYS[type.case]);
        default: return t(STABILITY_KEYS[type.kind][type.stability]);
    }
}

/** Whether one half of an orbit stopped before the full horizon. */
const stopped = (stop: StopReason): boolean => stop !== "complete";

interface Poly {
    readonly x: number[];
    readonly y: number[];
}

const emptyPoly = (): Poly => ({x: [], y: []});

/** Appends a polyline; a NaN separates it from the previous one, so one curve draws many pieces. */
function addPolyline(poly: Poly, points: readonly (readonly [number, number])[]): void {
    if (points.length === 0) return;
    if (poly.x.length > 0) {
        poly.x.push(NaN);
        poly.y.push(NaN);
    }
    for (const [x, y] of points) {
        poly.x.push(x);
        poly.y.push(y);
    }
}

/** The curve data of the board, keyed on the derived object: one NaN-separated curve per drawing style (ADR 0054, measurement). */
interface Drawn {
    readonly frame: Poly;
    readonly seedForward: Poly;
    readonly seedBackward: Poly;
    readonly ring: Poly;
    readonly ringLinear: Poly;
    readonly separatrix: Poly;
    readonly wraps: Poly;
}

const wholeOrbit = (orbit: Orbit): readonly Vec2[] => [...orbit.backward.slice().reverse(), ...orbit.forward.slice(1)];

const SEPARATRIX_SAMPLES = 240;
/** The seed captions: an estimate of a letter's width, the height of the text box, the clear gap to the trajectory and the points tested of it. */
const SEED_CAPTION_CHAR_PX = 7.5;
const SEED_CAPTION_HEIGHT_PX = 18;
/** The measured width of a letter of a caption (the estimate above leaves room): the box that hides the axis numbers under a seed caption. */
const SEED_CAPTION_DRAWN_CHAR_PX = 6.6;
const SEED_CAPTION_CLEAR_PX = 8;
const SEED_CAPTION_SAMPLES = 200;
/** The equilibrium caption sits this many px below the point (up is positive): under the row of the x axis numbers. */
const EQUILIBRIUM_CAPTION_DY = -38;

function drawnFor(state: PhaseState, derived: PhaseDerived): Drawn {
    const {xMin, xMax, yMin, yMax} = derived.view;
    const frame = emptyPoly();
    addPolyline(frame, [[xMin, yMin], [xMax, yMin], [xMax, yMax], [xMin, yMax], [xMin, yMin]]);
    const seedForward = emptyPoly();
    const seedBackward = emptyPoly();
    for (const orbit of derived.orbits) {
        addPolyline(seedForward, orbit.forward);
        addPolyline(seedBackward, orbit.backward);
    }
    const ring = emptyPoly();
    for (const orbit of derived.ring) addPolyline(ring, wholeOrbit(orbit));
    const ringLinear = emptyPoly();
    for (const orbit of derived.ringLinear) addPolyline(ringLinear, wholeOrbit(orbit));
    const separatrix = emptyPoly();
    const wraps = emptyPoly();
    if (state.system === "pendulum") {
        // H = 1: omega = +-2 cos(theta / 2), the two branches through the saddles (pi + 2 k pi, 0).
        for (const sign of [1, -1]) {
            const branch: [number, number][] = [];
            for (let i = 0; i <= SEPARATRIX_SAMPLES; i++) {
                const theta = xMin + ((xMax - xMin) * i) / SEPARATRIX_SAMPLES;
                branch.push([theta, sign * 2 * Math.cos(theta / 2)]);
            }
            addPolyline(separatrix, branch);
        }
        // theta and theta + 2 pi are the same angle: the vertical lines at the odd multiples of pi show where the plane wraps.
        for (let k = Math.ceil((xMin / Math.PI - 1) / 2); (2 * k + 1) * Math.PI <= xMax; k++) {
            addPolyline(wraps, [[(2 * k + 1) * Math.PI, yMin], [(2 * k + 1) * Math.PI, yMax]]);
        }
    }
    return {frame, seedForward, seedBackward, ring, ringLinear, separatrix, wraps};
}

const sameContent = (a: PhaseState, b: PhaseState): boolean => STORED_FIELDS.every(key => a[key] === b[key]);

const viewBox = (derived: PhaseDerived): [number, number, number, number] => {
    const {xMin, xMax, yMin, yMax} = derived.view;
    const margin = 0.04 * (xMax - xMin);
    return [xMin - margin, yMax + margin, xMax + margin, yMin - margin];
};

type LegendRow = {text: () => string; visible: () => boolean; color: string};
/** A board narrower than this sets the legend smaller (12 px, 18 px a line): the eleven wrapped lines of the pendulum's legend at 14 px reached the x axis. */
const NARROW_BOARD_PX = 500;
export const isNarrowBoard = (width: number): boolean => width < NARROW_BOARD_PX;
const legendFontPx = (compact: boolean): number => compact ? 12 : 14;
/** The pixels a legend line takes down the stack. */
const legendPitchPx = (compact: boolean): number => compact ? 18 : 20;
const legendCharPx = (compact: boolean): number => compact ? 6.5 : 7.5;
/** The lines a legend row takes on a board `width` px wide (10 px margin each side): the browser wraps it at the edge of the board. */
const linesOf = (text: string, width: number, compact: boolean): number => Math.max(1, Math.ceil((text.length * legendCharPx(compact)) / Math.max(width - 20, 100)));
export function legendLines(text: string, width: number): number {
    return linesOf(text, width, isNarrowBoard(width));
}

const viewKey = (box: readonly number[]): string => box.map(value => value.toFixed(6)).join(",");

/**
 * The phase-portrait graph (phase-portraits spec PP1 to PP3, ADR 0054): trajectories of a planar system, forward and backward, from
 * seed points that can be dragged or typed; the matrix of the linear system by two draggable columns or four fields; the pendulum
 * with its separatrix; and for the other two systems a ring of trajectories around an equilibrium beside the linearization's.
 *
 * The stored state is `PhaseState`; the classification, the orbits and the energy status are derived (`derived()`), keyed on the
 * stored content and never on a language-resolved string. The type shown is the exact classification of the matrix or Jacobian; the
 * drawn trajectories are numbers computed by RK4 and are labelled so.
 *
 * Ownership: every board object is created by `buildScene` and recorded in `scene`; `disposeScene` removes them with their listeners.
 * Lines run through owned hidden points. The playback driver is created by `play`, stopped by every edit and by disposal; the
 * settled readout's timer is cancelled with the session.
 */
export class PhasePortraitGraph extends BaseGraph<PhasePortraitGraphState, PhaseState> {
    private readonly scene = new SceneObjects();
    /** Per instance, so two mounted graphs never share the id that `aria-describedby` points at. */
    private readonly helpId = `phase-portrait-input-help-${++helpInstances}`;
    /** The elements the legend names, by the `object` id of their legend entry (`drawnObject`). */
    private readonly drawnElements = new Map<string, JXG.GeometryElement>();
    private seedHandles: JXG.Point[] = [];
    private columnHandles: JXG.Point[] = [];
    private derivedCache?: {state: PhasePortraitGraphState; value: PhaseDerived};
    private drawnCache?: {derived: PhaseDerived; value: Drawn};
    private eigenCache?: {derived: PhaseDerived; value: EigenClassification};
    private drawnView = "";
    private derivations = 0;
    private driver?: AnimationDriver;
    private notice?: {readonly state: PhasePortraitGraphState; readonly text: () => string};
    /** The one announcement region of the graph. */
    readonly status = new SettledReadout();
    // ---- Host state: not in the model, not in a Preset ------------------------------------------------------------------
    private timeValue = 0;
    private playingValue = false;
    /** The arbiter's change channel for the time, which lives outside the scene store. */
    private readonly timeListeners = new Set<() => void>();
    private hostVersion = 0;
    private readonly hostListeners = new Set<() => void>();

    override getInitialState(): PhasePortraitGraphState {
        return {initialized: false, ...DEFAULT_PHASE_STATE};
    }

    protected override lessonDefaultState(): PhasePortraitGraphState {
        return {...this.getInitialState(), initialized: true};
    }

    // ---- Presets -------------------------------------------------------------------------------------------------
    // A Preset carries the stored fields once, as `data`; its `graphState` keeps only `initialized`. Time and playing stay host state.

    override defaultPreset(): PhaseState {
        return serializePhaseState(DEFAULT_PHASE_STATE);
    }

    override presetCollection(): PresetCollection<PhaseState> {
        return phasePortraitPresetCollection();
    }

    override exportPreset(): Preset<PhaseState> {
        const preset = super.exportPreset();
        const {system: _system, A: _A, B: _B, C: _C, D: _D, seeds: _seeds, equilibrium: _equilibrium, zoom: _zoom, ...graphState} = preset.graphState as PhasePortraitGraphState;
        return {...preset, graphState};
    }

    override exportPresetData(): PhaseState {
        return serializePhaseState(this.state);
    }

    /** True while a Preset file with a `boardState` is applied: its stored view is kept, so the view of the imported data is marked as drawn. */
    private keepImportedView = false;

    override importPreset(preset: Preset): void {
        this.keepImportedView = preset.boardState !== undefined;
        try {
            super.importPreset(preset);
        } finally {
            this.keepImportedView = false;
        }
    }

    override importPresetData(data: PhaseState): void {
        const imported = serializePhaseState(data);
        if (this.keepImportedView) this.drawnView = viewKey(viewBox(derivePhase(imported)));
        this.setState(imported);
    }

    protected override figurePresetGraphState(graphState: BaseGraphState | undefined, data?: unknown): PhasePortraitGraphState {
        const parsed = parsePhaseState(data);
        return {...super.figurePresetGraphState(graphState), ...(parsed.ok ? parsed.value : {})};
    }

    protected override initialView(): [number, number, number, number] {
        return viewBox(derivePhase(DEFAULT_PHASE_STATE));
    }

    // ---- Host state -----------------------------------------------------------------------------------------------------

    readonly subscribeHost = (listener: () => void): (() => void) => {
        this.hostListeners.add(listener);
        return () => { this.hostListeners.delete(listener); };
    };
    readonly hostSnapshot = (): number => this.hostVersion;

    private notifyHost(): void {
        this.hostVersion++;
        this.timeListeners.forEach(listener => listener());
        this.hostListeners.forEach(listener => listener());
    }

    get time(): number { return this.timeValue; }
    get playing(): boolean { return this.playingValue; }
    /** Diagnostics for tests. */
    ownedObjectCount(): number { return this.scene.objectCount(); }
    ownedListenerCount(): number { return this.scene.listenerCount(); }
    derivationCount(): number { return this.derivations; }
    seedHandle(index: number): JXG.Point | undefined { return this.seedHandles[index]; }
    columnHandle(index: number): JXG.Point | undefined { return this.columnHandles[index]; }

    // ---- Derived numbers ------------------------------------------------------------------------------------------------

    /** The classification, orbits and energies of the current state; recomputed only for other stored content (never for a language change). */
    derived(): PhaseDerived {
        const state = this.state;
        if (this.derivedCache && this.derivedCache.state === state) return this.derivedCache.value;
        if (this.derivedCache && sameContent(this.derivedCache.state, state)) {
            this.derivedCache = {state, value: this.derivedCache.value};
            return this.derivedCache.value;
        }
        this.derivations++;
        const value = derivePhase(state);
        this.derivedCache = {state, value};
        return value;
    }

    private drawn(): Drawn {
        const derived = this.derived();
        if (this.drawnCache?.derived !== derived) this.drawnCache = {derived, value: drawnFor(this.state, derived)};
        return this.drawnCache.value;
    }

    /** The eigen-structure of the Jacobian, in floating point: it only places the eigen-direction lines and fills the computed readout. */
    private eigen(): EigenClassification {
        const derived = this.derived();
        if (this.eigenCache?.derived !== derived) this.eigenCache = {derived, value: classifyEigen(derived.jacobian)};
        return this.eigenCache.value;
    }

    private eigenDirections(): readonly Vec2[] {
        const eigen = this.eigen();
        if (eigen.kind === "distinct-real") return eigen.eigenvectors;
        if (eigen.kind === "repeated" && eigen.repeated === "defective") return [eigen.eigenvector];
        return [];
    }

    /** The position of the moving point of a seed at the current time: the orbit's point at that time, parked at its last point once it stopped. */
    private movingPoint(orbit: Orbit): Vec2 {
        const index = Math.min(Math.round(this.timeValue / RK4_STEP), orbit.forward.length - 1);
        return orbit.forward[Math.max(index, 0)];
    }

    /** How many seeds' moving points are parked at the end of a stopped forward orbit at the current time. */
    private parkedCount(): number {
        const index = Math.round(this.timeValue / RK4_STEP);
        return this.derived().orbits.filter(orbit => stopped(orbit.forwardStop) && index >= orbit.forward.length - 1).length;
    }

    private stopCounts(): {stopped: number; halves: number} {
        const derived = this.derived();
        const all = [...derived.orbits, ...derived.ring, ...derived.ringLinear];
        return {
            stopped: all.reduce((sum, orbit) => sum + Number(stopped(orbit.forwardStop)) + Number(stopped(orbit.backwardStop)), 0),
            halves: 2 * all.length,
        };
    }

    // ---- Board ----------------------------------------------------------------------------------------------------------

    protected override createMainView(session: GraphSession, container: HTMLElement): void {
        super.createMainView(session, container);
        const previous = container.getAttribute("aria-label");
        const label = () => container.setAttribute("aria-label", t("phase_graph_board_label"));
        label();
        session.registerCleanup(onLanguageChange(label));
        session.registerCleanup(() => {
            if (previous === null) container.removeAttribute("aria-label");
            else container.setAttribute("aria-label", previous);
        });
    }

    initialize(): void {
        this.buildScene();
        // A new board (also the second mount of StrictMode) starts unframed, whatever an earlier board drew.
        this.drawnView = "";
        this.applyView();
        const session = this.graphSession;
        if (session) {
            session.registerCleanup(() => this.disposeScene());
            session.registerCleanup(() => {
                this.stopDriver();
                this.playingValue = false;
                this.status.cancel();
                this.hostListeners.clear();
            });
            session.registerCleanup(onLanguageChange(() => { this.boardUpdate(); this.status.replace(this.statusText()); }));
        }
        this.status.replace(this.statusText());
    }

    protected override onStateChange(previous: Readonly<PhasePortraitGraphState>): void {
        // Every edit of the scene pauses, whoever made it (a control, a drag, a lesson action, a restore): a stored field changed.
        if (STORED_FIELDS.some(key => previous[key] !== this.state[key])) this.halt();
        this.syncBoard();
    }

    protected override syncReplacedScene(): void {
        super.syncReplacedScene();
        this.halt();
        // A replacement (checkpoint restore, Preset import) brings its own view: build first, then mark the view as drawn so it is kept.
        if (this.hasBoard && this.graphSession?.isAlive) {
            if (this.scene.objectCount() === 0) this.buildScene();
            this.drawnView = viewKey(viewBox(this.derived()));
        }
        this.syncBoard();
    }

    protected override disposeFigureScene(): void {
        this.halt();
        this.disposeScene();
    }

    private syncBoard(): void {
        if (!this.hasBoard || !this.graphSession?.isAlive) return;
        if (this.scene.objectCount() === 0) this.buildScene();
        this.applyView();
        this.placeHandles();
        // A cancelled touch can skip the board's "up"; a hold outlives the drag only until the next update outside drag mode.
        if (this.handleHeld && this.board.mode !== this.board.BOARD_MODE_DRAG) this.handleHeld = false;
        if (!this.handleHeld) this.resolveCaptionOffsets();
        this.board.update();
        this.status.report(this.statusText());
        this.notifyHost();
    }

    /** Frames the board once per view key. Called by the sync that follows a build, never by `buildScene` (a replacement may bring a stored view). */
    private applyView(): void {
        const box = viewBox(this.derived());
        const key = viewKey(box);
        if (key === this.drawnView) return;
        this.drawnView = key;
        this.boardView.following(() => this.boardView.setIntent(box, {keepAspectRatio: true}));
    }

    /** Moves every handle to the stored value (idempotent). */
    private placeHandles(): void {
        const {seeds, A, B, C, D} = this.state;
        this.seedHandles.forEach((handle, index) => {
            const seed = seeds[index];
            if (seed && (handle.X() !== seedOf(seed.X) || handle.Y() !== seedOf(seed.Y))) handle.setPosition(JXG.COORDS_BY_USER, [seedOf(seed.X), seedOf(seed.Y)]);
        });
        const columns: Vec2[] = [[entryOf(A), entryOf(C)], [entryOf(B), entryOf(D)]];
        this.columnHandles.forEach((handle, index) => {
            const [x, y] = columns[index];
            if (handle.X() !== x || handle.Y() !== y) handle.setPosition(JXG.COORDS_BY_USER, [x, y]);
        });
    }

    /** Pixels per board unit, with a fallback when the board has no size yet. */
    private scaleOf(): {ux: number; uy: number; left: number; top: number; bottom: number} {
        const [left, top, , bottom] = this.board.getBoundingBox();
        const ux = Number.isFinite(this.board.unitX) && this.board.unitX > 0 ? this.board.unitX : 1;
        const uy = Number.isFinite(this.board.unitY) && this.board.unitY > 0 ? this.board.unitY : 1;
        return {ux, uy, left, top, bottom};
    }

    /** Whether a seed handle shows: the seed exists and its stored position is inside the computed region (read from the state, not the handle). */
    private seedShown(index: number): boolean {
        const seed = this.state.seeds[index];
        return seed !== undefined && this.inView(seedOf(seed.X), seedOf(seed.Y));
    }

    /** Whether a matrix-column handle shows: the system is linear and the stored column is inside the computed region. */
    private columnShown(column: 0 | 1): boolean {
        const {A, B, C, D} = this.state;
        return this.state.system === "linear" && (column === 0 ? this.inView(entryOf(A), entryOf(C)) : this.inView(entryOf(B), entryOf(D)));
    }

    private inView(x: number, y: number): boolean {
        const {xMin, xMax, yMin, yMax} = this.derived().view;
        return x >= xMin && x <= xMax && y >= yMin && y <= yMax;
    }

    private curve(data: () => Poly, attributes: Partial<JXG.CurveAttributes>, legendId?: string): JXG.Curve {
        const element = this.scene.own(this.board.create("curve", [[], []], {fixed: true, highlight: false, withLabel: false, ...attributes}));
        element.updateDataArray = () => {
            const {x, y} = data();
            element.dataX = x;
            element.dataY = y;
        };
        if (legendId) this.drawnElements.set(legendId, element);
        return element;
    }

    private buildScene(): void {
        this.disposeScene();
        const board = this.board;
        const state = () => this.state;
        const nonlinear = () => state().system !== "linear";
        const pendulum = () => state().system === "pendulum";

        // The computed region, the separatrix and the angle wrap, then the trajectories: one NaN-separated curve per style.
        this.curve(() => this.drawn().frame, {strokeColor: GraphPalette.tick, strokeWidth: 1}, "frame");
        this.curve(() => this.drawn().wraps, {strokeColor: GraphPalette.referenceCurve, strokeWidth: 1, dash: 2, visible: () => pendulum() && this.drawn().wraps.x.length > 0}, "wrap");
        this.curve(() => this.drawn().separatrix, {strokeColor: GraphPalette.additionalCurves[3], strokeWidth: 2, dash: 1, visible: pendulum}, "separatrix");
        this.curve(() => this.drawn().ringLinear, {strokeColor: GraphPalette.constructionAccent, strokeWidth: 1.5, dash: 2, visible: nonlinear}, "ring-linear");
        this.curve(() => this.drawn().ring, {strokeColor: GraphPalette.comparisonCurve, strokeWidth: 1.5, visible: nonlinear}, "ring");
        this.curve(() => this.drawn().seedBackward, {strokeColor: GraphPalette.primaryCurve, strokeWidth: 2, dash: 2});
        this.curve(() => this.drawn().seedForward, {strokeColor: GraphPalette.primaryCurve, strokeWidth: 3}, "trajectories");

        // Eigen-direction lines through owned hidden points (the centre, and the centre plus each direction).
        const hidden = (x: () => number, y: () => number) => this.scene.own(board.create("point", [x, y], {
            name: "", withLabel: false, fixed: true, highlight: false, visible: false, size: 1,
        }));
        const centre = hidden(() => this.derived().centre[0], () => this.derived().centre[1]);
        for (let i = 0; i < 2; i++) {
            const direction = (): Vec2 => this.eigenDirections()[i] ?? [1, 0];
            const end = hidden(() => this.derived().centre[0] + direction()[0], () => this.derived().centre[1] + direction()[1]);
            const line = this.scene.own(board.create("line", [centre, end], {
                straightFirst: true, straightLast: true, strokeColor: GraphPalette.additionalCurves[1], strokeWidth: 1.5, dash: 3, fixed: true,
                highlight: false, withLabel: false, visible: () => this.eigenDirections().length > i,
            }));
            if (i === 0) this.drawnElements.set("eigen", line);
        }

        // The equilibrium the readout names.
        this.drawnElements.set("equilibrium", this.scene.own(board.create("point", [() => this.derived().centre[0], () => this.derived().centre[1]], {
            name: "", withLabel: false, fixed: true, highlight: false, size: 4, face: "x", strokeColor: GraphPalette.label, fillColor: GraphPalette.label,
        })));
        this.pixelText(() => this.derived().centre[0], () => this.derived().centre[1], () => this.equilibriumCaptionDx(), EQUILIBRIUM_CAPTION_DY,
            () => t("phase_graph_cap_equilibrium", {value0: typeLabel(this.derived().plane.type)}), GraphPalette.label);

        // The moving points of the playback: hollow squares at the orbit's point at the current time.
        for (let i = 0; i < SEEDS_MAX; i++) {
            const moving = this.scene.own(board.create("point", [() => this.movingFor(i)[0], () => this.movingFor(i)[1]], {
                name: "", withLabel: false, fixed: true, highlight: false, size: 5, face: "[]", strokeColor: GraphPalette.label, fillColor: "none",
                visible: () => i < state().seeds.length && this.inView(...this.movingFor(i)),
            }));
            if (i === 0) this.drawnElements.set("moving", moving);
        }

        // Seed handles (draggable): the stored seeds, snapped while dragged; typed values have fields in the panel.
        this.seedHandles = [];
        for (let i = 0; i < SEEDS_MAX; i++) {
            const seed = state().seeds[i] ?? SEED_CANDIDATES[i];
            const handle: JXG.Point = this.scene.own(board.create("point", [seedOf(seed.X), seedOf(seed.Y)], {
                name: "", withLabel: false, size: 7, face: "o", fillColor: GraphPalette.controlPoint, strokeColor: GraphPalette.pointOutline,
                highlightFillColor: GraphPalette.selectedControlPoint, snapToGrid: false, showInfobox: false,
                visible: () => this.seedShown(i),
                precision: {touch: HANDLE_TOUCH_RADIUS, mouse: HANDLE_MOUSE_RADIUS, pen: HANDLE_TOUCH_RADIUS},
            }));
            this.seedHandles.push(handle);
            if (i === 0) this.drawnElements.set("seeds", handle);
            this.wireDrag(handle, () => this.dragSeed(i, handle));
            this.pixelText(() => handle.X(), () => handle.Y(), () => this.storedCaptionOffset(i)[0], () => this.storedCaptionOffset(i)[1],
                () => t("phase_graph_cap_seed", {value0: String(i + 1)}), GraphPalette.controlPoint,
                () => this.seedShown(i));
        }

        // Matrix columns (the linear system only): the images of (1, 0) and (0, 1), with a segment from the origin.
        this.columnHandles = [];
        const columnRows: LegendRow[] = [];
        const origin = hidden(() => 0, () => 0);
        for (const i of [0, 1] as const) {
            const initial: Vec2 = i === 0 ? [entryOf(state().A), entryOf(state().C)] : [entryOf(state().B), entryOf(state().D)];
            const handle: JXG.Point = this.scene.own(board.create("point", [initial[0], initial[1]], {
                name: "", withLabel: false, size: 7, face: "diamond", fillColor: GraphPalette.comparisonCurve, strokeColor: GraphPalette.pointOutline,
                highlightFillColor: GraphPalette.selectedControlPoint, snapToGrid: false, showInfobox: false,
                visible: () => this.columnShown(i),
                precision: {touch: HANDLE_TOUCH_RADIUS, mouse: HANDLE_MOUSE_RADIUS, pen: HANDLE_TOUCH_RADIUS},
            }));
            this.columnHandles.push(handle);
            if (i === 0) this.drawnElements.set("columns", handle);
            this.wireDrag(handle, () => this.dragColumn(i, handle));
            this.scene.own(board.create("segment", [origin, handle], {
                strokeColor: GraphPalette.comparisonCurve, strokeWidth: 1, dash: 2, fixed: true, highlight: false, withLabel: false,
                visible: () => this.columnShown(i),
            }));
            // The caption of a column is a row of the stack in the bottom left corner (a caption beside its handle ran into the other
            // column's caption, the equilibrium's and the axis numbers); it has the colour of the handle.
            columnRows.push({
                text: () => t(i === 0 ? "phase_graph_cap_column1" : "phase_graph_cap_column2", {value0: point(handle.X(), handle.Y())}),
                visible: () => this.columnShown(i), color: GraphPalette.comparisonCurve,
            });
        }
        this.columnRows = columnRows;

        this.compactLegend = isNarrowBoard(board.canvasWidth);
        // The legend: stacked from the top left, only the visible rows take a place. It names every element the readout names.
        const rows: readonly LegendRow[] = [
            {text: () => t("phase_graph_cap_trajectories"), visible: () => true, color: GraphPalette.primaryCurve},
            {text: () => t("phase_graph_cap_moving"), visible: () => true, color: GraphPalette.label},
            {text: () => t("phase_graph_cap_ring"), visible: nonlinear, color: GraphPalette.comparisonCurve},
            {text: () => t("phase_graph_cap_ring_linear"), visible: nonlinear, color: GraphPalette.constructionAccent},
            {text: () => t("phase_graph_cap_eigen"), visible: () => this.eigenDirections().length > 0, color: GraphPalette.additionalCurves[1]},
            {text: () => t("phase_graph_cap_separatrix"), visible: pendulum, color: GraphPalette.additionalCurves[3]},
            {text: () => t("phase_graph_cap_wrap"), visible: () => pendulum() && this.drawn().wraps.x.length > 0, color: GraphPalette.label},
            {text: () => t("phase_graph_cap_frame"), visible: () => true, color: GraphPalette.label},
        ];
        // The count of stopped halves heads the bottom stack: as a fifth top row it fell on the x axis on a small board and hid every x number.
        columnRows.unshift({
            text: () => { const c = this.stopCounts(); return t("phase_graph_cap_stops", {value0: String(c.stopped), value1: String(c.halves)}); },
            visible: () => this.stopCounts().stopped > 0, color: GraphPalette.warningText,
        });
        this.legendRows = rows;
        rows.forEach((row, index) => {
            // A row wider than the board wraps: the rows above add up the lines each takes, so none runs into the next.
            const place = () => rows.slice(0, index).filter(other => other.visible()).reduce((sum, other) => sum + linesOf(other.text(), board.canvasWidth, this.compactLegend), 0);
            this.scene.own(board.create("text", [
                () => { const {left, ux} = this.scaleOf(); return left + 10 / ux; },
                () => { const {top, uy} = this.scaleOf(); return top - (10 + place() * legendPitchPx(this.compactLegend)) / uy; },
                () => row.text(),
            ], {strokeColor: row.color, fontSize: legendFontPx(this.compactLegend), anchorX: "left", anchorY: "top", fixed: true, highlight: false, withLabel: false, visible: row.visible, cssStyle: LEGEND_BACKDROP}));
        });
        // The matrix columns' captions: a second stack from the bottom left corner up, the last column lowest.
        columnRows.forEach((row, index) => {
            const place = () => columnRows.slice(index + 1).filter(other => other.visible()).reduce((sum, other) => sum + linesOf(other.text(), board.canvasWidth, this.compactLegend), 0);
            this.scene.own(board.create("text", [
                () => { const {left, ux} = this.scaleOf(); return left + 10 / ux; },
                () => { const {bottom, uy} = this.scaleOf(); return bottom + (10 + this.puckClearancePx() + place() * legendPitchPx(this.compactLegend)) / uy; },
                () => row.text(),
            ], {strokeColor: row.color, fontSize: legendFontPx(this.compactLegend), anchorX: "left", anchorY: "bottom", fixed: true, highlight: false, withLabel: false, visible: row.visible, cssStyle: LEGEND_BACKDROP}));
        });
    }

    /**
     * The height (px) of the puck strip that covers the bottom left of the board, so the bottom stack of captions starts above it
     * instead of printing under the sliders. Read from the strip's rectangle on every layout; 0 when it is not over the stack's corner.
     */
    private puckClearancePx(): number {
        if (!this.hasBoard) return 0;
        const container = this.board.containerObj as HTMLElement | undefined;
        const strip = container?.closest("[class*='board-stage'], .workspace-graph")?.querySelector<HTMLElement>("[data-puck-strip]");
        if (!container || !strip) return 0;
        const board = container.getBoundingClientRect();
        const rect = strip.getBoundingClientRect();
        if (rect.width === 0 || rect.left > board.left + 24 || rect.top >= board.bottom || rect.top <= board.top) return 0;
        return Math.max(0, Math.min(board.height / 2, board.bottom - rect.top + 6));
    }

    /** Whether the legend is set small: decided once per build from the board's width (the font of a text is fixed at its creation). */
    private compactLegend = false;
    private legendRows: readonly LegendRow[] = [];
    private columnRows: readonly LegendRow[] = [];

    /** The screen boxes (px from the board's top left corner, y down) the two stacks of board texts take: the legend on top, the column captions below. */
    private stackBoxes(): ReadonlyArray<readonly [number, number, number, number]> {
        if (!this.hasBoard) return [];
        const width = this.board.canvasWidth;
        const height = this.board.canvasHeight;
        const boxOf = (rows: readonly LegendRow[], fromTop: boolean): readonly [number, number, number, number] | undefined => {
            const shown = rows.filter(row => row.visible());
            if (shown.length === 0) return undefined;
            const lines = shown.reduce((sum, row) => sum + linesOf(row.text(), width, this.compactLegend), 0);
            const wide = Math.min(Math.max(...shown.map(row => row.text().length * legendCharPx(this.compactLegend))), width - 20) + 10;
            const tall = 10 + lines * legendPitchPx(this.compactLegend);
            const lift = fromTop ? 0 : this.puckClearancePx();
            return fromTop ? [0, 0, wide + 10, tall] : [0, height - tall - lift, wide + 10, height - lift];
        };
        return [boxOf(this.legendRows, true), boxOf(this.columnRows, false)].filter((box): box is readonly [number, number, number, number] => box !== undefined);
    }

    /** The board's axes: a tick number that the legend or the column captions would cover is not written (they sit where the numbers are). */
    protected override defaultAxesAttributes() {
        const axis = this.styles.axis;
        const boardExists = (): boolean => this.hasBoard;
        const covered = (x0: number, y0: number, x1: number, y1: number): boolean =>
            [...this.stackBoxes(), ...this.equilibriumBox(), ...this.seedBoxes()].some(b => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]);
        const hiding = (labelOf: ((this: object, ...label: unknown[]) => string) | undefined, box: (x: number, y: number) => readonly [number, number, number, number]) =>
            function (this: object, ...label: unknown[]): string {
                const tick = label[0] as {usrCoords?: number[]} | undefined;
                if (tick?.usrCoords && boardExists() && covered(...box(tick.usrCoords[1], tick.usrCoords[2]))) return "";
                return labelOf ? labelOf.apply(this, label) : "";
            };
        // The number of an x tick stands under the axis, that of a y tick left of it.
        const onX = (x: number): readonly [number, number, number, number] => {
            const {ux, uy, left, top} = this.scaleOf();
            const px = (x - left) * ux;
            const py = top * uy;
            return [px - 16, py, px + 16, py + 24];
        };
        const onY = (_x: number, y: number): readonly [number, number, number, number] => {
            const {ux, uy, left, top} = this.scaleOf();
            const px = -left * ux;
            const py = (top - y) * uy;
            return [px - 46, py - 12, px, py + 12];
        };
        const labelOfX = axis.defaultX.ticks?.generateLabelText as ((this: object, ...label: unknown[]) => string) | undefined;
        const labelOfY = axis.defaultY.ticks?.generateLabelText as ((this: object, ...label: unknown[]) => string) | undefined;
        return {
            x: {...axis.defaultX, ticks: {...axis.defaultX.ticks, generateLabelText: hiding(labelOfX, onX)}},
            y: {...axis.defaultY, ticks: {...axis.defaultY.ticks, generateLabelText: hiding(labelOfY, onY)}},
        };
    }

    /** The screen box (px from the board's top left corner, y down) of the equilibrium caption: an axis number under it is not written. */
    private equilibriumBox(): ReadonlyArray<readonly [number, number, number, number]> {
        if (!this.hasBoard) return [];
        const {ux, uy, left, top} = this.scaleOf();
        const [cx, cy] = this.derived().centre;
        const width = SEED_CAPTION_CHAR_PX * t("phase_graph_cap_equilibrium", {value0: typeLabel(this.derived().plane.type)}).length;
        const x0 = (cx - left) * ux + this.equilibriumCaptionDx();
        const y0 = (top - cy) * uy - EQUILIBRIUM_CAPTION_DY - 10;
        return [[x0, y0, x0 + width, y0 + SEED_CAPTION_HEIGHT_PX + 4]];
    }

    /** The screen boxes of the seed captions shown (an axis number under one is not written); kept per frame, as every tick asks. */
    private seedBoxCache: {key: string; boxes: ReadonlyArray<readonly [number, number, number, number]>} = {key: "", boxes: []};
    seedBoxes():ReadonlyArray<readonly [number, number, number, number]> {
        if (!this.hasBoard) return [];
        const {ux, uy, left, top} = this.scaleOf();
        const shown = this.seedHandles.map((handle, index) => ({handle, index})).filter(({index}) => this.seedShown(index));
        const key = [ux, uy, left, top, this.board.canvasWidth, this.legendRows.length, ...shown.flatMap(({handle}) => [handle.X(), handle.Y()]), this.derived().centre.join()].join("|");
        if (key === this.seedBoxCache.key) return this.seedBoxCache.boxes;
        const boxes = shown.map(({handle, index}) => {
            const [dx, dy] = this.storedCaptionOffset(index);
            const width = SEED_CAPTION_DRAWN_CHAR_PX * t("phase_graph_cap_seed", {value0: String(index + 1)}).length;
            const x0 = (handle.X() - left) * ux + dx;
            const yMid = (top - handle.Y()) * uy - dy;
            return [x0, yMid - SEED_CAPTION_HEIGHT_PX / 2, x0 + width, yMid + SEED_CAPTION_HEIGHT_PX / 2] as const;
        });
        this.seedBoxCache = {key, boxes};
        return boxes;
    }

    /** The equilibrium caption starts 8 px right of the point; near the right edge it moves left so that its whole text stays on the board (the browser would shift it onto the legend or the seed captions). */
    private equilibriumCaptionDx(): number {
        const {ux, left} = this.scaleOf();
        const width = SEED_CAPTION_CHAR_PX * t("phase_graph_cap_equilibrium", {value0: typeLabel(this.derived().plane.type)}).length;
        const at = (this.derived().centre[0] - left) * ux;
        return Math.min(8, this.board.canvasWidth - 10 - width - at);
    }

    /** A caption at a board point plus a pixel offset (up is positive). */
    private pixelText(x: () => number, y: () => number, dx: number | (() => number), dy: number | (() => number), text: () => string, color: string,
                      visible: () => boolean = () => true): void {
        const offset = (value: number | (() => number)) => typeof value === "number" ? value : value();
        this.scene.own(this.board.create("text", [
            () => x() + offset(dx) / this.scaleOf().ux, () => y() + offset(dy) / this.scaleOf().uy, text,
        ], {strokeColor: color, fontSize: 14, anchorX: "left", fixed: true, highlight: false, withLabel: false, visible}));
    }

    /**
     * The pixel offset of the caption of a seed: the first of the four corners around the seed (up right, up left, down right, down
     * left) whose text box stays clear of the seed's trajectory and of the equilibrium caption, else the clearest one.
     */
    seedCaptionOffset(index: number, handle: JXG.Point, stack: ReturnType<PhasePortraitGraph["stackBoxes"]> = this.stackBoxes(),
                      placed: ReturnType<PhasePortraitGraph["stackBoxes"]> = []): readonly [number, number] {
        const orbit = this.derived().orbits[index];
        const {ux, uy} = this.scaleOf();
        const width = SEED_CAPTION_CHAR_PX * t("phase_graph_cap_seed", {value0: String(index + 1)}).length;
        const sx = handle.X();
        const sy = handle.Y();
        const obstacles: Vec2[] = [];
        const take = (points: readonly Vec2[]) => {
            const step = Math.max(1, Math.floor(points.length / SEED_CAPTION_SAMPLES));
            for (let i = 0; i < points.length; i += step) obstacles.push([(points[i][0] - sx) * ux, (points[i][1] - sy) * uy]);
        };
        if (orbit) { take(orbit.forward); take(orbit.backward); }
        const [cx, cy] = this.derived().centre;
        const equilibriumWidth = SEED_CAPTION_CHAR_PX * t("phase_graph_cap_equilibrium", {value0: typeLabel(this.derived().plane.type)}).length;
        for (let along = 0; along <= equilibriumWidth; along += 8) obstacles.push([(cx - sx) * ux + this.equilibriumCaptionDx() + along, (cy - sy) * uy + EQUILIBRIUM_CAPTION_DY]);
        // The legend and the column captions are obstacles too (their boxes, in px from the handle, y up).
        const hx = (sx - this.scaleOf().left) * ux;
        const hy = (this.scaleOf().top - sy) * uy;
        // The captions already placed (screen boxes, like the stacks) are obstacles too.
        for (const [x0, y0, x1, y1] of [...stack, ...placed]) {
            for (let px = x0; px <= x1; px += 8) for (let py = y0; py <= y1; py += 8) obstacles.push([px - hx, hy - py]);
        }
        const half = SEED_CAPTION_HEIGHT_PX / 2;
        const corners: ReadonlyArray<readonly [number, number]> = [
            [10, 10 + half], [-10 - width, 10 + half], [10, -10 - half], [-10 - width, -10 - half],
        ];
        // A corner whose box meets a caption already placed is used only when every corner does.
        const meetsPlaced = (corner: readonly [number, number]): boolean => placed.some(([x0, y0, x1, y1]) =>
            corner[0] < x1 - hx && x0 - hx < corner[0] + width && corner[1] - half < hy - y0 && hy - y1 < corner[1] + half);
        const free = corners.filter(corner => !meetsPlaced(corner));
        let best = (free.length > 0 ? free : corners)[0];
        let bestClearance = -1;
        for (const corner of free.length > 0 ? free : corners) {
            let clearance = Infinity;
            for (const [px, py] of obstacles) {
                const gapX = Math.max(corner[0] - px, 0, px - (corner[0] + width));
                const gapY = Math.max(corner[1] - half - py, 0, py - (corner[1] + half));
                clearance = Math.min(clearance, Math.hypot(gapX, gapY));
            }
            if (clearance >= SEED_CAPTION_CLEAR_PX) return corner;
            if (clearance > bestClearance) { best = corner; bestClearance = clearance; }
        }
        return best;
    }

    /**
     * The seed captions' stored offsets. While a handle is held they stay as last resolved (the stacking is not recomputed per
     * pointer move); they are resolved again on release and by every other update (`syncBoard`, a changed scale).
     */
    private captionOffsets: Array<readonly [number, number]> = [];
    private captionScaleKey = "";
    private handleHeld = false;

    private captionScaleKeyNow(): string {
        const {ux, uy, left, top} = this.scaleOf();
        return [ux, uy, left, top, this.board.canvasWidth, this.board.canvasHeight].join("|");
    }

    /** The offsets of all seed captions, placed one after the other: each also avoids the captions placed before it. */
    freshCaptionOffsets(): Array<readonly [number, number]> {
        const stack = this.stackBoxes();
        const {ux, uy, left, top} = this.scaleOf();
        const placed: Array<readonly [number, number, number, number]> = [];
        return this.seedHandles.map((handle, index) => {
            if (!this.seedShown(index)) return [10, 10 + SEED_CAPTION_HEIGHT_PX / 2] as const;
            const offset = this.seedCaptionOffset(index, handle, stack, placed);
            const width = SEED_CAPTION_CHAR_PX * t("phase_graph_cap_seed", {value0: String(index + 1)}).length;
            const x0 = (handle.X() - left) * ux + offset[0];
            const yMid = (top - handle.Y()) * uy - offset[1];
            placed.push([x0, yMid - SEED_CAPTION_HEIGHT_PX / 2, x0 + width, yMid + SEED_CAPTION_HEIGHT_PX / 2]);
            return offset;
        });
    }

    private resolveCaptionOffsets(): void {
        if (!this.hasBoard) return;
        this.captionOffsets = this.freshCaptionOffsets();
        this.captionScaleKey = this.captionScaleKeyNow();
        this.seedBoxCache = {key: "", boxes: []};
    }

    /** The stored offset of a seed caption (read only; resolved here only before the first resolve or after a scale change while no handle is held). */
    storedCaptionOffset(index: number): readonly [number, number] {
        if (this.captionOffsets.length !== this.seedHandles.length || (!this.handleHeld && this.captionScaleKey !== this.captionScaleKeyNow())) this.resolveCaptionOffsets();
        return this.captionOffsets[index] ?? [10, 10 + SEED_CAPTION_HEIGHT_PX / 2];
    }

    private movingFor(index: number): Vec2 {
        const orbit = this.derived().orbits[index];
        return orbit ? this.movingPoint(orbit) : this.derived().centre;
    }

    private disposeScene(): void {
        this.scene.dispose(this.hasBoard ? this.board : undefined);
        this.drawnElements.clear();
        this.seedHandles = [];
        this.columnHandles = [];
    }

    // ---- Dragging: snapping for the handles; typed values are refused instead -------------------------------------------------

    private wireDrag(handle: JXG.Point, onDrag: () => void): void {
        const board = this.board;
        const releaseCursor = bindMovablePointCursor(handle, board);
        const hold = () => { this.handleHeld = true; };
        // Release: the stacking is resolved once for the final positions.
        const release = () => {
            if (!this.handleHeld) return;
            this.handleHeld = false;
            this.resolveCaptionOffsets();
            this.board.update();
        };
        handle.on("down", hold);
        handle.on("drag", onDrag);
        board.on("up", release);
        this.scene.listen(() => { handle.off("down", hold); handle.off("drag", onDrag); board.off("up", release); this.handleHeld = false; releaseCursor(); });
    }

    /** Drag only: the seed snaps to the nearest grid point inside the range (typed values are refused instead, see `editSeed`). */
    private dragSeed(index: number, handle: JXG.Point): void {
        const X = snapDragInteger(handle.X(), SEED_SCALE, SEED_RANGE);
        const Y = snapDragInteger(handle.Y(), SEED_SCALE, SEED_RANGE);
        if (X === undefined || Y === undefined) {
            this.placeHandles();
            return;
        }
        const seed = this.state.seeds[index];
        if (seed && (seed.X !== X || seed.Y !== Y)) this.edit({seeds: this.state.seeds.map((other, i) => (i === index ? {X, Y} : other))});
        handle.setPosition(JXG.COORDS_BY_USER, [seedOf(X), seedOf(Y)]);
    }

    /** Drag only: a matrix column snaps to the quarter grid inside [-4, 4]. */
    private dragColumn(column: 0 | 1, handle: JXG.Point): void {
        const x = snapDragInteger(handle.X(), ENTRY_SCALE, ENTRY_RANGE);
        const y = snapDragInteger(handle.Y(), ENTRY_SCALE, ENTRY_RANGE);
        if (x === undefined || y === undefined) {
            this.placeHandles();
            return;
        }
        const patch = column === 0 ? {A: x, C: y} : {B: x, D: y};
        if (Object.entries(patch).some(([key, value]) => this.state[key as "A" | "B" | "C" | "D"] !== value)) this.edit(patch);
        handle.setPosition(JXG.COORDS_BY_USER, [entryOf(x), entryOf(y)]);
    }

    // ---- Playback and the time -------------------------------------------------------------------------------------------

    /** The scheduler of the frame loop; tests replace it with a fake clock. */
    protected animationScheduler(): AnimationScheduler | undefined { return undefined; }

    /** Read at the time of the call, so a changed system setting applies at the next Play. */
    reducedMotion(): boolean {
        return prefersReducedMotion();
    }

    private stopDriver(): void {
        this.driver?.dispose();
        this.driver = undefined;
    }

    /** Stops the frame loop; the time stays where it is. */
    private halt(): void {
        this.stopDriver();
        if (!this.playingValue) return;
        this.playingValue = false;
        this.notifyHost();
    }

    override pausePlayback(): void {
        this.halt();
        if (this.hasBoard && this.graphSession?.isAlive) this.status.report(this.statusText());
        if (this.graphSession?.isAlive) this.requestRender();
    }

    /** Plays from the current time (from 0 at the end). Under reduced motion nothing moves; the slider still sets the time. */
    play(): void {
        if (this.playingValue || this.reducedMotion() || !this.hasBoard || !this.graphSession?.isAlive) return;
        if (this.timeValue >= ORBIT_DURATION) {
            this.timeValue = 0;
            // Attribute the restart to the learner's Play before the lease starts, or the later notify would end that lease.
            this.timeListeners.forEach(listener => listener());
        }
        this.playingValue = true;
        this.driver = new AnimationDriver(delta => this.advance(delta), this.animationScheduler());
        this.driver.useLease({arbiter: () => this.parameters, keys: ["phase-time"], onInterrupted: () => this.halt()});
        this.driver.play();
        // The learner holds the time (dragging its slider): the driver did not start, so the control stays paused.
        if (!this.driver.isRunning()) {
            this.halt();
            return;
        }
        this.boardUpdate();
        this.notifyHost();
    }

    private advance(delta: number): void {
        if (!this.playingValue || !this.graphSession?.isAlive) return;
        this.timeValue = Math.min(ORBIT_DURATION, this.timeValue + Math.min(Math.max(delta, 0), MAX_FRAME_MS) / 1000);
        const finished = this.timeValue >= ORBIT_DURATION;
        if (finished) this.halt();
        this.boardUpdate();
        // While playing only the time and a change of the wording are announced; the moment the run stops the full sentence is.
        this.status.report(finished ? this.statusText() : this.sentence());
        this.notifyHost();
    }

    /** The time slider and the lesson actions: a time inside the horizon; anything else is refused. Setting it pauses the playback. */
    setTime(value: number): boolean {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > ORBIT_DURATION + TIME_SLACK) return false;
        this.halt();
        this.timeValue = Math.min(value, ORBIT_DURATION);
        this.boardUpdate();
        this.status.report(this.statusText());
        this.notifyHost();
        this.requestRender();
        return true;
    }

    resetTime(): void {
        this.halt();
        this.timeValue = 0;
        this.boardUpdate();
        this.status.report(this.statusText());
        this.notifyHost();
        this.requestRender();
    }

    /** The time of a lesson checkpoint; playback is never captured. */
    protected override captureTransientState(): TransientState {
        return {...super.captureTransientState(), phaseTime: this.timeValue};
    }

    /** Every scene replacement lands stopped, at the saved time when it is valid and at t = 0 otherwise. */
    protected override restoreTransientState(saved: TransientState | undefined): void {
        super.restoreTransientState(saved);
        const time = saved?.phaseTime;
        this.halt();
        this.notice = undefined;
        const valid = typeof time === "number" && Number.isFinite(time) && time >= 0 && time <= ORBIT_DURATION;
        // A saved time outside the horizon is refused, not clamped (restored values are never changed); the time is 0 and the status says so.
        this.timeValue = valid ? time : 0;
        if (time !== undefined && !valid) this.notice = {state: this.state, text: () => t("phase_graph_notice_time_refused")};
        this.notifyHost();
    }

    protected override stopLessonAnimations(): void { this.halt(); }

    /**
     * Parameter writes (ADR 0064). Keys: `phase-system`, `phase-equilibrium`, `phase-a` to `phase-d` (matrix entries),
     * `phase-seed-count`, `phase-seed-1` to `phase-seed-6` (the seed's {X, Y}, undefined past the count), `phase-zoom`
     * and `phase-time`. Entries and seeds are in the user's units (what the typed fields take), not the stored grid integers. Writers: the tools controls and the board's seed and matrix-column handles (`learner`, tagged
     * by their input gesture), lesson actions and scenes (`lesson`). Only `phase-time` animates: Play's frames move it
     * as `animation` under a lease; a learner or lesson write of the time, a lesson frame change or a learner hold
     * ends the lease and `onInterrupted` halts the playback so the control shows it paused. Refusals (setters
     * returning false) are `DomainError`s, so the arbiter reports them as domain refusals.
     */
    protected override parameterBindings(): Readonly<Record<string, ParameterBinding>> {
        const accepted = (ok: boolean, what: string): void => {
            if (!ok) throw new DomainError(`${what}: the value is refused.`);
        };
        type SeedValue = {readonly X: number; readonly Y: number} | undefined;
        const bindings: Record<string, ParameterBinding> = {
            "phase-system": {
                read: () => this.state.system,
                apply: (value: unknown) => {
                    if (!(SYSTEM_IDS as readonly unknown[]).includes(value)) throw new DomainError(`The system ${String(value)} is unknown.`);
                    this.editSystem(value as SystemId);
                },
            },
            // A choice puck writes the option's value, the text "0" or "1".
            "phase-equilibrium": {read: () => this.state.equilibrium, apply: (value: unknown) => accepted(this.editEquilibrium(Number(value)), "equilibrium")},
            "phase-seed-count": {read: () => this.state.seeds.length, apply: (value: number) => accepted(this.setSeedCount(value), "seed count")},
            "phase-zoom": {read: () => this.state.zoom, apply: (value: number) => accepted(this.editZoom(value), "zoom")},
            "phase-time": {
                read: () => this.timeValue,
                apply: (value: number) => accepted(this.setTime(value), "time"),
                subscribe: listener => {
                    this.timeListeners.add(listener);
                    return () => { this.timeListeners.delete(listener); };
                },
            },
        };
        for (const field of ["A", "B", "C", "D"] as const) {
            bindings[`phase-${field.toLowerCase()}`] = {read: () => entryOf(this.state[field]), apply: (value: number) => accepted(this.editEntry(field, value), field)};
        }
        for (let index = 0; index < SEEDS_MAX; index++) {
            bindings[`phase-seed-${index + 1}`] = {
                read: (): SeedValue => {
                    const seed = this.state.seeds[index];
                    return seed && {X: seedOf(seed.X), Y: seedOf(seed.Y)};
                },
                apply: (value: SeedValue) => {
                    if (!value) throw new DomainError("A seed needs both coordinates.");
                    accepted(this.editSeedPoint(index, value.X, value.Y), `seed ${index + 1}`);
                },
                equals: (a: SeedValue, b: SeedValue) => a === b || (a !== undefined && b !== undefined && a.X === b.X && a.Y === b.Y),
            };
        }
        return bindings;
    }

    protected override beforeFigureCapture(): void { this.halt(); }

    // ---- Editing --------------------------------------------------------------------------------------------------------

    /** Every edit pauses the playback first, then writes the patch. */
    private edit(patch: Partial<PhaseState>): void {
        this.halt();
        this.setState(patch);
        this.requestRender();
    }

    editSystem(system: SystemId): void {
        if (system === this.state.system) return;
        const next = withSystem(this.state, system);
        this.edit({system: next.system, equilibrium: next.equilibrium});
    }

    editEquilibrium(index: number): boolean {
        if (!Number.isInteger(index) || index < 0 || index >= equilibriumChoices(this.state.system)) return false;
        if (index !== this.state.equilibrium) this.edit({equilibrium: index});
        return true;
    }

    /** A typed matrix entry: on the quarter grid inside [-4, 4], otherwise refused (false), never rounded or clamped. */
    editEntry(field: "A" | "B" | "C" | "D", value: number): boolean {
        const checked = typedInteger(value, ENTRY_SCALE, ENTRY_RANGE, field);
        if (!checked.ok) return false;
        if (checked.value !== this.state[field]) this.edit({[field]: checked.value});
        return true;
    }

    /** A typed seed coordinate: on the 1/20 grid inside [-4, 4], otherwise refused. */
    editSeed(index: number, axis: "X" | "Y", value: number): boolean {
        const seed = this.state.seeds[index];
        if (!seed) return false;
        const checked = typedInteger(value, SEED_SCALE, SEED_RANGE, axis);
        if (!checked.ok) return false;
        if (checked.value !== seed[axis]) this.edit({seeds: this.state.seeds.map((other, i) => (i === index ? {...other, [axis]: checked.value} : other))});
        return true;
    }

    /** A typed seed row (both coordinates): refused as a whole unless both are on the 1/20 grid inside [-4, 4]. */
    editSeedPoint(index: number, x: number, y: number): boolean {
        const seed = this.state.seeds[index];
        if (!seed) return false;
        const checkedX = typedInteger(x, SEED_SCALE, SEED_RANGE, "X");
        const checkedY = typedInteger(y, SEED_SCALE, SEED_RANGE, "Y");
        if (!checkedX.ok || !checkedY.ok) return false;
        if (checkedX.value !== seed.X || checkedY.value !== seed.Y) {
            this.edit({seeds: this.state.seeds.map((other, i) => (i === index ? {...other, X: checkedX.value, Y: checkedY.value} : other))});
        }
        return true;
    }

    /** The number of seeds, 1 to 6: more seeds are taken from a fixed list of grid points, fewer drop the last ones. */
    setSeedCount(count: number): boolean {
        if (!Number.isInteger(count) || count < SEEDS_MIN || count > SEEDS_MAX) return false;
        const seeds = this.state.seeds;
        if (count === seeds.length) return true;
        if (count < seeds.length) {
            this.edit({seeds: seeds.slice(0, count)});
            return true;
        }
        const next = [...seeds];
        for (const candidate of SEED_CANDIDATES) {
            if (next.length >= count) break;
            if (!next.some(seed => seed.X === candidate.X && seed.Y === candidate.Y)) next.push(candidate);
        }
        this.edit({seeds: next});
        return true;
    }

    editZoom(zoom: number): boolean {
        if (!Number.isInteger(zoom) || zoom < ZOOM_RANGE.min || zoom > ZOOM_RANGE.max) return false;
        if (zoom !== this.state.zoom) this.edit({zoom});
        return true;
    }

    // ---- Lesson actions -------------------------------------------------------------------------------------------------------

    /**
     * Lesson actions (`phase`, this graph's operations): `set-matrix` sets A, B, C, D (quarter units), `set-system` the system and `set-seeds` all the seeds (1 to 6), `set-zoom` the zoom (integer 0 to 6) and `set-equilibrium` the equilibrium index (1 only for the pendulum). The merged
     * state goes through `parsePhaseState` (strict, nothing snapped or clamped) before any write, so a bad value is a lesson-content error and nothing is written; unknown
     * fields are refused. `set-system` uses `withSystem` like the chooser: the matrix and the seeds are kept as they are (the seeds then mean (theta, omega) for the pendulum), the
     * equilibrium falls back to 0 where the new system has no such one. The logistic map's `set-r`, `set-seed` and `set-step` are refused. A valid action pauses a running playback.
     */
    applyPhaseAction(action: Extract<LessonAction, {kind: "phase"}>): void {
        const {kind: _kind, operation: _operation, ...fields} = action;
        const state = serializePhaseState(this.state);
        switch (action.operation) {
            case "set-matrix":
                this.refuseUnknown("set-matrix", fields, ["A", "B", "C", "D"]);
                this.commitPhase("set-matrix", {...state, A: action.A, B: action.B, C: action.C, D: action.D});
                return;
            case "set-system":
                this.refuseUnknown("set-system", fields, ["system"]);
                this.commitPhase("set-system", withSystem(state, action.system));
                return;
            case "set-seeds":
                this.refuseUnknown("set-seeds", fields, ["seeds"]);
                this.commitPhase("set-seeds", {...state, seeds: action.seeds});
                return;
            case "set-zoom":
                this.refuseUnknown("set-zoom", fields, ["zoom"]);
                this.commitPhase("set-zoom", {...state, zoom: action.zoom});
                return;
            case "set-equilibrium":
                this.refuseUnknown("set-equilibrium", fields, ["equilibrium"]);
                this.commitPhase("set-equilibrium", {...state, equilibrium: action.equilibrium});
                return;
            case "set-r":
            case "set-seed":
            case "set-step":
                throw new Error(`phase ${action.operation}: not an operation of the phase portrait.`);
            default: {
                const unsupported: never = action;
                throw new Error(`phase: no operation in ${JSON.stringify(unsupported)}.`);
            }
        }
    }

    private refuseUnknown(operation: string, fields: Readonly<Record<string, unknown>>, allowed: readonly string[]): void {
        const unknown = Object.keys(fields).filter(key => !allowed.includes(key));
        if (unknown.length) throw new Error(`phase ${operation}: no such field ${unknown.join(", ")}.`);
    }

    /** Validates the merged state first, then pauses the playback and writes only the fields that change. */
    private commitPhase(operation: string, merged: unknown): void {
        const parsed = parsePhaseState(merged);
        if (!parsed.ok) throw new Error(`phase ${operation}: ${parsed.error.field} ${parsed.error.reason}.`);
        const next = serializePhaseState(parsed.value);
        const current = this.state;
        const patch: Partial<PhaseState> = {};
        if (next.system !== current.system) Object.assign(patch, {system: next.system});
        for (const key of ["A", "B", "C", "D", "equilibrium", "zoom"] as const) if (next[key] !== current[key]) Object.assign(patch, {[key]: next[key]});
        const sameSeeds = next.seeds.length === current.seeds.length && next.seeds.every((seed, i) => seed.X === current.seeds[i].X && seed.Y === current.seeds[i].Y);
        if (!sameSeeds) Object.assign(patch, {seeds: next.seeds});
        this.halt();
        if (Object.keys(patch).length) this.edit(patch);
    }

    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        registry.on("phase", action => this.applyPhaseAction(action));
    }

    // ---- Text -----------------------------------------------------------------------------------------------------------

    private stopText(stop: StopReason, points: number): string {
        const seconds = dec((points - 1) * RK4_STEP, 2);
        switch (stop) {
            case "complete": return t("phase_graph_stop_complete", {value0: dec(ORBIT_DURATION, 0)});
            case "left-view": return t("phase_graph_stop_left_view", {value0: seconds});
            case "diverged": return t("phase_graph_stop_diverged", {value0: seconds});
            case "non-finite": return t("phase_graph_stop_non_finite", {value0: seconds});
        }
    }

    private energyText(energy: EnergyStatus): string {
        const params = {value0: dec(energy.H, 6)};
        switch (energy.kind) {
            case "swing": return t("phase_graph_energy_swing", params);
            case "rotation": return t("phase_graph_energy_rotation", params);
            case "separatrix-exact": return t("phase_graph_energy_separatrix_exact", params);
            case "separatrix-near": return t("phase_graph_energy_separatrix_near", params);
        }
    }

    /** The wording without the time: the exact type, with what it means for the system, the parked points and the notice. */
    sentence(): string {
        const derived = this.derived();
        const linear = this.state.system === "linear";
        const parts = [t(linear ? "phase_graph_status_type_linear" : "phase_graph_status_type_linearization", {
            value0: typeLabel(derived.plane.type), value1: dec(derived.plane.tau, 4), value2: dec(derived.plane.delta, 4)})];
        if (!linear && !derived.hyperbolic) parts.push(t("phase_graph_decision_no"));
        const parked = this.parkedCount();
        if (parked > 0) parts.push(t("phase_graph_status_parked", {value0: String(parked), value1: String(this.state.seeds.length)}));
        if (this.notice && this.notice.state === this.state) parts.push(this.notice.text());
        return parts.join(" ");
    }

    /** The status sentence: the time, the wording, and that the horizon has ended. */
    statusText(): string {
        const ended = this.timeValue >= ORBIT_DURATION && !this.playingValue;
        return [t("phase_graph_status_time", {value0: dec(this.timeValue, 2)}), this.sentence(),
            ended ? t("phase_graph_status_ended", {value0: dec(ORBIT_DURATION, 0)}) : ""].filter(Boolean).join(" ");
    }

    private eigenText(): string {
        const eigen = this.eigen();
        switch (eigen.kind) {
            case "distinct-real": return t("phase_graph_eig_real", {value0: dec(eigen.eigenvalues[0], 4), value1: dec(eigen.eigenvalues[1], 4)});
            case "complex": return t("phase_graph_eig_complex", {value0: dec(eigen.real, 4), value1: dec(eigen.imaginary, 4)});
            case "repeated":
                return t(eigen.repeated === "scalar" ? "phase_graph_eig_scalar" : "phase_graph_eig_defective", {value0: dec(eigen.eigenvalue, 4)});
        }
    }

    readoutRows(): ReadoutListRow[] {
        const state = this.state;
        const derived = this.derived();
        const linear = state.system === "linear";
        const {tau, delta, discriminant} = derived.plane;
        const j = derived.jacobian;
        const halves = (orbits: readonly Orbit[]) => orbits.reduce((sum, orbit) => sum + Number(stopped(orbit.forwardStop)) + Number(stopped(orbit.backwardStop)), 0);
        const rows: ReadoutListRow[] = [
            {id: "time", label: t("phase_graph_r_time"), value: `${dec(this.timeValue, 2)} ${t("phase_graph_unit_s")}`},
            {id: "system", label: t("phase_graph_r_system"), value: t(SYSTEM_KEYS[state.system])},
            {id: "centre", label: t("phase_graph_r_centre"), value: point(derived.centre[0], derived.centre[1])},
            {id: "type", label: t(linear ? "phase_graph_r_type_linear" : "phase_graph_r_type_linearization"), value: typeLabel(derived.plane.type)},
            {id: "tau", label: t("phase_graph_r_tau"), value: dec(tau, 4)},
            {id: "delta", label: t("phase_graph_r_delta"), value: dec(delta, 4)},
            {id: "discriminant", label: t("phase_graph_r_discriminant"), value: dec(discriminant, 4)},
            {id: "jacobian", label: t(linear ? "phase_graph_r_matrix" : "phase_graph_r_jacobian"),
                value: t("phase_graph_jacobian_value", {value0: dec(j[0][0]), value1: dec(j[0][1]), value2: dec(j[1][0]), value3: dec(j[1][1])})},
            {id: "hyperbolic", label: t("phase_graph_r_hyperbolic"), value: t(derived.hyperbolic ? "phase_graph_yes" : "phase_graph_no")},
        ];
        if (!linear) rows.push({id: "decision", label: t("phase_graph_r_decision"), value: t(derived.hyperbolic ? "phase_graph_decision_yes" : "phase_graph_decision_no")});
        rows.push({id: "eigen", label: t("phase_graph_r_eigen"), value: this.eigenText()});
        const half = halfWidthOf(state.zoom);
        rows.push({id: "view", label: t("phase_graph_r_view"), value: t("phase_graph_view_value", {
            value0: dec(derived.view.xMin, 4), value1: dec(derived.view.xMax, 4), value2: dec(derived.view.yMin, 4), value3: dec(derived.view.yMax, 4), value4: dec(half, 4)})});
        state.seeds.forEach((seed, index) => {
            const orbit = derived.orbits[index];
            rows.push({id: `seed-${index + 1}`, label: t("phase_graph_r_seed", {value0: String(index + 1)}), value: t("phase_graph_seed_value", {
                value0: point(seedOf(seed.X), seedOf(seed.Y)), value1: this.stopText(orbit.forwardStop, orbit.forward.length),
                value2: this.stopText(orbit.backwardStop, orbit.backward.length)})});
            const energy = derived.energies[index];
            if (energy) rows.push({id: `energy-${index + 1}`, label: t("phase_graph_r_energy", {value0: String(index + 1)}), value: this.energyText(energy)});
        });
        if (!linear) {
            rows.push({id: "ring", label: t("phase_graph_r_ring"), value: t("phase_graph_ring_value", {
                value0: String(derived.ring.length), value1: String(halves(derived.ring)), value2: String(2 * derived.ring.length)})});
            rows.push({id: "ring-linear", label: t("phase_graph_r_ring_linear"), value: t("phase_graph_ring_value", {
                value0: String(derived.ringLinear.length), value1: String(halves(derived.ringLinear)), value2: String(2 * derived.ringLinear.length)})});
        }
        return rows;
    }

    // ---- Declaration (task 02) ------------------------------------------------------------------------------------------

    private stopMessage(stop: StopReason, points: number): Message {
        const seconds = messageNumber((points - 1) * RK4_STEP, 2);
        switch (stop) {
            case "complete": return message("dynamics_stop_complete", {value0: messageNumber(ORBIT_DURATION, 0)});
            case "left-view": return message("dynamics_stop_left_view", {value0: seconds});
            case "diverged": return message("dynamics_stop_diverged", {value0: seconds});
            case "non-finite": return message("dynamics_stop_non_finite", {value0: seconds});
        }
    }

    private energyMessage(energy: EnergyStatus): Message {
        const params = {value0: messageNumber(energy.H, 6)};
        switch (energy.kind) {
            case "swing": return message("dynamics_energy_swing", params);
            case "rotation": return message("dynamics_energy_rotation", params);
            case "separatrix-exact":
            case "separatrix-near": return message("dynamics_energy_separatrix", params);
        }
    }

    private eigenMessage(): Message {
        const eigen = this.eigen();
        switch (eigen.kind) {
            case "distinct-real": return message("phase_graph_eig_real", {value0: messageNumber(eigen.eigenvalues[0], 4), value1: messageNumber(eigen.eigenvalues[1], 4)});
            case "complex": return message("phase_graph_eig_complex", {value0: messageNumber(eigen.real, 4), value1: messageNumber(eigen.imaginary, 4)});
            case "repeated":
                return message(eigen.repeated === "scalar" ? "dynamics_eig_scalar" : "dynamics_eig_defective", {value0: messageNumber(eigen.eigenvalue, 4)});
        }
    }

    /** The preview of the matrix entry `a` (`phase-a`), a pure function of the preset snapshot. */
    protected override previewGeometry(): PreviewGeometry {
        return phasePortraitPreview;
    }

    /**
     * Pure data from the scene state and the cached derivation (it reads the board's own cache, never redraws): the nine
     * bound parameters (the seed positions are dragged on the board and typed in Orodja's point list, which have no declared
     * kind), the same readout rows as `readoutRows`, the legend of what the board draws, and playback. The matrix entries
     * and the equilibrium are omitted while the system does not use them, where the panel hides them.
     */
    protected override declaration(): GraphDeclaration<PhasePortraitIds> {
        const state = this.state;
        const derived = this.derived();
        const linear = state.system === "linear";
        const point = (x: number, y: number): Message => message("phase_graph_point_format", {value0: messageNumber(x, 3), value1: messageNumber(y, 3)});
        const entryRange = {kind: "range", min: ENTRY_RANGE.min / ENTRY_SCALE, max: ENTRY_RANGE.max / ENTRY_SCALE, step: 1 / ENTRY_SCALE, bigStep: 1, maxDecimals: 2,
            placement: "board"} as const;
        // A parameter that does not apply in this state is omitted (no puck, no Orodja control): the equilibrium needs a system
        // with two choices, the matrix entries a linear system (on a nonlinear one the matrix is the Jacobian readout row).
        const parameters: ParameterDeclaration<PhasePortraitIds["param"]>[] = [
            {key: "phase-system", kind: "choice", label: message("phase_graph_system_label"), help: message("phase_graph_system_help"), placement: "board", puck: true,
                options: SYSTEM_IDS.map(value => ({value, label: message(SYSTEM_KEYS[value]), short: message(`${SYSTEM_KEYS[value]}_short` as const)}))},
            ...(equilibriumChoices(state.system) < 2 ? [] : [{key: "phase-equilibrium", kind: "choice", label: message("phase_graph_equilibrium_label"),
                help: message("phase_graph_equilibrium_help"), placement: "board", puck: true,
                options: [{value: "0", label: message("phase_graph_equilibrium_origin"), short: message("phase_graph_equilibrium_origin_short")},
                    {value: "1", label: message("phase_graph_equilibrium_pi"), short: message("phase_graph_equilibrium_pi_short")}]} as const]),
            ...(linear ? [
                {key: "phase-a", label: message("dynamics_matrix_a_name"), symbol: "a", help: message("dynamics_matrix_entry_help"), previewable: true, ...entryRange},
                {key: "phase-b", label: message("dynamics_matrix_b_name"), symbol: "b", help: message("dynamics_matrix_entry_help"), ...entryRange},
                {key: "phase-c", label: message("dynamics_matrix_c_name"), symbol: "c", help: message("dynamics_matrix_entry_help"), ...entryRange},
                {key: "phase-d", label: message("dynamics_matrix_d_name"), symbol: "d", help: message("dynamics_matrix_entry_help"), ...entryRange},
            ] as const : []),
            {key: "phase-seed-count", kind: "count", label: message("phase_graph_seeds_label"), placement: "tools", section: SEEDS_SECTION, min: SEEDS_MIN, max: SEEDS_MAX,
                help: message("phase_graph_seeds_help", {value0: SEEDS_MIN, value1: SEEDS_MAX})},
            {key: "phase-zoom", kind: "range", label: message("phase_graph_zoom_label"), placement: "board", min: ZOOM_RANGE.min, max: ZOOM_RANGE.max, step: 1, bigStep: 1, maxDecimals: 0,
                help: message("phase_graph_zoom_help", {value0: ZOOM_RANGE.min, value1: ZOOM_RANGE.max, value2: messageNumber(halfWidthOf(state.zoom), 4)})},
            {key: "phase-time", kind: "range", label: message("dynamics_time_name"), symbol: "t", placement: "board", min: 0, max: ORBIT_DURATION, step: TIME_STEP, bigStep: TIME_BIG_STEP, maxDecimals: 2,
                unit: message("phase_graph_unit_s"), help: message("phase_graph_time_help", {value0: messageNumber(ORBIT_DURATION, 0), value1: messageNumber(TIME_STEP, 2)})},
        ];
        const {tau, delta, discriminant} = derived.plane;
        const j = derived.jacobian;
        const halves = (orbits: readonly Orbit[]) => orbits.reduce((sum, orbit) => sum + Number(stopped(orbit.forwardStop)) + Number(stopped(orbit.backwardStop)), 0);
        const ringValue = (orbits: readonly Orbit[]): Message => message("dynamics_ring_value", {value0: orbits.length, value1: halves(orbits), value2: 2 * orbits.length});
        const rows: ReadoutRow<PhasePortraitIds>[] = [
            {id: "time", name: message("phase_graph_r_time"), value: messageNumber(this.timeValue, 2), unit: message("phase_graph_unit_s")},
            {id: "system", name: message("phase_graph_r_system"), value: message(SYSTEM_KEYS[state.system])},
            {id: "centre", name: message("phase_graph_r_centre"), value: point(derived.centre[0], derived.centre[1]), legend: "equilibrium"},
            {id: "type", name: message(linear ? "phase_graph_r_type_linear" : "phase_graph_r_type_linearization"), value: typeMessage(derived.plane.type)},
            {id: "tau", name: message("phase_graph_r_tau"), value: messageNumber(tau, 4)},
            {id: "delta", name: message("phase_graph_r_delta"), value: messageNumber(delta, 4)},
            {id: "discriminant", name: message("phase_graph_r_discriminant"), value: messageNumber(discriminant, 4)},
            {id: "jacobian", name: message(linear ? "phase_graph_r_matrix" : "phase_graph_r_jacobian"), value: message("phase_graph_jacobian_value", {
                value0: messageNumber(j[0][0], 3), value1: messageNumber(j[0][1], 3), value2: messageNumber(j[1][0], 3), value3: messageNumber(j[1][1], 3)})},
            {id: "hyperbolic", name: message("phase_graph_r_hyperbolic"), value: message(derived.hyperbolic ? "phase_graph_yes" : "phase_graph_no")},
        ];
        if (!linear) rows.push({id: "decision", name: message("phase_graph_r_decision"), value: message(derived.hyperbolic ? "dynamics_decision_yes" : "dynamics_decision_no")});
        rows.push({id: "eigen", name: message("phase_graph_r_eigen"), value: this.eigenMessage(), legend: "eigen"});
        rows.push({id: "view", name: message("phase_graph_r_view"), value: message("dynamics_view_value", {
            value0: messageNumber(derived.view.xMin, 4), value1: messageNumber(derived.view.xMax, 4), value2: messageNumber(derived.view.yMin, 4),
            value3: messageNumber(derived.view.yMax, 4)}), legend: "frame"});
        state.seeds.forEach((seed, index) => {
            const orbit = derived.orbits[index];
            const number = (index + 1) as SeedNumber;
            rows.push({id: `seed-${number}`, name: message("phase_graph_r_seed", {value0: number}), value: message("dynamics_seed_value", {
                value0: point(seedOf(seed.X), seedOf(seed.Y)), value1: this.stopMessage(orbit.forwardStop, orbit.forward.length),
                value2: this.stopMessage(orbit.backwardStop, orbit.backward.length)}), legend: "trajectories"});
            const energy = derived.energies[index];
            if (energy) rows.push({id: `energy-${number}`, name: message("phase_graph_r_energy", {value0: number}), value: this.energyMessage(energy)});
        });
        if (!linear) {
            rows.push({id: "ring", name: message("phase_graph_r_ring"), value: ringValue(derived.ring), legend: "ring"});
            rows.push({id: "ring-linear", name: message("phase_graph_r_ring_linear"), value: ringValue(derived.ringLinear), legend: "ring-linear"});
        }
        const stops = this.stopCounts();
        const status: StatusLine[] = stops.stopped > 0
            ? [{id: "stops", text: message("phase_graph_cap_stops", {value0: stops.stopped, value1: stops.halves}), tone: "warning"}] : [];
        const actions: ActionDeclaration<PhasePortraitIds>[] = [
            {id: "play-pause", label: message(this.playingValue ? "pause" : "play"), placement: "board", enabled: this.playingValue || !this.reducedMotion(),
                help: this.reducedMotion() ? message("playback_block_reduced_motion_time") : undefined},
            {id: "reset-time", label: message("reset"), placement: "board", enabled: this.playingValue || this.timeValue > 0},
        ];
        return {
            parameters,
            readouts: [{id: "values", title: message("phase_graph_readout_title"), rows}],
            readoutHelp: message("dynamics_readout_help"),
            legend: [
                {id: "trajectories", label: message("phase_graph_cap_trajectories"), kind: "line", object: "trajectories"},
                {id: "moving", label: message("phase_graph_cap_moving"), kind: "ring", object: "moving"},
                {id: "ring", label: message("phase_graph_cap_ring"), kind: "line", object: "ring"},
                {id: "ring-linear", label: message("phase_graph_cap_ring_linear"), kind: "dashed", object: "ring-linear"},
                {id: "eigen", label: message("phase_graph_cap_eigen"), kind: "dashed", object: "eigen"},
                {id: "separatrix", label: message("phase_graph_cap_separatrix"), kind: "dashed", object: "separatrix"},
                {id: "wrap", label: message("phase_graph_cap_wrap"), kind: "dashed", object: "wrap"},
                {id: "frame", label: message("phase_graph_cap_frame"), kind: "line", object: "frame"},
                {id: "equilibrium", label: message("phase_graph_cap_equilibrium", {value0: typeMessage(derived.plane.type)}), kind: "cross", object: "equilibrium"},
                {id: "seeds", label: message("dynamics_legend_seeds"), kind: "point", object: "seeds"},
                {id: "columns", label: message("dynamics_legend_columns"), kind: "point", object: "columns"},
            ],
            actions,
            status,
            marks: this.viewMarks(state, derived),
        };
    }

    private viewMarksCache: {derived: PhaseDerived; marks: ViewMarks} | undefined;

    /**
     * What the view director keeps visible (task 07): the equilibrium and the seed points (must), and the samples of the seeds' orbits
     * that lie inside the intent view (nice, so the orbits never widen it), thinned to `ORBIT_MARK_SAMPLES` per half. Read from the
     * derived numbers, which are cached on the state, and memoized on them, so the expensive derivation is not repeated.
     */
    private viewMarks(state: PhasePortraitGraphState, derived: PhaseDerived): ViewMarks {
        const cached = this.viewMarksCache;
        if (cached && cached.derived === derived) return cached.marks;
        const {xMin, xMax, yMin, yMax} = derived.view;
        const inside = ([x, y]: Vec2) => Number.isFinite(x) && Number.isFinite(y) && x >= xMin && x <= xMax && y >= yMin && y <= yMax;
        const thinned = (samples: readonly Vec2[]): (readonly [number, number])[] => {
            const stride = Math.max(1, Math.ceil(samples.length / ORBIT_MARK_SAMPLES));
            return samples.filter((_, i) => i % stride === 0).filter(inside).map(([x, y]) => [x, y] as const);
        };
        const seeds = state.seeds.map((seed): Vec2 => [seedOf(seed.X), seedOf(seed.Y)]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
        const columns: Vec2[] = [[entryOf(state.A), entryOf(state.C)], [entryOf(state.B), entryOf(state.D)]];
        const lines = derived.orbits.flatMap(orbit => [thinned(orbit.backward), thinned(orbit.forward)]).filter(line => line.length > 1);
        const marks: ViewMarks = {
            must: [...(Number.isFinite(derived.centre[0]) && Number.isFinite(derived.centre[1]) ? [{kind: "point" as const, x: derived.centre[0], y: derived.centre[1]}] : []),
                ...seeds.map(([x, y]) => ({kind: "point" as const, x, y})),
                // The drawn matrix columns (linear system, inside the intent view) are handles the learner drags, so they stay in view too.
                ...(state.system === "linear" ? columns.filter(([x, y]) => inside([x, y])) : []).map(([x, y]) => ({kind: "point" as const, x, y}))],
            nice: lines.map(points => ({kind: "polyline" as const, points})),
        };
        this.viewMarksCache = {derived, marks};
        return marks;
    }

    override drawnObject(id: string): {color: string; visible: boolean} | undefined {
        const drawn = this.drawnElements.get(id);
        if (!drawn) return undefined;
        // JSXGraph 1.14 has `evalVisProp` (it resolves function-valued attributes) but its typings do not declare it. It reads the
        // attribute only: nothing is redrawn.
        const element = drawn as JXG.GeometryElement & {evalVisProp(name: string): unknown};
        const filled = id === "seeds" || id === "columns";
        return {color: String(element.evalVisProp(filled ? "fillcolor" : "strokecolor")), visible: Boolean(element.evalVisProp("visible"))};
    }

    override performAction(id: string): void {
        if (id === "play-pause") runAs("learner", () => (this.playingValue ? this.pausePlayback() : this.play()));
        else if (id === "reset-time") runAs("learner", () => this.resetTime());
        else throw new Error("Unknown action");
    }

    // ---- Controls -------------------------------------------------------------------------------------------------------

    private entryField(field: "A" | "B" | "C" | "D", labelKey: "phase_graph_matrix_a_label" | "phase_graph_matrix_b_label" | "phase_graph_matrix_c_label"
        | "phase_graph_matrix_d_label"): NumberGridCell {
        return {label: t(labelKey), value: entryOf(this.state[field]), step: 1 / ENTRY_SCALE, bigStep: 1, min: ENTRY_RANGE.min / ENTRY_SCALE,
            max: ENTRY_RANGE.max / ENTRY_SCALE, decimals: 2, onChange: value => this.editEntry(field, value)};
    }

    private seedList(): JSX.Element {
        const pendulum = this.state.system === "pendulum";
        const range = {value0: dec(SEED_RANGE.min / SEED_SCALE, 0), value1: dec(SEED_RANGE.max / SEED_SCALE, 0), value2: dec(1 / SEED_SCALE, 2)};
        return <div className="inspector-group" key="seed-points">
            <PointListInput title={t("phase_graph_seeds_title")} points={this.state.seeds.map(seed => [seedOf(seed.X), seedOf(seed.Y)] as const)}
                            pointLabel={index => t("phase_graph_seed_point", {value0: String(index + 1)})} axisLabels={pendulum ? ["θ", "ω"] : ["x", "y"]}
                            min={SEED_RANGE.min / SEED_SCALE} max={SEED_RANGE.max / SEED_SCALE} step={1 / SEED_SCALE} bigStep={1} decimals={2} describedBy={this.helpId}
                            onCommit={(index, [x, y]) => {
                                if (!this.editSeedPoint(index, x, y)) return t("phase_graph_seed_rejected", range);
                            }}/>
        </div>;
    }

    override getGraphCommands(): JSX.Element[] {
        const state = this.state;
        const commands: JSX.Element[] = [
            <PuckOwned key="system" param="phase-system"><ChoiceSelect label={t("phase_graph_system_label")} value={state.system} help={t("phase_graph_system_help")}
                          options={SYSTEM_IDS.map(value => ({value, text: t(SYSTEM_KEYS[value])}))}
                          onChange={value => { const system = SYSTEM_IDS.find(candidate => candidate === value); if (system) this.editSystem(system); }}/></PuckOwned>,
        ];
        if (equilibriumChoices(state.system) > 1) {
            commands.push(<PuckOwned key="equilibrium" param="phase-equilibrium"><ChoiceSelect label={t("phase_graph_equilibrium_label")} value={String(state.equilibrium)} help={t("phase_graph_equilibrium_help")}
                                        options={[{value: "0", text: t("phase_graph_equilibrium_origin")}, {value: "1", text: t("phase_graph_equilibrium_pi")}]}
                                        onChange={value => this.editEquilibrium(Number(value))}/></PuckOwned>);
        }
        if (state.system === "linear") {
            commands.push(<PuckOwned key="matrix" param="phase-a"><NumberGrid label={t("phase_graph_matrix_caption")} columns={2} describedBy={this.helpId}
                                      cells={[this.entryField("A", "phase_graph_matrix_a_label"), this.entryField("B", "phase_graph_matrix_b_label"),
                                          this.entryField("C", "phase_graph_matrix_c_label"), this.entryField("D", "phase_graph_matrix_d_label")]}/></PuckOwned>);
        }
        commands.push(
            <CountSetter key="seeds" label={t("phase_graph_seeds_label")} n={state.seeds.length} min={SEEDS_MIN} max={SEEDS_MAX} bigStep={1}
                         minusLabel={t("phase_graph_seeds_minus")} plusLabel={t("phase_graph_seeds_plus")} help={t("phase_graph_seeds_help", {value0: String(SEEDS_MIN), value1: String(SEEDS_MAX)})}
                         onPlus={() => this.setSeedCount(state.seeds.length + 1)} onMinus={() => this.setSeedCount(state.seeds.length - 1)}
                         onSet={value => this.setSeedCount(value)}/>,
        );
        commands.push(this.seedList());
        commands.push(
            <PuckOwned key="zoom" param="phase-zoom"><Slider customText={t("phase_graph_zoom_label")} min={ZOOM_RANGE.min} max={ZOOM_RANGE.max} step={1} grid={1} bigStep={1} value={state.zoom}
                    decimals={0} help={t("phase_graph_zoom_help", {value0: String(ZOOM_RANGE.min), value1: String(ZOOM_RANGE.max), value2: dec(halfWidthOf(state.zoom), 4)})}
                    rejectedHint={t("phase_graph_zoom_rejected", {value0: String(ZOOM_RANGE.min), value1: String(ZOOM_RANGE.max)})}
                    valueText={value => t("phase_graph_zoom_value", {value0: dec(halfWidthOf(Math.round(value)), 4)})} onChange={value => this.editZoom(value)}/></PuckOwned>,
            <p key="help" id={this.helpId} className="form-text">{t("phase_graph_input_help", {
                value0: dec(ENTRY_RANGE.min / ENTRY_SCALE, 0), value1: dec(ENTRY_RANGE.max / ENTRY_SCALE, 0), value2: dec(1 / ENTRY_SCALE, 2),
                value3: dec(SEED_RANGE.min / SEED_SCALE, 0), value4: dec(SEED_RANGE.max / SEED_SCALE, 0), value5: dec(1 / SEED_SCALE, 2)})}</p>,
        );
        return commands;
    }

    protected override workspaceEdit(): React.ReactNode {
        return <>
            {this.getGraphCommandsArea()}
            <PhasePlayback graph={this}/>
            <PhaseReadout graph={this}/>
        </>;
    }
}

const REDUCED_REASON_ID = "phase-play-reduced-reason";

/** Play or pause, reset and the time slider: host state, so only this part re-renders on a frame. */
function PhasePlayback(props: {graph: PhasePortraitGraph}) {
    const text = useT();
    const {graph} = props;
    useSyncExternalStore(graph.subscribeHost, graph.hostSnapshot);
    useReducedMotion(); // follows a system change; the graph's own reducedMotion() is read below
    const time = Math.min(graph.time, ORBIT_DURATION);
    const playing = graph.playing;
    const params = {value0: dec(ORBIT_DURATION, 0), value1: dec(TIME_STEP, 2)};
    const blocks = playbackBlocks({atStart: time === 0, atEnd: false, playing});
    const playBlock = blocks.playBlock ?? (!playing && graph.reducedMotion() ? "reduced-motion" : undefined);
    return <div className="inspector-group">
        <PlaybackButtons reducedMotionReason={text("playback_block_reduced_motion_time")}
                         groupLabel={text("phase_graph_playback_group")}
                         playing={playing} onPlayPause={() => (graph.playing ? graph.pausePlayback() : graph.play())} onReset={() => graph.resetTime()}
                         {...blocks} playBlock={playBlock} describedBy={playBlock === "reduced-motion" ? {"play-pause": REDUCED_REASON_ID} : undefined}/>
        {playBlock === "reduced-motion" && <p id={REDUCED_REASON_ID} className="inspector-help">{text("playback_block_reduced_motion_time")}</p>}
        <PuckOwned param="phase-time"><Slider customText={text("phase_graph_time_label")} min={0} max={ORBIT_DURATION} step={TIME_STEP} grid={TIME_STEP} bigStep={TIME_BIG_STEP} value={time}
                help={text("phase_graph_time_help", params)} rejectedHint={text("phase_graph_time_rejected", {value0: params.value0})}
                valueText={value => `${dec(value, 2)} ${text("phase_graph_unit_s")}`} onChange={value => graph.setTime(value)}/></PuckOwned>
    </div>;
}

const INSET_SIZE = 180;
const insetX = (tau: number): number => ((tau + INSET_TAU_MAX) / (2 * INSET_TAU_MAX)) * INSET_SIZE;
const insetY = (delta: number): number => ((INSET_DELTA_MAX - delta) / (2 * INSET_DELTA_MAX)) * INSET_SIZE;
const PARABOLA = Array.from({length: 65}, (_, i) => {
    const tau = -INSET_TAU_MAX + (2 * INSET_TAU_MAX * i) / 64;
    return `${insetX(tau).toFixed(1)},${insetY((tau * tau) / 4).toFixed(1)}`;
}).join(" ");

/** The (tau, delta) plane with the parabola delta = tau^2 / 4 and the axes; the range holds every matrix of the grid, so nothing is clipped. */
export function TraceDeterminantInset(props: {tau: number; delta: number}) {
    const text = useT();
    const {tau, delta} = props;
    const x = insetX(tau);
    const y = insetY(delta);
    const label = text("phase_graph_inset_label", {value0: dec(tau, 4), value1: dec(delta, 4), value2: dec(INSET_TAU_MAX, 0), value3: dec(INSET_DELTA_MAX, 0)});
    return <svg role="img" aria-label={label} viewBox={`0 0 ${INSET_SIZE} ${INSET_SIZE}`} width={INSET_SIZE} height={INSET_SIZE} data-phase-inset="">
        <title>{text("phase_graph_inset_title")}</title>
        <rect x={0} y={0} width={INSET_SIZE} height={INSET_SIZE} fill={GraphPalette.boardSurface} stroke={GraphPalette.tick}/>
        <line x1={insetX(0)} y1={0} x2={insetX(0)} y2={INSET_SIZE} stroke={GraphPalette.axis}/>
        <line x1={0} y1={insetY(0)} x2={INSET_SIZE} y2={insetY(0)} stroke={GraphPalette.axis}/>
        <polyline points={PARABOLA} fill="none" stroke={GraphPalette.additionalCurves[3]} strokeWidth={1.5} strokeDasharray="4 3"/>
        <text x={INSET_SIZE - 4} y={insetY(0) - 3} textAnchor="end" fontSize={11} fill={GraphPalette.label}>τ</text>
        <text x={insetX(0) + 4} y={11} fontSize={11} fill={GraphPalette.label}>δ</text>
        <text x={2} y={insetY(0) + 12} fontSize={10} fill={GraphPalette.label} data-inset-tick="">{`−${dec(INSET_TAU_MAX, 0)}`}</text>
        <text x={INSET_SIZE - 2} y={insetY(0) + 12} textAnchor="end" fontSize={10} fill={GraphPalette.label} data-inset-tick="">{dec(INSET_TAU_MAX, 0)}</text>
        <text x={insetX(0) + 3} y={21} fontSize={10} fill={GraphPalette.label} data-inset-tick="">{dec(INSET_DELTA_MAX, 0)}</text>
        <text x={insetX(0) + 3} y={INSET_SIZE - 3} fontSize={10} fill={GraphPalette.label} data-inset-tick="">{`−${dec(INSET_DELTA_MAX, 0)}`}</text>
        <line x1={x - 6} y1={y} x2={x + 6} y2={y} stroke={GraphPalette.controlPoint} strokeWidth={2}/>
        <line x1={x} y1={y - 6} x2={x} y2={y + 6} stroke={GraphPalette.controlPoint} strokeWidth={2}/>
        <circle cx={x} cy={y} r={4} fill="none" stroke={GraphPalette.controlPoint} strokeWidth={2}/>
    </svg>;
}

/** The status sentence, the labelled values, the (tau, delta) inset and the one announcement region (silent while the points move). */
function PhaseReadout(props: {graph: PhasePortraitGraph}) {
    const text = useT();
    const {graph} = props;
    useSyncExternalStore(graph.subscribeHost, graph.hostSnapshot);
    const {plane} = graph.derived();
    return <div className="inspector-group" data-declared-panel="">
        <ReadoutHeading>{text("phase_graph_readout_title")}</ReadoutHeading>
        <p data-phase-status="">{graph.statusText()}</p>
        <ReadoutList label={text("phase_graph_readout_title")} rows={graph.readoutRows()}/>
        <TraceDeterminantInset tau={plane.tau} delta={plane.delta}/>
        <LiveReadout readout={graph.status} muted={graph.playing}/>
    </div>;
}

export default PhasePortraitGraph;
