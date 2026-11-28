import {message} from "../../../localization";
import {BaseRationalCurveGraph} from "./BaseRationalCurveGraph";
import {BaseGraphStates, type BaseCurveIds} from "../../base/BaseCurveGraph";
import type {GraphDeclaration, LegendEntry} from "../../base/declare/graphDeclaration";
import type {ParameterBinding} from "../../base/writes/parameterArbiter";
import {DomainError} from "../../functions/BaseFunctionGraph";
import {watchedBox} from "../bezier/watchedBox";
import {LessonActionRegistry} from "../../base/lesson/LessonActionRegistry";
import {CurveCollectionPresetData} from "../curvePresetCollections";

export const MIN_CIRCLE_PIECES = 3;
export const MAX_CIRCLE_PIECES = 12;

/** The ids of the circle declaration: the common curve ids plus the piece-count parameter and a compact legend of the pieces. */
export type CircleIds = Omit<BaseCurveIds, "param" | "legend"> & {
    param: "circle-pieces";
    legend: BaseCurveIds["legend"] | "pieces" | "control-points";
};

class RationalBezierCurveGraph extends BaseRationalCurveGraph<BaseGraphStates> {
    defaultPreset(): CurveCollectionPresetData {
        return [];
    }

    /** The default preset is empty: a scene without pieces gets the three default pieces, generated on a clean board. */
    protected override syncReplacedScene(): void {
        super.syncReplacedScene();
        if (this.jxgCurves.length === 0) {
            this.generateCurves(3);
        }
    }

    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        registry.on('circle-pieces', action => {
            const count = action.count;
            if (typeof count !== 'number' || !Number.isInteger(count) || count < MIN_CIRCLE_PIECES || count > MAX_CIRCLE_PIECES) {
                throw new Error(`The number of circle pieces must be a whole number from ${MIN_CIRCLE_PIECES} to ${MAX_CIRCLE_PIECES}.`);
            }
            this.setN(count);
        });
    }

    /**
     * Task 08 (lane L48): the board workspace. The number of arcs is a count puck (the chapter prompt asks the learner to change it;
     * the lesson steps set it by scene), so Orodja has no construction group. The legend is compact: up to 12 pieces would give 24
     * entries, so the pieces are one entry. The minimum is 3: for n = 2 the half-angle is pi/2, cos(pi/2) is about 0, so the middle
     * weight vanishes and the middle control point r / cos(alpha) lies at about 1e16 (a point at infinity).
     */
    protected override declaresRationalWorkspace() { return true; }

    protected override parameterBindings(): Readonly<Record<string, ParameterBinding>> {
        return {
            "circle-pieces": {
                read: () => this.jxgCurves.length,
                apply: (value: unknown) => {
                    if (typeof value !== "number" || !Number.isInteger(value) || value < MIN_CIRCLE_PIECES || value > MAX_CIRCLE_PIECES) {
                        throw new DomainError(message("circle_pieces_refused", {value0: String(MIN_CIRCLE_PIECES), value1: String(MAX_CIRCLE_PIECES)}));
                    }
                    this.setN(value);
                },
            },
        };
    }

    protected override declaration(): GraphDeclaration<CircleIds> | undefined {
        const common = this.commonCurveDeclaration();
        const legend: LegendEntry<CircleIds>[] = [
            {id: "pieces", label: message("circle_pieces_legend"), kind: "line", object: "curve-0"},
            {id: "control-points", label: message("control_points"), kind: "point", object: "control-points-0"}];
        return {...common, legend, followView: watchedBox(common.marks),
            parameters: [{key: "circle-pieces", kind: "count", label: message("rational_circle_arc_count"), symbol: "n", placement: "board", min: MIN_CIRCLE_PIECES, max: MAX_CIRCLE_PIECES}]};
    }

    private generateCurves(n: number) {
        const r = 3;
        const alpha = Math.PI / n;
        const R = r / Math.cos(alpha);
        const evenPoints = [];
        const oddPoints = [];
        for (let i = 0; i <= n; i++) {
            evenPoints.push([r * Math.sin(2 * i * alpha), -r * Math.cos(2 * i * alpha)]);
            oddPoints.push([R * Math.sin((2 * i + 1) * alpha), -R * Math.cos((2 * i + 1) * alpha)]);
        }
        // n=2 is degenerate (middle points at infinity), hence MIN_CIRCLE_PIECES = 3.

        for (let i = 0; i <= n - 1; i++) {
            const p1 = evenPoints[i];
            const p2 = oddPoints[i];
            const p3 = evenPoints[i + 1];
            const w = [1, Math.cos(alpha), 1];
            this.createRationalJSXBezierCurve([p1, p2, p3], w);
        }
        this.boardUpdate();
    }

    private setN(n: number) {
        if (n < MIN_CIRCLE_PIECES || n > MAX_CIRCLE_PIECES) {
            return;
        }
        this.board.suspendUpdate();
        try {
            this.disposeFigureScene();
            this.generateCurves(n);
        } finally {
            this.board.unsuspendUpdate();
        }
        this.refreshWorkspace();
    }
}

export default RationalBezierCurveGraph;
