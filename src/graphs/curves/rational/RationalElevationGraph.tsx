import React from 'react';

import {BaseRationalCurveGraph} from "./BaseRationalCurveGraph";
import {CurveOperation} from "../../base/controls/BezierCurveControls";
import {Attributes} from "../../attributes/Attributes";
import {BaseGraphStates} from "../../base/BaseCurveGraph";
import type {GraphDeclaration} from "../../base/declare/graphDeclaration";
import {watchedBox} from "../bezier/watchedBox";
import {LessonActionRegistry} from "../../base/lesson/LessonActionRegistry";
import {degreeElevationAction} from "../../base/lesson/curveLessonActions";
import {CurveCollectionPresetData} from "../curvePresetCollections";
import {rationalElevationPresetCollection} from "./collections";

class Graph extends BaseRationalCurveGraph<BaseGraphStates> {

    protected override workspaceConstructionFirst() { return true; }
    /**
     * Task 08 (lane L57): the board workspace (legend, view marks, display pucks). No lesson step asks the learner to set a value
     * (the scenes elevate and show the weights), so there is no parameter puck; "Dvigni stopnjo" stays the Orodja operation.
     */
    protected override declaresRationalWorkspace() { return true; }

    protected override declaration(): GraphDeclaration | undefined {
        const common = super.declaration();
        // Elevation keeps the curve and its new control points lie in the hull of the old ones, so the watched box follows the marks.
        return common && {...common, followView: watchedBox(common.marks)};
    }

    /** The curve operations stay disabled on every imported curve; the adapter attributes are not in its DTO. */
    protected override syncReplacedScene(): void {
        super.syncReplacedScene();
        this.getFirstJxgCurve()?.setAttributes(Attributes.bezierDisabled);
    }

    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        registry.use(degreeElevationAction(() => this.elevate()));
    }

    elevate() {
        this.board.suspendUpdate();
        this.getFirstJxgCurve().elevate();
        this.unsuspendBoardUpdate();
    }

    override getGraphCommands(): JSX.Element[] {
        return super.getGraphCommands().concat([<CurveOperation key="elevation" curve={this.getFirstJxgCurve()} tool="elevation" permanentPreview
            onChanged={() => this.store.notify()} onApply={() => this.elevate()}/>]);
    }

    defaultPreset(): CurveCollectionPresetData {
        return [["JSXRationalBezierCurve", {
            "points": [[-4, -3], [-3, 3], [3, 3], [4, -3]], "weights": [1, 2, 1, 1], "state": {
                "showingJxgPoints": true,
                "showingControlPolygon": false,
                "showingConvexHull": false,
                "subdivisionT": 0.5,
                "extrapolationT": 1.2,
                "showingWeights": false,
                "weightNumber": 1,
                "showingFarinPoints": false
            }
        }]];
    }

    override presetCollection() {
        return rationalElevationPresetCollection;
    }
}

export default Graph;
