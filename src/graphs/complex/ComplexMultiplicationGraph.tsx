import {CONTROL_ROW_FILL} from "../../inputs/controlRow";
import React from "react";
import BaseFunctionGraph, {BoundingBox, DomainError, FunctionLessonActions, FunctionPanel, LABEL_STYLE, LabelPlacement} from "../functions/BaseFunctionGraph";
import {FunctionStatus} from "../functions/FunctionStatus";
import type {FormattedValue, GraphDeclaration, ParameterDeclaration} from "../base/declare/graphDeclaration";
import type {ParameterBinding} from "../base/writes/parameterArbiter";
import type {ViewBox} from "../base/writes/viewAdapter";
import {runAs} from "../base/writes/writeSource";
import {PuckOwned, PuckOwnedGroup} from "../base/controls/PuckOwnership";
import {argumentValue, complexValueMessage} from "./complexValueMessage";
import Slider from "../../inputs/Slider";
import {PointListInput} from "../../inputs/PointListInput";
import {ChoiceSelect} from "../../inputs/ChoiceSelect";
import {currentLanguage, message, messageNumber, renderMessage, t, type Message, type MessageNumber} from "../../localization";
import {formatNumber, NumberLanguage} from "../../analysis/format";
import {
    ArgumentSum, argumentSum, Complex, COMPLEX_COORDINATE_MAX, COMPLEX_COORDINATE_STEP, COMPLEX_EXAMPLE_IDS, COMPLEX_MAX_OPERAND_MODULUS, complexArgument, ComplexExampleId,
    complexModulus, complexMultiply, isZero, snapComplexCoordinate,
} from "../../analysis/complex";
import {
    chooseComplexExample, ComplexEdit, ComplexModel, complexModelOperands, ComplexVisibilityField, DEFAULT_COMPLEX_MODEL, MAX_TYPED_ARGUMENT,
    moveComplexOperand, setComplexVisibility, setComplexWArgument, setComplexWModulus,
} from "../../analysis/complexModel";
import {complexEditMessage} from "./complexMessages";
import {formatArgument} from "../../analysis/complexFormat";
import {GraphPalette} from "../styles/GraphPalette";
import {complexMultiplicationPresetCollection} from "../basics/collections";
import {RevealButton} from "../../inputs/RevealButton";
import {bindMovablePointCursor} from "../base/bindMovablePointCursor";


/**
 * Both operands lie in [-2, 2]^2, so a square of half-width 4.5 shows them large and keeps the usual products (|zw| up to 4.5 along an
 * axis) in view. The largest products (|zw| up to 8, `COMPLEX_MAX_PRODUCT_MODULUS`) can leave this default view: the board then says so
 * and the inspector explains how to zoom out. The units of the two axes are equal (the default), so rotations look like rotations.
 */
const VIEW_HALF_WIDTH = 4.5;
const BOARD_VIEW: BoundingBox = [-VIEW_HALF_WIDTH, VIEW_HALF_WIDTH, VIEW_HALF_WIDTH, -VIEW_HALF_WIDTH];

/** Dash styles (JSXGraph numbering): z solid, w dashed, zw solid and thicker (it also has a diamond marker). */
const W_DASH = 2;
/** Arc radii in pixels (so they stay readable at any zoom); an arc never exceeds 80 % of its arrow. */
const ARC_RADIUS_PX = {z: 30, w: 44, product: 58} as const;
const ARC_STEPS = 32;
/** Two arrow tips closer than this many units count as the same place when placing labels. */
const LABEL_CROWDING = 0.45;

type OperandName = "z" | "w";
type StatusKind = "hidden" | "z-zero" | "w-zero" | "product-zero" | "reduced" | "not-reduced" | "off-view";

/** The ids of the declaration: the modulus and the argument of w are range pucks, the product and the arcs are switch pucks. */
export type ComplexMultiplicationIds = {
    param: "complex-w-modulus" | "complex-w-argument";
    row: "z" | "z-modulus" | "z-argument" | "w" | "w-modulus" | "w-argument" | "product" | "product-modulus" | "product-argument" | "modulus-rule" | "argument-rule";
    note: never;
    legend: "z" | "w" | "product" | "arcs";
    section: never;
    action: "product" | "arcs";
};

