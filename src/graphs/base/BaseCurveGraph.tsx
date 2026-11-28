import {bindMovablePointCursor} from "./bindMovablePointCursor";
import {message, t} from "../../localization";
import React from 'react';



import {PointControlledCurve} from "../../bezeg/api/curve/point-controlled-curve";
import {OnOffSwitch} from "../../inputs/OnOffSwitch";
import {InspectorDisclosure} from "../../inputs/InspectorDisclosure";
import {Commands} from "./Commands";
import BaseGraph, {BaseGraphState, TransientState} from "./BaseGraph";
import {Preset} from "./presets/Presets";
import {
    AbstractJXGPointControlledCurve,
    PointControlledCurveAttributes,
    refreshAfterControlPointDrag
} from "../curves/object/AbstractJXGPointControlledCurve";
import {JXGRationalBezierCurve} from "../curves/object/JXGRationalBezierCurve";
import {ClassMapper} from "../curves/object/ClassMapper";
import {CurveCollectionPresetData} from "../curves/curvePresetCollections";
import {AbstractJXGBezierCurve} from "../curves/object/AbstractJXGBezierCurve";
import {JXGPointWrapper} from "../curves/object/JXGPointWrapper";
import {CurveWorkspaceOperations} from "./CurveWorkspaceControls";
import {JXGBezierCurve} from "../curves/object/JXGBezierCurve";
import {CURVE_POINTS_MIN, CurvePointControls} from "./CurvePointControls";
import {UnavailableButton} from "../../inputs/UnavailableButton";
import {RefusalChannel, RefusalNotice} from "../../inputs/RefusalChannel";
import {Point} from "../../bezeg/api/point/point";
import {placeNewPoint, refitWhenOutside} from "./points";
import {CurveDisplayControls, displayToggles, type DisplayToggle} from "./controls/CurveDisplayControls";
import type {ActionDeclaration, GraphDeclaration, LegendEntry, ViewMark, ViewMarks} from "./declare/graphDeclaration";
import {runAs} from "./writes/writeSource";
import {selectedCurveControls} from "./controls/SelectedCurveControls";
import {CurveEditingFeature, EditableCurve, SelectedCurveOption} from "./CurveEditingFeature";
import {LessonActionRegistry} from "./lesson/LessonActionRegistry";
import type {LessonCurveFixture} from "../../learning/model";
import {curveVisibilityActions} from "./lesson/curveLessonActions";

export {SelectedCurveOption};

interface BaseGraphStates extends BaseGraphState {
    selectedCurveOption: SelectedCurveOption;
    curveSelected: boolean;
}

/** A rational curve's entry in the captured transient state, read back without trusting its shape. */
interface SavedRationalCurve {
    standardForm?: boolean;
    effectiveWeights?: number[];
}

function savedRationalCurve(value: unknown): SavedRationalCurve | undefined {
    if (typeof value !== 'object' || value === null) return undefined;
    const {standardForm, effectiveWeights} = value as Record<string, unknown>;
    return {
        standardForm: typeof standardForm === 'boolean' ? standardForm : undefined,
        effectiveWeights: Array.isArray(effectiveWeights) && effectiveWeights.every((weight): weight is number => typeof weight === 'number')
            ? effectiveWeights : undefined,
    };
}

/** Numeric members only: a numeric enum's object also maps its member names, which are not editing modes. */
function isSelectedCurveOption(value: unknown): value is SelectedCurveOption {
    return typeof value === 'number' && SelectedCurveOption[value] !== undefined;
}

/** The parameter range a curve's `eval` accepts: a B-spline's raw knot domain, else [0, 1] (a Bezier spline's knots are normalized to it). */
function curveDomain(curve: object): readonly [number, number] {
    if ("getDomain" in curve && typeof curve.getDomain === "function") {
        const [start, end] = curve.getDomain() as [number, number];
        if (Number.isFinite(start) && Number.isFinite(end)) return [start, end];
    }
    return [0, 1];
}

/**
 * What changes a curve's samples without moving its points: weights (rational), knots and degree (B-spline), the
 * computed points (Bezier splines: they follow alpha and the editable parameters). Part of the view-marks memo key.
 */
function curveShapeKey(curve: object): string {
    const read = (name: string): string => {
        const method = (curve as Record<string, unknown>)[name];
        return typeof method === "function" ? String(method.call(curve) ?? "") : "";
    };
    const computed = "getNonFreePoints" in curve && typeof curve.getNonFreePoints === "function"
        ? (curve.getNonFreePoints() as {X(): number; Y(): number}[]).map(point => `${point.X()},${point.Y()}`).join(";") : "";
    return [...["getWeights", "getKnots", "getDegree", "getAlpha", "getDomain"].map(read), computed].join("/");
}

