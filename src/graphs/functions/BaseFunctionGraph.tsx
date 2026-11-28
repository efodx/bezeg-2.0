import {currentWrite, runAs} from "../base/writes/writeSource";
import React from "react";
import BaseGraph, {BaseGraphState} from "../base/BaseGraph";
import {currentLanguage, Language, Message, MessageNumber, message, onLanguageChange, renderMessage, t} from "../../localization";
import type {FormattedValue, GraphDeclaration, ReadoutNote, ReadoutRow as DeclaredReadoutRow, StatusLine, ViewMark, ViewMarks} from "../base/declare/graphDeclaration";
import {FunctionReadout} from "./FunctionReadout";
import {FunctionStatus} from "./FunctionStatus";
import {cleanNoise, cleanNumber, gridUnits} from "../../analysis/numbers";
import {Preset} from "../base/presets/Presets";
import type {PresetCollection} from "../base/presets/PresetCollection";
import {LessonAction} from "../../learning/model";
import {formatNumber} from "../../analysis/format";
import {LessonActionRegistry} from "../base/lesson/LessonActionRegistry";
import {GraphPalette} from "../styles/GraphPalette";
import {bindMovablePointCursor} from "../base/bindMovablePointCursor";
import {RefusalChannel, RefusalNotice} from "../../inputs/RefusalChannel";
import {ReadoutHeading} from "../base/controls/ReadoutParts";
import {PuckOwnedGroup} from "../base/controls/PuckOwnership";
import {BOARD_TEXT_STYLE} from "../styles/BoardText";

/**
 * Shared foundation of the function and calculus demonstrations (ADR 0007).
 *
 * A subclass describes its whole state as a flat model of numbers, booleans and strings (so the model doubles as
 * validated preset data and as React state). This class owns:
 *
 * - the live model: the scene store holds it in `state.model`, `this.model` reads it, and `commitModel` is its one write.
 *   Graph `setState` writes the store synchronously, so a later action of a lesson scene (applied in one tick) reads what
 *   an earlier one committed; board side effects run in `onStateChange` after the host commits. Lesson actions, drag
 *   handlers and inspector inputs all read `this.model` and write through `commitModel`;
 * - generated JSXGraph objects: everything a scene creates is registered with `own()` and removed, children first, by
 *   `removeGeneratedObjects()` (also from `disposeFigureScene()` and before every regeneration);
 * - preset export/import of the model: the subclass's Preset collection (`presetCollection()`) parses and sanitizes stored
 *   models for the file importer and for this graph alike; the lesson default scene, and lesson capture/restore that
 *   also restores the synchronous model.
 *
 * The mathematics lives in `src/analysis/` and must not be imported back from here into that module.
 */
/** The store owns the live model in `model`; `commitModel` is its one write. Files keep a flat shape (`savedGraphState`). */
export type FunctionGraphState<M extends object> = BaseGraphState & {model: M};

export type FunctionParameterAction = Extract<LessonAction, { kind: 'function-parameter' }>;
export type FunctionVisibilityAction = Extract<LessonAction, { kind: 'function-visibility' }>;
export type FunctionChoiceAction = Extract<LessonAction, { kind: 'function-choice' }>;

/** What a function graph offers lessons, keyed by the closed name sets of the lesson model. */
export interface FunctionLessonActions {
    parameters?: Partial<Record<FunctionParameterAction['name'], (value: number) => void>>;
    visibility?: Partial<Record<FunctionVisibilityAction['target'], (visible: boolean) => void>>;
    choices?: Partial<Record<FunctionChoiceAction['name'], (value: string) => void>>;
}

export type BoundingBox = [left: number, top: number, right: number, bottom: number];

/**
 * Thrown by the model setters when a value is outside the graph's domain. Inspector controls swallow exactly this error
 * (`ignoreOutOfDomain`); lesson actions let it propagate, and anything else is a bug and is never swallowed.
 */
export class DomainError extends Error {
    /** The localizable reason when the model module gave one; `message` renders it lazily, in the language active when it is read. */
    readonly reason?: Message;

    /** A model-module reason is preferred: the text a learner sees is then localized, never hand-written English. */
    constructor(reason: string | Message) {
        super(typeof reason === "string" ? reason : undefined);
        if (typeof reason !== "string") {
            this.reason = reason;
            Object.defineProperty(this, "message", {get: () => renderMessage(reason), configurable: true});
        }
        this.name = "DomainError";
        Object.setPrototypeOf(this, DomainError.prototype);
    }
}