/** Half-width margin (units) kept around a product that leaves the default square. */
const PRODUCT_MARGIN = 0.6;

/** The numbers every part of the display is derived from: one model gives one view, so the board and the inspector agree. */
interface View {
    z: Complex;
    w: Complex;
    product: Complex;
    zModulus: number;
    wModulus: number;
    productModulus: number;
    zArgument: number | undefined;
    wArgument: number | undefined;
    productArgument: number | undefined;
    /** arg z + arg w and its reduction; undefined unless both operands are nonzero. */
    sum: ArgumentSum | undefined;
    productZero: boolean;
    /** The product lies outside the default view. */
    outsideDefaultView: boolean;
}

const exampleLabel = (id: ComplexExampleId): string => {
    switch (id) {
        case "rotation-i": return t("complex_example_rotation_i");
        case "identity": return t("complex_example_identity");
        case "negation": return t("complex_example_negation");
        case "scaling": return t("complex_example_scaling");
        case "general": return t("complex_example_general");
        case "zero": return t("complex_example_zero");
    }
};

/** The label side that points away from the origin, never onto an axis; a point at the origin gets the quadrant nobody else uses. */
function outwardPlacement({re, im}: Complex): LabelPlacement {
    const horizontal = Math.abs(re);
    const vertical = Math.abs(im);
    if (horizontal === 0 && vertical === 0) return "below-left";
    if (vertical <= 0.2 * horizontal) return re > 0 ? "above-right" : "above-left";
    if (horizontal <= 0.2 * vertical) return im > 0 ? "above-right" : "below-right";
    if (re > 0) return im > 0 ? "above-right" : "below-right";
    return im > 0 ? "above-left" : "below-left";
}

const MIRRORED_PLACEMENT: Readonly<Record<string, LabelPlacement>> = {
    "above-right": "above-left", "above-left": "above-right", "below-right": "below-left", "below-left": "below-right",
};
const FLIPPED_PLACEMENT: Readonly<Record<string, LabelPlacement>> = {
    "above-right": "below-right", "below-right": "above-right", "above-left": "below-left", "below-left": "above-left",
};
const OPPOSITE_PLACEMENT: Readonly<Record<string, LabelPlacement>> = {
    "above-right": "below-left", "below-left": "above-right", "above-left": "below-right", "below-right": "above-left",
};

/**
 * Complex multiplication on the complex plane (Foundations). The model is `{example, zRe, zIm, wRe, wIm, productVisible, anglesVisible}`
 * (`src/analysis/complexModel`); the product, moduli and arguments are recomputed from it with `src/analysis/complex` (products of grid
 * operands are exact) and never stored. The plane is a flat coordinate board: `BaseFunctionGraph` provides the synchronous model,
 * presets, lesson capture and restore, the caption and owned objects; nothing here is a function graph.
 *
 * Rules (reject, never clamp): each operand coordinate is a multiple of 0.05 in [-2, 2]; values within arithmetic noise of the grid
 * are snapped, a real off-grid or out-of-range value is refused. Polar input for w goes through `snapPolarToGrid`: the modulus keeps
 * the argument of the current w (the positive real axis when w is 0) and the argument keeps the current modulus; the result is the
 * nearest grid point, a result outside the square or at the origin is refused, and the polar fields then show the polar form of the
 * snapped w. The argument of 0 is undefined: with w = 0 the argument field is disabled with a visible explanation. A setter that
 * would break a rule throws a `DomainError` and leaves the model unchanged. Number fields, dragging z and w (the drag position is
 * limited to the square and snapped to the grid), polar fields and lesson actions use the same setters. Choosing an example loads
 * both operands and hides the product and the arcs; editing the numbers afterwards keeps the stored example as the last chosen label.
 */
export class ComplexMultiplicationGraph extends BaseFunctionGraph<ComplexModel> {
    private pointZ?: JXG.Point;
    private pointW?: JXG.Point;
    /** The elements the legend names, by the `object` id of their legend entry (`drawnObject`). */
    private readonly drawn = new Map<string, JXG.GeometryElement>();

    override presetCollection() {
        return complexMultiplicationPresetCollection;
    }