/**
 * The ids the common curve declaration owns: legend entries and switch actions of each curve (numbered by position). A graph that
 * spreads `commonCurveDeclaration()` adds its own ids to these (`Omit<BaseCurveIds, "action"> & {action: BaseCurveIds["action"] | ...}`)
 * and types its `declaration()` by the result, so an id the Ids do not name fails the type check.
 */
export type BaseCurveIds = {
    param: never; row: never; note: never; section: never;
    legend: `curve-${number}` | `control-points-${number}`;
    action: "point-labels" | `${DisplayToggle}-${number}`;
};

export type {CurveCollectionPresetData} from "../curves/curvePresetCollections";

JXG.extend(JXG.Point.prototype, {});

const CURVE_ITEM_KEYS = {"control-polygon": "curve_item_polygon", "convex-hull": "curve_item_hull", "control-points": "curve_item_points", "weights": "curve_item_weights"} as const;
const SINGLE_CURVE_KEYS = {"control-polygon": "control_polygon", "convex-hull": "convex_hull", "control-points": "control_points", "weights": "weights"} as const;

/**
 * Abstract class for creating graphs.
 */
abstract class BaseCurveGraph<S extends BaseGraphStates> extends BaseGraph<S, CurveCollectionPresetData> {
    protected inputsDisabled: boolean = false;
    protected jxgCurves: AbstractJXGPointControlledCurve<PointControlledCurve, PointControlledCurveAttributes>[] = [];
    protected graphJXGPoints: JXG.Point[] = [];
    /** The reason a point edit was refused (a board Delete click on the last point), shown in the Edit panel until the next accepted edit. */
    private refusalChannel?: RefusalChannel;
    // Created on first use: the base constructor restores the scene (`restoreTransientState`) before this class's field initialisers run.
    protected get pointRefusals(): RefusalChannel { return this.refusalChannel ??= new RefusalChannel(() => this.requestRender()); }
    /** How many of the `workspaceRevision` bumps were ordinary edits (`refreshWorkspace`), not scene replacements. */
    private editRevisions = 0;
    /** Bumped only by a scene replacement (Reset, Preset, lesson restore, figure disposal, import); the point list remounts on it, never on an edit. */
    private get replacementRevision(): number { return this.workspaceRevision - this.editRevisions; }
    protected refreshWorkspace() {
        if (!this.graphSession?.isAlive) return;
        this.workspaceRevision++;
        this.editRevisions++;
        this.requestRender();
    }