export {cleanNoise, cleanNumber};

/**
 * The grid value that `value` is within arithmetic noise of (1e-9 of a grid step), as an exact decimal, or undefined for a
 * real off-grid value. A number field hands the model exactly what was typed; this only removes the noise of slider and
 * key-step arithmetic (0.8500000000000001), never rounds a real value such as 0.851 to the grid (reject, never clamp).
 */
export function gridValue(value: number, step: number): number | undefined {
    const units = gridUnits(value, step);
    return units === undefined ? undefined : cleanNumber(units * step);
}

/** Boards narrower than this many pixels get compact labels and fewer caption lines. */
export const COMPACT_BOARD_WIDTH = 520;

/** A curve whose data arrays are recomputed on every board update (a shaded band, a cobweb). */
export interface FillCurve {
    updateDataArray: () => void;
    dataX: number[];
    dataY: number[];
}

/** A number for a slider value or label: the current language's decimal separator and a true minus sign. */
export const localizedSliderValue = (value: number) => formatNumber(value, currentLanguage());

/** A sign mark closer than this many pixels to the y-axis moves off it (see `signMarkX`). */
const SIGN_AXIS_CLEARANCE_PX = 24;

export type CaptionCorner = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";

/** One line of the board caption. */
export interface CaptionLine {
    text: () => string;
    /** Text colour; defaults to the palette's label colour. */
    color?: string | (() => string);
    /** Font size relative to the caption's base size; the first (most important) line is usually 1.2. */
    scale?: number;
    visible?: () => boolean;
    /** The line is shown only while the board is at least this many pixels wide (its content is then in the inspector). */
    minBoardWidth?: number;
    /** The line is a formula: its one-letter variables are set in italics, as in the MathJax point labels. */
    math?: boolean;
}

/** Where a point's label sits relative to the point; chosen per point so that the label clears the curves through it. */
export type LabelPlacement = "above" | "below" | "left" | "right" | "above-left" | "above-right" | "below-left" | "below-right";

export const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The shared plain board text face (see `styles/BoardText.ts`); kept exported here for the graphs that import it. */
export {BOARD_TEXT_STYLE};

/**
 * Escaped HTML of a plain-text formula with its one-letter variables in italics; names such as sin, cos or dx stay upright
 * and Δ is an upright operator (Δy).
 */
export const mathTextHtml = (text: string) => escapeHtml(text).replace(/(?<!(?!Δ)\p{L})([A-Za-zα-ω])(?!\p{L})/gu, "<i>$1</i>");

/** A small plate for a label on the board (point values, kinds, the convergence interval); it never takes pointer events. */
export const LABEL_STYLE = `${BOARD_TEXT_STYLE}background-color:rgba(255,253,245,0.88);padding:2px 6px;border-radius:2px;line-height:1.25;white-space:nowrap;pointer-events:none;`;

/** The bold signs (+, −, 0) of a derivative row at the top of the board. */
export const SIGN_STYLE = `${BOARD_TEXT_STYLE}font-weight:700;pointer-events:none;`;

/** A soft board-coloured plate so that a curve crossing the caption does not hurt legibility; it never takes pointer events. */
const CAPTION_STYLE = `${BOARD_TEXT_STYLE}background-color:rgba(255,253,245,0.88);padding:3px 8px;border-radius:2px;line-height:1.3;white-space:nowrap;pointer-events:none;`;

/** The caption's base font size shrinks with the board width and never goes below this. */
const CAPTION_MIN_FONT = 11;
const CAPTION_FULL_WIDTH = 700;

/** Samples of the plotted function in the default view marks. */
const PLOTTED_MARK_SAMPLES = 64;

/** What a function graph declares of its common panel (see `BaseFunctionGraph.functionPanel`). */
export interface FunctionPanel {
    readonly rows: readonly DeclaredReadoutRow[];
    readonly notes?: readonly ReadoutNote[];
    readonly help?: Message;
    readonly status?: readonly StatusLine[];
    /** The plotted function, or all of them, so that the view director has marks to keep visible. */
    readonly plotted?: PlottedFunction | readonly PlottedFunction[];
    /** Points the view must keep visible besides the plotted functions. */
    readonly must?: readonly { readonly x: number; readonly y: number }[];
}

/** A function the default view marks sample; a value that is not finite (or a throw) leaves the sample out. */
export type PlottedFunction = (x: number) => number;

