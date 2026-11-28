import {message, t} from "../../../localization";
import type {GraphDeclaration, ParameterDeclaration} from "../../base/declare/graphDeclaration";
import type {ParameterBinding} from "../../base/writes/parameterArbiter";
import {PuckOwned, PuckOwnedGroup} from "../../base/controls/PuckOwnership";
import {DomainError} from "../../functions/BaseFunctionGraph";
import {BaseSplineCurveGraph} from "../spline/BaseSplineCurveGraph";
import {GraphPalette} from "../../styles/GraphPalette";
import {BaseGraphStates} from "../../base/BaseCurveGraph";
import React from "react";
import Slider from "../../../inputs/Slider";
import {CountSetter} from "../../../inputs/CountSetter";
import {LessonActionRegistry} from "../../base/lesson/LessonActionRegistry";
import {CurveCollectionPresetData} from "../curvePresetCollections";
import {splineParameterizationPresetCollection} from "./collections";

import {
    PARAMETERIZATION_ALPHA_MAX,
    PARAMETERIZATION_ALPHA_MIN,
    SPLINE_ALPHA_MAX_SAMPLES,
    SPLINE_ALPHA_MIN_SAMPLES,
} from "./parametrisationLimits";

interface SplineAlphaParamGraphStates extends BaseGraphStates {
    numberOfPoints: number;
    alpha: number;
}

class Graph extends BaseSplineCurveGraph<SplineAlphaParamGraphStates> {
    /** Sample markers owned by this graph; control points belong to the curve objects and are never listed here. */
    private sampleMarkers: JXG.Point[] = [];

    protected override onStateChange(prevState: Readonly<SplineAlphaParamGraphStates>) {
        if (prevState === this.state) { return; }
        this.syncCurveToState();
    }

    /** An imported curve takes α from the scene state, and its sample markers are rebuilt on it. */
    protected override syncReplacedScene(): void {
        super.syncReplacedScene();
        this.syncCurveToState();
    }

    /** Idempotent: brings the curve's α and the sample markers in line with the scene state. */
    private syncCurveToState() {
        if (!this.board || !this.graphSession?.isAlive || !this.getFirstJxgCurve()) { return; }
        if (this.getFirstCurve().getAlpha() !== this.state.alpha) {
            this.getFirstCurve().setAlpha(this.state.alpha);
            this.boardUpdate();
        }
        if (!this.samplesAreCurrent(this.state.numberOfPoints)) {
            this.regenerateSamples(this.state.numberOfPoints);
        }
    }

    private samplesAreCurrent(count: number): boolean {
        return this.sampleMarkers.length === count
            && this.sampleMarkers.every(point => this.board.objectsList.includes(point));
    }