    protected defaultModel(): ComplexModel {
        return {...DEFAULT_COMPLEX_MODEL};
    }

    protected defaultBoundingBox(): BoundingBox {
        return [...BOARD_VIEW];
    }

    // ---- View --------------------------------------------------------------------------------------------------------

    /** The derived numbers for a model, computed once per set of model values (see `memoView`). */
    private viewOf(model: ComplexModel): View {
        return this.memoView(model, () => {
            const {z, w} = complexModelOperands(model);
            const product = complexMultiply(z, w);
            return {
                z, w, product,
                zModulus: complexModulus(z), wModulus: complexModulus(w), productModulus: complexModulus(product),
                zArgument: complexArgument(z), wArgument: complexArgument(w), productArgument: complexArgument(product),
                sum: argumentSum(z, w),
                productZero: isZero(product),
                outsideDefaultView: Math.max(Math.abs(product.re), Math.abs(product.im)) > VIEW_HALF_WIDTH,
            };
        });
    }

    // ---- Model operations (read and write the synchronous model) ---------------------------------------

    /** Commits the next model of an edit, or throws the localized reason the model refused it. */
    private applyEdit(edit: ComplexEdit, options: { syncScene?: boolean } = {}): void {
        if (!edit.ok) throw new DomainError(complexEditMessage(edit.issue));
        if (edit.model !== this.model) this.commitModel(edit.model, options);
    }

    protected setExample(value: unknown): void {
        const edit = chooseComplexExample(value);
        if (!edit.ok) throw new DomainError(complexEditMessage(edit.issue));
        this.commitModel(edit.model);
    }

    /** Both coordinates of one operand in one commit (a drag moves both). */
    protected setOperand(which: OperandName, re: number, im: number, options: { syncScene?: boolean } = {}): void {
        this.applyEdit(moveComplexOperand(this.model, which, re, im), options);
    }

    protected setZRe(value: number): void { this.setOperand("z", value, this.model.zIm); }

    protected setZIm(value: number): void { this.setOperand("z", this.model.zRe, value); }

    protected setWRe(value: number): void { this.setOperand("w", value, this.model.wIm); }

    protected setWIm(value: number): void { this.setOperand("w", this.model.wRe, value); }

    /** w with the given modulus and the argument of the current w (the positive real axis when w is 0); a modulus of 0 gives w = 0. */
    protected setWModulus(value: number): void { this.applyEdit(setComplexWModulus(this.model, value)); }

    /** w with the given argument and the modulus of the current w; refused when w is 0, whose argument is undefined. */
    protected setWArgument(value: number): void { this.applyEdit(setComplexWArgument(this.model, value)); }

    protected setProductVisible(visible: boolean): void {
        this.setVisibility("productVisible", visible);
    }

    protected setAnglesVisible(visible: boolean): void {
        this.setVisibility("anglesVisible", visible);
    }

    private setVisibility(field: ComplexVisibilityField, visible: boolean): void {
        const next = setComplexVisibility(this.model, field, visible);
        if (next !== this.model) this.commitModel(next);
    }

    protected override lessonFunctionActions(): FunctionLessonActions {
        return {
            parameters: {
                "complex-z-re": value => this.setZRe(value), "complex-z-im": value => this.setZIm(value),
                "complex-w-re": value => this.setWRe(value), "complex-w-im": value => this.setWIm(value),
                "complex-w-modulus": value => this.setWModulus(value), "complex-w-argument": value => this.setWArgument(value),
            },
            visibility: {
                "complex-product": visible => this.setProductVisible(visible), "complex-arguments": visible => this.setAnglesVisible(visible),
            },
            choices: {"complex-example": value => this.setExample(value)},
        };
    }

    // ---- Texts (shared by the board and the inspector) -----------------------------------------------------------------

    private language(): NumberLanguage {
        return currentLanguage();
    }

    private modulusText(value: number): string {
        return formatNumber(value, this.language(), 4);
    }

    private argumentText(value: number | undefined): string {
        return formatArgument(value, this.language(), t("complex_undefined"));
    }

    /** "= 3π/2 ≈ 4,712", or just "≈ 2,402" when the argument has no pi-multiple form (so "= ≈" never appears). */
    private argumentEquation(value: number | undefined): string {
        const text = this.argumentText(value);
        return text.startsWith("≈") ? text : `= ${text}`;
    }