/** The text of a declared row value, as the inspector shows it. */
const declaredValueText = (value: MessageNumber | Message | FormattedValue): string => {
    if ("kind" in value && value.kind === "formatted") return value.text;
    if ("kind" in value && value.kind === "number") return formatNumber(value.value, currentLanguage(), value.maxDecimals);
    return renderMessage(value as Message);
};

export default abstract class BaseFunctionGraph<M extends object> extends BaseGraph<FunctionGraphState<M>, M> {
    private generatedObjects: any[] = [];
    private readonly modelCaches: (() => void)[] = [];
    /** True only between an import that carried a board view and the `initialize()` that must not override it. */
    private boardStateImported = false;
    private captionLines: CaptionLine[] = [];
    /** The one refusal a function graph shows in its inspector (a refused drag of an axis point; subclasses may refuse through it too). */
    protected readonly refusals = new RefusalChannel(() => this.requestRender());
    private lastLanguage: Language = currentLanguage();
    private viewMemo?: { key: readonly unknown[]; view: unknown };

    /** The live model, owned by the scene store. A read returns the stored object, so its identity changes only with a commit. */
    protected get model(): M {
        return this.state.model;
    }

    override getInitialState(): FunctionGraphState<M> {
        // Always the default model: a remount must not start from values a preset import committed.
        return {initialized: false, model: this.defaultModel()};
    }

    private unsubscribeLanguage?: () => void;

    /**
     * Board texts are functions evaluated on board update, so a language switch on an open graph must trigger one.
     * Subclass texts that read the language (`currentLanguage()` / `t()`) in their text functions therefore refresh.
     */
    override mount(container: HTMLElement): void {
        super.mount(container);
        this.unsubscribeLanguage?.();
        this.lastLanguage = currentLanguage();
        // The listener also fires on figure-export state changes; only an actual language change needs a board update.
        this.unsubscribeLanguage = onLanguageChange(() => {
            const language = currentLanguage();
            if (language === this.lastLanguage) return;
            this.lastLanguage = language;
            this.boardUpdate();
        });
    }

    override unmount(): void {
        this.unsubscribeLanguage?.();
        this.unsubscribeLanguage = undefined;
        // The board is disposed with the session: drop every reference to its objects so nothing can touch them afterwards.
        this.generatedObjects = [];
        this.captionLines = [];
        this.viewMemo = undefined;
        this.clearModelCaches();
        this.onSceneRemoved();
        super.unmount();
    }

    // ---- Subclass contract -------------------------------------------------------------------------------------

    protected abstract defaultModel(): M;

    /**
     * The Demonstration's Preset collection: its model parser returns a sanitized model, or rejects data that is not a
     * valid model (wrong shape, non-finite, out of domain) with a diagnosis.
     */
    abstract override presetCollection(): PresetCollection<M>;

    /** Creates the JSXGraph objects for the current model; register each one with `own()`. Called with no generated objects present. */
    protected abstract createScene(): void;

    /** Moves existing objects to the current model after it changed by something other than dragging them. */
    protected syncSceneToModel(): void {
    }

    protected abstract defaultBoundingBox(): BoundingBox;

    /** The view a persisted Preset without one starts from: the default box (or the current example's), as `initialize` sets it. */
    protected override showInitialView(): void {
        this.boardView.setIntent(this.exampleView()?.box ?? this.defaultBoundingBox(), {keepAspectRatio: this.equalAxisUnits});
    }

    /** Closures over the live display settings, for JSXGraph attributes that must follow them. */
    protected readonly displayStrokeWidth = (): number => this.displaySettings.strokeWidth;
    protected readonly displayFontSize = (): number => this.displaySettings.fontSize;

    /** A thinner stroke (a fraction of the display stroke width, at least 1) for edges, markers and guides. */
    protected displayThinWidth(factor: number): () => number {
        return () => Math.max(1, this.displaySettings.strokeWidth * factor);
    }

    /** Fit on a graph with unequal axis units (a sequence index against its value) restores the example's own view, not a canvas-aspect box. */
    protected override fitView(points: readonly [number, number][], width: number, height: number): BoundingBox | undefined {
        if (this.equalAxisUnits) return super.fitView(points, width, height);
        return [...(this.exampleView()?.box ?? this.defaultBoundingBox())];
    }

