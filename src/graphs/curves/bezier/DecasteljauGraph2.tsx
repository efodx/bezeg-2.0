import React from 'react';


import {message} from "../../../localization";
import {BaseGraphStates, type BaseCurveIds} from "../../base/BaseCurveGraph";
import type {GraphDeclaration, LegendEntry} from "../../base/declare/graphDeclaration";
import type {ParameterBinding} from "../../base/writes/parameterArbiter";
import {runAs} from "../../base/writes/writeSource";
import {watchedBox} from "./watchedBox";
import {TransientState} from "../../base/BaseGraph";
import {BaseBezierCurveGraph} from "../../base/BaseBezierCurveGraph";
import {Attributes} from "../../attributes/Attributes";
import {AnimationDriver} from "../../../learning/runtime/animation";
import {LiveParameter} from "./decasteljauLiveParameter";
import {DecasteljauAnimationControls, DecasteljauAnimationStatus} from "./DecasteljauAnimationControls";
import {PolynomialBezierCurve} from "../../../bezeg/impl/curve/polynomial-bezier-curve";
import {LessonActionRegistry} from "../../base/lesson/LessonActionRegistry";
import {Point} from "../../../bezeg/api/point/point";
import {onlyParameterStateChanged, PARAMETER_PUBLISH_INTERVAL_MS, statusAfterSceneReplacement} from "./decasteljauParameter";
import {CurveCollectionPresetData} from "../curvePresetCollections";
import {decasteljauAlternativePresetCollection} from "./collections";

interface DecasteljauGraphStates extends BaseGraphStates {
    t: number,
    v: number,
    animationStatus: DecasteljauAnimationStatus
}

/** The ids of the alternative recursion's declaration: the common curve ids plus t (as De Casteljau's), Play and Reset, and the helper objects. */
export type DecasteljauAlternativeIds = Omit<BaseCurveIds, "param" | "action" | "legend"> & {
    param: "decasteljau-t";
    action: BaseCurveIds["action"] | "play" | "reset";
    legend: BaseCurveIds["legend"] | "helper-first" | "helper-second" | "helper-segment" | "helper-point";
};

class DecasteljauGraph extends BaseBezierCurveGraph<DecasteljauGraphStates> {
    /** Task 08 (lane L48): the board workspace (legend, view marks, the t puck with Play and Reset, the common display pucks). */
    protected override declaresCurveWorkspace(): boolean { return true; }
    /** The t puck follows the playing parameter (PuckLiveValues). */
    puckLiveValue(key: string): LiveParameter | undefined { return key === "decasteljau-t" ? this.liveParameter : undefined; }
    /** Typed coordinates for the draggable control points (shared edit-only list). */
    protected override workspaceTypedPoints() { return true; }
    /** Play and the parameter lead Edit and stay while a curve is selected (graph-control first use). */
    protected override workspaceConstructionFirst() { return true; }
    /**
     * Deliberate drawing cache of the scene-store `t`: playback draws every frame but publishes `t` at a display
     * cadence, so this runs ahead of the store while playing. Saved scenes use it (`sceneGraphState`), and every scene
     * replacement resets it from the restored `t` (`syncReplacedScene`).
     */
    private parameter = 0.5;
    private publishedParameter?: number;
    /** The playing parameter for the controls; frames report here and the scene store is written at state changes only. */
    private liveStore?: LiveParameter;
    /** Created on first use: scene replacement can reach it before this subclass's fields are initialised. */
    private get liveParameter(): LiveParameter { return this.liveStore ??= new LiveParameter(); }
    private lastPublishTime = -Infinity;

    private readonly animation = new AnimationDriver((delta, time) => {
        const advanced = this.parameter + 0.015 * this.state.v * delta / 100 * 2;
        const next = advanced > 1 ? 0 : advanced;
        this.drawParameter(next);
        if (time - this.lastPublishTime >= PARAMETER_PUBLISH_INTERVAL_MS) {
            this.lastPublishTime = time;
            this.liveParameter.report(next);
        }
    }).useLease({
        // Frames write `decasteljau-t` under a lease, as De Casteljau's; when a higher write takes it, the control shows the run paused.
        arbiter: () => this.parameters,
        keys: ["decasteljau-t"],
        onInterrupted: () => {
            if (this.state.animationStatus === "playing") this.setParameter(this.parameter, "paused");
        },
    });

    override getInitialState(): DecasteljauGraphStates {
        return {...super.getInitialState(), t: 0.5, v: 1, animationStatus: "ready"};
    }

