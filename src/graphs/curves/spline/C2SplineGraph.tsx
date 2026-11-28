import {BaseSplineCurveGraph} from "./BaseSplineCurveGraph";
import {BaseGraphStates} from "../../base/BaseCurveGraph";
import {CurveCollectionPresetData} from "../curvePresetCollections";
import {c2SplinePresetCollection} from "./collections";

/** The route's default scene; the curvature comb Demonstration starts its C2 spline from the same data. */
export function c2SplineDefaultPreset(): CurveCollectionPresetData {
    return [["JSXQubicC2SplineCurve", {
        "points": [[-2.7, 1.8], [-4.7, 0.35], [-4.3, -3], [1, -2], [0.2, 1.8], [4, 1], [4.5, -2.3]],
        "degree": 3,
        "continuity": 3,
        "state": {
            "showingJxgPoints": true, "showingControlPolygon": false, "showingConvexHull": false
        }
    }]];
}

class Graph extends BaseSplineCurveGraph<BaseGraphStates> {

    override presetCollection() {
        return c2SplinePresetCollection;
    }

    defaultPreset(): CurveCollectionPresetData {
        return c2SplineDefaultPreset();
    }

    /** Task 08: the second converted spline graph (legend, control polygon and hull pucks, view marks, followView). */
    protected override declaresSplineWorkspace(): boolean { return true; }
    /** The lesson asks the learner to hide and show the derived points: a switch puck. */
    protected override splineHideFixedPuck(): boolean { return true; }


}

export default Graph;