    /** Example or selection, parameters, and actions or playback, in that order. */
    protected abstract renderControls(): React.ReactNode;

    /** Results the reader asks to reveal (hidden until their reveal button is pressed). Shown before the readout; null by default. */
    protected renderReveals(): React.ReactNode {
        return null;
    }

    /**
     * The puck parameters whose reveal buttons `renderReveals` shows; while the board owns all of them, the whole reveal area
     * (heading included) is left out. Empty (default): some reveal is not a puck, so the area always shows.
     */
    protected revealPucks(): readonly string[] {
        return [];
    }

    protected abstract renderReadout(): React.ReactNode;

    // ---- Declaration shared by the function graphs (task 08 step 2) --------------------------------------------------

    /**
     * What a function graph declares of its common panel: the readout rows, notes, status and the plotted function, as data.
     * `undefined` (the default) declares nothing, so a graph that has not opted in stays undeclared and keeps its panel.
     * A graph that returns one gets `declaration()` from this class and renders its readout and status from the same data
     * (`renderDeclaredReadout`, `renderDeclaredStatus`), so panel and declaration cannot differ. A pure function of `this.state`.
     */
    protected functionPanel(): FunctionPanel | undefined {
        return undefined;
    }

    /**
     * The declared parts the base owns: the `values` readout group, notes, help, status and the default view marks (the plotted
     * function over the view). A subclass with its own `declaration()` may spread this into it; with no panel it is empty.
     */
    protected commonDeclaration(): Pick<GraphDeclaration, "readouts" | "notes" | "readoutHelp" | "status" | "marks"> {
        const panel = this.functionPanel();
        if (!panel) return {};
        return {
            readouts: [{id: "values", title: message("function_readouts"), rows: panel.rows}],
            ...(panel.notes ? {notes: panel.notes} : {}),
            ...(panel.help ? {readoutHelp: panel.help} : {}),
            ...(panel.status ? {status: panel.status} : {}),
            ...(panel.plotted || panel.must ? {marks: this.plottedMarks(this.model)} : {}),
        };
    }

    /**
     * The common declaration, for a graph that returns a {@link functionPanel}; `undefined` otherwise. A subclass that
     * overrides this keeps its own declaration and may spread `commonDeclaration()` into it.
     */
    protected override declaration(): GraphDeclaration | undefined {
        return this.functionPanel() ? this.commonDeclaration() : undefined;
    }

    /** The plotted function sampled over the view the graph starts from; memoized on the model (the director compares marks by identity). */
    private readonly plottedMarks = this.modelCache((): ViewMarks => {
        const panel = this.functionPanel();
        const plotted = panel?.plotted === undefined ? [] : typeof panel.plotted === "function" ? [panel.plotted] : panel.plotted;
        const must: ViewMark[] = (panel?.must ?? []).map(({x, y}) => ({kind: "point", x, y}));
        if (plotted.length === 0) return {must};
        const [left, top, right, bottom] = this.exampleView()?.box ?? this.defaultBoundingBox();
        const height = top - bottom;
        const nice: ViewMark[] = [];
        for (const fn of plotted) {
            const points: [number, number][] = [];
            for (let i = 0; i < PLOTTED_MARK_SAMPLES; i++) {
                const x = left + (right - left) * i / (PLOTTED_MARK_SAMPLES - 1);
                try {
                    const y = fn(x);
                    if (Number.isFinite(y) && y >= bottom - height && y <= top + height) points.push([x, y]);
                } catch {
                    // a sample the function refuses is left out
                }
            }
            if (points.length > 1) nice.push({kind: "polyline", points});
        }
        return {must, nice};
    });

    /** The inspector readout drawn from the declared rows, notes and help (hidden while the board cards show them). */
    protected renderDeclaredReadout(): React.ReactNode {
        const panel = this.functionPanel();
        if (!panel) return null;
        const rows = panel.rows.map(row => ({
            id: String(row.id),
            label: row.name ? renderMessage(row.name) : row.symbol ?? String(row.id),
            value: declaredValueText(row.value) + (row.unit ? ` ${renderMessage(row.unit)}` : ""),
        }));
        const notes = [...(panel.notes ?? []).map(note => renderMessage(note.text)), ...(panel.help ? [renderMessage(panel.help)] : [])];
        return <FunctionReadout title={t("function_readouts")} rows={rows} note={notes.length > 0 ? notes : undefined} declaredPanel/>;
    }