    protected override onStateChange(prevState: Readonly<DecasteljauGraphStates>) {
        if (prevState === this.state) { return; }
        if (prevState.selectedCurveOption !== this.state.selectedCurveOption) this.pausePlayback();
        // A published playback value may lag the drawn parameter; only external values move it.
        const parameterChanged = this.state.t !== prevState.t && this.state.t !== this.publishedParameter;
        if (parameterChanged) this.parameter = this.state.t;
        if (!onlyParameterStateChanged(prevState, this.state)) {
            this.board.suspendUpdate();
            this.getFirstJxgCurve().setDecasteljauT(this.parameter);
            this.unsuspendBoardUpdate();
        } else if (parameterChanged) {
            this.drawParameter(this.parameter);
        }
    }

    protected override sceneGraphState(): DecasteljauGraphStates {
        return {...super.sceneGraphState(), t: this.parameter};
    }

    /**
     * Playback is transient: every scene replacement ends it. A scene saved during playback (a checkpoint, a Preset or a
     * batch entry scene) is shown paused at its parameter, never as playing without a running driver.
     */
    protected override restoreTransientState(saved: TransientState | undefined): void {
        super.restoreTransientState(saved);
        this.animation.stop();
        const animationStatus = statusAfterSceneReplacement(this.state.animationStatus);
        if (animationStatus !== this.state.animationStatus) this.setState({animationStatus});
    }

    /** A replaced scene is drawn at its own parameter, with no playback value left over from the previous scene. */
    protected override syncReplacedScene(): void {
        super.syncReplacedScene();
        this.publishedParameter = undefined;
        this.lastPublishTime = -Infinity;
        this.liveParameter.report(undefined);
        this.drawParameter(this.state.t);
    }

    /** Draws a parameter-only change with an ordinary board update. */
    private drawParameter(t: number) {
        this.parameter = t;
        const curve = this.getFirstJxgCurve();
        if (!curve || !this.graphSession?.isAlive) return;
        curve.setDecasteljauT(t);
        this.boardUpdate();
    }

    /** Draws and publishes a parameter chosen outside playback. */
    private setParameter(t: number, animationStatus: DecasteljauAnimationStatus, callback?: () => void) {
        this.drawParameter(t);
        this.publishedParameter = t;
        this.liveParameter.report(animationStatus === "playing" ? t : undefined);
        this.setState({t, animationStatus}, callback);
    }

    defaultPreset(): CurveCollectionPresetData {
        return [["JSXBezierCurve", {
            "points": [[-4, -3], [-3, 2], [0, 3], [3, 2], [4, -3]], "state": {
                "showingJxgPoints": true,
                "showingControlPolygon": false,
                "showingConvexHull": false,
                "showingDecasteljauScheme": false,
                "subdivisionT": 0.5,
                "decasteljauT": 0.5,
                "extrapolationT": 1.2
            }
        }]];
    }


    override presetCollection() {
        return decasteljauAlternativePresetCollection;
    }

    override initialize() {
        super.initialize();
        this.bindSceneToFirstCurve();
        this.boardUpdate();
    }

    /** Presets, lesson scenes and checkpoints replace the curve objects without calling initialize(). */
    override importPresetData(data: CurveCollectionPresetData) {
        super.importPresetData(data);
        this.bindSceneToFirstCurve();
    }

    /** Auxiliary board objects (helper points, segment, interpolating curves, main point) owned by this graph. */
    private helperObjects: any[] = [];
    /** The helper objects a legend entry names, as the board holds them now. */
    private helperRoles: Partial<Record<"helper-first" | "helper-second" | "helper-segment" | "helper-point", JXG.GeometryElement>> = {};

    // ---- Declaration (task 08, lane L48) ------------------------------------------------------------------------------

    /** Parameter writes: key `decasteljau-t`, as De Casteljau's. A learner seek pauses a running playback. */
    protected override parameterBindings(): Readonly<Record<string, ParameterBinding>> {
        // While playing, the drawn parameter runs ahead of the store; otherwise the store's `t` is the value.
        const read = () => this.animation.isRunning() ? this.parameter : this.state.t;
        return {"decasteljau-t": {read, apply: (value: number) => this.changeParameter(value)}};
    }

