import {message, t} from "../../localization";
import React from "react";
import type {GraphDeclaration, LegendEntry, ParameterDeclaration, ViewMarks} from "../base/declare/graphDeclaration";
import type {ViewBox} from "../base/writes/viewAdapter";
import type {ParameterBinding} from "../base/writes/parameterArbiter";
import {DomainError} from "../functions/BaseFunctionGraph";
import {PuckOwned} from "../base/controls/PuckOwnership";
import {PolynomialBezierCurve} from "../../bezeg/impl/curve/polynomial-bezier-curve";
import {PointImpl} from "../../bezeg/impl/point/point-impl";
import BaseGraph, {BaseGraphState} from "../base/BaseGraph";
import {OnOffSwitch} from "../../inputs/OnOffSwitch";
import {GraphPalette, basisCurveColor, basisCurveDash} from "../styles/GraphPalette";
import {CountSetter} from "../../inputs/CountSetter";
import {LessonActionRegistry} from "../base/lesson/LessonActionRegistry";
import {CurveCollectionPresetData} from "../curves/curvePresetCollections";
import {bernsteinPresetCollection} from "../basics/collections";

export const BERNSTEIN_MAX_DEGREE = 5;

type ParametricCurve = readonly [x: (t: number) => number, y: (t: number) => number, ...parameterRange: number[]];

function connectCurves(c1: ParametricCurve, c2: ParametricCurve): [x: (t: number) => number, y: (t: number) => number] {
    const x = (t: number) => {
        if (t < 1 / 2) {
            const c = t * 2;
            return c1[0](c);
        } else {
            const c = t * 2 - 1;
            return c2[0](c);
        }
    };
    const y = (t: number) => {
        if (t < 1 / 2) {
            const c = t * 2;
            return c1[1](c);
        } else {
            const c = t * 2 - 1;
            return c2[1](c);
        }
    };
    return [x, y];
}


/**
 * The ids this graph declares: the degree (a board count puck; the lessons and the chapter prompts ask the learner to change it) and one
 * legend entry per function B_{i,n}. The stacked-area switch stays in Orodja (Prikaz): the lessons set it by a scene action and no step asks
 * the learner to flip it. The graph shows no values, so it declares no readouts.
 */
export type BernsteinIds = {
    param: 'bernstein-degree';
    row: never;
    note: never;
    legend: 'fn0' | 'fn1' | 'fn2' | 'fn3' | 'fn4' | 'fn5';
    section: never;
    action: never;
};

const LEGEND_IDS = ['fn0', 'fn1', 'fn2', 'fn3', 'fn4', 'fn5'] as const;

interface BernsteinGraphState extends BaseGraphState {
    n: number;
    isSumGraph: boolean;
    showLabels: boolean;
}

export class BernsteinGraph extends BaseGraph<BernsteinGraphState, CurveCollectionPresetData> {
    override getInitialState(): BernsteinGraphState {
        return {initialized: false, n: 2, isSumGraph: false, showLabels: false};
    }
    private jxgObjects: any = [];
    /** The curve (or filled region) drawn for each function, by index; the legend entries resolve to these. */
    private functionCurves: JXG.Curve[] = [];
    private padding = 0.1;
    /** The (n, isSumGraph) pair the board objects were last generated for; null when nothing is generated. */
    private generatedFor: {n: number, isSumGraph: boolean} | null = null;

    protected override onStateChange(prevState: Readonly<BernsteinGraphState>) {
        this.syncPolynomialsToState();
    }

    /** The scene is fully described by the scene state (the default preset is empty), so a restore regenerates from it. */
    protected override syncReplacedScene(): void {
        super.syncReplacedScene();
        this.syncPolynomialsToState();
    }

    /** Idempotent: generates the polynomials for the scene state unless they already are. */
    private syncPolynomialsToState() {
        if (!this.board || !this.graphSession?.isAlive) { return; }
        const {n, isSumGraph} = this.state;
        if (this.generatedFor !== null && this.generatedFor.n === n && this.generatedFor.isSumGraph === isSumGraph) { return; }
        this.generateBernsteinPolynomials(this.board, n, isSumGraph);
    }

