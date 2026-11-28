import {BaseSplineCurveGraph} from "./BaseSplineCurveGraph";
import {BaseGraphStates} from "../../base/BaseCurveGraph";
import {CurveCollectionPresetData} from "../curvePresetCollections";
import {c1SplinePresetCollection} from "./collections";

/** The route's default scene; the curvature comb Demonstration starts its C1 spline from the same data. */
export function c1SplineDefaultPreset(): CurveCollectionPresetData {
    return [["JSXQuadraticC1SplineCurve", {
        "points": [[-4, 3], [-4, -3], [-1, -3], [-1, 3], [3, 3], [4, -3]], "degree": 2, "continuity": 1, "state": {
            "showingJxgPoints": true, "showingControlPolygon": false, "showingConvexHull": false
        }
    }]];
}

class C1SplineGraph extends BaseSplineCurveGraph<BaseGraphStates> {

    defaultPreset(): CurveCollectionPresetData {
        return c1SplineDefaultPreset();
    }

    /** Task 08: the first converted spline graph (legend, control polygon and hull pucks, view marks). */
    protected override declaresSplineWorkspace(): boolean { return true; }
    /** The lesson asks the learner to hide and show the derived points: a switch puck. */
    protected override splineHideFixedPuck(): boolean { return true; }

    override presetCollection() {
        return c1SplinePresetCollection;
    }
}

export default C1SplineGraph;
