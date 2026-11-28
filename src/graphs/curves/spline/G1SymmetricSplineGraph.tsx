import React from "react";
import {BaseSplineCurveGraph} from "./BaseSplineCurveGraph";
import {BaseGraphStates} from "../../base/BaseCurveGraph";
import Slider from "../../../inputs/Slider";
import {t} from "../../../localization";
import {PuckOwned, PuckOwnedGroup} from "../../base/controls/PuckOwnership";
import {LessonActionRegistry} from "../../base/lesson/LessonActionRegistry";
import {validateSplineBeta} from "./splineBetaAction";
import {CurveCollectionPresetData} from "../curvePresetCollections";
import {g1SymmetricSplinePresetCollection} from "./collections";

export const G1_SYMMETRIC_BETA_MIN = 0.01;
export const G1_SYMMETRIC_BETA_MAX = 0.99;

interface G1SymmetricSplineGraphStates extends BaseGraphStates {
    /** Bumped when lesson actions change β; part of the saved scene state. The sliders read the model values while rendering. */
    betaRevision?: number;
}

class Graph extends BaseSplineCurveGraph<G1SymmetricSplineGraphStates> {

    protected override workspaceConstructionFirst() { return true; }

    /** Task 08: converted spline graph (legend, control polygon and hull pucks, view marks with the computed junctions, followView). The hide-fixed switch and the b parameters are board pucks (the lessons ask for them). */
    protected override declaresSplineWorkspace(): boolean { return true; }
    protected override splineHideFixedPuck(): boolean { return true; }
    protected override splineBetaPucks() { return {count: 3, min: G1_SYMMETRIC_BETA_MIN, max: G1_SYMMETRIC_BETA_MAX}; }

    /** The Construction card holds only the b sliders: once the pucks own them all, no empty card is left. */
    protected override workspaceConstructionGroup(): React.ReactNode {
        const keys = this.getFirstCurve().getBs().map((_, i) => `param-b-${i}`);
        return <PuckOwnedGroup params={keys}>{super.workspaceConstructionGroup()}</PuckOwnedGroup>;
    }

    override getGraphCommands(): JSX.Element[] {
        return this.state.initialized ? super.getGraphCommands().concat(this.getBiSetters()
        ) : [];
    }

    defaultPreset(): CurveCollectionPresetData {
        return [["JSXSymmetricQuadraticG1SplineCurve", {
            "points": [[-4, 3], [-4, -3], [-1, -3], [-1, 3], [3, 3], [4, -3]], "state": {
                "showingJxgPoints": true, "showingControlPolygon": false, "showingConvexHull": false
            }
        }]];
    }

    override presetCollection() {
        return g1SymmetricSplinePresetCollection;
    }

    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        registry.on('spline-beta', action => {
            const curve = this.getFirstCurve();
            validateSplineBeta(action.index, action.value, curve ? curve.getNumOfBs() : 0, G1_SYMMETRIC_BETA_MIN, G1_SYMMETRIC_BETA_MAX);
            curve.setB(action.index, action.value);
            this.setState(state => ({betaRevision: (state.betaRevision ?? 0) + 1}));
            this.boardUpdate();
        });
    }

    private getBiSetters() {
        return this.getFirstCurve().getBs().map(
            (b, i) => <PuckOwned key={i} param={this.splineBetaKey(i)}><div>
                <Slider customText={`${t('spline_parameter_b')} ${i + 1}`} value={b} min={G1_SYMMETRIC_BETA_MIN} max={G1_SYMMETRIC_BETA_MAX}
                        onChange={(val) => this.changeBi(i, val)}/></div></PuckOwned>
        );
    }

    private changeBi(i: number, val: number) {
        this.getFirstCurve().setB(i, val);
        this.boardUpdate();
        this.store.notify();
    }


}

export default Graph;
