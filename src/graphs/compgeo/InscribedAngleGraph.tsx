import {bindMovablePointCursor} from "../base/bindMovablePointCursor";
import React from "react";
import {PointSetGraph, PointSetGraphState} from "./PointSetGraph";
import {finiteNumberField, PointSetExtension} from "./pointSetPersistence";
import {GraphSession} from "../base/GraphSession";
import {currentLanguage, message, type Message, onLanguageChange, t} from "../../localization";
import {PointSetModel} from "../../compgeo/pointSetModel";
import {GraphPalette} from "../styles/GraphPalette";
import {pointLabelMath} from "../styles/pointLabelMath";
import {PresetCollection} from "../base/presets/PresetCollection";
import {
    activeInscribedExampleId, analyseInscribedAngle, BoardXY, gliderTFromBoard, InscribedAnalysis, InscribedCircleAnalysis,
    InscribedExampleId, inscribedExample, isInscribedExampleId, normaliseDegrees, resolveGliderT,
} from "../../compgeo/inscribedAngleModel";
import {INSCRIBED_ANGLE_OVERLAY_IDS, INSCRIBED_ANGLE_VERTEX_COUNT, inscribedAngleCollection} from "./inscribedAnglePresetCollection";
import {INSCRIBED_T_KEY, InscribedAngleControls, InscribedAngleLiveStatus} from "./InscribedAnglePanel";
import {inscribedNotes, type InscribedNoteId, inscribedTexts} from "./inscribedAngleText";
import type {GraphDeclaration, LegendEntry, ParameterDeclaration, ViewMarks} from "../base/declare/graphDeclaration";
import type {ParameterBinding} from "../base/writes/parameterArbiter";
import {runAs} from "../base/writes/writeSource";
import {LessonActionRegistry} from "../base/lesson/LessonActionRegistry";

/**
 * Inscribed angle on a circle (spec triangle-geometry-lessons T2, task triangle-geometry/04): a `PointSetGraph` limited to
 * three points in points mode at grid step 1. A, B, C (grid points) define the circle; AB is the chord; the glider P moves
 * on the circle by its parameter `t` in degrees (`state.t`, saved in a Preset's graphState). Overlays: `radii` (OA, OB)
 * and `angles` (the sides CA, CB, PA, PB and the three angle marks). The numbers come from `analyseInscribedAngle`; this
 * file draws and words them. ADR 0030 section 2: the glider is the only inexact input.
 *
 * Ownership. The circle, centre O, chord AB and the glider P are scene objects of this graph (not overlays: P must survive
 * overlay rebuilds during its own drag). Their coordinates are functions of the memoised analysis, so a vertex edit moves
 * them with the board update; `ensureScene` rebuilds them when the circle appears, disappears or the board dropped them,
 * and moves P back onto the circle after every state change. The base owns the vertices and the overlays; the chip is
 * owned here like the chip of the notable-points graph. Degenerate or missing vertices: no circle, no P, a text message.
 *
 * The example id is part of the scene state and names the example only while the vertices still equal it.
 * No route, catalog entry or Demonstration registration yet (task 05).
 */
export type InscribedOverlayId = "radii" | "angles";

/**
 * The ids of the declaration (frames name them): the glider angle `t` is the one parameter (a range puck); the sentences of the
 * inspector are notes; the legend names the points, the circle, the chord, P and the two overlays; the overlay switches are actions.
 */
export type InscribedAngleIds = {
    param: typeof INSCRIBED_T_KEY; row: never; note: InscribedNoteId; legend: "points" | "circle" | "chord" | "glider" | InscribedOverlayId;
    section: never; action: "grid" | InscribedOverlayId;
};

export interface InscribedAngleState extends PointSetGraphState {
    exampleId: InscribedExampleId | undefined;
    /** Glider parameter in degrees as stored; the effective value is normalised and outside the exclusion gaps. */
    t: number;
}

function hasInscribedFields(state: PointSetGraphState): state is InscribedAngleState {
    return "exampleId" in state || "t" in state;
}

export const DEFAULT_INSCRIBED_MODEL: PointSetModel = {
    mode: "points", closed: false, gridStepExponent: 0, points: inscribedExample("default").points.map(p => ({...p})),
};

const TAU = 2 * Math.PI;

function normaliseRadians(angle: number): number {
    return normaliseDegrees(angle * 180 / Math.PI) * Math.PI / 180;
}