    /** "|z| · |w| = |zw|" with the rounded values; "≈" instead of "=" when the rounded factors do not multiply to the rounded product. */
    private modulusRule(view: View): string {
        const round = (value: number) => Number(value.toFixed(4));
        const sign = Math.abs(round(view.zModulus) * round(view.wModulus) - round(view.productModulus)) < 1e-9 ? "=" : "≈";
        return `${this.modulusText(view.zModulus)} · ${this.modulusText(view.wModulus)} ${sign} ${this.modulusText(view.productModulus)}`;
    }

    private argumentRule(view: View): string {
        if (!view.sum) return t("complex_undefined");
        const sum = this.argumentText(view.sum.sum);
        return view.sum.wasReduced ? `${sum} → ${this.argumentText(view.sum.reduced)}` : sum;
    }

    // ---- Board ---------------------------------------------------------------------------------------------------

    /**
     * Where the label of a tip goes: away from the origin. Each earlier tip in the same place takes a side: the next label goes to the
     * other horizontal side (staying outside the argument arcs), then below instead of above, then to the opposite corner.
     */
    private labelPlacement(name: OperandName | "product"): LabelPlacement {
        const view = this.viewOf(this.model);
        const tips: Record<OperandName | "product", Complex> = {z: view.z, w: view.w, product: view.product};
        const own = tips[name];
        const earlier = name === "z" ? [] : name === "w" ? [tips.z] : [tips.z, tips.w];
        const placement = outwardPlacement(own);
        const crowded = earlier.filter(other => Math.hypot(other.re - own.re, other.im - own.im) < LABEL_CROWDING).length;
        return [placement, MIRRORED_PLACEMENT[placement], FLIPPED_PLACEMENT[placement], OPPOSITE_PLACEMENT[placement]][Math.min(crowded, 3)];
    }

    /**
     * A tip's label: the shared point label, with its MathJax block margins removed (see `complex-point-label` in FunctionReadout.css)
     * so that the glyph sits next to its marker rather than a line-height above it.
     */
    private complexPointLabel(placement: () => LabelPlacement, pointVisible?: () => boolean): object {
        return {...this.pointLabel(placement, 0.8, pointVisible), cssClass: "complex-point-label"};
    }