    /** The status group drawn from the declared status lines; nothing when there are none. */
    protected renderDeclaredStatus(muted = false): React.ReactNode {
        const lines = this.functionPanel()?.status ?? [];
        return lines.length === 0 ? null : <FunctionStatus lines={lines.map(line => ({id: line.id, text: renderMessage(line.text)}))} muted={muted}/>;
    }

    /** An optional key of colours and curves, shown between the readout and the controls. */
    protected renderLegend(): React.ReactNode {
        return null;
    }

    /**
     * The lesson parameters, optional elements and named choices this graph owns, each with the function that applies
     * it against `this.model`. A name missing here is unsupported: the registry does not handle it.
     */
    protected lessonFunctionActions(): FunctionLessonActions {
        return {};
    }

    // ---- Model -------------------------------------------------------------------------------------------------

    /**
     * The one model write: stores `next` as the live model. Pass `syncScene: false` when the objects already show the new
     * model (the user is dragging them).
     */
    protected commitModel(next: M, options: { syncScene?: boolean } = {}): void {
        const patch: Partial<FunctionGraphState<M>> = {model: next};
        // A late drag or input event after unmount only updates the model: there is no board or React tree to touch.
        if (!this.graphSession?.isAlive) {
            this.store.setState(patch);
            return;
        }
        this.setState(patch);
        if (options.syncScene !== false && this.generatedObjects.length > 0) this.syncSceneToModel();
        this.boardUpdate();
    }

    override exportPresetData(): M {
        return {...this.model};
    }

    /** Shows a model: the default model, a checkpoint's, or a stored one the Preset collection checked (`checkPersistedPreset`). */
    override importPresetData(data: M): void {
        this.refusals.clear();
        this.commitModel({...data});
    }

    /**
     * A graph with per-example board views returns the current example's key and view. A preset or file whose example differs
     * and which carries no view of its own then shows that example's view, like choosing the example does.
     */
    protected exampleView(): { key: string; box: BoundingBox } | undefined {
        return undefined;
    }

    override importPreset(preset: Preset): void {
        // The default model written after `super` is part of the same import: one learner source around all of it.
        if (!currentWrite()) { runAs("learner", () => this.importPreset(preset)); return; }
        this.checkPersistedPreset(preset); // a refusal precedes the flag below; `graphState` is replaced before `super` sees it
        const previousExample = this.exampleView()?.key;
        // Only a preset applied before the scene exists is followed by the `initialize()` that would reset the view; one
        // applied to a live scene sets its own view directly, and a stale flag would make a later initialize skip the default.
        this.boardStateImported = Boolean(preset.boardState) && this.generatedObjects.length === 0;
        // Stored `graphState` carries flat model fields. They are never authority, so they stop at this edge.
        super.importPreset(preset.graphState ? {...preset, graphState: {initialized: true}} : preset);
        // The model in `data` is authoritative; a preset without it shows the default model.
        if (preset.data === undefined || preset.data === null) this.importPresetData(this.defaultPreset());
        const example = this.exampleView();
        if (example && !preset.boardState && example.key !== previousExample && this.generatedObjects.length > 0) {
            this.boardView.setIntent(example.box, {keepAspectRatio: this.equalAxisUnits});
        }
    }

    /**
     * A cache of a value computed from the model alone (not from the view), recomputed when the model object changes, however many
     * board objects read it. The base clears every such cache with the scene, so no entry outlives the board it was drawn for.
     */
    protected modelCache<V>(compute: (model: M) => V): (model: M) => V {
        let entry: { model: M; value: V } | undefined;
        this.modelCaches.push(() => {
            entry = undefined;
        });
        return model => {
            if (entry?.model !== model) entry = {model, value: compute(model)};
            return entry.value;
        };
    }

    /**
     * The shaded part of a signed region (above or below the axis) as a curve whose data `data` supplies on every board update.
     * `data` is where a caller clamps or clips to the current view; this only sets the shared look.
     */
    protected signedFill(color: string, data: () => { x: number[]; y: number[] }, options: { dash?: number } = {}): FillCurve {
        const curve = this.own(this.board.create("curve", [[], []], {
            fillColor: color, fillOpacity: 0.42, strokeColor: color, strokeOpacity: 0.9, strokeWidth: this.displayThinWidth(0.35),
            ...(options.dash === undefined ? {} : {dash: options.dash}),
            highlight: false, fixed: true,
        })) as unknown as FillCurve;
        curve.updateDataArray = () => {
            const {x, y} = data();
            curve.dataX = x;
            curve.dataY = y;
        };
        return curve;
    }