/**
 * The declared scene fields (`pointSetPersistence`): the example id, checked as the Preset collection checks it, fallback `"default"`
 * (the graph's initial value); it names the example only while the vertices still equal it (read-time `active...ExampleId`), so
 * `settle` has nothing to reconcile. Bare data imports keep it.
 * `t` is any finite number in degrees as stored (fallback the default example's); the glider resolves it at read time (`resolveGliderT`).
 */
const INSCRIBED_EXTENSION: PointSetExtension = Object.freeze({
    fields: [
        {name: "exampleId", fallback: "default", parse: (value: unknown) => isInscribedExampleId(value) ? value : undefined},
        finiteNumberField("t", inscribedExample("default").t),
    ],
});

/** The drawn label of a named point is typeset; the element keeps its plain name. */
function mathLabelled(point: JXG.Point, name: string): JXG.Point {
    point.label?.setText(pointLabelMath(name));
    return point;
}

export class InscribedAngleGraph extends PointSetGraph<InscribedOverlayId> {
    private unsubscribeLanguage?: () => void;
    private chip?: JXG.GeometryElement;
    private sceneObjects: JXG.GeometryElement[] = [];
    private glider?: JXG.Point;
    private sceneKind: "circle" | "none" | undefined;
    private inGliderSnap = false;
    private memo?: {points: unknown; t: unknown; value: InscribedAnalysis};

    constructor() {
        super({pointLimit: INSCRIBED_ANGLE_VERTEX_COUNT});
    }

    // ---- Reads ---------------------------------------------------------------------------------------------------

    get exampleId(): InscribedExampleId | undefined {
        const state = this.state;
        return activeInscribedExampleId(hasInscribedFields(state) ? state.exampleId : undefined, state.model.points);
    }

    /** The stored parameter in degrees (the default example's when a saved scene has none). */
    private get storedT(): number {
        const state = this.state;
        const stored = hasInscribedFields(state) ? state.t : undefined;
        return typeof stored === "number" && Number.isFinite(stored) ? stored : inscribedExample("default").t;
    }

    /** The glider parameter in effect: normalised to [0, 360) and outside the exclusion gaps. */
    get t(): number {
        return resolveGliderT(this.model.points, this.storedT);
    }

    /** The analysis of the current vertices and glider; the same object until the points or `t` change. */
    analysis(): InscribedAnalysis {
        const points = this.model.points;
        const t = this.storedT;
        if (this.memo?.points !== points || this.memo.t !== t) this.memo = {points, t, value: analyseInscribedAngle(points, t)};
        return this.memo.value;
    }

    private circleView(): InscribedCircleAnalysis | undefined {
        const analysis = this.analysis();
        return analysis.kind === "circle" && analysis.board ? analysis : undefined;
    }

    // ---- Edits ---------------------------------------------------------------------------------------------------

    protected patch(update: Partial<InscribedAngleState>): void {
        this.setState(update);
    }

    /** Sets the glider parameter, moved out of the exclusion gaps in the direction of motion (none: the nearer edge). */
    setT(value: number, direction?: number): void {
        if (!Number.isFinite(value)) return;
        this.patch({t: resolveGliderT(this.model.points, value, direction)});
    }

    /** Loads a named example in two synchronous writes, the vertices (`loadModel`) and then the id and glider parameter. */
    loadExample(id: InscribedExampleId): void {
        const example = inscribedExample(id);
        this.loadModel({...DEFAULT_INSCRIBED_MODEL, points: example.points.map(p => ({...p}))});
        this.patch({exampleId: id, t: resolveGliderT(example.points, example.t)});
    }