    protected createScene(): void {
        const board = this.board;
        const model = () => this.model;
        const view = () => this.viewOf(this.model);
        const strokeWidth = this.displayStrokeWidth;
        const thin = this.displayThinWidth(0.7);
        const productShown = () => model().productVisible;
        const colors = {z: GraphPalette.primaryCurve, w: GraphPalette.comparisonCurve, product: GraphPalette.additionalCurves[1]};

        // Layers, lowest first: the argument arcs, the arrows, the product marker, the draggable z and w, the axis names.
        const arc = (
            argument: () => number | undefined, modulus: () => number, radiusPx: number, color: string, shown: () => boolean, legendId?: "arcs",
        ) => {
            const curve = this.own(board.create("curve", [[], []], {
                strokeColor: color, strokeWidth: thin, highlight: false, fixed: true, withLabel: false, visible: shown,
            })) as unknown as { updateDataArray: () => void; dataX: number[]; dataY: number[] };
            if (legendId) this.drawn.set(legendId, curve as unknown as JXG.GeometryElement);
            curve.updateDataArray = () => {
                const end = argument();
                if (end === undefined || !shown()) {
                    curve.dataX = [];
                    curve.dataY = [];
                    return;
                }
                const radius = Math.min(radiusPx / (board.unitX || 50), 0.8 * modulus());
                curve.dataX = Array.from({length: ARC_STEPS + 1}, (_, index) => radius * Math.cos(end * index / ARC_STEPS));
                curve.dataY = Array.from({length: ARC_STEPS + 1}, (_, index) => radius * Math.sin(end * index / ARC_STEPS));
            };
        };
        arc(() => view().zArgument, () => view().zModulus, ARC_RADIUS_PX.z, colors.z, () => model().anglesVisible, "arcs");
        arc(() => view().wArgument, () => view().wModulus, ARC_RADIUS_PX.w, colors.w, () => model().anglesVisible);
        arc(() => view().productArgument, () => view().productModulus, ARC_RADIUS_PX.product, colors.product, () => model().anglesVisible && productShown());

        // An arrow is the straight parametric curve t -> t (re, im) on [0, 1] with an arrowhead at its end (a curve, so that it is a rendered path of the board).
        const arrow = (id: "z" | "w" | "product", re: () => number, im: () => number, color: string, width: () => number, dash: number, shown: () => boolean) => {
            const curve = this.own(board.create("curve", [(t: number) => t * re(), (t: number) => t * im(), 0, 1], {
                strokeColor: color, strokeWidth: width, dash, lastArrow: {type: 2, size: 6}, doAdvancedPlot: false, numberPoints: 2,
                highlight: false, fixed: true, withLabel: false, visible: shown,
            }));
            this.drawn.set(id, curve as JXG.GeometryElement);
        };
        arrow("z", () => model().zRe, () => model().zIm, colors.z, strokeWidth, 0, () => !isZero(view().z));
        arrow("w", () => model().wRe, () => model().wIm, colors.w, strokeWidth, W_DASH, () => !isZero(view().w));
        arrow("product", () => view().product.re, () => view().product.im, colors.product, () => Math.max(2, this.displaySettings.strokeWidth * 1.6), 0,
            () => productShown() && !view().productZero);

        const markerSize = () => Math.max(5, this.displaySettings.pointSize * 1.1);
        // The product is a fixed diamond; it exists only after Show product (its label follows it).
        this.own(board.create("point", [() => view().product.re, () => view().product.im], {
            ...this.styles.point.fixed, name: "$$zw$$", label: this.complexPointLabel(() => this.labelPlacement("product"), productShown), face: "<>", size: markerSize,
            fillColor: colors.product, highlightFillColor: colors.product, strokeColor: colors.product, fixed: true, visible: productShown,
        }));
        // z (circle) and w (square) are dragged on the grid inside the square; the model is written once per drag event with both coordinates.
        const operandPoint = (which: OperandName, face: string, color: string) => {
            const point = this.own(board.create("point", [which === "z" ? model().zRe : model().wRe, which === "z" ? model().zIm : model().wIm], {
                ...this.styles.point.default, name: which === "z" ? "$$z$$" : "$$w$$", label: this.complexPointLabel(() => this.labelPlacement(which)), face, size: markerSize,
                fillColor: color, highlightFillColor: color, strokeColor: GraphPalette.pointOutline,
            })) as JXG.Point;
            bindMovablePointCursor(point, this.board);
            point.on("drag", () => {
                const clamp = (value: number) => Math.min(COMPLEX_COORDINATE_MAX, Math.max(-COMPLEX_COORDINATE_MAX, value));
                if (!Number.isFinite(point.X()) || !Number.isFinite(point.Y())) return;
                const re = snapComplexCoordinate(clamp(point.X()));
                const im = snapComplexCoordinate(clamp(point.Y()));
                this.ignoreOutOfDomain(() => this.setOperand(which, re, im, {syncScene: false}));
                const operands = complexModelOperands(this.model);
                const current = which === "z" ? operands.z : operands.w;
                point.moveTo([current.re, current.im]);
            });
            return point;
        };
        this.pointZ = operandPoint("z", "o", colors.z);
        this.pointW = operandPoint("w", "[]", colors.w);

        // The axis names Re and Im sit at the positive ends of the axes, on the side that clears the tick labels.
        const axisName = (text: string, x: () => number, y: () => number, anchorX: "left" | "right", anchorY: "top" | "bottom") =>
            this.own(board.create("text", [x, y, text], {
                anchorX, anchorY, fixed: true, highlight: false, parse: false, fontSize: () => this.displaySettings.fontSize, strokeColor: GraphPalette.label,
                cssStyle: LABEL_STYLE, highlightCssStyle: LABEL_STYLE,
            }));
        const extent = () => board.getBoundingBox();
        axisName("Re", () => extent()[2] - 0.02 * (extent()[2] - extent()[0]), () => 0.01 * (extent()[1] - extent()[3]), "right", "bottom");
        axisName("Im", () => 0.015 * (extent()[2] - extent()[0]), () => extent()[1] - 0.02 * (extent()[1] - extent()[3]), "left", "top");
        // No board caption: the operands, the product, the argument sum, the off-view warning and the key repeat the Odčitki rows, the status and the legend.
    }