    /**
     * The numbers a display is derived from, computed once per set of model values however many board objects and readouts read
     * them. The key is the model's field values (not the object), so a new object with equal values reuses the entry.
     */
    protected memoView<V>(model: M, compute: () => V): V {
        const key = Object.values(model);
        const memo = this.viewMemo;
        if (!memo || memo.key.length !== key.length || memo.key.some((value, index) => !Object.is(value, key[index]))) {
            this.viewMemo = {key, view: compute()};
        }
        return this.viewMemo!.view as V;
    }

    override defaultPreset(): M {
        return this.defaultModel();
    }

    // ---- Generated objects ---------------------------------------------------------------------------------------

    /** Registers a JSXGraph object created for the scene so that it is removed with the scene. */
    protected own<T>(object: T): T {
        this.generatedObjects.push(object);
        return object;
    }

    protected get generatedObjectCount(): number {
        return this.generatedObjects.length;
    }

    /** Removes every owned object, newest first so that children go before their parents. */
    protected removeGeneratedObjects(): void {
        const objects = [...new Set<any>(this.generatedObjects)]
            .filter(object => object?.board === this.board && this.board.objectsList.includes(object))
            .reverse();
        if (objects.length) this.board.removeObject(objects);
        this.generatedObjects = [];
        this.clearModelCaches();
        this.onSceneRemoved();
    }

    private clearModelCaches(): void {
        for (const clear of this.modelCaches) clear();
    }

    /** Lets a subclass drop its references to removed objects. */
    protected onSceneRemoved(): void {
    }

    protected generateScene(): void {
        this.removeGeneratedObjects();
        const before = new Set<unknown>(this.board.objectsList as unknown[]);
        this.createScene();
        // Objects the scene registered, plus the helper objects JSXGraph made as their parents (for example the hidden
        // points of a segment given by coordinates). Other objects created meanwhile (pooled axis labels) stay with the
        // board. Kept in board order so children are removed first.
        const registered = [...this.generatedObjects] as any[];
        const helpers = (this.board.objectsList as any[]).filter(object =>
            !before.has(object) && registered.some(owner => owner?.ancestors?.[object.id] !== undefined));
        const owned = new Set<any>([...registered, ...helpers]);
        this.generatedObjects = (this.board.objectsList as any[]).filter(object => owned.has(object));
    }

    protected override disposeFigureScene(): void {
        if (this.graphSession?.isAlive) this.removeGeneratedObjects();
        else {
            this.generatedObjects = [];
            this.clearModelCaches();
            this.onSceneRemoved();
        }
    }

    initialize(): void {
        this.generateScene();
        const keepImportedView = this.boardStateImported;
        this.boardStateImported = false;
        if (!keepImportedView) this.boardView.setIntent(this.defaultBoundingBox(), {keepAspectRatio: this.equalAxisUnits});
        this.board.fullUpdate();
    }