    /** Lesson scenes set the glider with the `parameter` action named `t` (degrees); the value is resolved out of the exclusion gaps like a typed one. */
    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        registry.onDiscriminated("parameter", "t", action => {
            if (!Number.isFinite(action.value)) throw new Error("The glider parameter t must be a finite number of degrees.");
            this.setT(action.value);
        });
    }

    // ---- Lifecycle -----------------------------------------------------------------------------------------------

    protected override createMainView(session: GraphSession, container: HTMLElement): void {
        super.createMainView(session, container);
        this.chip = undefined;
        this.resetScene();
        this.ensureChip();
        this.ensureScene();
        // The board text is a function of the current language; a switch only has to redraw it.
        this.unsubscribeLanguage?.();
        this.unsubscribeLanguage = onLanguageChange(() => {
            if (this.hasBoard) this.board.fullUpdate();
        });
    }

    override unmount(): void {
        this.unsubscribeLanguage?.();
        this.unsubscribeLanguage = undefined;
        this.resetScene();
        this.chip = undefined;
        super.unmount();
    }

    /** Forgets the scene objects (the board removes them itself on dispose or replacement). */
    private resetScene(): void {
        this.sceneObjects = [];
        this.glider = undefined;
        this.sceneKind = undefined;
    }

    protected override disposeFigureScene(): void {
        super.disposeFigureScene();
        if (this.hasBoard) {
            this.removeSceneObjects();
            if (this.chip && (this.board.objectsList as unknown[]).includes(this.chip)) this.board.removeObject(this.chip);
        }
        this.chip = undefined;
        this.resetScene();
    }

    override getInitialState(): InscribedAngleState {
        return {
            ...super.getInitialState(), exampleId: "default", t: inscribedExample("default").t,
            overlays: {radii: false, angles: true},
        };
    }

    /** The declared example id (and glider parameter): import, figure return and lesson default read them. */
    protected override persistenceExtension(): PointSetExtension {
        return INSCRIBED_EXTENSION;
    }

    override defaultPreset(): PointSetModel {
        return {...DEFAULT_INSCRIBED_MODEL, points: DEFAULT_INSCRIBED_MODEL.points.map(p => ({...p}))};
    }

    /**
     * The default triangle (0,0), (7,0), (2,5) and its whole circumcircle (centre (7/2,3/2), R about 3.81) with a margin; the app
     * default box would put the vertex C on the frame.
     */
    protected override initialView(): [number, number, number, number] {
        return [-1, 6, 8, -3];
    }

    override presetCollection(): PresetCollection<PointSetModel> {
        return inscribedAngleCollection;
    }

    // ---- Scene objects -------------------------------------------------------------------------------------------

    protected override onStateChange(previous: Readonly<PointSetGraphState>): void {
        // First, so the objects of a vanished circle are gone before the base updates the board.
        this.ensureScene();
        super.onStateChange(previous);
        this.ensureChip();
        this.ensureScene();
    }

    protected override syncReplacedScene(): void {
        // A replaced scene drops the references, so remove this graph's board objects first (a Preset load would duplicate them).
        if (this.hasBoard) this.removeSceneObjects();
        this.resetScene();
        super.syncReplacedScene();
        this.ensureChip();
        this.ensureScene();
    }

    /** A finite board number; a stale function evaluated while the circle is going away reads 0, never NaN. */
    private read(pick: (circle: InscribedCircleAnalysis) => number): number {
        const circle = this.circleView();
        const value = circle ? pick(circle) : 0;
        return Number.isFinite(value) ? value : 0;
    }

    /** Removes the scene objects still on the board, newest first. */
    private removeSceneObjects(): void {
        const list = this.board.objectsList as unknown[];
        const present = this.sceneObjects.filter(object => list.includes(object)).reverse();
        if (present.length) this.board.removeObject(present);
    }

    private ensureScene(): void {
        if (!this.graphSession?.isAlive || !this.hasBoard) return;
        const circle = this.circleView();
        const kind = circle ? "circle" : "none";
        const list = this.board.objectsList as unknown[];
        if (kind !== this.sceneKind || !this.sceneObjects.every(object => list.includes(object))) {
            this.removeSceneObjects();
            this.resetScene();
            this.sceneKind = kind;
            if (circle) this.createScene(circle);
        }
        if (this.glider && circle?.board) {
            const place = circle.glider?.board ?? circle.board.centre;
            this.glider.setAttribute({visible: circle.glider !== undefined});
            if (this.glider.X() !== place.x || this.glider.Y() !== place.y) {
                this.inGliderSnap = true;
                try { this.glider.moveTo([place.x, place.y], 0); } finally { this.inGliderSnap = false; }
            }
        }
    }

    private createScene(circle: InscribedCircleAnalysis): void {
        const board = this.board;
        // JSXGraph adds hidden helper points for circles and segments built from coordinate functions; the graph owns them too.
        const before = new Set<unknown>(board.objectsList as unknown[]);
        const vertex = (i: 0 | 1 | 2): [() => number, () => number] => [() => this.read(c => c.vertices[i].x), () => this.read(c => c.vertices[i].y)];
        const centre: [() => number, () => number] = [() => this.read(c => c.board?.centre.x ?? 0), () => this.read(c => c.board?.centre.y ?? 0)];
        this.sceneObjects.push(
            board.create("circle", [centre, () => this.read(c => c.board?.radius ?? 0)], {
                strokeColor: GraphPalette.comparisonCurve, strokeWidth: 2, fillOpacity: 0, highlight: false, fixed: true, layer: 4,
                withLabel: false, name: "inscribed-circle",
            }) as JXG.GeometryElement,
            board.create("segment", [vertex(0), vertex(1)], {
                strokeColor: GraphPalette.primaryCurve, strokeWidth: 2.5, highlight: false, fixed: true, layer: 5, withLabel: false,
                name: "inscribed-chord",
            }) as JXG.GeometryElement,
            mathLabelled(board.create("point", centre, {
                name: "O", withLabel: true, size: 4, face: "cross", fillColor: GraphPalette.comparisonCurve, strokeColor: GraphPalette.comparisonCurve,
                highlight: false, fixed: true, showInfobox: false, layer: 6, label: {...(this.styles.point.namedLabel as object), offset: [8, 8], strokeColor: GraphPalette.label},
            }) as JXG.Point, "O"),
        );
        const start = circle.glider?.board ?? circle.board?.centre ?? {x: 0, y: 0};
        const glider = board.create("point", [start.x, start.y], {
            name: "P", withLabel: true, size: 6, face: "o", fillColor: GraphPalette.additionalCurves[0], strokeColor: GraphPalette.pointOutline,
            strokeWidth: 2, highlightFillColor: GraphPalette.selectedControlPoint, showInfobox: false, layer: 8,
            label: {...(this.styles.point.namedLabel as object), offset: [8, 8], strokeColor: GraphPalette.label},
        }) as JXG.Point;
        glider.label?.setText(pointLabelMath("P"));
        bindMovablePointCursor(glider, this.board);
        glider.on("drag", () => this.dragGlider(glider));
        this.glider = glider;
        const created = (board.objectsList as JXG.GeometryElement[]).filter(object => !before.has(object));
        this.sceneObjects = created;
    }

    /** Dragging P: the parameter comes from atan2 about O, the exclusion applies, and P is put back on the circle. */
    private dragGlider(point: JXG.Point): void {
        if (this.inGliderSnap || this.graphInteractionLocked) return;
        const next = gliderTFromBoard(this.model.points, point.X(), point.Y(), this.t);
        if (next === undefined) return;
        runAs("learner", () => this.patch({t: next}));
        this.ensureScene();
    }

    // ---- Chip ----------------------------------------------------------------------------------------------------

    private ensureChip(): void {
        if (!this.hasBoard) return;
        if (this.chip && (this.board.objectsList as unknown[]).includes(this.chip)) return;
        this.chip = this.board.create("text", [
            () => this.board.getBoundingBox()[0] + 0.02 * (this.board.getBoundingBox()[2] - this.board.getBoundingBox()[0]),
            () => this.board.getBoundingBox()[1] - 0.04 * (this.board.getBoundingBox()[1] - this.board.getBoundingBox()[3]),
            () => inscribedTexts(this.analysis(), t, currentLanguage()).chip,
        ], {
            anchorX: "left", anchorY: "top", fontSize: 14, strokeColor: GraphPalette.label, highlight: false, fixed: true,
            layer: 8, display: "html", name: "inscribed-chip", cssStyle: "pointer-events:none;",
        }) as JXG.GeometryElement;
    }

    // ---- Overlays ------------------------------------------------------------------------------------------------

    protected override overlayIds() {
        // One list with the Preset collection, so its overlay check cannot drift from the switches.
        return INSCRIBED_ANGLE_OVERLAY_IDS;
    }

    protected override overlayLabel(id: "grid" | InscribedOverlayId): string {
        switch (id) {
            case "radii": return t("inscribed_overlay_radii");
            case "angles": return t("inscribed_overlay_angles");
            default: return super.overlayLabel(id);
        }
    }

    /** The glider moves without a model change, so the overlays that depend on P redraw when the analysis object changes. */
    protected override overlayInputs(): unknown {
        return this.analysis();
    }

    protected override drawOverlay(id: "grid" | InscribedOverlayId, model: PointSetModel): JXG.GeometryElement[] {
        if (id === "grid") return super.drawOverlay(id, model);
        const circle = this.circleView();
        if (!circle?.board) return [];
        return id === "radii" ? this.drawRadii(circle, circle.board.centre) : this.drawAngles(circle, circle.board);
    }

    private segment(name: string, from: BoardXY, to: BoardXY, colour: string, dash: number): JXG.GeometryElement {
        return this.board.create("segment", [[from.x, from.y], [to.x, to.y]], {
            strokeColor: colour, strokeWidth: 1.5, dash, highlight: false, fixed: true, layer: 3, withLabel: false, name,
        }) as JXG.GeometryElement;
    }

    private drawRadii(circle: InscribedCircleAnalysis, o: BoardXY): JXG.GeometryElement[] {
        return [
            this.segment("inscribed-radius-OA", o, circle.vertices[0], GraphPalette.comparisonCurve, 3),
            this.segment("inscribed-radius-OB", o, circle.vertices[1], GraphPalette.comparisonCurve, 3),
        ];
    }

    /** The angle mark at `vertex` between the rays to `from` and `to` (the unsigned angle of at most 180 degrees). */
    private markAt(name: string, vertex: BoardXY, from: BoardXY, to: BoardXY, colour: string, dash: number): JXG.GeometryElement[] {
        const r = 0.2 * Math.min(Math.hypot(from.x - vertex.x, from.y - vertex.y), Math.hypot(to.x - vertex.x, to.y - vertex.y));
        const start = Math.atan2(from.y - vertex.y, from.x - vertex.x);
        const delta = normaliseRadians(Math.atan2(to.y - vertex.y, to.x - vertex.x) - start + Math.PI) - Math.PI;
        return this.arc(name, vertex, r, Math.min(start, start + delta), Math.max(start, start + delta), colour, dash);
    }

    private arc(name: string, centre: BoardXY, radius: number, from: number, to: number, colour: string, dash: number): JXG.GeometryElement[] {
        if (!(radius > 0) || !Number.isFinite(from) || !Number.isFinite(to) || to <= from) return [];
        return [this.board.create("curve", [(u: number) => centre.x + radius * Math.cos(u), (u: number) => centre.y + radius * Math.sin(u), from, to], {
            strokeColor: colour, strokeWidth: 3, dash, highlight: false, fixed: true, layer: 3, name,
        }) as JXG.GeometryElement];
    }

    private drawAngles(circle: InscribedCircleAnalysis, board: {readonly centre: BoardXY; readonly radius: number}): JXG.GeometryElement[] {
        const [a, b, c] = circle.vertices;
        const o = board.centre;
        const objects: JXG.GeometryElement[] = [
            this.segment("inscribed-side-CA", c, a, GraphPalette.additionalCurves[1], 0),
            this.segment("inscribed-side-CB", c, b, GraphPalette.additionalCurves[1], 0),
            ...this.markAt("inscribed-mark-C", c, a, b, GraphPalette.additionalCurves[1], 0),
        ];
        const glider = circle.glider;
        if (glider) {
            objects.push(
                this.segment("inscribed-side-PA", glider.board, a, GraphPalette.additionalCurves[0], 2),
                this.segment("inscribed-side-PB", glider.board, b, GraphPalette.additionalCurves[0], 2),
                ...this.markAt("inscribed-mark-P", glider.board, a, b, GraphPalette.additionalCurves[0], 2),
            );
        }
        // The central angle subtends the arc AB that does not contain C: sweep from A towards B, or from B towards A, away from C.
        const polar = (p: BoardXY) => Math.atan2(p.y - o.y, p.x - o.x);
        const toB = normaliseRadians(polar(b) - polar(a));
        const toC = normaliseRadians(polar(c) - polar(a));
        const [from, sweep] = toC < toB ? [polar(b), TAU - toB] : [polar(a), toB];
        objects.push(...this.arc("inscribed-mark-O", o, 0.3 * board.radius, from, from + sweep, GraphPalette.comparisonCurve, 3));
        return objects;
    }

    // ---- Declaration (task 08) -----------------------------------------------------------------------------------

    protected override declaresPointSetWorkspace() { return true; }

    protected override overlayMessage(id: "grid" | InscribedOverlayId): Message {
        switch (id) {
            case "radii": return message("inscribed_overlay_radii");
            case "angles": return message("inscribed_overlay_angles");
            default: return super.overlayMessage(id);
        }
    }

    /** The overlays draw several objects, so the legend colour is the swatch's. Switches stay in Orodja: each step sets them in its scene. */
    protected override overlaySwatch(id: "grid" | InscribedOverlayId) {
        switch (id) {
            case "radii": return {kind: "dashed" as const, color: GraphPalette.comparisonCurve};
            case "angles": return {kind: "line" as const, color: GraphPalette.additionalCurves[1]};
            default: return undefined;
        }
    }

    protected override pointSetNotes() { return inscribedNotes(this.analysis(), currentLanguage()); }

    /** The glider angle, through the setter the panel's slider calls (it moves the angle out of the exclusion gaps). */
    protected override parameterBindings(): Readonly<Record<string, ParameterBinding>> {
        return {[INSCRIBED_T_KEY]: {read: () => this.t, apply: (value: number) => this.setT(value, Math.abs(value - this.t) <= 10 ? value - this.t : undefined)}};
    }

    private marksCache: {base: ViewMarks; circle: string; marks: ViewMarks} | undefined;

    /** The vertices and the whole circle: P travels all of it, so the view keeps its bounding box in view. */
    private inscribedMarks(): ViewMarks {
        const base = this.pointSetViewMarks();
        const circle = this.circleView()?.board;
        if (!circle) return base;
        const key = `${circle.centre.x},${circle.centre.y},${circle.radius}`;
        if (this.marksCache?.base === base && this.marksCache.circle === key) return this.marksCache.marks;
        const {centre, radius} = circle;
        const marks: ViewMarks = {must: [...base.must, {kind: "box", left: centre.x - radius, top: centre.y + radius, right: centre.x + radius, bottom: centre.y - radius}]};
        this.marksCache = {base, circle: key, marks};
        return marks;
    }

    protected override declaration(): GraphDeclaration | undefined {
        const common = super.declaration();
        if (!common) return undefined;
        const circle = this.circleView();
        const [points, ...overlays] = common.legend ?? [];
        const legend: LegendEntry[] = [
            ...(points ? [points] : []),
            ...(circle ? [
                {id: "circle" as const, label: message("inscribed_decl_legend_circle"), kind: "line" as const, object: "circle"},
                {id: "chord" as const, label: message("inscribed_decl_legend_chord"), kind: "line" as const, object: "chord"},
                ...(circle.glider ? [{id: "glider" as const, label: message("inscribed_decl_legend_glider"), kind: "point" as const, object: "glider"}] : []),
            ] : []),
            ...overlays,
        ];
        const parameters: ParameterDeclaration[] = circle?.glider ? [{
            key: INSCRIBED_T_KEY, kind: "range", label: message("inscribed_decl_glider_name"), symbol: "t", placement: "board",
            min: 0, max: 360, step: 1, bigStep: 10, maxDecimals: 2, entryDecimals: 2, cyclic: true, unit: message("curvature_unit_degrees"),
        }] : [];
        return {...common, legend, parameters, marks: this.inscribedMarks()};
    }

    override drawnObject(id: string): {color: string; visible: boolean} | undefined {
        const names: Readonly<Record<string, string>> = {circle: "inscribed-circle", chord: "inscribed-chord", glider: "P"};
        if (!(id in names)) return super.drawnObject(id);
        const fallback = {color: id === "glider" ? GraphPalette.additionalCurves[0] : id === "circle" ? GraphPalette.comparisonCurve : GraphPalette.primaryCurve, visible: false};
        if (!this.hasBoard) return fallback;
        const found = (this.sceneObjects as (JXG.GeometryElement & {evalVisProp(name: string): unknown})[]).find(element => element.name === names[id]);
        if (!found) return fallback;
        return {color: String(found.evalVisProp(id === "glider" ? "fillcolor" : "strokecolor")), visible: Boolean(found.evalVisProp("visible"))};
    }

    // ---- Inspector -----------------------------------------------------------------------------------------------

    protected override showsModeToggle(): boolean {
        return false;
    }

    protected override workspaceEdit(): React.ReactNode {
        return <>
            <InscribedAngleControls analysis={this.analysis()} exampleId={this.exampleId}
                                    onExample={id => this.loadExample(id)} onT={(value, direction) => this.setT(value, direction)}/>
            <InscribedAngleLiveStatus analysis={this.analysis()}/>
            {super.workspaceEdit()}
        </>;
    }
}