    protected override syncSceneToModel(): void {
        const {z, w} = complexModelOperands(this.model);
        this.pointZ?.moveTo([z.re, z.im]);
        this.pointW?.moveTo([w.re, w.im]);
    }

    protected override onSceneRemoved(): void {
        this.pointZ = undefined;
        this.pointW = undefined;
        this.drawn.clear();
    }

    // ---- Inspector -----------------------------------------------------------------------------------------------

    protected renderControls(): React.ReactNode {
        const state = this.model;
        const language = this.language();
        const view = this.viewOf(state);
        const wZero = isZero(view.w);
        return <>
            <div className="inspector-group">
                <PointListInput title={t("complex_numbers_title")} points={[[state.zRe, state.zIm], [state.wRe, state.wIm]]}
                                pointLabel={index => index === 0 ? "z" : "w"} axisLabels={["Re", "Im"]}
                                min={-COMPLEX_COORDINATE_MAX} max={COMPLEX_COORDINATE_MAX} step={COMPLEX_COORDINATE_STEP} decimals={2}
                                onCommit={(index, [re, im]) => this.ignoreOutOfDomain(() => this.setOperand(index === 0 ? "z" : "w", re, im))
                                    ? undefined : t("complex_coordinate_rejected_hint")}/>
                <p className="inspector-help">{t("complex_fields_help")}</p>
            </div>
            <PuckOwnedGroup className="inspector-group" params={["complex-w-modulus", "complex-w-argument"]}>
                <PuckOwned param="complex-w-modulus">
                    <Slider customText={t("complex_w_modulus_label")} value={view.wModulus} min={0} max={COMPLEX_MAX_OPERAND_MODULUS} step={0.05} decimals={2} fieldDecimals={4}
                            rejectedHint={t("complex_modulus_rejected_hint", {value0: formatNumber(COMPLEX_MAX_OPERAND_MODULUS, language, 2)})}
                            onChange={next => this.ignoreOutOfDomain(() => this.setWModulus(next))}/>
                </PuckOwned>
                <PuckOwned param="complex-w-argument">
                    <Slider customText={t("complex_w_argument_label")} value={view.wArgument ?? 0} min={-MAX_TYPED_ARGUMENT} max={MAX_TYPED_ARGUMENT} step={0.1} decimals={2} fieldDecimals={4}
                            unavailableReason={wZero ? t("complex_w_argument_zero") : undefined}
                            rejectedHint={t("complex_argument_rejected_hint", {
                                value0: formatNumber(-MAX_TYPED_ARGUMENT, language, 2), value1: formatNumber(MAX_TYPED_ARGUMENT, language, 2),
                            })}
                            onChange={next => this.ignoreOutOfDomain(() => this.setWArgument(next))}/>
                </PuckOwned>
                {!wZero && <p className="inspector-help">{t("complex_polar_help")}</p>}
            </PuckOwnedGroup>
            <div className="inspector-group">
                <ChoiceSelect label={t("complex_example_label")} value={state.example} help={t("complex_example_help")}
                              options={COMPLEX_EXAMPLE_IDS.map(id => ({value: id, text: exampleLabel(id)}))}
                              onChange={next => this.ignoreOutOfDomain(() => this.setExample(next))}/>
            </div>
        </>;
    }

    /** The product and the arguments are switch pucks on the board; their Orodja buttons render nothing while the pucks exist. */
    protected override revealPucks(): readonly string[] {
        return ["product", "arcs"];
    }

    protected override renderReveals(): React.ReactNode {
        const state = this.model;
        return <PuckOwnedGroup params={["product", "arcs"]}>
            <div className={CONTROL_ROW_FILL} role="group" aria-label={t("complex_actions_label")}>
                <PuckOwned param="product">
                    <RevealButton action="toggle-complex-product" revealed={state.productVisible} showLabel={t("complex_show_product")} hideLabel={t("complex_hide_product")}
                                  onToggle={() => this.setProductVisible(!this.model.productVisible)}/>
                </PuckOwned>
                <PuckOwned param="arcs">
                    <RevealButton action="toggle-complex-arguments" revealed={state.anglesVisible} showLabel={t("complex_show_arguments")} hideLabel={t("complex_hide_arguments")}
                                  onToggle={() => this.setAnglesVisible(!this.model.anglesVisible)}/>
                </PuckOwned>
            </div>
            <p className="inspector-help">{t("complex_product_help")}</p>
            <p className="inspector-help">{t("complex_arguments_help")}</p>
        </PuckOwnedGroup>;
    }