    protected override declaration(): GraphDeclaration<DecasteljauAlternativeIds> | undefined {
        if (!this.declaresCurveWorkspace()) return undefined;
        const common = this.commonCurveDeclaration();
        const {t: value, animationStatus} = this.state;
        const playing = animationStatus === "playing";
        const atStart = animationStatus === "ready" && value === 0;
        const helpers = this.helperRoles;
        const legend: LegendEntry<DecasteljauAlternativeIds>[] = [...(common.legend ?? []),
            ...(helpers["helper-first"] ? [{id: "helper-first" as const, label: message("decasteljau_alt_legend_first"), kind: "line" as const, object: "helper-first"}] : []),
            ...(helpers["helper-second"] ? [{id: "helper-second" as const, label: message("decasteljau_alt_legend_second"), kind: "line" as const, object: "helper-second"}] : []),
            ...(helpers["helper-segment"] ? [{id: "helper-segment" as const, label: message("decasteljau_alt_legend_segment"), kind: "line" as const, object: "helper-segment"}] : []),
            ...(helpers["helper-point"] ? [{id: "helper-point" as const, label: message("decasteljau_alt_legend_point"), kind: "point" as const, object: "helper-point"}] : [])];
        return {...common, legend, followView: watchedBox(common.marks),
            parameters: [{key: "decasteljau-t", kind: "range", label: message("animation_parameter"), symbol: "t", placement: "board", min: 0, max: 1, step: 0.01, maxDecimals: 2}],
            actions: [...(common.actions ?? []),
                {id: "play", label: message("play"), placement: "board", enabled: true, pressed: playing},
                {id: "reset", label: message("reset"), placement: "board", enabled: !atStart || playing}]};
    }

    override drawnObject(id: string): {color: string; visible: boolean} | undefined {
        if (id !== "helper-first" && id !== "helper-second" && id !== "helper-segment" && id !== "helper-point") return super.drawnObject(id);
        const element = this.helperRoles[id];
        if (!element) return undefined;
        // JSXGraph 1.14 has `evalVisProp` (it resolves function-valued attributes) but its typings do not declare it.
        const drawn = element as JXG.GeometryElement & {evalVisProp(name: string): unknown};
        return {color: String(drawn.evalVisProp(id === "helper-point" ? "fillcolor" : "strokecolor")), visible: Boolean(drawn.evalVisProp("visible"))};
    }

    override performAction(id: string): void {
        if (id !== "play" && id !== "reset") { super.performAction(id); return; }
        runAs("learner", () => {
            if (id === "reset") this.stopAnimation();
            else if (this.state.animationStatus === "playing") this.pauseAnimation(); else this.playAnimation();
        });
    }

    protected override disposeFigureSceneResources(): void {
        super.disposeFigureSceneResources();
        this.removeHelperObjects();
    }

    private removeHelperObjects() {
        const objects = this.helperObjects;
        this.helperObjects = [];
        this.helperRoles = {};
        if (this.graphJXGPoints) this.graphJXGPoints = this.graphJXGPoints.filter(point => !objects.includes(point));
        const board = this.board;
        if (!board) return;
        objects.reverse().forEach(object => {
            if (board.objectsList.includes(object)) board.removeObject(object);
        });
    }

    /** Idempotent: removes earlier helpers and rebinds the display settings and helpers to the current first curve. */
    private bindSceneToFirstCurve() {
        this.removeHelperObjects();
        const jxgCurve = this.getFirstJxgCurve();
        if (!jxgCurve || !this.board) return;
        jxgCurve.setAttributes({...jxgCurve.getAttributes(), selectable: false});
        this.graphJXGPoints = [];
        this.generateInterpolatingBezierCurves(jxgCurve);

        jxgCurve.setIntervalEnd(() => this.parameter);
        jxgCurve.reuseSamplesAcrossIntervalChanges();
        jxgCurve.setAttributes(Attributes.bezierDisabled);
        jxgCurve.setDecasteljauT(this.parameter);
    }