    // ---- Lessons -------------------------------------------------------------------------------------------------

    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        // A graph handles exactly the names, elements and choices its `lessonFunctionActions()` lists.
        registry.on("function-parameter", action => this.lessonFunctionActions().parameters?.[action.name]?.(action.value),
            {supports: action => this.lessonFunctionActions().parameters?.[action.name] !== undefined});
        registry.on("function-visibility", action => this.lessonFunctionActions().visibility?.[action.target]?.(action.visible),
            {supports: action => this.lessonFunctionActions().visibility?.[action.target] !== undefined});
        registry.on("function-choice", action => this.lessonFunctionActions().choices?.[action.name]?.(action.value),
            {supports: action => this.lessonFunctionActions().choices?.[action.name] !== undefined});
    }

    protected override lessonDefaultState(): FunctionGraphState<M> {
        return {...this.getInitialState(), initialized: true};
    }

    /** Files and checkpoints keep the flat shape: the host fields with the model's fields beside them. */
    protected override savedGraphState(): BaseGraphState {
        return {initialized: this.state.initialized, ...this.model};
    }

    /**
     * A scene replacement changes host state only. The model is whatever `commitModel` last stored: every replacement imports its
     * Preset data first, so a model in `next` (a stored scene state, an initial state) is never authority.
     */
    protected override replaceState(next: FunctionGraphState<M>): void {
        super.replaceState({initialized: next.initialized, model: this.model});
    }

    /** A function graph's default scene also returns to its default view. */
    protected override prepareLessonDefaultScene(): void {
        super.prepareLessonDefaultScene();
        this.boardView.setIntent(this.defaultBoundingBox(), {keepAspectRatio: this.equalAxisUnits});
        // Curves are sampled for the view on update; draw the default view before the host commits.
        this.boardUpdate();
    }

    // ---- Rendering ------------------------------------------------------------------------------------------------

    /**
     * Edit order: controls, then the reveal area (only when the graph has reveals), then the readout with its caveats,
     * then the legend. The reveal area sits right before the results it reveals.
     */
    protected override workspaceEdit(): React.ReactNode {
        const reveals = this.renderReveals();
        const pucks = this.revealPucks();
        const revealArea = reveals && <>
            <ReadoutHeading>{t("inspector_reveals")}</ReadoutHeading>
            {reveals}
        </>;
        return <div className="function-inspector">
            {this.renderControls()}
            {revealArea && (pucks.length > 0
                ? <PuckOwnedGroup className="inspector-reveals" params={pucks}>{revealArea}</PuckOwnedGroup>
                : <div className="inspector-reveals">{revealArea}</div>)}
            {this.renderReadout()}
            <RefusalNotice channel={this.refusals}/>
            {this.renderLegend()}
        </div>;
    }

    /** Runs an inspector change; swallows only a DomainError (the value is outside the model's domain) and reports whether it applied. */
    protected ignoreOutOfDomain(action: () => void): boolean {
        try {
            action();
            return true;
        } catch (error) {
            if (error instanceof DomainError) return false;
            throw error;
        }
    }

    /**
     * Where the sign mark of a piece [from, to] sits: its centre, unless that is within a few pixels of the y-axis (whose tick
     * labels it would cover), in which case the centre of the wider side of the piece.
     */
    protected signMarkX(from: number, to: number): number {
        const centre = (from + to) / 2;
        if (!(from < 0 && to > 0) || Math.abs(centre) * this.board.unitX >= SIGN_AXIS_CLEARANCE_PX) return centre;
        return to > -from ? to / 2 : from / 2;
    }

    // ---- Board caption -------------------------------------------------------------------------------------------------

    protected boardWidth(): number {
        return this.board?.canvasWidth || CAPTION_FULL_WIDTH;
    }

    private visibleCaptionLines(): CaptionLine[] {
        const width = this.boardWidth();
        return this.captionLines.filter(line => (line.visible?.() ?? true) && width >= (line.minBoardWidth ?? 0));
    }

    /** The visible lines of the board caption as plain text (what the board shows, one string per line). */
    captionPlainLines(): string[] {
        return this.visibleCaptionLines().map(line => line.text());
    }

    /** The text colours of the visible caption lines. */
    captionColors(): string[] {
        return this.visibleCaptionLines().map(line => typeof line.color === "function" ? line.color() : line.color ?? GraphPalette.label);
    }

    private captionHtml(): string {
        const colors = this.captionColors();
        return this.visibleCaptionLines().map((line, index) => {
            const color = colors[index];
            const html = line.math ? mathTextHtml(line.text()) : escapeHtml(line.text());
            return `<div style="color:${color};font-size:${line.scale ?? 1}em">${html}</div>`;
        }).join("");
    }

    /**
     * The one block of text a function graph writes on its board: stacked lines in one text object (so lines never overlap),
     * in a corner chosen by the graph to avoid its default curves, on a soft plate, with a font that shrinks on narrow boards.
     */
    protected caption(corner: CaptionCorner, lines: CaptionLine[], leftEdge?: () => number): void {
        const board = this.board;
        this.captionLines = lines;
        const [vertical, horizontal] = corner.split("-") as ["top" | "bottom", "left" | "center" | "right"];
        const x = () => {
            const [left, , right] = board.getBoundingBox();
            if (horizontal === "left" && leftEdge) return leftEdge();
            return horizontal === "left" ? left + 0.04 * (right - left) : horizontal === "right" ? right - 0.04 * (right - left) : (left + right) / 2;
        };
        const y = () => {
            const [, top, , bottom] = board.getBoundingBox();
            return vertical === "top" ? top - 0.04 * (top - bottom) : bottom + 0.04 * (top - bottom);
        };
        this.own(board.create("text", [x, y, () => this.captionHtml()], {
            anchorX: horizontal === "center" ? "middle" : horizontal, anchorY: vertical, fixed: true, highlight: false, parse: false,
            fontSize: () => Math.max(CAPTION_MIN_FONT, this.displaySettings.fontSize * Math.min(1, this.boardWidth() / CAPTION_FULL_WIDTH)),
            strokeColor: GraphPalette.label, cssStyle: CAPTION_STYLE, highlightCssStyle: CAPTION_STYLE,
        }));
    }

    // ---- Points ----------------------------------------------------------------------------------------------------------

    /**
     * The label attributes of a point, placed so that it clears the curves through the point (pass them as the point's `label`).
     * JSXGraph keeps a label visible when only its point is hidden, so a point that is sometimes hidden passes the same
     * `pointVisible` it gives the point and its label then follows the point as well as the point-label display setting.
     */
    protected pointLabel(placement: LabelPlacement | (() => LabelPlacement), distance = 1, pointVisible?: () => boolean): object {
        const resolve = () => typeof placement === "function" ? placement() : placement;
        const vertical = () => resolve().startsWith("above") ? 1 : resolve().startsWith("below") ? -1 : 0;
        const horizontal = () => resolve().endsWith("left") ? -1 : resolve().endsWith("right") ? 1 : 0;
        return {
            ...this.styles.point.default.label,
            ...(pointVisible === undefined ? {} : {visible: () => this.displaySettings.pointLabelsVisible && pointVisible()}),
            anchorX: () => horizontal() < 0 ? "right" : horizontal() > 0 ? "left" : "middle",
            anchorY: () => vertical() > 0 ? "bottom" : vertical() < 0 ? "top" : "middle",
            offset: () => [horizontal() * 6 * distance, vertical() * 0.5 * this.displaySettings.fontSize * distance],
        };
    }

    /**
     * A point on the x-axis dragged to a grid value of `step` inside [min, max]; `write` applies the value through the model's
     * setter and a value the model still refuses puts the point back at the model's position (`syncSceneToModel`).
     */
    protected axisPoint(config: {
        x: number; name: string; placement: LabelPlacement; color?: string; min: number | (() => number); max: number | (() => number); step: number; write: (x: number) => void;
        /** For a point that is sometimes hidden: the point and its label are shown only while this is true (JSXGraph keeps a label of a hidden point). */
        visible?: () => boolean;
    }): JXG.Point {
        return this.slidingPoint({
            x: config.x, position: () => 0, min: config.min, max: config.max, step: config.step,
            attributes: {
                ...this.styles.point.default, name: config.name, label: this.pointLabel(config.placement, 1.6, config.visible),
                ...(config.visible === undefined ? {} : {visible: config.visible}),
                ...(config.color === undefined ? {} : {fillColor: config.color, highlightFillColor: config.color}),
            },
            write: x => {
                try {
                    config.write(x);
                } catch (error) {
                    if (!(error instanceof DomainError)) throw error;
                    // Drag frames repeat the same refusal: not announced again.
                    this.refusals.refuse(error.reason ?? error.message);
                    this.syncSceneToModel();
                    return false;
                }
                this.refusals.clear();
                return true;
            },
        });
    }

    /**
     * A point that slides along a curve: dragging projects x onto the grid of `step` inside [min, max], writes it with
     * `write` and puts the point back on the curve at y = `position(x)` (the x-axis for a bound, the graph for a point on it).
     * `min` and `max` may be functions when the allowed range depends on other parts of the model (read on every drag event).
     * `write` returns false when the model rejected the value; the caller then puts the point back itself and this method does not move it.
     */
    protected slidingPoint(config: {
        x: number; position: (x: number) => number; min: number | (() => number); max: number | (() => number); step: number; attributes: object; write: (x: number) => void | boolean;
    }): JXG.Point {
        const point = this.own(this.board.create("point", [config.x, config.position(config.x)], config.attributes)) as JXG.Point;
        bindMovablePointCursor(point, this.board);
        const bound = (value: number | (() => number)) => typeof value === "function" ? value() : value;
        point.on("drag", () => {
            const x = Math.min(bound(config.max), Math.max(bound(config.min), Math.round(point.X() / config.step) * config.step + 0));
            if (!Number.isFinite(x)) return;
            const rounded = cleanNumber(x);
            if (config.write(rounded) === false) return;
            point.moveTo([rounded, config.position(rounded)]);
        });
        return point;
    }
}