    /** A declared legend replaces the graph's own legend panel. */
    protected override renderLegend(): React.ReactNode {
        return null;
    }

    // ---- Declaration (task 08) ---------------------------------------------------------------------------------------

    /** The statuses to state in words, most important first; each has a stable id for tests and for assistive technology. */
    private statuses(model: ComplexModel, view: View): { id: StatusKind; text: Message }[] {
        const result: { id: StatusKind; text: Message }[] = [];
        if (!model.productVisible) result.push({id: "hidden", text: message("complex_mult_status_predict_puck")});
        if (isZero(view.z)) result.push({id: "z-zero", text: message("complex_status_z_zero")});
        if (isZero(view.w)) result.push({id: "w-zero", text: message("complex_status_w_zero")});
        if (model.productVisible) {
            if (view.productZero) result.push({id: "product-zero", text: message("complex_status_product_zero")});
            else if (view.sum?.wasReduced) result.push({id: "reduced", text: message("complex_status_reduced", {value0: this.argumentEquation(view.sum.sum), value1: this.argumentEquation(view.sum.reduced)})});
            else if (view.sum) result.push({id: "not-reduced", text: message("complex_status_not_reduced", {value0: this.argumentEquation(view.sum.sum)})});
            if (view.outsideDefaultView) result.push({id: "off-view", text: message("complex_status_off_view", {value0: this.modulusText(view.productModulus)})});
        }
        return result;
    }

    /** The argument rule as a formatted value: the sum, and its reduction when there is one. */
    private argumentRuleValue(view: View): FormattedValue | Message {
        if (!view.sum) return message("complex_undefined");
        return {kind: "formatted", text: this.argumentRule(view)};
    }

    protected override functionPanel(): FunctionPanel {
        const model = this.model;
        const view = this.viewOf(model);
        const shown = model.productVisible;
        const hidden = message("complex_hidden");
        const row = <Id extends ComplexMultiplicationIds["row"]>(id: Id, name: Message, value: Message | MessageNumber | FormattedValue) => ({id, name, value});
        const productPoints = shown ? [view.product] : [];
        return {
            rows: [
                row("z", message("complex_readout_z"), complexValueMessage(view.z)),
                row("z-modulus", message("complex_readout_z_modulus"), messageNumber(view.zModulus, 4)),
                row("z-argument", message("complex_readout_z_argument"), argumentValue(view.zArgument)),
                row("w", message("complex_readout_w"), complexValueMessage(view.w)),
                row("w-modulus", message("complex_readout_w_modulus"), messageNumber(view.wModulus, 4)),
                row("w-argument", message("complex_readout_w_argument"), argumentValue(view.wArgument)),
                row("product", message("complex_readout_product"), shown ? complexValueMessage(view.product) : hidden),
                row("product-modulus", message("complex_readout_product_modulus"), shown ? messageNumber(view.productModulus, 4) : hidden),
                row("product-argument", message("complex_readout_product_argument"), shown ? argumentValue(view.productArgument) : hidden),
                row("modulus-rule", message("complex_readout_modulus_rule"), shown ? {kind: "formatted", text: this.modulusRule(view)} : hidden),
                row("argument-rule", message("complex_readout_argument_rule"), shown ? this.argumentRuleValue(view) : hidden),
            ],
            help: message("complex_note"),
            status: this.statuses(model, view),
            // Everything the learner watches: the origin the arrows start from, z, w and the product while shown.
            must: [{re: 0, im: 0}, view.z, view.w, ...productPoints].map(({re, im}) => ({x: re, y: im})),
        };
    }