    protected override registerLessonActions(registry: LessonActionRegistry): void {
        super.registerLessonActions(registry);
        registry.onDiscriminated('parameter', 't', action => {
            const value = action.value;
            if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
                throw new Error('The De Casteljau parameter must be between 0 and 1.');
            }
            const running = this.animation.isRunning();
            this.animation.pause();
            this.setParameter(value, running || this.state.animationStatus === "playing" ? "paused" : this.state.animationStatus);
        });
    }

    /**
     * The workspace refreshes after a model change (an applied curve command, a subdivision that adds a curve, a point edit),
     * never for a display switch, so it pauses a run (decision 57).
     */
    protected override refreshWorkspace(): void {
        this.pausePlayback();
        super.refreshWorkspace();
    }

    override mount(container: HTMLElement) {
        super.mount(container);
        // A press on the board (a drag, adding or deleting a point, or a pan) pauses the run (decision 57).
        this.getActiveGraphSession()?.on('down', () => this.pausePlayback());
    }

    override unmount() {
        this.animation.dispose();
        super.unmount();
    }

    protected override stopLessonAnimations(): void {
        this.animation.pause();
    }

    /** An export captures one settled scene, so playback stops first. */
    protected override beforeFigureCapture(): void {
        this.pausePlayback();
    }

    /** Publishes the drawn parameter and pauses without resetting it. */
    override pausePlayback(): void {
        if (this.animation.isRunning() || this.state.animationStatus === "playing") this.pauseAnimation();
    }

    override getGraphCommands(): JSX.Element[] {
        return this.state.initialized ? super.getGraphCommands().concat([
            <DecasteljauAnimationControls status={this.state.animationStatus} parameter={this.state.t} live={this.liveParameter} speed={this.state.v}
                onPlay={() => this.playAnimation()} onPause={() => this.pauseAnimation()}
                onStop={() => this.stopAnimation()}
                onParameterChange={(value) => this.changeParameter(value)}
                onSpeedChange={(value) => this.setState({v: value})}/>
        ]) : [];
    }

    private generateInterpolatingBezierCurves(jxgCurve: ReturnType<DecasteljauGraph["getFirstJxgCurve"]>) {
        if (jxgCurve.getCurve().getPoints().length < 2) return;
        const own = <T, >(object: T): T => { this.helperObjects.push(object); return object; };

        // Both helper curves follow the live control points of the bound curve.
        const sliceCurve = (offset: number) => {
            let cached: {points: Point[], curve: PolynomialBezierCurve} | undefined;
            return () => {
                const all = jxgCurve.getCurve().getPoints();
                const points = all.slice(offset, offset + all.length - 1);
                if (!cached || cached.points.length !== points.length || points.some((point, i) => point !== cached!.points[i])) {
                    cached = {points, curve: new PolynomialBezierCurve(points)};
                }
                return cached.curve;
            };
        };
        const first = sliceCurve(0);
        const second = sliceCurve(1);

        const p1 = own(this.createJSXGraphPoint(() => first().eval(this.parameter).X(), () => first().eval(this.parameter).Y(), this.styles.point.fixed).point);
        const p2 = own(this.createJSXGraphPoint(() => second().eval(this.parameter).X(), () => second().eval(this.parameter).Y(), this.styles.point.fixed).point);

        this.helperRoles["helper-segment"] = own(this.board.create('segment', [p1, p2], this.styles.segment.default));

        this.helperRoles["helper-first"] = own(this.sampleOnlyWhenChanged(this.board.create('curve',
            [(t: number) => first().eval(t).X(), (t: number) => first().eval(t).Y(), 0, () => 1],
            {...this.styles.curve.comparison(0), layer: 2}
        ) as JXG.Curve, first));
        this.helperRoles["helper-second"] = own(this.sampleOnlyWhenChanged(this.board.create('curve',
            [(t: number) => second().eval(t).X(), (t: number) => second().eval(t).Y(), 0, () => 1],
            {...this.styles.curve.comparison(1), layer: 2}
        ) as JXG.Curve, second));
        this.helperRoles["helper-point"] = own(this.board.create('point', [() => jxgCurve.getCurve().eval(this.parameter).X(), () => jxgCurve.getCurve().eval(this.parameter).Y()], {
            ...this.styles.point.result(0),
            name: () => ""
        }));
    }

    /**
     * The interpolating curves do not depend on the parameter, so they are sampled again only when
     * their control points, the board view or the drag sampling quality change instead of on every
     * animation frame.
     */
    private sampleOnlyWhenChanged(curve: JXG.Curve, source: () => PolynomialBezierCurve) {
        const element = curve as any;
        const sample = element.updateCurve;
        if (typeof sample !== 'function') return curve;
        let sampledFor: string | undefined;
        element.updateCurve = function () {
            const board = this.board;
            const key = [...source().getPoints().flatMap(point => [point.X(), point.Y()]),
                ...board.getBoundingBox(), board.canvasWidth, board.canvasHeight, board.updateQuality].join(",");
            if (key === sampledFor) return this;
            sampledFor = key;
            return sample.call(this);
        };
        return curve;
    }

    private playAnimation() {
        const restart = this.parameter >= 1;
        this.setParameter(restart ? 0 : this.parameter, "playing", this.whileMounted(() => this.animation.play()));
    }

    private pauseAnimation() {
        this.animation.pause();
        this.setParameter(this.parameter, "paused");
    }

    private stopAnimation() {
        this.animation.stop();
        this.setParameter(0, "ready");
    }

    private replayAnimation() {
        this.setParameter(0, "playing", this.whileMounted(() => this.animation.replay()));
    }

    /** A seek is an edit: it pauses a running animation (decision 57). */
    private changeParameter(value: number) {
        const running = this.animation.isRunning();
        this.animation.pause();
        this.setParameter(value, running ? "paused" : "ready");
    }
}

export default DecasteljauGraph;