    private regenerateSamples(count: number) {
        this.board.suspendUpdate();
        try {
            this.clearPoints();
            this.generateParamPoints(count);
        } finally {
            this.unsuspendBoardUpdate();
        }
    }

    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        registry.on('parameterization-alpha', action => {
            const value = action.value;
            if (typeof value !== 'number' || !Number.isFinite(value) || value < PARAMETERIZATION_ALPHA_MIN || value > PARAMETERIZATION_ALPHA_MAX) {
                throw new Error(`The parameter α must be a number from ${PARAMETERIZATION_ALPHA_MIN} to ${PARAMETERIZATION_ALPHA_MAX}.`);
            }
            this.getFirstCurve().setAlpha(value);
            this.setState({alpha: value});
            this.boardUpdate();
        });
        registry.on('parameterization-samples', action => {
            const count = action.count;
            if (!Number.isInteger(count) || count < SPLINE_ALPHA_MIN_SAMPLES || count > SPLINE_ALPHA_MAX_SAMPLES) {
                throw new Error(`The number of sample points must be an integer from ${SPLINE_ALPHA_MIN_SAMPLES} to ${SPLINE_ALPHA_MAX_SAMPLES}.`);
            }
            this.setState({numberOfPoints: count});
            this.regenerateSamples(count);
        });
    }

    protected override disposeFigureScene(): void {
        super.disposeFigureScene();
        this.sampleMarkers = [];
    }

    override getInitialState() {
        return {
            ...super.getInitialState(),
            numberOfPoints: 25,
            alpha: 0.5,
        };
    }


    override presetCollection() {
        return splineParameterizationPresetCollection;
    }


    protected override declaresSplineWorkspace(): boolean { return true; }

    /**
     * Construction first: α and the sample count are board pucks (the step "Z drsnikom α preleti vrednosti" sweeps α; the chapter prompt
     * names "Parameter α" and "Število točk"). "Skrij fiksne točke" stays in Orodja: no step of this lesson asks to flip it.
     */
    protected override workspaceEdit(): React.ReactNode {
        return <>{this.state.initialized && <PuckOwnedGroup params={['param-alpha', 'param-count']} className="inspector-group"><h3>{t("construction")}</h3>
            <PuckOwned param="param-alpha">{this.alphaParamSlider()}</PuckOwned>
            <PuckOwned param="param-count">{this.numberOfPointsSlider()}</PuckOwned></PuckOwnedGroup>}
            {super.workspaceEdit()}</>;
    }

    protected override parameterBindings(): Readonly<Record<string, ParameterBinding>> {
        return {
            ...super.parameterBindings(),
            'param-alpha': {
                read: () => this.state.alpha,
                apply: (value: unknown) => {
                    if (typeof value !== 'number' || !Number.isFinite(value) || value < PARAMETERIZATION_ALPHA_MIN || value > PARAMETERIZATION_ALPHA_MAX) {
                        throw new DomainError(message('param_alpha_refused', {value0: String(PARAMETERIZATION_ALPHA_MIN), value1: String(PARAMETERIZATION_ALPHA_MAX)}));
                    }
                    this.setAlpha(value);
                },
            },
            'param-count': {
                read: () => this.state.numberOfPoints,
                apply: (value: unknown) => {
                    if (typeof value !== 'number' || !Number.isInteger(value) || value < SPLINE_ALPHA_MIN_SAMPLES || value > SPLINE_ALPHA_MAX_SAMPLES) {
                        throw new DomainError(message('param_samples_refused', {value0: String(SPLINE_ALPHA_MIN_SAMPLES), value1: String(SPLINE_ALPHA_MAX_SAMPLES)}));
                    }
                    this.setNumberOfPoints(value);
                },
            },
        };
    }

    /** The spline declaration plus the weight α and the sample count as board pucks. */
    protected override declaration(): GraphDeclaration | undefined {
        const base = super.declaration();
        if (!base) return undefined;
        const mine: ParameterDeclaration[] = [
            {key: 'param-alpha', kind: 'range', label: message('param_alpha_name'), symbol: '\\alpha', placement: 'board', min: PARAMETERIZATION_ALPHA_MIN, max: PARAMETERIZATION_ALPHA_MAX, step: 0.01, maxDecimals: 2},
            {key: 'param-count', kind: 'count', label: message('number_of_points'), symbol: 'N', placement: 'board', min: SPLINE_ALPHA_MIN_SAMPLES, max: SPLINE_ALPHA_MAX_SAMPLES},
        ];
        return {...base, parameters: [...(base.parameters ?? []), ...mine]};
    }

    setAlpha(alpha: number) {
        this.board.suspendUpdate();
        this.setState({alpha: alpha});
        this.getFirstCurve().setAlpha(alpha);
        this.unsuspendBoardUpdate();
    }

    clearPoints() {
        const owned = new Set<JXG.Point>(this.sampleMarkers);
        const present = this.sampleMarkers.filter(point => this.board.objectsList.includes(point)).reverse();
        if (present.length) this.board.removeObject(present);
        this.graphJXGPoints = this.graphJXGPoints.filter(point => !owned.has(point));
        this.sampleMarkers = [];
    }

    setNumberOfPoints(numberOfPoints: number) {
        this.setState({numberOfPoints: numberOfPoints});
        this.regenerateSamples(numberOfPoints);
    }

    alphaParamSlider() {
        return <div><Slider customText={t("parameter_alpha")} min={PARAMETERIZATION_ALPHA_MIN} max={PARAMETERIZATION_ALPHA_MAX} step={0.01} value={this.state.alpha}
                             onChange={(alpha) => this.setAlpha(alpha)}/></div>;
    }

    numberOfPointsSlider() {
        return <div><CountSetter label={t("number_of_points")} n={this.state.numberOfPoints} min={SPLINE_ALPHA_MIN_SAMPLES} max={SPLINE_ALPHA_MAX_SAMPLES}
                                 onPlus={() => this.setNumberOfPoints(Math.min(SPLINE_ALPHA_MAX_SAMPLES, this.state.numberOfPoints + 1))}
                                 onMinus={() => this.setNumberOfPoints(Math.max(SPLINE_ALPHA_MIN_SAMPLES, this.state.numberOfPoints - 1))}
                                 onSet={count => count >= SPLINE_ALPHA_MIN_SAMPLES && count <= SPLINE_ALPHA_MAX_SAMPLES ? (this.setNumberOfPoints(count), true) : false}/>
        </div>;
    }

    defaultPreset(): CurveCollectionPresetData {
        return [["JSXQubicC2SplineCurve", {
            "points": [[-3.2, 0], [-4.2, -1], [-1.7, -1], [1.3, 1.8], [3.5, 1.9], [4.3, 0.5], [3.8, -1], [-0.5, -4], [-3.7, -4]],
            "state": {
                "showingJxgPoints": true, "showingControlPolygon": false, "showingConvexHull": false, hideFixed: true
            }
        }]];
    }

    generateParamPoints(numberOfPoints: number = this.state.numberOfPoints) {
        const dt = 1 / (numberOfPoints + 1);
        for (let i = 1; i <= numberOfPoints; i++) {
            let point = this.createJSXGraphPoint(() => this.getFirstCurve()!.eval(i * dt).X(), () => this.getFirstCurve()!.eval(i * dt).Y(), {
                ...this.styles.point.default,
                size: () => this.displaySettings.pointSize * 0.7,
                fillColor: GraphPalette.parameterSample,
            });
            this.sampleMarkers.push(point.point);
            // Keep the outline as a post-creation override; JSXGraph merges color and strokeColor unreliably.
            point.point.setAttribute({strokeWidth: () => this.displaySettings.pointSize / 5, strokeColor: GraphPalette.pointOutline});
        }
    }

}

export default Graph;