    /**
     * The box the view frames: the default square, widened (still a square, so the axes keep equal scales) to hold a product that
     * leaves it, plus a margin so the cards of the workspace do not cover it.
     */
    private followBox(): ViewBox {
        const view = this.viewOf(this.model);
        const reach = this.model.productVisible ? Math.max(Math.abs(view.product.re), Math.abs(view.product.im)) + PRODUCT_MARGIN : 0;
        const half = Math.max(VIEW_HALF_WIDTH, reach);
        return [-half, half, half, -half];
    }

    /** Parameter writes (ADR 0064): the lesson name is the key. */
    protected override parameterBindings(): Readonly<Record<string, ParameterBinding>> {
        return {
            "complex-w-modulus": {read: () => this.viewOf(this.model).wModulus, apply: (value: number) => this.setWModulus(value)},
            "complex-w-argument": {read: () => this.viewOf(this.model).wArgument ?? 0, apply: (value: number) => this.setWArgument(value)},
        };
    }

    protected override declaration(): GraphDeclaration | undefined {
        const model = this.model;
        const view = this.viewOf(model);
        // Both polar keys are coupled through w on the 0.05 grid (writing the argument moves the modulus), so a lesson step sets them at once
        // (`morph: false`, and no sweep: it would drift the modulus); a glide would write one key and change the other, which the arbiter rejects as an unleased change.
        const parameters: ParameterDeclaration[] = [
            {key: "complex-w-modulus", kind: "range", label: message("complex_mult_modulus_name"), symbol: "|w|", placement: "board", min: 0, max: COMPLEX_MAX_OPERAND_MODULUS, step: 0.05, maxDecimals: 2, morph: false, sweep: false},
            // The argument of 0 is undefined: the puck is absent while w is 0 (the Orodja slider then says why).
            ...(isZero(view.w) ? [] : [{
                key: "complex-w-argument", kind: "range" as const, label: message("complex_mult_argument_name"), symbol: "\\arg w", placement: "board" as const,
                min: -MAX_TYPED_ARGUMENT, max: MAX_TYPED_ARGUMENT, step: 0.1, maxDecimals: 2, morph: false as const, sweep: false as const,
            }]),
        ];
        const entry = <Id extends ComplexMultiplicationIds["legend"]>(id: Id, label: Message, kind: "line" | "dashed") => ({id, label, kind, object: id});
        return {
            ...this.commonDeclaration(),
            parameters,
            legend: [
                ...(isZero(view.z) ? [] : [entry("z", message("complex_mult_key_z"), "line")]),
                ...(isZero(view.w) ? [] : [entry("w", message("complex_mult_key_w"), "dashed")]),
                ...(model.productVisible && !view.productZero ? [entry("product", message("complex_mult_key_product"), "line")] : []),
                ...(model.anglesVisible ? [entry("arcs", message("complex_mult_key_arcs"), "line")] : []),
            ],
            actions: [
                {id: "product", label: message("complex_mult_puck_product"), placement: "board", enabled: true, pressed: model.productVisible, puck: true},
                {id: "arcs", label: message("complex_mult_puck_arcs"), placement: "board", enabled: true, pressed: model.anglesVisible, puck: true},
            ],
            followView: this.followBox(),
        };
    }

    override drawnObject(id: string): {color: string; visible: boolean} | undefined {
        const drawn = this.drawn.get(id);
        if (!drawn) return undefined;
        // JSXGraph 1.14 has `evalVisProp` (it resolves function-valued attributes) but its typings do not declare it.
        const element = drawn as JXG.GeometryElement & {evalVisProp(name: string): unknown};
        return {color: String(element.evalVisProp("strokecolor")), visible: Boolean(element.evalVisProp("visible"))};
    }

    override performAction(id: string): void {
        const model = this.model;
        if (id === "product") runAs("learner", () => this.setProductVisible(!model.productVisible));
        else if (id === "arcs") runAs("learner", () => this.setAnglesVisible(!model.anglesVisible));
        else throw new Error("Unknown action");
    }

    protected override renderReadout(): React.ReactNode {
        const panel = this.functionPanel();
        return <>
            <FunctionStatus className="demo-status" dataAttribute="complex-status" lines={(panel.status ?? []).map(line => ({id: line.id, text: renderMessage(line.text)}))}/>
        </>;
    }
}

export default ComplexMultiplicationGraph;