    /**
     * Pointer handling, selection and the editing mode live in the composed editing feature; the graph supplies the
     * scene it edits.
     */
    protected readonly editing = new CurveEditingFeature({
        board: () => this.board,
        curves: () => this.jxgCurves,
        allPoints: () => this.getAllJxgPoints(),
        editingMode: () => this.state.selectedCurveOption,
        inputsDisabled: () => this.inputsDisabled,
        interactionLocked: () => this.graphInteractionLocked,
        setEditingState: patch => this.setCurveState(patch),
        deselectSelectedCurve: () => this.deselectSelectedCurve(),
        selectCurve: curve => this.selectCurve(curve),
        unsuspendBoardUpdate: () => this.unsuspendBoardUpdate(),
        refreshWorkspace: () => this.refreshWorkspace(),
        refuseLastPointRemoval: () => this.pointRefusals.refuse(message('count_at_minimum', {value0: '1'}), true),
        acceptPointEdit: () => this.pointRefusals.clear(),
    });

    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        registry.use(curveVisibilityActions({
            curve: () => this.getFirstJxgCurve(),
            curveClass: () => {
                // A live curve is authoritative; before the board exists the default scene says which adapter the graph uses.
                const live: unknown = this.getFirstJxgCurve();
                if (live) return (live as { constructor: new (...args: any[]) => unknown }).constructor;
                const className = this.defaultPreset()[0]?.[0];
                return className === undefined ? undefined : ClassMapper.getClass(className);
            },
            boardUpdate: () => this.boardUpdate(),
        }));
    }

    /**
     * The default scene's single curve with the fixture's inputs: same curve type and display state, fixture geometry.
     * G1 junction ratios are reset unless given, since the default's ratios fit only its own point count.
     */
    protected override lessonFixtureData(curve: LessonCurveFixture): CurveCollectionPresetData | undefined {
        const defaults = this.defaultPreset();
        if (defaults.length !== 1) return undefined;
        const [type, dto] = defaults[0];
        const {b: _ratios, ...state} = dto.state ?? {};
        const ratios = curve.splineRatios ? {b: [...curve.splineRatios]} : {};
        return [[type, {
            ...dto,
            points: curve.points.map(point => [...point]),
            ...(curve.weights ? {weights: [...curve.weights]} : {}),
            ...(curve.hodographs ? {hodographs: curve.hodographs.map(point => [...point])} : {}),
            ...(curve.degree !== undefined ? {degree: curve.degree} : {}),
            ...(curve.continuity !== undefined ? {continuity: curve.continuity} : {}),
            ...(dto.state || curve.splineRatios ? {state: {...state, ...ratios}} : {}),
        }]];
    }

    private registerSubdivisionResultConsumer<T extends AbstractJXGBezierCurve<any, any>>(curve: T) {
        curve.setSubdivisionResultConsumer((newCurve: T) => {
            this.applyCurveVisualRole(newCurve, this.jxgCurves.length);
            this.jxgCurves.push(newCurve);
            this.registerSubdivisionResultConsumer(newCurve);
            this.refreshWorkspace();
        });
    }

    /** Apply a stable visual role based on scene order without changing the curve or its model data. */
    protected applyCurveVisualRole(curve: AbstractJXGPointControlledCurve<PointControlledCurve, PointControlledCurveAttributes>, index: number): void {
        curve.getJxgCurve().setAttribute(this.styles.curve.series(index));
    }

    /** Sets curve-selection keys; see `setBaseState`. */
    protected setCurveState(patch: Partial<BaseGraphStates>, callback?: () => void): void {
        this.setState(patch as Partial<S>, callback);
    }

    protected workspacePointEditing() { return true; }
    protected workspaceUsesStructuredEditing() { return false; }
    /** Opt-in for boards without the structured list: an edit-only typed list (coordinates, no add or remove) for the selected curve, else the first. */
    protected workspaceTypedPoints() { return false; }
    /** The points that list shows: the curve's draggable points. Boards with derived points (splines) override it. */
    protected typedPointsOf(curve: EditableCurve): readonly Point[] { return curve.getCurve().getPoints(); }
    /**
     * Opt-in, construction first (graph-control first use, decision 2026-11-19): the graph's own commands (`getGraphCommands`)
     * render as the first Edit group, before curve selection and typed coordinates, and stay in place while a curve is
     * selected; the selected-curve operations follow below them. Without it, selecting a curve swaps the commands for those
     * operations (`getGraphCommandsArea`).
     */
    protected workspaceConstructionFirst() { return false; }
    protected workspaceConstructionGroup(): React.ReactNode {
        if (!this.workspaceConstructionFirst()) { return null; }
        const commands = this.getGraphCommands();
        return commands.length > 0 ? <Commands commands={commands} title={t("construction")}/> : null;
    }
    /** The rest of the commands area: with the opt-in only the selected-curve operations, which the construction group does not hold. */
    private workspaceCommandsAfterConstruction(): React.ReactNode {
        if (!this.workspaceConstructionFirst()) { return this.getGraphCommandsArea(); }
        return this.state.curveSelected ? this.getSelectableCurveArea() : null;
    }
    /**
     * Opt-in, point entry without a selection (graph-control first use, batch 4), for boards with the structured list: with exactly one
     * curve and none selected, that curve's typed point editor shows in a closed disclosure first in Edit (after the construction group).
     * Selecting the curve moves the one editor to its usual place below. Boards with `workspaceTypedPoints` list their points already.
     */
    protected workspacePointEntryWithoutSelection() { return false; }
    private workspacePointEntryDisclosure(): React.ReactNode {
        if (!this.workspacePointEntryWithoutSelection() || !this.workspacePointEditing() || this.jxgCurves.length !== 1 || this.getSelectedCurve()) { return null; }
        const curve = this.jxgCurves[0];
        return <InspectorDisclosure title={t("curve_point_entry_summary")}>{this.structuredPointControls(curve)}</InspectorDisclosure>;
    }
    private structuredPointControls(curve: EditableCurve): React.ReactNode {
        return <CurvePointControls key={`points-${this.jxgCurves.indexOf(curve)}-${this.replacementRevision}`}
            points={() => curve.getCurve().getPoints()} curveNumber={this.listedCurveNumber(curve)} boards={() => [this.board]}
            onEdit={(_, to) => this.afterTypedPointEdit(to)} parityRetained={this.declaresCurveWorkspace()}
            collection={{label: t("control_points"), onAdd: at => this.addTypedPoint(curve, at), onRemove: () => this.removePointAt(curve, -1),
                onRemoveAt: index => this.removePointAt(curve, index)}}/>;
    }
    /** Edit groups that read as one sequence with the curve selection (they render directly after it); none by default. */
    protected workspaceAfterCurveSelection(): React.ReactNode { return null; }

    private workspaceCurveSelection(): React.ReactNode {
        const selectableCurves = this.jxgCurves.filter(curve => curve.getAttributes().selectable !== false);
        if (selectableCurves.length === 0) { return null; }
        const selected = this.getSelectedCurve();
        return <div className="inspector-group curve-selection"><h3>{t("curve_selection")}</h3>
            <p role="status">{selected ? t("selected_curve", {value0: this.jxgCurves.indexOf(selected) + 1}) : t("no_curve_selected")}</p>
            <div className="workspace-curve-picker">{selectableCurves.map(curve => {
                const index = this.jxgCurves.indexOf(curve);
                return <button key={index} aria-pressed={selected === curve} onClick={() => {
                    if (selected === curve) { return; }
                    if (selected) { this.deselectSelectedCurve(); }
                    this.selectCurve(curve, {selectedCurveOption: SelectedCurveOption.MOVE_CURVE});
                    this.board.update();
                }}>{t("curve")}{index + 1}</button>;
            })}{selected && <button onClick={() => {this.deselectSelectedCurve(); this.board.update();}}>{t("clear_selection")}</button>}</div>
            {!selected && <p>{t("select_a_curve_on_the_graph_or_with_a_button_to_access_its_operations")}</p>}
        </div>;
    }

    /** Adds a point to `curve` from the count control: without coordinates one unit right of the last (decision 1), else exactly there. */
    /** The number a multi-curve board names the listed curve by (with nothing selected the list shows curve 1, named as such); undefined on one curve. */
    private listedCurveNumber(curve: EditableCurve): number | undefined {
        return this.jxgCurves.length > 1 ? this.jxgCurves.indexOf(curve) + 1 : undefined;
    }

    private addTypedPoint(curve: EditableCurve, at?: readonly number[]): string | undefined {
        const [x, y] = placeNewPoint(curve.getCurve().getPoints().map(point => [point.X(), point.Y()] as const), at ? {at: [at[0], at[1]]} : {});
        curve.addPoint(x, y);
        this.pointRefusals.clear();
        this.afterTypedPointEdit([x, y]);
        this.refreshWorkspace();
        return undefined; // a curve has no point-count maximum or model refusal here; the return carries one to the typed fields if that changes
    }

    /** Removes point `index` of `curve` (-1 is the last); the last remaining point stays, with the stated reason. */
    private removePointAt(curve: EditableCurve, index: number): void {
        const count = curve.getCurve().getPoints().length;
        if (count <= CURVE_POINTS_MIN) { this.pointRefusals.refuse(message('count_at_minimum', {value0: String(CURVE_POINTS_MIN)}), true); return; }
        curve.removePoint(index < 0 ? count - 1 : index);
        this.pausePlayback(); // an accepted edit pauses a run (decision 57)
        this.pointRefusals.clear();
        this.boardUpdate();
        this.refreshWorkspace();
    }

    /** A typed add or edit redraws, clears a refusal, and refits the view only when the point lies outside it (decision 6); a board click or drag never does. */
    private afterTypedPointEdit(to: readonly number[]): void {
        this.pausePlayback(); // an accepted edit pauses a run (decision 57)
        this.pointRefusals.clear();
        this.boardUpdate();
        if (this.hasBoard) {
            const [left, top, right, bottom] = this.board.getBoundingBox();
            refitWhenOutside([left, top, right, bottom], [[to[0], to[1]]], () => this.fitToVisiblePoints([[to[0], to[1]]]));
        }
        this.requestRender();
    }

    protected override workspaceEdit(): React.ReactNode {
        if (!this.workspaceUsesStructuredEditing()) {
            const typed = this.workspaceTypedPoints() ? this.getSelectedCurve() ?? this.jxgCurves[0] : undefined;
            return <>{this.workspaceConstructionGroup()}
                {this.workspaceCurveSelection()}
                {this.workspaceAfterCurveSelection()}
                {typed && <CurvePointControls key={`points-${this.jxgCurves.indexOf(typed)}-${this.replacementRevision}`}
                    points={() => this.typedPointsOf(typed)} curveNumber={this.listedCurveNumber(typed)} boards={() => [this.board]} onEdit={(_, to) => this.afterTypedPointEdit(to)} parityRetained={this.declaresCurveWorkspace()}/>}
                {this.workspaceCommandsAfterConstruction()}</>;
        }
        const selected = this.getSelectedCurve();
        const mode = this.state.selectedCurveOption;
        const hints = [t("a_selected_curve_moves_scales_or_rotates_from_its_frame_clear_the_selection_to_move_a_single_point"),
            t("click_an_empty_part_of_the_graph_to_add_a_point_to_the_selected_curve"), t("click_a_control_point_of_the_selected_curve_to_delete_it")];
        return <>
            {this.workspaceConstructionGroup()}
            {this.workspacePointEntryDisclosure()}
            {this.workspaceCurveSelection()}
            {this.workspaceAfterCurveSelection()}
            {selected && this.workspacePointEditing() && <CurveWorkspaceOperations key={`${this.jxgCurves.indexOf(selected)}-${this.workspaceRevision}`} curve={selected as JXGBezierCurve} onChanged={() => this.refreshWorkspace()}/>}
            {selected && this.workspacePointEditing() && this.structuredPointControls(selected)}
            {this.workspacePointEditing() && <RefusalNotice channel={this.pointRefusals}/>}
            <details className="inspector-group editing-mode"><summary>{t("editing_mode")}: {this.workspacePointEditing() ? [t('move'), t('add_point'), t('delete_point')][mode] : t('hodograph')}</summary>
                {this.workspacePointEditing() ? <><div className="workspace-modes">
                    {[t("move"), t("add_point"), t("delete_point")].map((label, i) =>
                        <UnavailableButton key={i} reason={!selected && i !== 0 ? t("select_a_curve_to_use_this_mode") : undefined} aria-pressed={mode === i}
                            onBlockedPress={() => this.pointRefusals.refuse(message("select_a_curve_to_use_this_mode"), true)}
                            onPress={() => this.setCurveState({selectedCurveOption: i})}>{label}</UnavailableButton>)}
                </div><p>{hints[mode]}</p></> : <p>{t("edit_the_ph_curve_using_its_hodograph_points_adding_and_deleting_points_is_unavailable_here")}</p>}
            </details>
        </>;
    }

    protected override workspaceGraphDisplay(): React.ReactNode {
        return <><div className="inspector-group"><h3>{t("graph_view")}</h3>
            <OnOffSwitch label={t("point_labels")} checked={this.displaySettings.pointLabelsVisible}
                onChange={checked => this.setPointLabelsVisible(checked)}/></div>
            {this.jxgCurves.map((curve, i) => <div className="inspector-group" key={i}><h3>{t("curve_display")} {i + 1}</h3>
                <CurveDisplayControls curve={curve} onChanged={() => this.store.notify()}
                    ownedBy={this.declaresCurveWorkspace() ? toggle => this.curveDisplayPuckId(toggle, i) : undefined}/>
            </div>)}</>;
    }

    // ---- Declaration (task 08 step 2, curve workspace): opt-in, like `BaseFunctionGraph.functionPanel` ---------------------

    /**
     * Opt-in: a subclass that returns true declares the generic part of the curve workspace (legend of the curves and their
     * control points, view marks, the display switches) and `declaration()` is the common one. Undeclared graphs keep today's
     * panels. A subclass with its own `declaration()` keeps it and may spread {@link commonCurveDeclaration}.
     */
    protected declaresCurveWorkspace(): boolean { return false; }

    /** The id of the board puck of one curve's display switch, when it is one (control polygon and convex hull of a lone curve); else undefined. */
    private curveDisplayPuckId(toggle: DisplayToggle, index: number): string | undefined {
        return this.jxgCurves.length === 1 && (toggle === "control-polygon" || toggle === "convex-hull") && this.curveDisplayPuck(toggle, index)
            ? this.curveSwitchId(toggle, index) : undefined;
    }

    /** Whether a display switch that could be a board puck is one. A graph that drives a switch itself (the elevation overlay forces the control polygon on) vetoes it here. */
    protected curveDisplayPuck(_toggle: DisplayToggle, _index: number): boolean { return true; }

    private curveSwitchId(toggle: DisplayToggle, index: number): `${DisplayToggle}-${number}` { return `${toggle}-${index}`; }

    private static readonly VIEW_MARK_SAMPLES = 25;
    private curveMarksCache: {key: string; marks: ViewMarks} | undefined;

    /**
     * What the view director keeps visible: the control points (must) and samples of each curve (nice). Read from the curve
     * models, memoized on the points' coordinates so an unchanged scene returns the same object; non-finite points are dropped.
     */
    protected curveViewMarks(): ViewMarks {
        const curves = this.jxgCurves.map(curve => curve.getCurve());
        const key = curves.map(curve => `${curve.getPoints().map(point => `${point.X()},${point.Y()}`).join(";")}#${curveShapeKey(curve)}`).join("|");
        if (this.curveMarksCache?.key === key) return this.curveMarksCache.marks;
        const finite = (x: number, y: number) => Number.isFinite(x) && Number.isFinite(y);
        const must: ViewMark[] = [];
        const nice: ViewMark[] = [];
        for (const curve of curves) {
            const points = curve.getPoints();
            for (const point of points) if (finite(point.X(), point.Y())) must.push({kind: "point", x: point.X(), y: point.Y()});
            if (points.length < 2) continue;
            const [start, end] = curveDomain(curve);
            const samples: (readonly [number, number])[] = [];
            for (let i = 0; i < BaseCurveGraph.VIEW_MARK_SAMPLES; i++) {
                try {
                    const p = curve.eval(start + (end - start) * i / (BaseCurveGraph.VIEW_MARK_SAMPLES - 1));
                    if (finite(p.X(), p.Y())) samples.push([p.X(), p.Y()]);
                } catch {
                    // a sample the curve refuses is left out
                }
            }
            if (samples.length > 1) nice.push({kind: "polyline", points: samples});
        }
        const marks: ViewMarks = {must, nice};
        this.curveMarksCache = {key, marks};
        return marks;
    }

    /**
     * The generic declaration of the curve workspace from the graph's own curves: a legend (each curve and its control points),
     * view marks, and the display switches as actions with `pressed` (point labels; per curve control polygon, convex hull,
     * control points, weights). A lone curve's control polygon and convex hull are board pucks (flipped while watching), the rest
     * stays in Orodja, section `display`. Switch labels are numbered only when there are several curves.
     */
    protected commonCurveDeclaration(): Pick<GraphDeclaration<BaseCurveIds>, "legend" | "actions" | "marks"> {
        const many = this.jxgCurves.length > 1;
        const legend: LegendEntry<BaseCurveIds>[] = [];
        const actions: ActionDeclaration<BaseCurveIds>[] = [{id: "point-labels", label: message("point_labels"), placement: "tools", section: "display",
            enabled: true, pressed: this.displaySettings.pointLabelsVisible}];
        this.jxgCurves.forEach((curve, i) => {
            const n = String(i + 1);
            legend.push({id: `curve-${i}`, label: many ? message("curve_item_curve", {value0: n}) : message("curve"), kind: "line", object: `curve-${i}`});
            if (curve.getAttributes().allowShowPoints) legend.push({id: `control-points-${i}`, label: many ? message("curve_item_points", {value0: n}) : message("control_points"), kind: "point", object: `control-points-${i}`});
            for (const toggle of displayToggles(curve)) {
                const label = many ? message(CURVE_ITEM_KEYS[toggle], {value0: n}) : message(SINGLE_CURVE_KEYS[toggle]);
                const pressed = toggle === "control-polygon" ? curve.isShowingControlPolygon() : toggle === "convex-hull" ? curve.isShowingConvexHull()
                    : toggle === "control-points" ? curve.isShowingJxgPoints() : curve instanceof JXGRationalBezierCurve && curve.isShowingWeights();
                const puck = this.curveDisplayPuckId(toggle, i) !== undefined;
                actions.push({id: this.curveSwitchId(toggle, i), label, enabled: true, pressed,
                    ...(puck ? {placement: "board" as const, puck: true as const} : {placement: "tools" as const, section: "display"})});
            }
        });
        return {legend, actions, marks: this.curveViewMarks()};
    }

    protected override declaration(): GraphDeclaration | undefined {
        return this.declaresCurveWorkspace() ? this.commonCurveDeclaration() : undefined;
    }

    override drawnObject(id: string): {color: string; visible: boolean} | undefined {
        const match = /^(curve|control-points)-(\d+)$/.exec(id);
        const curve = match ? this.jxgCurves[Number(match[2])] : undefined;
        const element: JXG.GeometryElement | undefined = !match || !curve ? undefined : match[1] === "curve" ? curve.getJxgCurve() : curve.getJxgPoints()[0];
        if (!match || !element) return undefined;
        // JSXGraph 1.14 has `evalVisProp` (it resolves function-valued attributes) but its typings do not declare it.
        const drawn = element as JXG.GeometryElement & {evalVisProp(name: string): unknown};
        return {color: String(drawn.evalVisProp(match[1] === "curve" ? "strokecolor" : "fillcolor")), visible: Boolean(drawn.evalVisProp("visible"))};
    }

    override performAction(id: string): void {
        if (id === "point-labels") { runAs("learner", () => this.setPointLabelsVisible(!this.displaySettings.pointLabelsVisible)); return; }
        const match = /^(control-polygon|convex-hull|control-points|weights)-(\d+)$/.exec(id);
        const curve = match ? this.jxgCurves[Number(match[2])] : undefined;
        if (!match || !curve) { super.performAction(id); return; }
        runAs("learner", () => {
            switch (match[1]) {
                case "control-polygon": curve.showControllPolygon(!curve.isShowingControlPolygon()); break;
                case "convex-hull": curve.showConvexHull(!curve.isShowingConvexHull()); break;
                case "control-points": curve.showJxgPointss(!curve.isShowingJxgPoints()); break;
                default: if (curve instanceof JXGRationalBezierCurve) curve.showwWeights(!curve.isShowingWeights()); else throw new Error("Unknown action");
            }
            this.store.notify();
        });
    }

    override importPreset(preset: Preset) {
        this.checkPersistedPreset(preset); // the stored `graphState` is checked as stored, before the forced selection state replaces part of it
        // A freshly imported preset never starts with a selected curve. The argument is left untouched; an omitted state stays
        // omitted, so the base starts it from the initial state (which has no selected curve).
        const graphState = preset.graphState && {...preset.graphState, initialized: true, curveSelected: false, selectedCurveOption: SelectedCurveOption.MOVE_CURVE};
        super.importPreset({...preset, graphState});
    }

    initialize() {
    }

    override getInitialState(): S {
        return {
            selectedCurveOption: SelectedCurveOption.MOVE_CURVE, curveSelected: false
        } as S;
    }

    protected override lessonDefaultState(): S {
        return {...this.getInitialState(), initialized: true};
    }

    getFirstCurve() {
        return this.getFirstJxgCurve()?.getCurve();
    }

    getFirstJxgCurve() {
        return this.jxgCurves[0];
    }

    getAllJxgPoints() {
        return this.jxgCurves.flatMap(c => c.getJxgPoints()).concat(this.graphJXGPoints);
    }

    override mount(container: HTMLElement) {
        super.mount(container);
        const session = this.getActiveGraphSession();
        if (!session) return;
        session.on('down', (e) => this.editing.handleDown(e));
        session.on('up', (e) => this.editing.handleUp(e));
        session.on('move', (e) => this.editing.handleMove(e));
    }

    override unmount() {
        const board = this.board;
        try {
            this.jxgCurves.filter(curve => curve.board === board).forEach(curve => curve.dispose());
        } finally {
            super.unmount();
            // The curves belonged to the disposed board; a later mount() on this instance starts with a fresh scene.
            this.jxgCurves = [];
            this.graphJXGPoints = [];
        }
    }

    /** Curve families disposed in `importPresetData`, so mount and the lesson paths still dispose for them. */
    protected override disposesBeforeNonFigureImport(): boolean {
        return true;
    }

    protected override disposeFigureScene(): void {
        this.disposeFigureSceneResources();
        this.workspaceRevision++;
        const board = this.board;
        if (!this.graphSession?.isAlive) return;
        this.jxgCurves.filter(curve => curve.board === board).forEach(curve => curve.dispose());
        const remainingPoints = this.graphJXGPoints
            .filter(point => point.board === board && board.objectsList.includes(point))
            .reverse();
        if (remainingPoints.length) board.removeObject(remainingPoints);
        this.jxgCurves = [];
        this.graphJXGPoints = [];
    }

    /** Hook for child boards or other curve-owned resources that outlive adapter disposal. */
    protected disposeFigureSceneResources(): void {
    }

    /**
     * The selected curve lives on the curve adapters, and so do a rational curve's standard form and its effective
     * weights: Preset DTOs store display-normalized weights in standard form, which would change the curve's
     * parametrization on restore. The editing mode is scene state and is restored with it.
     */
    protected override captureTransientState(): TransientState {
        return {
            ...super.captureTransientState(),
            selectedCurveIndex: this.jxgCurves.findIndex(curve => curve.isSelected()),
            rationalCurves: this.jxgCurves.map(curve => curve instanceof JXGRationalBezierCurve
                ? {standardForm: curve.inStandardForm(), effectiveWeights: curve.getCurve().getEffectiveWeights().slice()}
                : null),
        };
    }

    /**
     * A fresh scene has no selection and the imported weights in their imported form. Without a selected curve the
     * editing mode returns to moving, whatever the restored scene state says.
     */
    protected override restoreTransientState(saved: TransientState | undefined): void {
        super.restoreTransientState(saved);
        // Every scene replacement (Reset, Preset, import, lesson restore) drops the refusal of the scene it replaced.
        this.pointRefusals.clear();
        const rationalCurves = Array.isArray(saved?.rationalCurves) ? saved.rationalCurves : [];
        this.jxgCurves.forEach((curve, index) => {
            const entry = savedRationalCurve(rationalCurves[index]);
            if (!(curve instanceof JXGRationalBezierCurve) || !entry) return;
            const weights = entry.effectiveWeights;
            // The same domain as the rational-weights lesson action: finite and greater than zero.
            if (weights && weights.length === curve.getJxgPoints().length && weights.every(weight => Number.isFinite(weight) && weight > 0)) {
                curve.setEffectiveWeights(weights.slice());
            }
            if (entry.standardForm !== undefined) curve.setStandardForm(entry.standardForm);
        });
        this.jxgCurves.forEach(curve => { if (curve.isSelected()) curve.deselect(); });
        const index = saved?.selectedCurveIndex;
        const selectedCurve = typeof index === 'number' && Number.isInteger(index) ? this.jxgCurves[index] : undefined;
        selectedCurve?.select();
        const option: unknown = this.state.selectedCurveOption;
        const selectedCurveOption = selectedCurve && isSelectedCurveOption(option) ? option : SelectedCurveOption.MOVE_CURVE;
        this.setCurveState({curveSelected: Boolean(selectedCurve), selectedCurveOption});
    }

    createRationalJSXBezierCurve(points: number[][], weights: number[]): JXGRationalBezierCurve {
        const curve = new JXGRationalBezierCurve(points, weights, this.board);
        this.applyCurveVisualRole(curve, this.jxgCurves.length);
        this.jxgCurves.push(curve);
        this.registerSubdivisionResultConsumer(curve);
        return curve;
    }

    /**
     * Creates a JSXGraph point ands wraps it with the Point interface.
     * @param x
     * @param y
     * @param opts
     */
    createJSXGraphPoint(x: number | (() => number), y: number | (() => number), opts?: any): JXGPointWrapper {
        let point;
        if (opts) {
            point = this.board.create('point', [x, y], opts);
        } else {
            point = this.board.create('point', [x, y], this.styles.point.default);
        }
        bindMovablePointCursor(point, this.board);
        point.on('drag', (e) => {
            refreshAfterControlPointDrag(this.board);
        });
        this.graphJXGPoints.push(point);
        return new JXGPointWrapper(point);
    }

    getSelect() {
        const modes = [
            {value: SelectedCurveOption.MOVE_CURVE, label: t("manipulate_curve")},
            {value: SelectedCurveOption.ADD_POINTS, label: t("add_points")},
            {value: SelectedCurveOption.DELETE_POINTS, label: t("delete_points")},
        ];
        return <div className="curve-editing-mode-buttons" role="group" aria-label={t("editing_mode")}>
            {modes.map(({value, label}) => {
                const selected = this.state.selectedCurveOption === value;
                return <button key={value} type="button" aria-pressed={selected}
                    onClick={() => this.setEditingMode(value)}>
                    <span className="curve-editing-mode-marker" aria-hidden="true">
                        {selected && <svg viewBox="0 0 16 16" focusable="false"><path d="m2.5 8.5 3.5 3.5 7.5-8"/></svg>}
                    </span>
                    <span>{label}</span>
                </button>;
            })}
        </div>;
    }

    override getGraphCommandsArea(): React.JSX.Element | null {
        return this.state.curveSelected ? this.getSelectableCurveArea() : super.getGraphCommandsArea();
    }

    getSelectedCurveCommands(): JSX.Element[] {
        if (this.getSelectedCurve()) {
            const curveNumber = this.jxgCurves.indexOf(this.getSelectedCurve()) + 1;
            return selectedCurveControls(this.getSelectedCurve(), () => this.store.notify(), curveNumber, () => this.refreshWorkspace());
        }
        return [];
    }

    getSelectedCurve() {
        return this.editing.getSelectedCurve()!;
    }

    deselectSelectedCurve() {
        this.editing.deselect();
    }

    getAllJxgCurves() {
        return this.jxgCurves.map(curve => curve.getJxgCurve());
    }

    getSelectableCurveArea() {
        let commands = [this.getSelect()];
        commands = commands.concat(this.getSelectedCurveCommands());
        return <Commands commands={commands} title={t("selected_curve_25")}></Commands>;
    }

    override exportPresetData(): CurveCollectionPresetData {
        return this.jxgCurves.map(curve => {
            return [ClassMapper.getClassName(curve.constructor), ClassMapper.getToDto(curve.constructor)(curve)];
        });
    }

    override importPresetData(str: CurveCollectionPresetData) {
        this.board.suspendUpdate();
        try {
            // Disposal belongs to the scene replacement (SceneReplacement.ts), once per replacement.
            str.forEach(p => {
                const [id, object] = [p[0], p[1]];
                let curve = ClassMapper.getFromDto(id)(object, this.board);
                if (curve instanceof AbstractJXGBezierCurve) {
                    this.registerSubdivisionResultConsumer(curve);
                }
                this.applyCurveVisualRole(curve, this.jxgCurves.length);
                return this.jxgCurves.push(curve);
            });
        } finally {
            this.board.unsuspendUpdate();
        }

    }

    protected selectCurve(selectableCurve: AbstractJXGPointControlledCurve<PointControlledCurve, PointControlledCurveAttributes>, additionalState: Partial<BaseGraphStates> = {}) {
        this.editing.select(selectableCurve, additionalState);
    }

    private setEditingMode(mode: SelectedCurveOption) {
        this.editing.setMode(mode);
    }

}

export default BaseCurveGraph;
export type {BaseGraphStates};