    protected override lessonDefaultState(): BernsteinGraphState {
        return {initialized: true, n: 2, isSumGraph: false, showLabels: false};
    }

    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        registry.on('bernstein-degree', action => {
            const degree = action.degree;
            if (!Number.isInteger(degree) || degree < 0 || degree > BERNSTEIN_MAX_DEGREE) {
                throw new Error(`The Bernstein degree must be an integer from 0 to ${BERNSTEIN_MAX_DEGREE}.`);
            }
            this.setState({n: degree + 1});
            this.generateBernsteinPolynomials(this.board, degree + 1, this.generatedFor?.isSumGraph ?? this.state.isSumGraph);
        });
        registry.on('bernstein-stacked-area', action => {
            this.setState({isSumGraph: action.visible});
            this.generateBernsteinPolynomials(this.board, this.generatedFor?.n ?? this.state.n, action.visible);
        });
    }

    private removeGeneratedObjects(): void {
        const objects = [...new Set<any>(this.jxgObjects)]
            .filter(object => object?.board === this.board && this.board.objectsList.includes(object))
            .reverse();
        if (objects.length) this.board.removeObject(objects);
        this.jxgObjects = [];
        this.functionCurves = [];
    }

    override presetCollection() {
        return bernsteinPresetCollection;
    }

    protected override disposeFigureScene(): void {
        if (this.graphSession?.isAlive) this.removeGeneratedObjects();
        this.jxgObjects = [];
        this.generatedFor = null;
    }

    initialize(): void {
        this.generateBernsteinPolynomials(this.board, this.state.n, this.state.isSumGraph);
        this.boardView.setIntent([-this.padding, 1 + this.padding * 2, 1 + this.padding, -this.padding], {keepAspectRatio: true});
        this.board.fullUpdate();
    }

    setN(number: number) {
        if (this.state.n === number) {
            return;
        }
        this.setState({n: number});
        this.generateBernsteinPolynomials(this.board, number, this.state.isSumGraph);
    }

    generateBernsteinPolynomials(board: JXG.Board, n: number, isSumGraph: boolean) {
        this.removeGeneratedObjects();
        this.generatedFor = {n, isSumGraph};
        const numOfPolynoms = n;
        const polynoms: Array<(t: number) => number> = [];
        const jxgObjects = [];
        const curves: Array<JXG.Curve> = [];
        const drawn: Array<JXG.Curve> = [];

        for (let i = 0; i < numOfPolynoms; i++) {
            const points = Array(numOfPolynoms - 1).fill([0, 0]);
            points.splice(i, 0, [1, 0]);
            const anchor = [(0.6 - numOfPolynoms * 0.10) + 0.20 * i, 1.05];
            const bezierCurve = new PolynomialBezierCurve(points.map(point => new PointImpl(point[0], point[1])));
            if (isSumGraph && i > 0) {
                polynoms.push((t: number) => polynoms[i - 1](t) + bezierCurve.eval(t).X());
                board.update();
            } else {
                polynoms.push((t: number) => bezierCurve.eval(t).X());
            }
            if (isSumGraph) {
                if (i === 0) {
                    // Trace the lower edge in reverse so it meets the baseline
                    // at (1, 0) instead of drawing a diagonal across the region.
                    const c1: ParametricCurve = [(t: number) => 1 - t, (t: number) => polynoms[i](1 - t), 0, 1];
                    const c2: ParametricCurve = [(t: number) => 0, (t: number) => 1 - t, 0, 1];
                    const c3: ParametricCurve = [(t: number) => t, (t: number) => 0, 0, 1];

                    let c = connectCurves(connectCurves(c2, c3), c1);
                    if (n === 1) {
                        const c4: ParametricCurve = [(t: number) => 1, (t: number) => 1 - t, 0, 1];
                        const c5: ParametricCurve = [(t: number) => 1 - t, (t: number) => 1, 0, 1];
                        c = connectCurves(connectCurves(c2, c3), connectCurves(c4, c5));
                    }
                    let curve = board.create("curve", [(t: number) => c[0](t), (t: number) => c[1](t), 0, 1], {
                        strokeWidth: 0,
                        strokeColor: basisCurveColor(i),
                        fillColor: basisCurveColor(i),
                        fillOpacity: 0.42
                    });
                    curves.push(curve);
                    drawn.push(curve);
                } else if (i === numOfPolynoms - 1) {
                    let prevPolynom = polynoms[i - 1];
                    const c1: ParametricCurve = [(t: number) => t, (t: number) => prevPolynom(t), 0, 1];
                    const c2: ParametricCurve = [(t: number) => 1, (t: number) => t, 0, 1];
                    const c3: ParametricCurve = [(t: number) => 1 - t, (t: number) => 1, 0, 1];

                    let c = connectCurves(connectCurves(c2, c3), c1);
                    let curve = board.create("curve", [(t: number) => c[0](t), (t: number) => c[1](t), 0, 1], {
                        strokeWidth: 0,
                        strokeColor: basisCurveColor(i),
                        fillColor: basisCurveColor(i),
                        fillOpacity: 0.42
                    });
                    curves.push(curve);
                    drawn.push(curve);
                } else {
                    let prevPolynom = polynoms[i - 1];
                    const c1: ParametricCurve = [(t: number) => t, (t: number) => prevPolynom(t)];
                    const c2: ParametricCurve = [(t: number) => 1 - t, (t: number) => polynoms[i](1 - t)];
                    let c = connectCurves(c1, c2);
                    let curve = board.create("curve", [(t: number) => c[0](t), (t: number) => c[1](t), 0, 1], {
                        strokeWidth: 0,
                        strokeColor: basisCurveColor(i),
                        fillColor: basisCurveColor(i),
                        fillOpacity: 0.42
                    });
                    curves.push(curve);
                    drawn.push(curve);
                }

            } else {
                let curve = board.create("curve", [(t: number) => t, (t: number) => polynoms[i](t), 0, 1], {
                    strokeWidth: () => Math.max(1, this.displaySettings.strokeWidth * 0.82),
                    strokeColor: basisCurveColor(i),
                    dash: basisCurveDash(i)
                });
                jxgObjects.push(curve);
                drawn.push(curve);
                // let segment = board.create('segment', [[anchor[0], anchor[1]], [anchor[0] + 0.1, anchor[1]]], {
                //     strokeWidth: () => Contexts.strokeWidth,
                //     useMathJax: true,
                //     parse: false,
                //     color: basisCurveColor(i),
                //     fixed: true
                // })
                // jxgObjects.push(segment)

            }
            let text = board.create('text', [anchor[0] - 0.06, anchor[1], () => "$$B^{" + (n - 1) + "}_{" + i + "}(t)$$"], {
                useMathJax: true,
                color: GraphPalette.label,
                fontSize: () => this.displaySettings.fontSize - 5,
                visible: () => this.state.showLabels
            });
            jxgObjects.push(text);
        }
        this.jxgObjects.push(...curves, ...jxgObjects);
        this.functionCurves = drawn;

    }

    protected override workspaceGraphDisplay(): React.ReactNode {
        return <div className="inspector-group"><h3>{t("representation")}</h3>
            <OnOffSwitch checked={this.state.isSumGraph} onChange={checked => this.setIsSumGraph(checked)}
                         label={t("stacked_area_chart")}/></div>;
    }

    /** Parameter writes (ADR 0064). `bernstein-degree`: the degree n - 1 through the setter, refused outside 0 to 5. */
    protected override parameterBindings(): Readonly<Record<string, ParameterBinding>> {
        return {
            'bernstein-degree': {
                read: () => this.state.n - 1,
                apply: (value: unknown) => {
                    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > BERNSTEIN_MAX_DEGREE) {
                        throw new DomainError(message('bernstein_degree_refused', {value0: '0', value1: String(BERNSTEIN_MAX_DEGREE)}));
                    }
                    this.setN(value + 1);
                },
            },
        };
    }

    /**
     * Pure data from the state. Board: the degree (the lessons and chapter prompts ask for it). Orodja: the stacked-area switch (Prikaz).
     * One legend entry per function, named B_{i,n}, as a line, a dashed line or (stacked) a filled area. No readouts: the graph shows no values.
     */
    protected override declaration(): GraphDeclaration<BernsteinIds> {
        const parameters: ParameterDeclaration<BernsteinIds['param']>[] = [
            {key: 'bernstein-degree', kind: 'count', label: message('bernstein_degree_name'), symbol: 'n', placement: 'board', min: 0, max: BERNSTEIN_MAX_DEGREE},
        ];
        return {parameters, legend: this.legendEntries(), marks: this.viewMarks(), followView: this.followBox()};
    }

    private legendEntries(): LegendEntry<BernsteinIds>[] {
        const {n, isSumGraph} = this.state;
        return LEGEND_IDS.slice(0, n).map((id, i): LegendEntry<BernsteinIds> => ({
            id,
            label: message('bernstein_legend_fn', {value0: String(i), value1: String(n - 1)}),
            kind: isSumGraph ? 'area' : basisCurveDash(i) === 0 ? 'line' : 'dashed',
            object: id,
        }));
    }

    /** The curve or filled region a legend entry names, as the board holds it now. */
    override drawnObject(id: string): {color: string; visible: boolean} | undefined {
        const index = LEGEND_IDS.findIndex(candidate => candidate === id);
        const curve = index < 0 ? undefined : this.functionCurves[index];
        if (!curve) return undefined;
        // JSXGraph 1.14 has `evalVisProp` (it resolves function-valued attributes) but its typings do not declare it.
        const drawn = curve as typeof curve & {evalVisProp(name: string): unknown};
        return {color: String(drawn.evalVisProp(this.state.isSumGraph ? 'fillcolor' : 'strokecolor')), visible: Boolean(drawn.evalVisProp('visible'))};
    }

    /** The unit square holds every function and the stacked region (heights from 0 to 1 over t from 0 to 1). */
    private viewMarks(): ViewMarks {
        return {must: [{kind: 'box', left: 0, top: 1, right: 1, bottom: 0}]};
    }

    /** The box the initial view frames: the unit square with its padding. */
    private followBox(): ViewBox {
        return [-this.padding, 1 + this.padding * 2, 1 + this.padding, -this.padding];
    }

    override performAction(_id: string): void {
        throw new Error('Unknown action');
    }

    override getGraphCommands(): JSX.Element[] {
        return super.getGraphCommands().concat(<PuckOwned key="degree" param="bernstein-degree"><div><CountSetter min={0} max={5} onPlus={() => this.setN(this.state.n + 1)}
                                                            label={t("polynomial_degree_label")} n={this.state.n - 1}
                                                            onSet={degree => this.setN(degree + 1)}
                                                            onMinus={() => this.setN(this.state.n - 1)}/></div></PuckOwned>);
    }

    /** The scene is described by its scene state alone: no curves. */
    defaultPreset(): CurveCollectionPresetData {
        return [];
    }

    private setIsSumGraph(checked: boolean) {
        this.setState({isSumGraph: checked});
        this.generateBernsteinPolynomials(this.board, this.state.n, checked);
    }
}
