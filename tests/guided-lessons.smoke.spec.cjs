/*
 * Data-driven guided-lesson smoke spec.
 *
 * ADDING A LESSON: append one row to LESSONS below. Two tests run for every row (three for EXIT_SAMPLE rows):
 *   1. sl desktop walk: deep link + title, setup, every frame probed (stepProbe), then the en 390x844 walk: Next/Exit
 *      inside the viewport, and on calculation/notation frames no page overflow and every math block inside the
 *      viewport. Both walks click Next with a real pointer on every frame (board labels must not intercept it), keep
 *      visible points inside the board view (offscreenSteps), must visit the frames in exact order (step 1 frames
 *      1..n, step 2 ...), fail explicitly when the frame guard expires, and must complete. Two navigations measured
 *      faster than one walk that switches language and width per frame (docs/tasks/test-consolidation/coverage.md,
 *      task 3). Observe/reopen/compact-tab behaviour is shared runtime and runs once in the 'Observation flow' block.
 *   2. en Exit/re-entry, only for rows in EXIT_SAMPLE (one row per restoration mechanism): setup, prepareUserState,
 *      short Back/Next check at exitStep, duringLesson, Exit, assertUserState, then two re-entry rounds with a stable
 *      board snapshot (curves/points/total + stableCounts). Every other lesson is covered by the real-graph
 *      session-restoration contract src/learning/runtime/lessonRestorationContract.tsx, so its rows carry no hooks.
 * Shared GuidedLesson runtime behaviour (header language switch, Tab+Enter on Next, lossless Back walk) is not
 * repeated per row; it runs on SHARED_RUNTIME_ROWS in the 'Shared lesson runtime' block. No new spec file is needed.
 *
 * Row schema (all hooks receive Playwright `page`; `ctx` is whatever `setup` returned):
 *   id        string   test-name label.
 *   path      string   route under the app base, e.g. '/bezeg-2.0/bernstein'.
 *   titles    {sl, en} exact lesson heading in each language (src/learning/content/*GuidedLessons.ts).
 *   steps     number   lesson step count (progress reads "Step n of <steps>").
 *   minFrames number?  minimum progress frames visited (observation frames count); default 10.
 *   offscreenSteps number[]?  steps whose scene intentionally leaves visible points outside the view; say why.
 *   setup(page)                        optional; runs after the route is open with the lesson state ready;
 *                                      returns ctx (e.g. a control-point count or baseline curve count).
 *   stepProbe(page, ctx, step, label)  optional; asserts the board for the scene of `step`. Runs on every frame
 *                                      of the forward walk, around the short Back check, and during re-entry.
 *   Exit hooks (prepareUserState to reentryStep) apply to EXIT_SAMPLE rows only; do not add them to other rows.
 *   prepareUserState(page, ctx)        optional (absent = skip the user-state parts); with no lesson open, changes a user
 *                                      control and returns a `saved` value (usually before-lesson board stats).
 *   exitStep  number?                  step to advance to before exiting (default 3).
 *   duringLesson(page, ctx, saved)     optional; asserts the lesson scene replaced the user state at exitStep.
 *   assertUserState(page, ctx, saved)  asserts the user state is restored after Exit.
 *   stableCounts(page, ctx)            optional; returns an object that must be identical before and after each
 *                                      of two enter/advance/exit rounds (board curves/points/total are always
 *                                      compared too).
 *   assertBaseline(page, ctx)          optional; sanity checks on the untouched route before re-entry rounds.
 *   reentryStep number?                step reached in each re-entry round (default 3).
 * Lesson-specific tests that do not fit the table live in the "extras" blocks at the bottom of this file.
 */
const {test, expect} = require('@playwright/test');
const h = require('./lesson-smoke-helpers.cjs');
const {changeHeaderLanguage} = require('./settings-smoke-helpers.cjs');

const {lessonPanel, nextButton, backButton, exitButton, exitAndConfirm, learnButton, expectLessonIdentity, boardStats, settle, progress,
    stepNumber, isFinishing, advance, back, advanceToStep, stepToCompletion, noHorizontalOverflow} = h;

h.failOnRuntimeErrors();

// Every test below owns its page and context and the preview server is stateless, so tests may run in parallel.
test.describe.configure({mode: 'parallel'});

// Tools are hidden (visibility: hidden) while the docked card is read at 701 px and wider (ADR 0061), so readouts are
// read from DOM text, whitespace-normalised the way rendered text was, instead of innerText.
const domText = element => element.textContent.replace(/\s+/g, ' ').trim();
const BASE = '/bezeg-2.0';
const near = (actual, expected, tolerance = 0.02) => Math.abs(actual - expected) <= tolerance;
const expectPointNear = (page, [x, y], message) => expect.poll(
    async () => (await h.visiblePoints(page)).some(point => near(point[0], x) && near(point[1], y)), {message: message || `a point near (${x}, ${y})`}).toBe(true);
const expectWeights = (page, expected, message) => expect.poll(
    async () => (await h.boardWeights(page)).slice(0, expected.length).map(value => Number(value.toFixed(2))), {message}).toEqual(expected);

// ---------------------------------------------------------------- Bernstein
// The stacked switch lives on the Display tab; reads go through the label so hidden tab sections are still reachable.
const stackedSwitch = page => page.getByLabel('Stacked area chart', {exact: true});

// The degree n is a board count puck (task 08 lane L57): a spinbutton of the puck strip.
const degree = async page => Number(await page.locator('.puck-strip [data-puck-key="bernstein-degree"] [role="spinbutton"]').getAttribute('aria-valuenow'));

const bernstein = {
    id: 'bernstein',
    path: `${BASE}/bernstein`,
    titles: {sl: 'Bernsteinove bazne funkcije', en: 'Bernstein basis functions'},
    steps: 5,
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).curves).toBeGreaterThan(0);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        expect((await boardStats(page)).curves, `curve count sane at ${label}`).toBeLessThanOrEqual(12);
    },
};

// ---------------------------------------------------------------- Rational elevation
const rationalElevation = {
    id: 'rational-elevation',
    path: `${BASE}/rational/rational-elevation`,
    titles: {sl: 'Višanje stopnje racionalne krivulje', en: 'Degree elevation of a rational curve'},
    steps: 5,
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBe(4);
        return {};
    },
};

// ---------------------------------------------------------------- Parameterization
const DEFAULT_SAMPLES = 10;
// The sample count is a CountSetter labelled "Število točk" / "Number of points" (typed field or read-only output).
// Declared graphs own it as a board puck instead (a slider of the puck strip named after it).
const samplesValue = async page => {
    const puck = page.locator('[role="spinbutton"][aria-label^="Število točk"], [role="spinbutton"][aria-label^="Number of points"]').first();
    if (await puck.count()) return Number(((await puck.getAttribute('aria-valuenow')) ?? (await puck.textContent()) ?? '').replace(/\D+/g, ''));
    return page.locator('.count-setter')
        .filter({has: page.locator('.count-setter-label', {hasText: /^(Število točk|Number of points)$/})}).first()
        .evaluate(root => Number((root.querySelector('input')?.value ?? root.querySelector('output')?.textContent ?? '').replace(/\D+/g, '')));
};

// Sample points currently drawn: visible points minus the control points.
const sampleCount = async (page, controls) => (await boardStats(page)).points - controls;
const expectSamples = (page, controls, expected, message) =>
    expect.poll(() => sampleCount(page, controls), {message}).toBe(expected);

// `row.setup` runs on the bare route in the en Exit test but after step 1's scene in the sl walk, so route-default
// assertions only hold while no lesson is open; lesson scenes are asserted by each row's stepProbe.
const lessonOpen = async page => (await lessonPanel(page).count()) > 0;
async function expectDefaultPoints(page, expected) {
    if (!(await lessonOpen(page))) await expect.poll(async () => (await boardStats(page)).points).toBe(expected);
}

// Control points are the visible points minus the drawn samples (the samples slider value); on the bare route that
// slider must hold the default 10 samples.
async function controlPointCount(page) {
    if (!(await lessonOpen(page))) await expect.poll(() => samplesValue(page)).toBe(DEFAULT_SAMPLES);
    const samples = await samplesValue(page);
    await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThan(samples);
    return (await boardStats(page)).points - samples;
}

// samplesByStep: sample-point count the scene of each step prepares (step 1 is the route default).
function parameterizationRow({id, path, titles, samplesByStep}) {
    return {
        id, path, titles, steps: 5,
        setup: async page => {
            const controls = await controlPointCount(page);
            expect(controls).toBeGreaterThan(0);
            return {controls, curves: (await boardStats(page)).curves};
        },
        stepProbe: async (page, ctx, step, label) => {
            await expectSamples(page, ctx.controls, samplesByStep[step - 1], `sample points at ${label}`);
            expect((await boardStats(page)).curves, `curve count stable at ${label}`).toBe(ctx.curves);
        },
    };
}

const weighted = parameterizationRow({
    id: 'weighted-parameterization',
    path: `${BASE}/param/param/alphaparam`,
    titles: {sl: 'Utežena parametrizacija', en: 'Weighted parameterization'},
    samplesByStep: [3, 3, 3, 10, 20],
});
const uniformPh = parameterizationRow({
    id: 'uniform-parameterization',
    path: `${BASE}/param/param/uniform`,
    titles: {sl: 'Enakomerna parametrizacija PH krivulje', en: 'Uniform parameterization of a PH curve'},
    samplesByStep: [3, 3, 3, 10, 10],
});

// ---------------------------------------------------------------- Construction lessons (Cohort D)
// The cut parameter t is a board puck (task 08 lane L41), on both subdivision routes.
const expectT = (page, expected, message) => expect.poll(async () => Number(await page.locator('.puck-strip [data-puck-key="subdivision-t"] [role="slider"]').getAttribute('aria-valuenow')), {message}).toBeCloseTo(expected, 1);

// Default subdivision route draws two curves (blue [0,t] and orange remainder [t,1]) and 4 + 6 scheme points.
const subdivision = {
    id: 'subdivision',
    path: `${BASE}/bezier/subdivision-2`,
    titles: {sl: 'Subdivizija Bézierjeve krivulje', en: 'Subdivision of a Bézier curve'},
    steps: 5,
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).drawnCurves).toBe(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const tByStep = [0.5, 0.3, 0.5, 1, 1];
        await expectT(page, tByStep[step - 1], `cut parameter puck at ${label}`);
        if (step <= 3) {
            await expect.poll(async () => (await boardStats(page)).points, {message: `scheme + control points at ${label}`}).toBe(10);
            expect((await boardStats(page)).drawnCurves, `blue part + orange remainder at ${label}`).toBe(2);
        } else {
            await expect.poll(async () => (await boardStats(page)).points, {message: `two cubic parts at ${label}`}).toBe(8);
            expect((await boardStats(page)).drawnCurves, `two parts after the cut at ${label}`).toBe(2);
        }
    },
};

const repeatedSubdivision = {
    id: 'repeated-subdivision',
    path: `${BASE}/bezier/subdivision`,
    titles: {sl: 'Zaporedna subdivizija', en: 'Repeated subdivision'},
    steps: 5,
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).curves).toBe(1);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const pieces = 2 ** (step - 1);
        await expect.poll(async () => (await boardStats(page)).curves, {message: `${pieces} pieces at ${label}`}).toBe(pieces);
        expect((await boardStats(page)).points, `4 control points per piece at ${label}`).toBe(4 * pieces);
    },
    prepareUserState: async page => {
        await page.getByRole('button', {name: 'Subdivide'}).click();
        await page.getByRole('button', {name: 'Subdivide'}).click();
        await expect.poll(async () => (await boardStats(page)).curves).toBe(4);
        return await boardStats(page);
    },
    exitStep: 4,
    duringLesson: async page => {
        await expect.poll(async () => (await boardStats(page)).curves, {message: 'lesson scene shows 8 pieces'}).toBe(8);
    },
    assertUserState: async (page, ctx, before) => {
        await expect.poll(async () => (await boardStats(page)).curves, {message: 'pieces restored after exit'}).toBe(4);
        expect((await boardStats(page)).points).toBe(before.points);
        // The step counter is restored too: one more cut doubles 4 to 8.
        await page.getByRole('button', {name: 'Subdivide'}).click();
        await expect.poll(async () => (await boardStats(page)).curves).toBe(8);
    },
};

const rationalSubdivision = {
    id: 'rational-subdivision',
    path: `${BASE}/rational/rational-subdivision`,
    titles: {sl: 'Subdivizija racionalne Bézierjeve krivulje', en: 'Subdivision of a rational Bézier curve'},
    steps: 4,
    minFrames: 9, // 2 + 2 + 3 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).drawnCurves).toBe(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        if (step <= 2) {
            await expectT(page, 0.5, `t slider at ${label}`);
            await expect.poll(async () => (await boardStats(page)).points, {message: `scheme + control points at ${label}`}).toBe(10);
            await expectWeights(page, [1, 2, 1, 1], `weights at ${label}`);
        } else if (step === 3) {
            // Left part weights 1, 3/2, 3/2, 11/8; right part 11/8, 5/4, 1, 1; both pieces are labelled, listed by index
            // (w0 left, w0 right, w1 left, ...). The shared junction has weight 11/8 = 1.375 (shown as 1.38).
            await expect.poll(async () => (await boardStats(page)).points, {message: `two cubic parts at ${label}`}).toBe(8);
            expect((await boardStats(page)).drawnCurves).toBe(2);
            await expectWeights(page, [1, 1.38, 1.5, 1.25, 1.5, 1, 1.38, 1], `weights of both pieces at ${label}`);
        } else {
            // t = 0.3: left part weights 1, 1.3, 1.42, 1.441; right part 1.441, 1.49, 1, 1 (junction weight shown as 1.44).
            expect((await boardStats(page)).drawnCurves).toBe(2);
            await expectWeights(page, [1, 1.44, 1.3, 1.49, 1.42, 1, 1.44, 1], `weights of both pieces at ${label}`);
        }
    },
};

// Extrapolation: 4 control points + the marker point B(t); the curve is replaced by the extended one.
const extrapolation = {
    id: 'extrapolation',
    path: `${BASE}/bezier/extrapolation`,
    titles: {sl: 'Ekstrapolacija Bézierjeve krivulje', en: 'Extrapolation of a Bézier curve'},
    steps: 4,
    minFrames: 9, // 2 + 2 + 3 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBe(5);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const tByStep = [1.2, 1.5, 1.2, 1.5];
        await expect.poll(async () => Number(await page.locator('.puck-strip [data-puck-key="extrapolation-t"] [role="slider"]').getAttribute('aria-valuenow')), {message: `extrapolation puck at ${label}`}).toBeCloseTo(tByStep[step - 1], 2);
        const stats = await boardStats(page);
        // The Bézier curve (drawn up to the parameter t) plus the blue extension arc on [1, t], which ExtrapolationGraph always keeps.
        expect(stats.curves, `curve + extension arc at ${label}`).toBe(2);
        expect(stats.drawnCurves, `curve + extension arc drawn at ${label}`).toBe(2);
        expect(stats.points, `4 control points + marker at ${label}`).toBe(5);
        // Marker B(1.2) / B(1.5) of the default curve; after "extrapolate" the old marker is the new last control point
        // and the second control point moves to (-2.8, 4) / (-2.5, 5.5).
        if (step === 1) await expectPointNear(page, [3.06, -3.87], 'marker B(6/5)');
        if (step === 2) await expectPointNear(page, [0.5, -9.88], 'marker B(3/2)');
        if (step === 3) { await expectPointNear(page, [3.06, -3.87], 'p3 equals the old marker B(6/5)'); await expectPointNear(page, [-2.8, 4]); }
        if (step === 4) { await expectPointNear(page, [0.5, -9.88], 'p3 equals the old marker B(3/2)'); await expectPointNear(page, [-2.5, 5.5]); }
    },
};

const rationalExtrapolation = {
    id: 'rational-extrapolation',
    path: `${BASE}/rational/rational-extrapolation`,
    titles: {sl: 'Ekstrapolacija racionalne Bézierjeve krivulje', en: 'Extrapolation of a rational Bézier curve'},
    steps: 4,
    minFrames: 9, // 2 + 2 + 3 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBe(5);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const stats = await boardStats(page);
        expect(stats.curves, `one curve at ${label}`).toBe(1);
        expect(stats.points, `4 control points + marker at ${label}`).toBe(5);
        // Weights 1, 1+t, 1+2t-2t^2, w(t): (1,2,1,1) -> (1,2.2,0.52,1.14) at t=6/5 -> (1,2.5,-0.5,17/8) at t=3/2.
        const weights = [[1, 2, 1, 1], [1, 2, 1, 1], [1, 2.2, 0.52, 1.14], [1, 2.5, -0.5, 2.13]][step - 1];
        await expectWeights(page, weights, `weights at ${label}`);
        if (step === 3) { await expectPointNear(page, [-2.91, 3.55]); await expectPointNear(page, [13.54, 2.54]); }
        // The advanced comparison sets a view that contains the negative-weight control point at (-29.5, 6).
        if (step === 4) { await expectPointNear(page, [-2.8, 4.2]); await expectPointNear(page, [-29.5, 6]); }
    },
};

// ---------------------------------------------------------------- Rational construction lessons (Cohort B)
// Range controls in order: the declared pilots' pucks (the puck strip) first, then the Orodja sliders in DOM order; the route-specific
// ones come before "Graph element size" (max 25). A pilot's parameter that used to be an Orodja slider keeps its index as a puck.
const puckSliders = page => page.locator('.puck-strip [role="slider"]');
const inspectorRange = (page, index) => page.locator('input[type="range"]').nth(index);
async function rangeAt(page, index) {
    const pucks = await puckSliders(page).count();
    return index < pucks ? {puck: puckSliders(page).nth(index)} : {input: inspectorRange(page, index - pucks)};
}
const rangeValue = async (page, index) => {
    const {puck, input} = await rangeAt(page, index);
    return puck ? Number(await puck.getAttribute('aria-valuenow')) : Number(await input.inputValue());
};
const expectRange = (page, index, expected, message, digits = 1) =>
    expect.poll(() => rangeValue(page, index), {message}).toBeCloseTo(expected, digits);
// Switches and counters are looked up by label in either language (the lesson tests run in sl and en).
const SWITCH_NAMES = {farin: ['Farin points', 'Farinove točke'], weights: ['Weights', 'Uteži'], standard: ['Standard form', 'Standardna oblika'],
    labels: ['Label all points', 'Označi vse točke'], hideFixed: ['Hide fixed points', 'Skrij fiksne točke'], polygon: ['Control polygon', 'Kontrolni poligon']};
// Reads the state straight from the DOM: the inspector is inert during lesson overlays and some switches sit on a hidden tab.
const switchByName = (page, key) => ({
    isChecked: () => page.evaluate(names => {
        const input = [...document.querySelectorAll('input[type="checkbox"]')].find(candidate => names.includes(candidate.labels?.[0]?.textContent?.trim()));
        if (input) return input.checked;
        // A switch that became a board puck is a role="switch" in the puck strip.
        const puck = [...document.querySelectorAll('.puck-strip [role="switch"]')].find(candidate => names.includes(candidate.getAttribute('aria-label')?.trim()));
        if (!puck) throw new Error(`switch not found: ${names}`);
        return puck.getAttribute('aria-checked') === 'true';
    }, SWITCH_NAMES[key]),
    locator: () => page.getByLabel(new RegExp(`^(${SWITCH_NAMES[key].join('|')})$`)).first(),
});
// Some switches live on the Display tab; open it when the switch is not currently visible.
async function setSwitch(page, key, on) {
    const control = switchByName(page, key).locator();
    if (!(await control.isVisible())) await h.openInspectorTab(page, 'display');
    await control.setChecked(on);
}
// Range inputs only accept values on their step grid; snap the target onto it before filling.
async function setRange(page, index, target) {
    const {puck, input} = await rangeAt(page, index);
    if (puck) {
        // A puck opens its entry field on Enter and snaps the typed value to its step grid.
        await puck.focus();
        await page.keyboard.press('Enter');
        const entry = page.locator('.puck-input');
        await entry.fill(String(target));
        await entry.press('Enter');
        return;
    }
    const value = await input.evaluate((el, wanted) => {
        const min = Number(el.min), step = Number(el.step) || 1;
        return String(Number((min + Math.round((wanted - min) / step) * step).toPrecision(10)));
    }, target);
    await input.fill(value);
}
const countValue = (page, index) => h.countSetterValue(page, index);
const expectCount = (page, index, expected, message) => expect.poll(() => countValue(page, index), {message}).toBe(expected);

const alternativeDeCasteljau = {
    id: 'decasteljau-alternative',
    path: `${BASE}/bezier/decasteljau2`,
    titles: {sl: 'Alternativna De Casteljaujeva rekurzija', en: 'The alternative de Casteljau recursion'},
    steps: 7,
    minFrames: 18, // 3 + 3 + 2 + 3 + 3 + 2 + 2 frames
    setup: async page => {
        // The curve plus its two helper curves of one degree less (a cubic fixture in steps 1-2, the default quartic later).
        await expect.poll(async () => (await boardStats(page)).curves).toBe(3);
        return {points: (await boardStats(page)).points};
    },
    stepProbe: async (page, ctx, step, label) => {
        // t is a board puck (task 08 lane L48).
        await expect.poll(async () => Number(await page.locator('.puck-strip [data-puck-key="decasteljau-t"] [role="slider"]').getAttribute('aria-valuenow')), {message: `t puck at ${label}`}).toBeCloseTo([0.5, 0.25, 0.5, 0.5, 0.25, 0.75, 0.5][step - 1], 2);
        const stats = await boardStats(page);
        expect(stats.curves, `curve + two helper curves at ${label}`).toBe(3);
        // The point count is stable per degree, and the quartic has exactly one control point more than the cubic.
        const degree = step <= 2 ? 'cubic' : 'quartic';
        ctx[degree] ??= stats.points;
        expect(stats.points, `points stable for the ${degree} at ${label}`).toBe(ctx[degree]);
        if (ctx.cubic !== undefined && ctx.quartic !== undefined) expect(ctx.quartic - ctx.cubic, `one more control point at ${label}`).toBe(1);
    },
};

const farinSwitches = async page => ({
    farin: await switchByName(page, 'farin').isChecked(),
    weights: await switchByName(page, 'weights').isChecked(),
    standard: await switchByName(page, 'standard').isChecked(),
});

const farin = {
    id: 'farin',
    path: `${BASE}/rational/farin-points`,
    titles: {sl: 'Farinove točke in uteži', en: 'Farin points and weights'},
    steps: 5,
    minFrames: 14, // 2 + 3 + 3 + 3 + 3 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBe(4);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const weights = [[1, 2, 1, 1], [1, 2, 1, 1], [1, 2, 1, 1], [1, 3, 9, 27], [1, 1, 1, 1]][step - 1];
        await expectWeights(page, weights, `weight labels at ${label}`);
        // Farin points are the 3 sliders on the board, visible from step 2; the control points stay draggable.
        await expect.poll(async () => (await boardStats(page)).sliders, {message: `Farin points at ${label}`}).toBe(step === 1 ? 0 : 3);
        await expect.poll(() => farinSwitches(page), {message: `switches at ${label}`}).toEqual({farin: step >= 2, weights: true, standard: step === 5});
        expect((await boardStats(page)).points, `4 control points at ${label}`).toBe(4);
        expect(await page.locator('#jgbox').evaluate(container => {
            const board = Object.values(window.JXG.boards).find(candidate => candidate.containerObj === container);
            return Object.values(board.objects).filter(o => o.elType === 'point' && o.visPropCalc.visible && o.rendNode?.isConnected).map(o => Boolean(o.visProp.fixed));
        }), `control points stay draggable at ${label}`).toEqual([false, false, false, false]);
    },
    prepareUserState: async page => {
        await setSwitch(page, 'farin', true);
        await expect.poll(async () => (await boardStats(page)).sliders).toBe(3);
        return {...(await boardStats(page)), switches: await farinSwitches(page)};
    },
    // Step 1 shows weights but not the Farin points: the lesson scene replaces the user's Farin switch.
    exitStep: 1,
    duringLesson: async page => {
        await expect.poll(() => farinSwitches(page), {message: 'lesson scene replaces the user switches'}).toEqual({farin: false, weights: true, standard: false});
    },
    assertUserState: async (page, ctx, saved) => {
        await expect.poll(() => farinSwitches(page), {message: 'user switches restored after exit'}).toEqual(saved.switches);
        await expect.poll(async () => (await boardStats(page)).sliders).toBe(saved.sliders);
        await expectWeights(page, [], 'weight labels hidden again after exit');
    },
    reentryStep: 5,
    stableCounts: async page => ({switches: await farinSwitches(page)}),
};

const circle = {
    id: 'circle',
    path: `${BASE}/rational/circlen`,
    // The title contains inline math (n), so the heading text includes the rendered math glyph.
    titles: {sl: /^Krog iz .+ racionalnih kosov$/, en: /^A circle from .+ rational pieces$/},
    steps: 5,
    minFrames: 13, // 2 + 3 + 3 + 3 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).curves).toBe(3);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const pieces = [3, 3, 4, 6, 12][step - 1];
        // The number of arcs is a count puck on the board strip (task 08 lane L48), not a CountSetter in Orodja.
        await expect.poll(async () => Number(await page.locator('.puck-strip [data-puck-key="circle-pieces"] [role="spinbutton"]').getAttribute('aria-valuenow')), {message: `piece counter at ${label}`}).toBe(pieces);
        await expect.poll(async () => (await boardStats(page)).curves, {message: `${pieces} curves at ${label}`}).toBe(pieces);
        expect((await boardStats(page)).points, `3 control points per piece at ${label}`).toBe(3 * pieces);
    },
};

// Spline lessons: "Label all points" and "Hide fixed points" are plain switches; derived points are the fixed ones.
const splineSwitches = async page => ({
    labels: await switchByName(page, 'labels').isChecked(),
    hideFixed: await switchByName(page, 'hideFixed').isChecked(),
    polygon: await switchByName(page, 'polygon').isChecked(),
});

// Visible board points outside the current view box (derived points of high-order splines can be far away).
const offscreenPoints = async page => (await h.offscreenPoints(page)).length;

const splineCn = {
    id: 'spline-cn',
    path: `${BASE}/spline/spline`,
    titles: {sl: 'Enostranski Cⁿ zlepek', en: 'One-sided Cⁿ spline'},
    steps: 5,
    minFrames: 12, // 2 + 3 + 3 + 2 + 2 frames
    setup: async page => {
        await expectDefaultPoints(page, 11);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        // Counter 0 is the continuity order, counter 1 the spline degree.
        const [continuity, degreeValue, points] = [[1, 2, 5], [1, 2, 5], [2, 3, 7], [1, 2, 11], [2, 3, 13]][step - 1];
        await expectCount(page, 0, continuity, `continuity at ${label}`);
        await expectCount(page, 1, degreeValue, `degree at ${label}`);
        // Steps 1-3: lesson fixtures with 4 / 4 / 5 free points plus 1 / 1 / 2 derived; step 4: the default 7 + 4; step 5: 7 + 6 derived.
        await expect.poll(async () => (await boardStats(page)).points, {message: `free + derived points at ${label}`}).toBe(points);
        expect((await boardStats(page)).curves, `one drawn spline curve at ${label}`).toBe(1);
        expect((await splineSwitches(page)).polygon, `control polygon at ${label}`).toBe(step === 2);
        // Fixture scenes set their own view, including the far-reaching limitations example at step 5.
        if (step !== 4) expect(await offscreenPoints(page), `all points inside the lesson view at ${label}`).toBe(0);
    },
};

// Symmetric splines: free points plus derived joints and inner points; lesson fixtures replace the default 6 / 7 free points in most steps.
// `stepPoints` gives the per-step point count where lesson fixtures replace the default scene.
function symmetricSplineRow({id, path, titles, steps, minFrames, points, polygonSteps, stepPoints, exitHooks}) {
    return {
        id, path, titles, steps, minFrames,
        setup: async page => {
            await expectDefaultPoints(page, points);
            return {};
        },
        stepProbe: async (page, ctx, step, label) => {
            const expected = stepPoints ? stepPoints[step - 1] : points;
            await expect.poll(async () => (await boardStats(page)).points, {message: `free + derived points at ${label}`}).toBe(expected);
            expect((await boardStats(page)).curves, `one drawn spline curve at ${label}`).toBe(1);
            const switches = await splineSwitches(page);
            expect(switches.polygon, `control polygon at ${label}`).toBe(polygonSteps.includes(step));
            expect(switches.hideFixed, `derived points stay visible at ${label}`).toBe(false);
        },
        ...(exitHooks ? {
            prepareUserState: async page => {
                await setSwitch(page, 'hideFixed', true);
                await expect.poll(async () => (await boardStats(page)).points).toBeLessThan(points);
                await setSwitch(page, 'labels', false);
                return {...(await boardStats(page)), switches: await splineSwitches(page)};
            },
            exitStep: 2,
            duringLesson: async page => {
                await expect.poll(() => splineSwitches(page), {message: 'lesson scene replaces the user switches'})
                    .toMatchObject({labels: true, hideFixed: false});
                expect((await boardStats(page)).points).toBe(stepPoints ? stepPoints[1] : points);
            },
            assertUserState: async (page, ctx, saved) => {
                await expect.poll(() => splineSwitches(page), {message: 'switches restored after exit'}).toEqual(saved.switches);
                await expect.poll(async () => (await boardStats(page)).points, {message: 'hidden derived points restored'}).toBe(saved.points);
            },
            reentryStep: 3,
            stableCounts: async page => ({switches: await splineSwitches(page)}),
        } : {}),
    };
}

const splineC1 = symmetricSplineRow({
    id: 'spline-c1', path: `${BASE}/spline/c1spline`, titles: {sl: 'Simetrični C¹ zlepek', en: 'Symmetric C¹ spline'},
    steps: 5, minFrames: 12, points: 9, polygonSteps: [2, 3], // 6 free points + 3 joints; 2 + 3 + 2 + 2 + 3 frames
    exitHooks: true, stepPoints: [5, 5, 5, 9, 5], // fixtures: 4 free + 1 joint; step 4 keeps the default
});
const splineC2 = symmetricSplineRow({
    id: 'spline-c2', path: `${BASE}/spline/c2spline`, titles: {sl: 'Simetrični C² zlepek', en: 'Symmetric C² spline'},
    steps: 4, minFrames: 10, points: 16, polygonSteps: [2, 3], // 7 free points + 9 derived; 2 + 3 + 3 + 2 frames
    stepPoints: [12, 12, 12, 16], // fixtures: 6 free + 6 derived; step 4 keeps the default
});

// G1 splines: sliders are the first inspector ranges (b for the one-sided, beta for the symmetric spline).
const splineG1 = {
    id: 'spline-g1',
    path: `${BASE}/spline/g1spline`,
    titles: {sl: 'Enostranski G¹ zlepek', en: 'One-sided G¹ spline'},
    steps: 5,
    minFrames: 12, // 2 + 3 + 3 + 2 + 2 frames
    setup: async page => {
        await expectDefaultPoints(page, 7);
        await expect(page.getByText('Parameter b', {exact: true}).first(), 'sliders are labelled "Parameter b"').toHaveText('Parameter b'); // attached with text: the tools are hidden while the card is read
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        // The slider snaps to its grid (b = 1 reads 0.9967), hence the tolerance of 0.05.
        await expectRange(page, 0, [1, 1, 0.25, 2.5, 0.25][step - 1], `first b slider at ${label}`);
        // Steps 1-4: one joint (4 free + 1 derived, one slider); step 5: the chain (5 free + 2 derived, two sliders).
        if (step === 5) await expectRange(page, 1, 1, `second b slider unchanged at ${label}`);
        const points = [5, 5, 5, 5, 7][step - 1];
        await expect.poll(async () => (await boardStats(page)).points, {message: `free + derived points at ${label}`}).toBe(points);
        // Even at b = 5/2 the derived point must stay inside the lesson view.
        expect(await offscreenPoints(page), `all points visible in the lesson view at ${label}`).toBe(0);
        expect((await splineSwitches(page)).polygon, `control polygon at ${label}`).toBe(step >= 2);
    },
};

const splineG1Symmetric = {
    id: 'spline-g1-symmetric',
    path: `${BASE}/spline/g1-sym-spline`,
    titles: {sl: 'Simetrični G¹ zlepek', en: 'Symmetric G¹ spline'},
    steps: 5,
    minFrames: 12, // 2 + 3 + 3 + 2 + 2 frames
    setup: async page => {
        await expectDefaultPoints(page, 9);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        // beta0, beta1, beta2 sliders; the slider grid is 0.005 wide, so 0.25 reads 0.245.
        // Only step 4 keeps the default scene with three sliders; the other steps are one-joint fixtures.
        const betas = [[0.5], [0.25], [0.75], [0.5, 0.75, 0.5], [0.99]][step - 1];
        for (const [index, value] of betas.entries()) await expectRange(page, index, value, `beta${index} at ${label}`);
        const points = [5, 5, 5, 9, 5][step - 1];
        await expect.poll(async () => (await boardStats(page)).points, {message: `free + joint points at ${label}`}).toBe(points);
        expect(await offscreenPoints(page), `all points visible at ${label}`).toBe(0);
        expect((await splineSwitches(page)).polygon, `control polygon at ${label}`).toBe(step <= 3);
    },
};

const splineParameterization = {
    id: 'spline-parameterization',
    path: `${BASE}/param/param/alphaparam2`,
    titles: {sl: 'α-parametrizacije zlepka', en: 'α-parameterizations of a spline'},
    steps: 5,
    minFrames: 12, // 2 + 3 + 2 + 3 + 2 frames
    setup: async page => {
        await expectDefaultPoints(page, 34);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        // Range 0 is alpha (0..1); the number of sample points is a CountSetter.
        await expectRange(page, 0, [0.5, 0.5, 0, 1, 0.5][step - 1], `alpha at ${label}`, 2);
        await expect.poll(() => samplesValue(page), {message: `samples at ${label}`}).toBe(10);
        // Every step is the lesson fixture: 8 free + 12 derived points (joints visible) + 10 samples.
        await expect.poll(async () => (await boardStats(page)).points, {message: `points at ${label}`}).toBe(30);
        expect((await boardStats(page)).curves, `one spline curve at ${label}`).toBe(1);
        expect((await splineSwitches(page)).hideFixed, `derived points visible at ${label}`).toBe(false);
    },
};

// ---------------------------------------------------------------- Linear function
const linearField = (page, label) => page.getByLabel(label, {exact: true});
// The equation is the board's and the inspector's most important readout; compare it without language-specific punctuation.
const linearEquation = async page => (await (await h.readoutRow(page, 'equation')).locator('dd').evaluate(domText)).replace('−', '-').replace(',', '.');
// Per step: equation and the two draggable points (default scene, worked example, n = -2, k = -1/2, vertical line).
const LINEAR_STEPS = [
    {equation: 'y = 2x + 1', points: [[0, 1], [2, 5]]},
    {equation: 'y = 2x + 1', points: [[0, 1], [2, 5]]},
    {equation: 'y = 2x - 2', points: [[0, -2], [2, 2]]},
    {equation: 'y = -0.5x + 1', points: [[0, 1], [2, 0]]},
    {equation: 'x = 1', points: [[1, -1], [1, 3]]},
];

const linear = {
    id: 'linear-function',
    path: `${BASE}/functions/linear`,
    titles: {sl: 'Linearna funkcija', en: 'Linear function'},
    steps: 5,
    minFrames: 11, // 2 + 3 + 2 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = LINEAR_STEPS[step - 1];
        await expect.poll(() => linearEquation(page), {message: `equation at ${label}`}).toBe(expected.equation);
        for (const point of expected.points) await expectPointNear(page, point, `point near (${point}) at ${label}`);
        const stats = await boardStats(page);
        expect(stats.curves, `no stray curves at ${label}`).toBe(0);
        expect(stats.total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(40);
    },
    prepareUserState: async page => {
        // The point fields live in Orodja, which the board workspace folds by default.
        await h.openToolsCard(page);
        await linearField(page, 'P2, x').fill('3');
        await linearField(page, 'P2, x').press('Enter');
        await expect.poll(() => linearEquation(page)).toBe('y = 1.33x + 1');
        return await boardStats(page);
    },
    exitStep: 3,
    duringLesson: async page => {
        await expectPointNear(page, [2, 2], 'lesson scene replaced the user point');
    },
    assertUserState: async (page, ctx, before) => {
        await expect.poll(() => linearEquation(page), {message: 'user line restored'}).toBe('y = 1.33x + 1');
        await expect(linearField(page, 'P2, x')).toHaveValue('3');
        expect((await boardStats(page)).total).toBe(before.total);
    },
    stableCounts: async page => ({equation: await linearEquation(page)}),
};

// ---------------------------------------------------------------- Exponential function
const exponentialReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace('−', '-').replace(',', '.');
// Per step: base a (readout and f(1)) and whether the dashed mirror graph is visible (default, doubling, a = 0.5, mirror, above the axis).
const EXPONENTIAL_STEPS = [
    {a: '2', mirror: false}, {a: '2', mirror: false}, {a: '0.5', mirror: false}, {a: '2', mirror: true}, {a: '2', mirror: false},
];

const exponential = {
    id: 'exponential-function',
    path: `${BASE}/functions/exponential`,
    titles: {sl: 'Eksponentna funkcija', en: 'Exponential function'},
    steps: 5,
    minFrames: 11, // 2 + 3 + 2 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = EXPONENTIAL_STEPS[step - 1];
        await expect.poll(() => exponentialReadout(page, 'a'), {message: `base at ${label}`}).toBe(expected.a);
        await expect.poll(() => exponentialReadout(page, 'f1'), {message: `f(1) at ${label}`}).toBe(expected.a);
        await expectPointNear(page, [0, 1], `point (0,1) at ${label}`);
        await expectPointNear(page, [1, Number(expected.a)], `point (1,a) at ${label}`);
        await expect.poll(async () => (await boardStats(page)).visibleCurves, {message: `visible graphs at ${label}`}).toBe(expected.mirror ? 2 : 1);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(40);
    },
};

// ---------------------------------------------------------------- Trigonometric functions
const trigReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(',', '.');
// The range lists its two numbers (separated by ; or , depending on the language); tangent has none.
const trigRange = async page => ((await (await h.readoutRow(page, 'range')).locator('dd').evaluate(domText)).replace(/−/g, '-').match(/-?\d+(?:[.,]\d+)?/g) || []).map(value => value.replace(',', '.'));
// Per step: equation, period, phase shift (with exact multiples of pi), range and the number of visible graph curves
// (midline + main graph; the reference graph and, for tan, the asymptotes add one). Steps: default, amplitude, vertical shift, frequency, phase (cosine as shifted sine), combined worked example, tangent.
const TRIG_STEPS = [
    {equation: 'f(x) = sin(x)', period: '6.28 (2π)', shift: '0', range: ['-1', '1'], curves: 2},
    {equation: 'f(x) = 2·sin(x)', period: '6.28 (2π)', shift: '0', range: ['-2', '2'], curves: 3},
    {equation: 'f(x) = sin(x) + 1', period: '6.28 (2π)', shift: '0', range: ['0', '2'], curves: 3},
    {equation: 'f(x) = sin(2x)', period: '3.14 (π)', shift: '0', range: ['-1', '1'], curves: 3},
    {equation: 'f(x) = sin(x + π/2)', period: '6.28 (2π)', shift: '-1.57 (-π/2)', range: ['-1', '1'], curves: 3},
    {equation: 'f(x) = 2·sin(2x + π/2) + 1', period: '3.14 (π)', shift: '-0.79 (-π/4)', range: ['-1', '3'], curves: 2},
    {equation: 'f(x) = tan(x)', period: '3.14 (π)', shift: '0', range: [], curves: 3},
];

const trigonometric = {
    id: 'trigonometric-functions',
    path: `${BASE}/functions/trigonometric`,
    titles: {sl: 'Trigonometrične funkcije', en: 'Trigonometric functions'},
    steps: 7,
    minFrames: 15, // 2 + 2 + 2 + 2 + 2 + 3 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).curves).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = TRIG_STEPS[step - 1];
        await expect.poll(() => trigReadout(page, 'equation'), {message: `equation at ${label}`}).toBe(expected.equation);
        await expect.poll(() => trigReadout(page, 'period'), {message: `period at ${label}`}).toBe(expected.period);
        await expect.poll(() => trigReadout(page, 'shift'), {message: `phase shift at ${label}`}).toBe(expected.shift);
        await expect.poll(() => trigRange(page), {message: `range at ${label}`}).toEqual(expected.range);
        if (step === 7) expect(await trigReadout(page, 'amplitude'), 'tangent has no amplitude').toBe('—');
        await expect.poll(async () => (await boardStats(page)).visibleCurves, {message: `visible curves at ${label}`}).toBe(expected.curves);
        await expect.poll(async () => (await boardStats(page)).drawnCurves, {message: `drawn curves at ${label}`}).toBeGreaterThanOrEqual(expected.curves);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(60);
    },
};

// ---------------------------------------------------------------- Continuity
const continuityReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace('−', '-').replace(',', '.');
// Per step: a, f(1) = left limit, right limit, jump and whether the function is continuous (default, jump example, condition, a = 3/2, slopes).
const CONTINUITY_STEPS = [
    {a: 1, right: '2', jump: '1', continuous: false}, {a: 1, right: '2', jump: '1', continuous: false}, {a: 1, right: '2', jump: '1', continuous: false},
    {a: 1.5, right: '1.5', jump: '0', continuous: true}, {a: 1.5, right: '1.5', jump: '0', continuous: true},
];

const continuity = {
    id: 'continuity',
    path: `${BASE}/functions/continuity`,
    titles: {sl: 'Zveznost', en: 'Continuity'},
    steps: 5,
    minFrames: 11, // 2 + 2 + 3 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = CONTINUITY_STEPS[step - 1];
        await expect.poll(() => continuityReadout(page, 'value'), {message: `f(1) at ${label}`}).toBe(String(expected.a));
        await expect.poll(() => continuityReadout(page, 'left-limit'), {message: `left limit at ${label}`}).toBe(String(expected.a));
        await expect.poll(() => continuityReadout(page, 'right-limit'), {message: `right limit at ${label}`}).toBe(expected.right);
        await expect.poll(() => continuityReadout(page, 'jump'), {message: `jump at ${label}`}).toBe(expected.jump);
        // The status is written in the page language (sl: "zvezna pri x = 1" / "skok 1 pri x = 1"; en: "continuous at x = 1" / "jump 1 at x = 1").
        expect(await continuityReadout(page, 'status'), `status at ${label}`).toMatch(expected.continuous ? /^(zvezna pri|continuous at) x = 1$/ : new RegExp(`^(skok|jump) ${expected.jump} (pri|at) x = 1$`));
        await expectPointNear(page, [1, expected.a], `filled point (1, a) at ${label}`);
        await expectPointNear(page, [1, Number(expected.right)], `hollow point (1, 3 - a) at ${label}`);
        const stats = await boardStats(page);
        expect(stats.visibleCurves, `both pieces drawn at ${label}`).toBe(2);
        expect(stats.drawnCurves, `both pieces have points at ${label}`).toBe(2);
        expect(stats.total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(40);
    },
};

// ---------------------------------------------------------------- Derivative
const derivativeReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace('−', '-').replace(',', '.');
// Per step: h, the difference quotient, f'(1), the P and Q coordinates and the number of visible curves (the function plus, when shown, the tangent).
// Steps: default, worked example h = 0.5, h = 0.1, h = -0.5 with the tangent, sin with h = 0.2 and the tangent.
const DERIVATIVE_STEPS = [
    {h: '1', quotient: '3', exact: '2', p: [1, 1], q: [2, 4], curves: 1},
    {h: '0.5', quotient: '2.5', exact: '2', p: [1, 1], q: [1.5, 2.25], curves: 1},
    {h: '0.1', quotient: '2.1', exact: '2', p: [1, 1], q: [1.1, 1.21], curves: 1},
    {h: '-0.5', quotient: '1.5', exact: '2', p: [1, 1], q: [0.5, 0.25], curves: 2},
    {h: '0.2', quotient: '0.4528', exact: '0.5403', p: [1, Math.sin(1)], q: [1.2, Math.sin(1.2)], curves: 2},
];

const derivative = {
    id: 'derivative',
    path: `${BASE}/functions/derivative`,
    titles: {sl: 'Odvod', en: 'Derivative'},
    steps: 5,
    minFrames: 11, // 2 + 3 + 2 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = DERIVATIVE_STEPS[step - 1];
        await expect.poll(() => derivativeReadout(page, 'x0'), {message: `x0 at ${label}`}).toBe('1');
        await expect.poll(() => derivativeReadout(page, 'h'), {message: `h at ${label}`}).toBe(expected.h);
        await expect.poll(() => derivativeReadout(page, 'quotient'), {message: `difference quotient at ${label}`}).toBe(expected.quotient);
        await expect.poll(() => derivativeReadout(page, 'derivative'), {message: `exact derivative at ${label}`}).toBe(expected.exact);
        await expectPointNear(page, expected.p, `point P at ${label}`);
        await expectPointNear(page, expected.q, `point Q at ${label}`);
        await expect.poll(async () => (await boardStats(page)).visibleCurves, {message: `visible curves at ${label}`}).toBe(expected.curves);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(40);
    },
};

// ---------------------------------------------------------------- Definite integral
const integralReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace('−', '-').replace(',', '.');
// Per step: n, h, the signed sum, the exact integral and the bound b. Steps: default (left), right, midpoint, n = 100, sin on [0, 2*pi] with 12 midpoint rectangles.
const INTEGRAL_STEPS = [
    {n: '4', h: '0.5', sum: '1.75', exact: '2.6667', b: 2},
    {n: '4', h: '0.5', sum: '3.75', exact: '2.6667', b: 2},
    {n: '4', h: '0.5', sum: '2.625', exact: '2.6667', b: 2},
    {n: '100', h: '0.02', sum: '2.6268', exact: '2.6667', b: 2},
    {n: '12', h: '0.5236', sum: '0', exact: '0', b: 2 * Math.PI},
];

const definiteIntegral = {
    id: 'definite-integral',
    path: `${BASE}/functions/integral`,
    titles: {sl: 'Določeni integral', en: 'Definite integral'},
    steps: 5,
    minFrames: 12, // 2 + 3 + 3 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = INTEGRAL_STEPS[step - 1];
        await expect.poll(() => integralReadout(page, 'n'), {message: `n at ${label}`}).toBe(expected.n);
        await expect.poll(() => integralReadout(page, 'h'), {message: `h at ${label}`}).toBe(expected.h);
        await expect.poll(() => integralReadout(page, 'sum'), {message: `signed sum at ${label}`}).toBe(expected.sum);
        await expect.poll(() => integralReadout(page, 'exact'), {message: `exact integral at ${label}`}).toBe(expected.exact);
        await expectPointNear(page, [0, 0], `bound a at ${label}`);
        await expectPointNear(page, [expected.b, 0], `bound b at ${label}`);
        // the shapes are two curve objects whatever n is: the object count must not grow with n
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(40);
    },
};

// ---------------------------------------------------------------- Area between curves
const areaReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace('−', '-').replace(',', '.');
const AREA_S = Math.sqrt(1.5);
// Per step: the bounds a and b (as shown and as placed on the axis), the signed integral of g - f, the unsigned area and the shaded quantity of the mode.
// Steps: between [1, 3], under g on [1, 3], the default bounds (intersections), [0, 4], [1, 3.5].
const AREA_STEPS = [
    {a: '1', b: '3', pa: 1, pb: 3, signed: '4.6667', unsigned: '4.6667', shaded: '4.6667'},
    {a: '1', b: '3', pa: 1, pb: 3, signed: '4.6667', unsigned: '4.6667', shaded: '5.3333'},
    {a: '0.78', b: '3.22', pa: 2 - AREA_S, pb: 2 + AREA_S, signed: '4.899', unsigned: '4.899', shaded: '4.899'},
    {a: '0', b: '4', pa: 0, pb: 4, signed: '1.3333', unsigned: '8.4646', shaded: '8.4646'},
    {a: '1', b: '3.5', pa: 1, pb: 3.5, signed: '4.5833', unsigned: '4.9823', shaded: '4.9823'},
];

const areaBetween = {
    id: 'area-between-curves',
    path: `${BASE}/functions/area-between`,
    titles: {sl: 'Ploščina med krivuljama', en: 'Area between curves'},
    steps: 5,
    minFrames: 11, // 2 + 2 + 3 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(4);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = AREA_STEPS[step - 1];
        await expect.poll(() => areaReadout(page, 'a'), {message: `a at ${label}`}).toBe(expected.a);
        await expect.poll(() => areaReadout(page, 'b'), {message: `b at ${label}`}).toBe(expected.b);
        await expect.poll(() => areaReadout(page, 'signed'), {message: `signed integral of g - f at ${label}`}).toBe(expected.signed);
        await expect.poll(() => areaReadout(page, 'unsigned'), {message: `unsigned area at ${label}`}).toBe(expected.unsigned);
        await expect.poll(() => areaReadout(page, 'shaded'), {message: `shaded quantity at ${label}`}).toBe(expected.shaded);
        await expectPointNear(page, [expected.pa, 0], `bound a at ${label}`);
        await expectPointNear(page, [expected.pb, 0], `bound b at ${label}`);
        // the shading is two curve objects whatever the mode and the bounds are: the object count must stay put
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(60);
    },
};

// ---------------------------------------------------------------- Arc length
const arcReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace('−', '-').replace(',', '.');
// Per step: n, the displayed endpoint b, the placed endpoint B (x = b, y = sin b), the polyline length, the arc length and their difference.
// Steps: one chord, the default two chords, ten chords, a hundred chords, [0, 2*pi] with two chords.
const ARC_STEPS = [
    {n: '1', b: '3.14', pb: Math.PI, polyline: '3.1416', arc: '3.8202', difference: '0.6786'},
    {n: '2', b: '3.14', pb: Math.PI, polyline: '3.7242', arc: '3.8202', difference: '0.096'},
    {n: '10', b: '3.14', pb: Math.PI, polyline: '3.8153', arc: '3.8202', difference: '0.0049'},
    {n: '100', b: '3.14', pb: Math.PI, polyline: '3.8201', arc: '3.8202', difference: '0'},
    {n: '2', b: '6.28', pb: 2 * Math.PI, polyline: '6.2832', arc: '7.6404', difference: '1.3572'},
];

const arcLength = {
    id: 'arc-length',
    path: `${BASE}/functions/arc-length`,
    titles: {sl: 'Dolžina loka krivulje', en: 'Arc length of a curve'},
    steps: 5,
    minFrames: 11, // 2 + 3 + 2 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = ARC_STEPS[step - 1];
        await expect.poll(() => arcReadout(page, 'n'), {message: `n at ${label}`}).toBe(expected.n);
        await expect.poll(() => arcReadout(page, 'b'), {message: `b at ${label}`}).toBe(expected.b);
        await expect.poll(() => arcReadout(page, 'polyline'), {message: `polyline length at ${label}`}).toBe(expected.polyline);
        await expect.poll(() => arcReadout(page, 'arc'), {message: `arc length at ${label}`}).toBe(expected.arc);
        await expect.poll(() => arcReadout(page, 'difference'), {message: `difference at ${label}`}).toBe(expected.difference);
        await expectPointNear(page, [0, 0], `endpoint A at ${label}`);
        await expectPointNear(page, [expected.pb, Math.sin(expected.pb)], `endpoint B at ${label}`);
        // the polyline and its markers are two curve objects whatever n is: the object count must not grow with n
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(40);
    },
};

// ---------------------------------------------------------------- Bisection
const bisectionReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace('−', '-').replace(',', '.');
// Per step: the revealed step count, the midpoint (an em dash before the first reveal), f(m), the interval width and the example's endpoint a.
// Steps: the bracket at step 0, one step, three steps, five steps, the sign step after three steps, the cubic at step 0 with a = -1.5.
// The lesson shows the state after k revealed steps; the learner presses the graph's own Next step to reveal the next one.
const BISECTION_STEPS = [
    {step: '0', mid: '—', fMid: '—', width: '1', a: '1'},
    {step: '1', mid: '1.5', fMid: '0.25', width: '0.5', a: '1'},
    {step: '3', mid: '1.375', fMid: '-0.109375', width: '0.125', a: '1.25'},
    {step: '5', mid: '1.40625', fMid: '-0.0224609375', width: '0.03125', a: '1.375'},
    {step: '3', mid: '-0.25', fMid: '-1', width: '0.25', a: '-0.5'},
    {step: '0', mid: '—', fMid: '—', width: '3.5', a: '-1.5'},
];

const bisection = {
    id: 'bisection',
    path: `${BASE}/analysis/bisection`,
    titles: {sl: 'Bisekcija in izrek o vmesni vrednosti', en: 'Bisection and the intermediate value theorem'},
    steps: 6,
    minFrames: 13, // 2 + 2 + 3 + 2 + 2 + 2 frames
    setup: async page => {
        // At step 0 only a, b, f(a) and f(b) are visible; m and f(m) appear with the first step.
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(4);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = BISECTION_STEPS[step - 1];
        await expect.poll(() => bisectionReadout(page, 'step'), {message: `revealed steps at ${label}`}).toBe(expected.step);
        await expect.poll(() => bisectionReadout(page, 'mid'), {message: `midpoint at ${label}`}).toBe(expected.mid);
        await expect.poll(() => bisectionReadout(page, 'f-mid'), {message: `f(m) at ${label}`}).toBe(expected.fMid);
        await expect.poll(() => bisectionReadout(page, 'width'), {message: `interval width at ${label}`}).toBe(expected.width);
        await expect.poll(() => bisectionReadout(page, 'a'), {message: `examined left endpoint at ${label}`}).toBe(expected.a);
        // the lesson never starts playback: the control still offers Play
        await expect(page.locator('[data-action="play-pause"]'), `playback stopped at ${label}`).toHaveText(/Predvajaj|Play/);
        if (expected.mid !== '—') await expectPointNear(page, [Number(expected.mid), 0], `midpoint m on the axis at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(60);
    },
    prepareUserState: async page => {
        // The playback buttons live in Orodja, which the board workspace folds by default.
        await h.openToolsCard(page);
        await page.locator('[data-action="next-step"]').click();
        await expect.poll(() => bisectionReadout(page, 'step')).toBe('1');
        // b is a range puck on the board (a slider; typing a digit opens its typed entry, Enter commits), not a field in Orodja.
        await page.getByRole('slider', {name: /Right endpoint b|Desno kraji/}).focus();
        await page.keyboard.type('3');
        await page.keyboard.press('Enter');
        await expect.poll(() => bisectionReadout(page, 'step'), {message: 'an endpoint edit restarts the iteration'}).toBe('0');
        await page.locator('[data-action="next-step"]').click();
        await expect.poll(() => bisectionReadout(page, 'mid')).toBe('2');
        return await boardStats(page);
    },
    exitStep: 3,
    duringLesson: async page => {
        await expect.poll(() => bisectionReadout(page, 'step'), {message: 'lesson scene replaced the user step'}).toBe('3');
        await expect.poll(() => bisectionReadout(page, 'width'), {message: 'lesson scene replaced the user bracket'}).toBe('0.125');
    },
    assertUserState: async (page, ctx, before) => {
        await expect.poll(() => bisectionReadout(page, 'step'), {message: 'user step restored'}).toBe('1');
        await expect.poll(() => bisectionReadout(page, 'mid'), {message: 'user midpoint restored'}).toBe('2');
        await expect(page.locator('[data-action="play-pause"]'), 'restoring does not resume playback').toHaveText(/Predvajaj|Play/);
        expect((await boardStats(page)).total).toBe(before.total);
    },
    stableCounts: async page => ({step: await bisectionReadout(page, 'step')}),
};

// ---------------------------------------------------------------- Mean value theorem
const meanValueReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
const meanValueStatuses = page => page.locator('[data-mean-value-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-mean-value-status')));
// Per step: the displayed a, b, c, the secant slope, the tangent slope and the slope difference, and the statuses on screen. At the corner (step 5)
// the tangent slope and the difference are words ("ne obstaja" / "does not exist"), so only the language-independent status ids are checked there.
// The lesson shows each configuration unrevealed (except step 2, which reveals the prediction of step 1); the learner presses Show matching point.
const MEAN_VALUE_STEPS = [
    {a: '0', b: '2', c: '0.5', secant: '2', tangent: '1', difference: '-1', statuses: ['differ']},
    {a: '0', b: '2', c: '1', secant: '2', tangent: '2', difference: '0', statuses: ['agree', 'matches']},
    {a: '0', b: '2', c: '1.5', secant: '2', tangent: '3', difference: '1', statuses: ['differ']},
    {a: '-1', b: '1', c: '0', secant: '1', tangent: '0', difference: '-1', statuses: ['differ']},
    {a: '-1', b: '1', c: '0', secant: '0', statuses: ['hypothesis', 'corner']},
    {a: '0', b: '1', c: '0.5', secant: '1', tangent: '1', difference: '0', statuses: ['agree']},
];

const meanValue = {
    id: 'mean-value',
    path: `${BASE}/analysis/mean-value`,
    titles: {sl: 'Izrek o povprečni vrednosti', en: 'Mean value theorem'},
    steps: 6,
    minFrames: 15, // 2 + 3 + 2 + 3 + 3 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(6);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = MEAN_VALUE_STEPS[step - 1];
        await expect.poll(() => meanValueReadout(page, 'a'), {message: `a at ${label}`}).toBe(expected.a);
        await expect.poll(() => meanValueReadout(page, 'b'), {message: `b at ${label}`}).toBe(expected.b);
        await expect.poll(() => meanValueReadout(page, 'c'), {message: `c at ${label}`}).toBe(expected.c);
        await expect.poll(() => meanValueReadout(page, 'secant-slope'), {message: `secant slope at ${label}`}).toBe(expected.secant);
        if (expected.tangent !== undefined) {
            await expect.poll(() => meanValueReadout(page, 'tangent-slope'), {message: `tangent slope at ${label}`}).toBe(expected.tangent);
            await expect.poll(() => meanValueReadout(page, 'difference'), {message: `slope difference at ${label}`}).toBe(expected.difference);
        }
        await expect.poll(() => meanValueStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        // a, b and c are the draggable points on the x-axis
        await expectPointNear(page, [Number(expected.a), 0], `a on the axis at ${label}`);
        await expectPointNear(page, [Number(expected.b), 0], `b on the axis at ${label}`);
        await expectPointNear(page, [Number(expected.c), 0], `c on the axis at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(60);
    },
};

// ---------------------------------------------------------------- Accumulated integral
const accumulationReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
const accumulationStatuses = page => page.locator('[data-accumulation-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-accumulation-status')));
// Per step: the displayed a, x and f(x), the statuses on screen and, where the accumulation is shown, the signed integral and the tangent slope.
// While the accumulation is hidden (every step except 2 and 6; the learner turns on the Accumulation A puck after predicting) the readouts for A are
// words ("skrito" / "hidden"), so only the language-independent status id is checked there.
const ACCUMULATION_STEPS = [
    {a: '0', x: '2', fx: '0.9093', statuses: ['hidden']},
    {a: '0', x: '2', fx: '0.9093', integral: '1.4161', slope: '0.9093', statuses: ['rising']},
    {a: '0', x: '3.1416', fx: '0', statuses: ['hidden']},
    {a: '0', x: '6.2832', fx: '0', statuses: ['hidden']},
    {a: '2', x: '0', fx: '0', statuses: ['hidden']},
    {a: '0', x: '1.5708', fx: '1', integral: '1', slope: '1', statuses: ['rising']},
    {a: '0', x: '2', fx: '4', statuses: ['hidden']},
];

const accumulation = {
    id: 'accumulation',
    path: `${BASE}/analysis/accumulation`,
    titles: {sl: 'Akumulirani integral in osnovni izrek', en: 'The accumulated integral and the fundamental theorem'},
    steps: 7,
    minFrames: 17, // 2 + 3 + 2 + 2 + 3 + 3 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(3);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = ACCUMULATION_STEPS[step - 1];
        await expect.poll(() => accumulationReadout(page, 'a'), {message: `a at ${label}`}).toBe(expected.a);
        await expect.poll(() => accumulationReadout(page, 'x'), {message: `x at ${label}`}).toBe(expected.x);
        await expect.poll(() => accumulationReadout(page, 'f-x'), {message: `f(x) at ${label}`}).toBe(expected.fx);
        if (expected.integral !== undefined) {
            await expect.poll(() => accumulationReadout(page, 'signed-integral'), {message: `signed integral at ${label}`}).toBe(expected.integral);
            await expect.poll(() => accumulationReadout(page, 'slope'), {message: `tangent slope at ${label}`}).toBe(expected.slope);
        }
        await expect.poll(() => accumulationStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        // a and x are the draggable points on the x-axis
        await expectPointNear(page, [Number(expected.a), 0], `a on the axis at ${label}`);
        await expectPointNear(page, [Number(expected.x), 0], `x on the axis at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(60);
    },
};

// ---------------------------------------------------------------- Darboux sums
const darbouxReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
const darbouxStatuses = page => page.locator('[data-darboux-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-darboux-status')));
// Per step: the displayed a, b, n, the exact integral, the statuses on screen and, where both sums are shown, L, U and the gap.
// While the sums are hidden (steps 1, 4 and 6; the learner presses Show lower sum / Show upper sum after predicting) their readouts are
// words ("skrito" / "hidden"), so only the language-independent status id is checked there.
const DARBOUX_STEPS = [
    {a: '0', b: '2', n: '4', integral: '2.6667', statuses: ['hidden']},
    {a: '0', b: '2', n: '4', integral: '2.6667', lower: '1.75', upper: '3.75', gap: '2', statuses: ['trapped']},
    {a: '0', b: '2', n: '8', integral: '2.6667', lower: '2.1875', upper: '3.1875', gap: '1', statuses: ['trapped']},
    {a: '0', b: '3.1416', n: '1', integral: '2', statuses: ['hidden']},
    {a: '0', b: '3.1416', n: '1', integral: '2', lower: '0', upper: '3.1416', gap: '3.1416', statuses: ['trapped']},
    {a: '0', b: '6.2832', n: '4', integral: '0', statuses: ['hidden']},
];

const darboux = {
    id: 'darboux',
    path: `${BASE}/analysis/darboux`,
    titles: {sl: 'Darbouxove vsote', en: 'Darboux sums'},
    steps: 6,
    minFrames: 14, // 2 + 3 + 2 + 2 + 3 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = DARBOUX_STEPS[step - 1];
        await expect.poll(() => darbouxReadout(page, 'a'), {message: `a at ${label}`}).toBe(expected.a);
        await expect.poll(() => darbouxReadout(page, 'b'), {message: `b at ${label}`}).toBe(expected.b);
        await expect.poll(() => darbouxReadout(page, 'n'), {message: `n at ${label}`}).toBe(expected.n);
        await expect.poll(() => darbouxReadout(page, 'integral'), {message: `integral at ${label}`}).toBe(expected.integral);
        if (expected.lower !== undefined) {
            await expect.poll(() => darbouxReadout(page, 'lower'), {message: `lower sum at ${label}`}).toBe(expected.lower);
            await expect.poll(() => darbouxReadout(page, 'upper'), {message: `upper sum at ${label}`}).toBe(expected.upper);
            await expect.poll(() => darbouxReadout(page, 'gap'), {message: `gap at ${label}`}).toBe(expected.gap);
        }
        await expect.poll(() => darbouxStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        // a and b are the draggable points on the x-axis
        await expectPointNear(page, [Number(expected.a), 0], `a on the axis at ${label}`);
        await expectPointNear(page, [Number(expected.b), 0], `b on the axis at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(60);
    },
};

// ---------------------------------------------------------------- Extrema
const extremaReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
// The first number of a global-value readout ("0 pri x = 0" / "0 at x = 0"), language independent.
const extremaGlobal = async (page, id) => (await extremaReadout(page, id)).split(' ')[0];
const extremaStatuses = page => page.locator('[data-extrema-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-extrema-status')));
const extremaCandidates = async page => { await h.readoutRow(page, 'candidate-0'); return page.locator('#board-card-readouts [data-card-readout^="candidate-"]').count(); };
// Per step: the displayed a and b, the number of candidates, the statuses on screen and, where the classification is shown, the global values.
// While it is hidden (steps 1, 3, 4, 5 and 6; the learner presses Show classification after predicting) the global readouts are words
// ("skrito" / "hidden"), so only the language-independent status ids are checked there.
const EXTREMA_STEPS = [
    {a: '-1', b: '2', candidates: 3, statuses: ['hidden']},
    {a: '-1', b: '2', candidates: 3, statuses: ['revealed'], min: '0', max: '4'},
    {a: '-1', b: '1', candidates: 3, statuses: ['hidden']},
    {a: '-1', b: '1', candidates: 3, statuses: ['hidden', 'corner']},
    {a: '-4', b: '4', candidates: 4, statuses: ['hidden']},
    {a: '0', b: '3.1416', candidates: 3, statuses: ['hidden']},
    {a: '0', b: '3.1416', candidates: 3, statuses: ['revealed', 'tie'], min: '0', max: '1'},
];

const extrema = {
    id: 'extrema',
    path: `${BASE}/analysis/extrema`,
    titles: {sl: 'Lokalni in globalni ekstremi', en: 'Local and global extrema'},
    steps: 7,
    minFrames: 16, // 2 + 3 + 2 + 2 + 2 + 2 + 3 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = EXTREMA_STEPS[step - 1];
        await expect.poll(() => extremaReadout(page, 'a'), {message: `a at ${label}`}).toBe(expected.a);
        await expect.poll(() => extremaReadout(page, 'b'), {message: `b at ${label}`}).toBe(expected.b);
        await expect.poll(() => extremaCandidates(page), {message: `candidates at ${label}`}).toBe(expected.candidates);
        if (expected.min !== undefined) {
            await expect.poll(() => extremaGlobal(page, 'global-minimum'), {message: `global minimum at ${label}`}).toBe(expected.min);
            await expect.poll(() => extremaGlobal(page, 'global-maximum'), {message: `global maximum at ${label}`}).toBe(expected.max);
        }
        await expect.poll(() => extremaStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        // a and b are the draggable points on the x-axis
        await expectPointNear(page, [Number(expected.a), 0], `a on the axis at ${label}`);
        await expectPointNear(page, [Number(expected.b), 0], `b on the axis at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(60);
    },
};

// ---------------------------------------------------------------- Convexity
const convexityReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
const convexityStatuses = page => page.locator('[data-convexity-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-convexity-status')));
// Per step: the displayed a, b and t, the statuses on screen and, where the second derivative is shown, the chord (and the tangent at step 3).
// While it is hidden (steps 1, 4, 5 and 6; the learner presses Show second derivative after predicting) the verdict readouts are words
// ("skrito" / "hidden"), so only the language-independent status ids are checked there.
const CONVEXITY_STEPS = [
    {a: '-1', b: '1.5', t: '0.5', statuses: ['hidden']},
    {a: '-1', b: '1.5', t: '0.5', statuses: ['revealed'], chord: 'y = 0.5x + 1.5'},
    {a: '-1', b: '1.5', t: '0.5', statuses: ['revealed'], chord: 'y = 0.5x + 1.5', tangent: 'y = x - 0.25'},
    {a: '-1', b: '1.5', t: '0.5', statuses: ['hidden']},
    {a: '-1', b: '1.5', t: '0.5', statuses: ['hidden']},
    {a: '-1', b: '1', t: '0.5', statuses: ['hidden']},
    {a: '-1', b: '1', t: '0.5', statuses: ['revealed', 'zero-without-change'], chord: 'y = 1', tangent: 'y = 0.5x - 0.1875'},
];

const convexity = {
    id: 'convexity',
    path: `${BASE}/analysis/convexity`,
    titles: {sl: 'Konveksnost in konkavnost', en: 'Convexity and concavity'},
    steps: 7,
    minFrames: 17, // 2 + 3 + 3 + 2 + 2 + 2 + 3 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(3);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = CONVEXITY_STEPS[step - 1];
        await expect.poll(() => convexityReadout(page, 'a'), {message: `a at ${label}`}).toBe(expected.a);
        await expect.poll(() => convexityReadout(page, 'b'), {message: `b at ${label}`}).toBe(expected.b);
        await expect.poll(() => convexityReadout(page, 't'), {message: `t at ${label}`}).toBe(expected.t);
        if (expected.chord !== undefined) await expect.poll(() => convexityReadout(page, 'chord'), {message: `chord at ${label}`}).toBe(expected.chord);
        if (expected.tangent !== undefined) await expect.poll(() => convexityReadout(page, 'tangent'), {message: `tangent at ${label}`}).toBe(expected.tangent);
        await expect.poll(() => convexityStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        // a, b and t are the draggable points on the x-axis
        await expectPointNear(page, [Number(expected.a), 0], `a on the axis at ${label}`);
        await expectPointNear(page, [Number(expected.b), 0], `b on the axis at ${label}`);
        await expectPointNear(page, [Number(expected.t), 0], `t on the axis at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(60);
    },
};

// ---------------------------------------------------------------- Taylor approximation
const taylorReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
const taylorStatuses = page => page.locator('[data-taylor-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-taylor-status')));
// Per step: the displayed center, degree, x and T_n(x), and the statuses on screen. While the bound is hidden (steps 1, 2, 4, 6 and 7; the learner
// changes the degree or presses Show error bound after predicting) the bound readouts are words ("skrito" / "hidden"), so only the
// language-independent status ids are checked there.
const TAYLOR_STEPS = [
    {center: '0', degree: '1', x: '1', polynomial: '2', statuses: ['hidden']},
    {center: '0', degree: '2', x: '1', polynomial: '2.5', statuses: ['hidden']},
    {center: '0', degree: '6', x: '1', polynomial: '2.7181', statuses: ['revealed']},
    {center: '0', degree: '3', x: '2', polynomial: '0.6667', statuses: ['hidden']},
    {center: '0', degree: '3', x: '2', polynomial: '0.6667', statuses: ['revealed'], bound: '0.6667'},
    {center: '0', degree: '1', x: '-1.5', polynomial: '-0.5', statuses: ['hidden', 'outside-convergence']},
    {center: '0', degree: '3', x: '1', polynomial: '0', statuses: ['hidden', 'flat']},
    {center: '0', degree: '3', x: '1', polynomial: '0', statuses: ['revealed', 'no-bound', 'flat']},
];

const taylor = {
    id: 'taylor',
    path: `${BASE}/analysis/taylor`,
    titles: {sl: 'Taylorjev polinom in napaka približka', en: 'Taylor polynomial and the error of the approximation'},
    steps: 8,
    minFrames: 20, // eight steps; the content test pins 20 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = TAYLOR_STEPS[step - 1];
        await expect.poll(() => taylorReadout(page, 'center'), {message: `center at ${label}`}).toBe(expected.center);
        await expect.poll(() => taylorReadout(page, 'degree'), {message: `degree at ${label}`}).toBe(expected.degree);
        await expect.poll(() => taylorReadout(page, 'x'), {message: `x at ${label}`}).toBe(expected.x);
        await expect.poll(() => taylorReadout(page, 'polynomial'), {message: `T_n(x) at ${label}`}).toBe(expected.polynomial);
        if (expected.bound !== undefined) await expect.poll(() => taylorReadout(page, 'bound'), {message: `bound at ${label}`}).toBe(expected.bound);
        await expect.poll(() => taylorStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        // c and x are the draggable points on the x-axis
        await expectPointNear(page, [Number(expected.center), 0], `c on the axis at ${label}`);
        await expectPointNear(page, [Number(expected.x), 0], `x on the axis at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(60);
    },
};

// ---------------------------------------------------------------- Sequence convergence
const sequenceReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
const sequenceStatuses = page => page.locator('[data-sequence-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-sequence-status')));
// Per step: the displayed number of shown terms, epsilon and N, the last shown term a_n on the board, and the statuses on screen. The lesson
// shows every configuration with the certificate hidden (the learner presses Show certificate after predicting) except step 2, which explains
// the least working threshold. With all 40 terms shown (step 3) the status list also says so.
const SEQUENCE_STEPS = [
    {terms: '12', epsilon: '0.25', threshold: '5', last: [12, 1 / 12], statuses: ['hidden']},
    {terms: '12', epsilon: '0.1', threshold: '11', last: [12, 1 / 12], statuses: ['certified']},
    {terms: '40', epsilon: '0.01', threshold: '5', last: [40, 0.025], statuses: ['hidden', 'complete']},
    {terms: '12', epsilon: '0.1', threshold: '5', last: [12, 1 / 12], statuses: ['hidden']},
    {terms: '12', epsilon: '1.5', threshold: '5', last: [12, 1], statuses: ['hidden']},
    {terms: '12', epsilon: '0.5', threshold: '5', last: [12, 12], statuses: ['hidden']},
    {terms: '12', epsilon: '0.1', threshold: '11', last: [12, 1 / 12], statuses: ['hidden']},
];

const sequence = {
    id: 'sequence',
    path: `${BASE}/analysis/sequence`,
    titles: {sl: 'Konvergenca zaporedja: ε in N', en: 'Convergence of a sequence: ε and N'},
    steps: 7,
    minFrames: 15, // 2 + 3 + 2 + 2 + 2 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = SEQUENCE_STEPS[step - 1];
        await expect.poll(() => sequenceReadout(page, 'terms'), {message: `shown terms at ${label}`}).toBe(expected.terms);
        await expect.poll(() => sequenceReadout(page, 'epsilon'), {message: `epsilon at ${label}`}).toBe(expected.epsilon);
        await expect.poll(() => sequenceReadout(page, 'threshold'), {message: `N at ${label}`}).toBe(expected.threshold);
        await expect.poll(() => sequenceStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        // the lesson never starts playback: the control still offers Play
        await expect(page.locator('[data-action="play-pause"]'), `playback stopped at ${label}`).toHaveText(/Predvajaj|Play/);
        // the last shown term sits on the board at (n, a_n)
        await expectPointNear(page, expected.last, `last shown term at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(120);
    },
};

// ---------------------------------------------------------------- Uniform convergence
const uniformReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
const uniformStatuses = page => page.locator('[data-uniform-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-uniform-status')));
// Per step: the index n, the domain end r, the point x, the supremum readout, the point (x, f_n(x)) on the board and the statuses on screen. The lesson
// shows every configuration with the supremum hidden (the learner presses Show supremum after predicting) except step 6, which explains the shared N.
// Steps: x/n on [0, 1], x^n on [0, 1] twice, x^n on [0, 0.8] (pointwise, supremum, shared N), the domain near 1, free exploration.
const UNIFORM_STEPS = [
    {n: '4', r: '1', x: '0.5', supremum: 'hidden', point: [0.5, 0.125], statuses: ['hidden']},
    {n: '5', r: '1', x: '0.9', supremum: 'hidden', point: [0.9, 0.59049], statuses: ['hidden', 'jump']},
    {n: '10', r: '1', x: '0.9', supremum: 'hidden', point: [0.9, 0.9 ** 10], statuses: ['hidden', 'jump']},
    {n: '2', r: '0.8', x: '0.5', supremum: 'hidden', point: [0.5, 0.25], statuses: ['hidden']},
    {n: '5', r: '0.8', x: '0.5', supremum: 'hidden', point: [0.5, 0.03125], statuses: ['hidden']},
    {n: '11', r: '0.8', x: '0.5', supremum: '0.0858', point: [0.5, 0.5 ** 11], statuses: ['attained', 'shared-n', 'covered']},
    {n: '44', r: '0.95', x: '0.5', supremum: 'hidden', point: [0.5, 0], statuses: ['hidden']},
    {n: '5', r: '1', x: '0.5', supremum: 'hidden', point: [0.5, 0.1], statuses: ['hidden']},
];

const uniformConvergence = {
    id: 'uniform-convergence',
    path: `${BASE}/analysis/uniform-convergence`,
    titles: {sl: 'Enakomerna konvergenca: en skupni prag za vse točke', en: 'Uniform convergence: one shared threshold for all points'},
    steps: 8,
    minFrames: 17, // 2 + 2 + 2 + 2 + 2 + 3 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = UNIFORM_STEPS[step - 1];
        await expect.poll(() => uniformReadout(page, 'n'), {message: `index n at ${label}`}).toBe(expected.n);
        await expect.poll(() => uniformReadout(page, 'r'), {message: `domain end r at ${label}`}).toBe(expected.r);
        await expect.poll(() => uniformReadout(page, 'x'), {message: `point x at ${label}`}).toBe(expected.x);
        await expect.poll(async () => {
            const value = await uniformReadout(page, 'supremum');
            return /^(skrito|hidden)$/.test(value) ? 'hidden' : value.slice(0, 6);
        }, {message: `supremum at ${label}`}).toBe(expected.supremum);
        await expect.poll(() => uniformStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        // the point (x, f_n(x)) sits on the board
        await expectPointNear(page, expected.point, `value of f_n at x at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(120);
    },
};

// ---------------------------------------------------------------- Complex multiplication
const complexReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
const complexStatuses = page => page.locator('[data-complex-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-complex-status')));
// Per step: z, w and the product readouts, the statuses on screen and the points on the board. The lesson shows every configuration with the product
// hidden (the learner presses Show product after predicting) except step 6, which explains the reduction modulo 2 pi.
const COMPLEX_STEPS = [
    {z: '1 + i', w: 'i', product: 'hidden', statuses: ['hidden'], points: [[1, 1], [0, 1]]},
    {z: '1 + i', w: 'i', product: 'hidden', statuses: ['hidden'], points: [[1, 1], [0, 1]]},
    {z: '1 + i', w: '-1', product: 'hidden', statuses: ['hidden'], points: [[1, 1], [-1, 0]]},
    {z: '1 + i', w: '2', product: 'hidden', statuses: ['hidden'], points: [[1, 1], [2, 0]]},
    {z: '1 + i', w: '1 + i', product: 'hidden', statuses: ['hidden'], points: [[1, 1]]},
    {z: '-1 + i', w: '-1 + i', product: '-2i', statuses: ['reduced'], points: [[-1, 1], [0, -2]]},
    {z: '1 + i', w: '0', product: 'hidden', statuses: ['hidden', 'w-zero'], points: [[1, 1]]},
];

const complexMultiplication = {
    id: 'complex-multiplication',
    path: `${BASE}/complex-multiplication`,
    titles: {sl: 'Kompleksno množenje: vrtež in raztegnitev', en: 'Complex multiplication: rotation and scaling'},
    steps: 7,
    minFrames: 15, // 2 + 2 + 2 + 2 + 2 + 3 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = COMPLEX_STEPS[step - 1];
        await expect.poll(() => complexReadout(page, 'z'), {message: `z at ${label}`}).toBe(expected.z);
        await expect.poll(() => complexReadout(page, 'w'), {message: `w at ${label}`}).toBe(expected.w);
        await expect.poll(async () => {
            const value = await complexReadout(page, 'product');
            return /^(skrito|hidden)$/.test(value) ? 'hidden' : value;
        }, {message: `product at ${label}`}).toBe(expected.product);
        await expect.poll(() => complexStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        for (const point of expected.points) await expectPointNear(page, point, `a point at (${point}) at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(120);
    },
};

// ---------------------------------------------------------------- Fixed-point iteration
const fixedPointReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(/,/g, '.');
const fixedPointStatuses = page => page.locator('[data-fixed-point-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-fixed-point-status')));
// Per step: the displayed iteration step, the current iterate (six decimals), the threshold, the iterate on the board as a point (x_k, x_k), and the statuses
// on screen. The lesson shows every configuration with the bound hidden (the learner presses Next step or Show error bound after predicting) except step 3,
// which explains the contraction. Step 5 has stopped at the threshold d = 8, where the six-decimal readout shows 1 although the iterate is not exactly 1.
const BOUND_STATUSES = ['hypotheses', 'bound-a-priori', 'bound-a-posteriori'];
const FIXED_POINT_STEPS = [
    {step: '0', current: '0', tolerance: '10⁻³', point: 0, statuses: ['bound-hidden']},
    {step: '1', current: '0.5', tolerance: '10⁻³', point: 0.5, statuses: ['bound-hidden']},
    {step: '3', current: '0.875', tolerance: '10⁻³', point: 0.875, statuses: BOUND_STATUSES},
    {step: '8', current: '0.722102', tolerance: '10⁻³', point: 0.722102, statuses: ['bound-hidden']},
    {step: '27', current: '1', tolerance: '10⁻⁸', point: 1, statuses: ['threshold', 'bound-hidden']},
    {step: '4', current: '0.2', tolerance: '10⁻³', point: 0.2, statuses: ['cycle', 'bound-hidden']},
    {step: '0', current: '1', tolerance: '10⁻³', point: 1, statuses: ['bound-hidden']},
];

const fixedPoint = {
    id: 'fixed-point',
    path: `${BASE}/analysis/fixed-point`,
    titles: {sl: 'Negibna točka in iteracija', en: 'Fixed-point iteration and contractions'},
    steps: 7,
    minFrames: 15, // 2 + 2 + 3 + 2 + 2 + 2 + 2 frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const expected = FIXED_POINT_STEPS[step - 1];
        await expect.poll(() => fixedPointReadout(page, 'step'), {message: `iteration step at ${label}`}).toBe(expected.step);
        await expect.poll(() => fixedPointReadout(page, 'current'), {message: `current iterate at ${label}`}).toBe(expected.current);
        await expect.poll(() => fixedPointReadout(page, 'tolerance'), {message: `threshold at ${label}`}).toBe(expected.tolerance);
        await expect.poll(() => fixedPointStatuses(page), {message: `statuses at ${label}`}).toEqual(expected.statuses);
        // the lesson never starts playback: the control still offers Play
        await expect(page.locator('[data-action="play-pause"]'), `playback stopped at ${label}`).toHaveText(/Predvajaj|Play/);
        // the current iterate sits on the board at (x_k, x_k)
        await expectPointNear(page, [expected.point, expected.point], `current iterate at ${label}`);
        expect((await boardStats(page)).total, `no accumulated objects at ${label}`).toBeLessThanOrEqual(120);
    },
};

// ---------------------------------------------------------------- Pilot lessons (bezier, decasteljau, affine, elevation, rational, rational-decasteljau, PH)
// Expected values come from the scene fixtures in src/learning/content (see docs/reviews/lesson-example-improvements/pilot-smoke-rows.md).
const expectPointsNear = async (page, points, label) => { for (const point of points) await expectPointNear(page, point, `${label}: point near (${point})`); };
const polygonRestoreRow = {
};

// Default linear map lesson (chapter-owned L1, src/learning/content/linearMapsChapterLessons.ts). Runs in the hosted guided-lessons shards (green on master 01ca058a).
const linearMap = {
    id: 'linear-map',
    path: `${BASE}/linear-map`,
    titles: {sl: 'Matrika kot slika baze', en: 'A matrix as the image of a basis'},
    steps: 6,
    minFrames: 6, // one body/prompt frame per step; the steps carry no authored frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(3);
        return {};
    },
};

// Chapter-owned linear maps lesson L5 (src/learning/content/linearMapsChapterLessons.ts, section composition-affine): seven steps, an explanation and an
// observation frame each, plus a calculation frame for the product FR (step 1) and the Bezier image (step 5): 2 * 7 + 2 = 16 frames.
const linearMapComposition = {
    id: 'linear-map-composition',
    path: `${BASE}/linear-map?example=lesson.linear-maps.composition-affine.linear-map`,
    titles: {sl: 'Sestavljanje preslikav in afine preslikave', en: 'Composition of maps and affine maps'},
    steps: 7,
    minFrames: 16,
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).total).toBeGreaterThan(0);
        return {};
    },
};

// Chapter-owned complex maps lesson M1 (src/learning/content/complexMapsChapterLessons.ts): seven steps, one body/prompt frame each.
const complexReciprocal = {
    id: 'complex-reciprocal',
    path: `${BASE}/complex-reciprocal`,
    titles: {sl: 'Recipročna vrednost in inverzija', en: 'The reciprocal and inversion'},
    steps: 7,
    minFrames: 7,
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
};

// Chapter-owned complex maps lesson M2 (src/learning/content/complexMapsChapterLessons.ts): seven steps, one body/prompt frame each.
const complexRoots = {
    id: 'complex-roots',
    path: `${BASE}/complex-roots`,
    titles: {sl: 'Koreni kot pravilni mnogokotnik', en: 'Roots as a regular polygon'},
    steps: 7,
    minFrames: 7,
    setup: async page => {
        // Step 1 hides the roots, polygon and test point, so only w is on the board.
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
};

// Chapter-owned complex maps lessons M6 and M7 (src/learning/content/complexPowerGuidedLessons.ts and complexEulerGuidedLessons.ts, joined as `complex-maps.powers` and `complex-maps.euler`): seven steps each, explanation + observation frames, no worked examples.
const complexPower = {
    id: 'complex-power',
    path: `${BASE}/complex-power`,
    titles: {sl: 'Moivreova formula: potence kompleksnega števila', en: 'The de Moivre formula: powers of a complex number'},
    steps: 7,
    minFrames: 14, // 7 x 2
};

const complexEuler = {
    id: 'complex-euler',
    path: `${BASE}/complex-euler`,
    titles: {sl: 'Eulerjeva formula: enakomerno kroženje', en: 'Euler’s formula: uniform circular motion'},
    steps: 7,
    minFrames: 14, // 7 x 2
};

// Chapter-owned trigonometry lesson TR1 (src/learning/content/trigUnitCircleGuidedLessons.ts): seven steps, explanation + observation frames, plus a calculation frame for two worked examples.
// TR2 (`?example=lesson.trigonometry.addition-formulas.unit-circle`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const unitCircle = {
    id: 'unit-circle',
    path: `${BASE}/functions/unit-circle`,
    titles: {sl: 'Radian, sinus in kosinus na enotski krožnici', en: 'Radian, sine and cosine on the unit circle'},
    steps: 7,
    minFrames: 16, // 7 x 2 + 2 calculation frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
};

// Chapter-owned trigonometry lesson TR3 (src/learning/content/trigTriangleGuidedLessons.ts): seven steps, explanation + observation frames, plus a calculation frame for one worked example.
// TR4 (`?example=lesson.trigonometry.cosine-rule.triangle-solver`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const triangleSolver = {
    id: 'triangle-solver',
    path: `${BASE}/triangle-solver`,
    titles: {sl: 'Sinusni izrek in očrtana krožnica', en: 'The sine rule and the circumcircle'},
    steps: 6,
    minFrames: 13, // 6 x 2 + 1 calculation frame
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(3);
        return {};
    },
};

// Chapter-owned analytic-lines lesson L1 (src/learning/content/analyticLinesGuidedLessons.ts): five steps, explanation + observation frames, plus a calculation frame for one worked example.
// L2 (`?example=lesson.analytic-lines.normal-parallel-perpendicular.line-geometry`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const lineGeometry = {
    id: 'line-geometry',
    path: `${BASE}/line-geometry`,
    titles: {sl: 'Oblike enačbe premice', en: 'Forms of a line'},
    steps: 5,
    minFrames: 11, // 5 x 2 + 1 calculation frame
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
};

// Chapter-owned isometries lesson L1 (src/learning/content/isometriesGuidedLessons.ts): five steps, explanation + observation frames, plus a calculation frame for one worked example.
// L2 (`?example=lesson.isometries.classifying-a-motion.isometries`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const isometries = {
    id: 'isometries',
    path: `${BASE}/isometries`,
    titles: {sl: 'Dve zrcali', en: 'Two mirrors'},
    steps: 5,
    minFrames: 11, // 5 x 2 + 1 calculation frame
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(2);
        return {};
    },
};

// Chapter-owned circle-geometry lesson CG1 (src/learning/content/circleGeometryGuidedLessons.ts): six steps, explanation + observation frames, plus a calculation frame for one worked example.
// CG2 (`?example=lesson.circle-geometry.radical-axis-and-centre.circle-construction`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const circleConstruction = {
    id: 'circle-construction',
    path: `${BASE}/circle-constructions`,
    titles: {sl: 'Tangente iz točke', en: 'Tangents from a point'},
    steps: 6,
    minFrames: 13, // 6 x 2 + 1 calculation frame
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
};

// Chapter-owned combinatorics lessons CB1 and CB2 (src/learning/content/combinatoricsGuidedLessons.ts): seven steps each, explanation + observation frames, plus a calculation frame per worked example.
const latticePaths = {
    id: 'lattice-paths',
    path: `${BASE}/combinatorics/lattice-paths`,
    titles: {sl: 'Poti po mreži in Pascalov trikotnik', en: 'Lattice paths and Pascal\'s triangle'},
    steps: 7,
    minFrames: 15, // 7 x 2 + 1 calculation frame
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
};

const countingTree = {
    id: 'counting-tree',
    path: `${BASE}/combinatorics/counting`,
    titles: {sl: 'Osnovni izrek, drevo, permutacije, variacije in kombinacije', en: 'Product rule, tree, permutations, variations and combinations'},
    steps: 7,
    minFrames: 16, // 7 x 2 + 2 calculation frames
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
};

// Chapter-owned kinematics lesson KN1 (src/learning/content/kinematicsGuidedLessons.ts): six steps, explanation + observation frames, plus a calculation frame for one worked example.
// KN2 (`?example=lesson.kinematics.speed-and-parametrization.curve-kinematics`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const curveKinematics = {
    id: 'curve-kinematics',
    path: `${BASE}/curve-geometry/kinematics`,
    titles: {sl: 'Vektorji lege, hitrosti in pospeška', en: 'Position, velocity and acceleration vectors'},
    steps: 6,
    minFrames: 13, // 6 x 2 + 1 calculation frame
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
};

// Chapter-owned mechanical-curves lesson MC1 (src/learning/content/mechanicalCurvesGuidedLessons.ts): six steps, explanation + observation frames, plus a calculation frame for one worked example.
// MC2 (`?example=lesson.mechanical-curves.drag-the-track.mechanics-descent`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const mechanicsDescent = {
    id: 'mechanics-descent',
    path: `${BASE}/curve-geometry/descent`,
    titles: {sl: 'Tekma: najkrajša pot ni najhitrejša', en: 'The race: the shortest path is not the fastest'},
    steps: 6,
    minFrames: 13, // 6 x 2 + 1 calculation frame
    setup: async page => {
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(1);
        return {};
    },
};

// Waves WV1 (chapter-owned, src/learning/content/wavesGuidedLessons.ts): seven steps, explanation + observation frames, plus a calculation frame for one worked example.
// WV2 (`?example=lesson.waves.beats.waves`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const waves = {
    id: 'waves',
    path: `${BASE}/functions/waves`,
    titles: {sl: 'Seštevanje valov in faza', en: 'Superposition and phase'},
    steps: 7,
    minFrames: 15, // 7 x 2 + 1 calculation frame
};

// Recursion RG1 (chapter-owned, src/learning/content/recursionGuidedLessons.ts): seven steps, explanation + observation frames, plus a calculation frame for each of three worked examples.
// RG3 (`?example=lesson.recursion.compound-interest.recursion-growth`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const recursionGrowth = {
    id: 'recursion-growth',
    path: `${BASE}/analysis/growth`,
    titles: {sl: 'Pravilo, ki ga ponavljamo: aritmetično in geometrijsko zaporedje', en: 'A rule applied again and again: arithmetic and geometric sequences'},
    steps: 7,
    minFrames: 17, // 7 x 2 + 3 calculation frames
};

// Recursion RG2 (chapter-owned, src/learning/content/recursionCobwebGuidedLessons.ts): seven steps, explanation + observation frames, no worked examples.
// RG4 (`?example=lesson.recursion.logistic.recursion-cobweb`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const recursionCobweb = {
    id: 'recursion-cobweb',
    path: `${BASE}/analysis/recursion`,
    titles: {sl: 'Pajkova mreža premice in krivulje', en: 'The cobweb of a line and of a curve'},
    steps: 7,
    minFrames: 14, // 7 x 2
};

// Randomness RS1 (chapter-owned, src/learning/content/randomnessGuidedLessons.ts): seven steps, explanation + observation frames, plus a calculation frame for each of two worked examples.
// RS2 (`?example=lesson.randomness.law-of-large-numbers.prob-simulation`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const randomnessGalton = {
    id: 'prob-simulation',
    path: `${BASE}/probability/simulation`,
    titles: {sl: 'Galtonova deska proti binomski porazdelitvi', en: 'The Galton board against the binomial law'},
    steps: 7,
    minFrames: 16, // 7 x 2 + 2 calculation frames
};

// Level sets LS5 (chapter-owned, src/learning/content/levelSetsGuidedLessons.ts): seven steps, explanation + observation frames, plus a calculation frame for each of two worked examples.
const linearProgram = {
    id: 'linear-program',
    path: `${BASE}/analysis/linear-program`,
    titles: {sl: 'Linearno programiranje', en: 'Linear programming'},
    steps: 7,
    minFrames: 16, // 7 x 2 + 2 calculation frames
};

// Level sets LS1 (chapter-owned, src/learning/content/levelSetsContourGuidedLessons.ts): six steps, explanation + observation frames, no worked examples.
// LS2 (`?example=lesson.level-sets.gradient.contour-map`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const levelSetsSurface = {
    id: 'contour-map',
    path: `${BASE}/analysis/contours`,
    titles: {sl: 'Ploskev in nivojnice', en: 'Surface and level sets'},
    steps: 6,
    minFrames: 12, // 6 x 2
};

// Phase portraits PP1 (chapter-owned, src/learning/content/phasePortraitsGuidedLessons.ts): seven steps, explanation + observation frames, plus a calculation frame for its worked example.
const linearSystem = {
    id: 'phase-portrait',
    path: `${BASE}/analysis/phase-portrait`,
    titles: {sl: /^Linearni sistem x ?[′'] ?= ?A ?x v ravnini$/, en: /^The linear system x ?[′'] ?= ?A ?x in the plane$/}, // the title holds inline math (x' = Ax), rendered as "x ′ = A x" with spaces that may vary
    steps: 7,
    minFrames: 15, // 7 x 2 + 1 calculation frame
};

// Phase portraits PP2 (second lesson on the same demonstration, opened by its example id): five steps, explanation + observation frames, no worked example.
const pendulumPhase = {
    id: 'phase-portrait-pendulum',
    path: `${BASE}/analysis/phase-portrait?example=lesson.phase-portraits.pendulum.phase-portrait`,
    titles: {sl: 'Nihalo v faznem prostoru', en: 'The pendulum in the phase plane'},
    steps: 5,
    minFrames: 10, // 5 x 2 frames
};

// Phase portraits PP3 (third lesson on the same demonstration, opened by its example id): six steps, explanation + observation frames, no worked example.
const linearizationPhase = {
    id: 'phase-portrait-linearization',
    path: `${BASE}/analysis/phase-portrait?example=lesson.phase-portraits.linearization.phase-portrait`,
    titles: {sl: 'Linearizacija v ravnovesni točki', en: 'Linearization at an equilibrium'},
    steps: 6,
    minFrames: 12, // 6 x 2 frames
};

// Phase portraits PP4 (chapter-owned, src/learning/content/phasePortraitsGuidedLessons.ts): seven steps, explanation + observation frames, plus a calculation frame for its worked example.
// PP5 (`?example=lesson.phase-portraits.bifurcation.logistic-map`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const logisticMap = {
    id: 'logistic-map',
    path: `${BASE}/analysis/logistic-map`,
    titles: {sl: /^Logistična preslikava za r ?> ?3$/, en: /^The logistic map beyond r ?= ?3$/}, // the title holds inline math, whose rendered text may or may not carry spaces around the relation sign
    steps: 7,
    minFrames: 15, // 7 x 2 + 1 calculation frame
};

// Solids SV1 (chapter-owned, src/learning/content/solidsGuidedLessons.ts): six steps, explanation + observation frames, plus a calculation frame for its worked example.
// SV2 (`?example=lesson.solids.pyramid-sections.solids`) shares the demonstration and has no default row; the host and content tests cover its scenes.
const solids = {
    id: 'solids',
    path: `${BASE}/analysis/solids`,
    titles: {sl: 'Ravninski preseki kocke', en: 'Plane sections of the cube'},
    steps: 6,
    minFrames: 13, // 6 x 2 + 1 calculation frame
};

// Chapter-owned triangle geometry lessons T1, T2, T3 and T4(src/learning/content/triangleGeometryChapterLessons.ts): seven steps each, one body/prompt frame each.
const triangleCentres = {
    id: 'triangle-centres',
    path: `${BASE}/triangle-centres`,
    titles: {sl: 'Znamenite točke trikotnika', en: 'Notable points of a triangle'},
    steps: 7,
    minFrames: 7,
    setup: async page => {
        // Step 1 shows the triangle with three draggable vertices.
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(3);
        return {};
    },
};

const inscribedAngle = {
    id: 'inscribed-angle',
    path: `${BASE}/inscribed-angle`,
    titles: {sl: 'Obodni kot in Talesov izrek', en: "The inscribed angle and Thales' theorem"},
    steps: 7,
    minFrames: 7,
    setup: async page => {
        // The chord end points and the glider P are board points from the first step.
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(3);
        return {};
    },
};

const eulerLine = {
    id: 'euler-line',
    path: `${BASE}/euler-line`,
    titles: {sl: 'Eulerjeva premica in krožnica devetih točk', en: 'The Euler line and the nine-point circle'},
    steps: 7,
    minFrames: 7,
    setup: async page => {
        // The three vertices are board points from the first step.
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(3);
        return {};
    },
};

const simsonLine = {
    id: 'simson-line',
    path: `${BASE}/simson-line`,
    titles: {sl: 'Simsonova premica', en: 'The Simson line'},
    steps: 7,
    minFrames: 7,
    setup: async page => {
        // The three vertices and the glider P are board points from the first step (the feet D, E, F may add more).
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(4);
        return {};
    },
};

const inversionLesson = {
    id: 'inversion',
    path: `${BASE}/inversion`,
    titles: {sl: 'Potenca točke in inverzija', en: 'Power of a point and inversion'},
    steps: 7,
    minFrames: 7,
    setup: async page => {
        // The secant end points A, B and the point P are board points from the first step.
        await expect.poll(async () => (await boardStats(page)).points).toBeGreaterThanOrEqual(3);
        return {};
    },
};

const BEZIER_SYMMETRIC = [[-3, -2], [-3, 2], [3, 2], [3, -2]];
const bezierPilot = {
    id: 'bezier',
    path: `${BASE}/bezier/curve`,
    titles: {sl: 'Bézierjeva krivulja: od točk do oblike', en: 'Bézier curve: from points to shape'},
    steps: 6,
    minFrames: 14, // 2 + 2 + 2 + 3 + 3 + 2 frames
    setup: async page => { await expect.poll(async () => (await boardStats(page)).curves).toBeGreaterThan(0); return {}; },
    stepProbe: async (page, ctx, step, label) => {
        if (step <= 4) await expectPointsNear(page, BEZIER_SYMMETRIC, `symmetric cubic at ${label}`);
        if (step === 4) await expectPointNear(page, [0, 1], `B(1/2) marker at ${label}`);
        if (step === 5) {
            await expectPointsNear(page, [[-3, -2], [-1, 3], [2, -1], [3, 2]], `asymmetric cubic at ${label}`);
            await expectPointNear(page, [0.38, 0.75], `B(1/2) marker at ${label}`);
        }
        // unverified: one curve object per scene, stable across steps (no accumulation).
        const curves = (await boardStats(page)).curves;
        ctx.curves ??= curves;
        expect(curves, `curve count stable at ${label}`).toBe(ctx.curves);
    },
    ...polygonRestoreRow, // unverified: the plain route's polygon switch label and default
};

const decasteljauPilot = {
    id: 'decasteljau',
    path: `${BASE}/bezier/decasteljau`,
    titles: {sl: 'De Casteljaujeva konstrukcija', en: 'De Casteljau construction'},
    steps: 7,
    minFrames: 19, // 2 + 3 + 2 + 3 + 3 + 3 + 3 frames
    setup: async page => { await expect.poll(async () => (await boardStats(page)).curves).toBeGreaterThan(0); return {}; },
    stepProbe: async (page, ctx, step, label) => {
        await expectRange(page, 0, [0.5, 0.5, 0.5, 0.5, 0.25, 0.75, 0.5][step - 1], `t slider at ${label}`, 2); // unverified: slider index 0
        const rows = {
            1: [[-3, -2], [0, 4], [3, -2], [-1.5, 1], [1.5, 1], [0, 1]],
            4: [[-3, -2], [-3, 2], [3, 2], [3, -2], [-3, 0], [0, 2], [3, 0], [-1.5, 1], [1.5, 1], [0, 1]],
            5: [[-3, -1], [-1.5, 2], [3, 1], [-2.63, -0.25], [-0.38, 1.75], [-2.06, 0.25]],
            6: [[-3, 1], [1.5, 2], [3, -1], [0.38, 1.75], [2.63, -0.25], [2.06, 0.25]],
            7: [[0, 1.75]],
        };
        const key = step <= 3 ? 1 : step;
        await expectPointsNear(page, rows[key], `construction rows at ${label}`); // unverified: scheme points are visible board points
        // unverified: point count is stable within a degree (quadratic steps 1-3, cubic steps 4-6) and grows with the degree.
        const kind = step <= 3 ? 'quadratic' : step <= 6 ? 'cubic' : 'quartic';
        const points = (await boardStats(page)).points;
        ctx[kind] ??= points;
        expect(points, `points stable for the ${kind} at ${label}`).toBe(ctx[kind]);
        if (ctx.quadratic !== undefined && ctx.cubic !== undefined) expect(ctx.cubic, 'cubic has more points').toBeGreaterThan(ctx.quadratic);
    },
    prepareUserState: async page => {
        await setRange(page, 0, 0.8);
        await expectRange(page, 0, 0.8, 'user-set t', 1);
        return await boardStats(page);
    },
    exitStep: 5,
    duringLesson: async page => { await expectRange(page, 0, 0.25, 'lesson scene replaces the user t', 2); },
    assertUserState: async (page, ctx, before) => {
        await expectRange(page, 0, 0.8, 't restored after exit', 1);
        expect((await boardStats(page)).points).toBe(before.points);
    },
    stableCounts: async page => ({t: await rangeValue(page, 0)}),
};

// Affine fixture (3,1) is both the mean of the control points and the centre of their bounding box.
const AFFINE_STEPS = {
    1: [[1, 0], [2, 3], [4, 2], [5, -1]],
    2: [[-1, -1], [0, 2], [2, 1], [3, -2]], // translate (-2,-1)
    3: [[4, -1], [1, 0], [2, 2], [5, 3]], // unverified: counter-clockwise quarter-turn about (3,1): (x,y) -> (4-y, x-2)
    4: [[-1, -1], [1, 5], [5, 3], [7, -3]], // scale 2 about (3,1): (x,y) -> (2x-3, 2y-1)
};
const affinePilot = {
    id: 'affine',
    path: `${BASE}/bezier/affine`,
    titles: {sl: 'Afine transformacije Bézierjeve krivulje', en: 'Affine transformations of a Bézier curve'},
    steps: 5,
    minFrames: 13, // 2 + 3 + 3 + 3 + 2 frames
    setup: async page => { await expect.poll(async () => (await boardStats(page)).curves).toBeGreaterThan(0); return {}; },
    stepProbe: async (page, ctx, step, label) => {
        if (AFFINE_STEPS[step]) await expectPointsNear(page, AFFINE_STEPS[step], `control points at ${label}`);
        const curves = (await boardStats(page)).curves;
        ctx.curves ??= curves; // unverified: curve count constant across transformations
        // From the first transformation on, the graph also owns two board curves of its reference (the dashed original curve and polygon).
        expect(curves, `curve count stable at ${label}`).toBe(ctx.curves + (step > 1 ? 2 : 0));
    },
    ...polygonRestoreRow,
};

const ELEVATION_P = [[-4, -2], [-3, 3], [2, 3], [3, -2]];
const elevationPilot = {
    id: 'elevation',
    path: `${BASE}/bezier/elevation`,
    titles: {sl: 'Višanje stopnje brez spremembe krivulje', en: 'Degree elevation without changing the curve'},
    steps: 4,
    minFrames: 9, // 2 + 2 + 3 + 2 frames
    setup: async page => { await expect.poll(async () => (await boardStats(page)).curves).toBeGreaterThan(0); return {}; },
    stepProbe: async (page, ctx, step, label) => {
        if (step <= 3) await expectPointsNear(page, ELEVATION_P, `P_0..P_3 at ${label}`);
        if (step === 3) await expectPointNear(page, [-0.5, 1.75], `B(1/2) marker at ${label}`);
        if (step === 4) await expectPointNear(page, [1.63, 0.81], `B(3/4) marker at ${label}`); // 1.625, 0.8125 from the Bernstein weights
        // Both polygons are drawn: P_0..P_3 plus the five-point preview Q_0..Q_4 = 9 points (steps 1-2); step 3 adds the
        // B(1/2) marker; after elevation the former Q is the solid polygon and a six-point preview appears (5 + 6), plus the
        // B(3/4) marker.
        const points = (await boardStats(page)).points;
        expect(points, `visible points at ${label}`).toBe([9, 9, 10, 12][step - 1]);
    },
};

const RATIONAL_STEPS = {
    1: {weights: [1, 1, 1, 1], point: [0, 1.5]},
    2: {weights: [1, 2, 1, 1], point: [-0.82, 1.91]},
    3: {weights: [1, 4, 1, 1], point: [-1.59, 2.29]},
    4: {weights: [1, 4, 1, 1], point: [-1.59, 2.29]},
    5: {weights: [1, 1, 1, 1], point: [0, 1.5]},
};
const rationalPilot = {
    id: 'rational',
    path: `${BASE}/rational/base`,
    titles: {sl: 'Racionalna Bézierjeva krivulja', en: 'Rational Bézier curve'},
    steps: 5,
    minFrames: 13, // 3 + 3 + 3 + 2 + 2 frames
    setup: async page => { await expect.poll(async () => (await boardStats(page)).curves).toBeGreaterThan(0); return {}; },
    stepProbe: async (page, ctx, step, label) => {
        await expectWeights(page, RATIONAL_STEPS[step].weights, `weights at ${label}`);
        await expectPointsNear(page, [[-4, -3], [-3, 3], [3, 3], [4, -3], RATIONAL_STEPS[step].point], `fixture and B(1/2) at ${label}`);
    },
};

const RATIONAL_DECASTELJAU_STEPS = {
    1: {weights: [1, 1, 1], point: [0, 0]},
    2: {weights: [1, 2, 1], point: [0, 1]},
    3: {weights: [1, 2, 1], point: [0, 1]},
    4: {weights: [1, 1, 1, 1], point: [0, 1.5]},
    5: {weights: [1, 2, 1, 1], point: [-0.82, 1.91]},
    6: {weights: [1, 2, 1, 1], point: [-0.82, 1.91]},
};
const rationalDecasteljauPilot = {
    id: 'rational-decasteljau',
    path: `${BASE}/rational/rational-decasteljau`,
    titles: {sl: 'Racionalna De Casteljaujeva konstrukcija', en: 'Rational De Casteljau construction'},
    steps: 6,
    minFrames: 14, // 2 + 2 + 3 + 2 + 3 + 2 frames
    setup: async page => { await expect.poll(async () => (await boardStats(page)).curves).toBeGreaterThan(0); return {}; },
    stepProbe: async (page, ctx, step, label) => {
        const expected = RATIONAL_DECASTELJAU_STEPS[step];
        await expectWeights(page, expected.weights, `weights at ${label}`);
        await expectPointNear(page, expected.point, `final construction point at ${label}`);
        await expectRange(page, 0, 0.5, `t slider at ${label}`, 2); // unverified: slider index 0
    },
};

// `free`: a final scene-less step restores the route's own board, so it is checked against the route default instead.
const phPilotRow = ({id, path, titles, steps, minFrames, controls, offsetFromStep, free}) => ({
    id, path, titles, steps, minFrames,
    setup: async page => { await expect.poll(async () => (await boardStats(page)).curves).toBeGreaterThan(0); return {}; },
    stepProbe: async (page, ctx, step, label) => {
        if (free && step >= free.step) await expectPointNear(page, free.firstPoint, `route default P_0 at ${label}`);
        else await expectPointsNear(page, controls, `PH control points at ${label}`);
        // Offset curves are always created (hidden); show-offset-curve makes them visible, so count visible curves.
        const curves = (await boardStats(page)).visibleCurves;
        if (step === 1) ctx.base = curves;
        if (ctx.base !== undefined && step < offsetFromStep) expect(curves, `no offset curve at ${label}`).toBe(ctx.base);
        if (ctx.base !== undefined && step >= offsetFromStep && step <= offsetFromStep + 1) expect(curves, `offset curve shown at ${label}`).toBeGreaterThan(ctx.base);
    },
});

// The hodograph child board (#hodograph-input-box) exists only while a curve is selected; its visible points are w_0, w_1.
const hodographBoard = page => page.evaluate(() => {
    const board = Object.values(window.JXG?.boards || {}).find(candidate => candidate.containerObj?.id === 'hodograph-input-box');
    if (!board) return null;
    return {total: board.objectsList.length, generators: board.objectsList.filter(object => object.elType === 'point' && object.visProp.visible)
        .map(point => [Number(point.X().toFixed(2)), Number(point.Y().toFixed(2))])};
});
const PH_CUBIC_CONTROLS = [[-2, -1], [-0.67, -1], [0.67, -0.33], [1.67, 1]]; // from the fixture hodographs [[2, 0], [2, 1]]
const PH_USER_W1 = [3.5, 1.7]; // route default w_1 is (-2.6, 1.7); only x is edited
const phCubicPilot = {
    ...phPilotRow({
        id: 'ph-cubic', path: `${BASE}/ph/cubic`,
        titles: {sl: 'Kubična PH-krivulja', en: 'Cubic PH curve'},
        steps: 6, minFrames: 14, // 3 + 3 + 2 + 2 + 2 + 2 frames
        controls: PH_CUBIC_CONTROLS, offsetFromStep: 3,
        free: {step: 6, firstPoint: [-4.2, -2]}, // ph-free-exploration has no scene; CubicPhBezierCurveGraph default P_0
    }),
    prepareUserState: async page => {
        // The curve selection and the w fields live in Orodja, which the board workspace folds by default.
        await h.openToolsCard(page);
        await page.locator('.curve-selection button').first().click();
        await expect.poll(() => hodographBoard(page), {message: 'selecting the curve mounts the hodograph board'}).not.toBeNull();
        const w1x = page.locator('.curve-point-controls').getByRole('spinbutton', {name: 'w₁, x'});
        await w1x.fill(String(PH_USER_W1[0]));
        await w1x.press('Enter');
        await expect.poll(async () => (await hodographBoard(page)).generators[1], {message: 'keyboard edit moves w_1'}).toEqual(PH_USER_W1);
        return {points: await h.visiblePoints(page), hodograph: await hodographBoard(page)};
    },
    // The lesson clears the selection (no child board), so the fixture hodographs show through their derived controls.
    duringLesson: async (page, ctx, saved) => {
        await expectPointsNear(page, PH_CUBIC_CONTROLS, 'fixture controls replace the user curve');
        await expect.poll(async () => {
            const visible = await h.visiblePoints(page);
            return saved.points.filter(([x, y]) => visible.some(point => near(point[0], x) && near(point[1], y))).length;
        }, {message: 'user curve points hidden during the lesson'}).toBeLessThan(saved.points.length);
    },
    assertUserState: async (page, ctx, saved) => {
        await expect.poll(() => hodographBoard(page), {message: 'selection and edited hodograph restored after exit'}).toEqual(saved.hodograph);
        expect(Number(await page.locator('.curve-point-controls').getByRole('spinbutton', {name: 'w₁, x'}).inputValue()), 'editor shows the user w_1').toBe(PH_USER_W1[0]);
        expect(await h.visiblePoints(page)).toEqual(saved.points);
    },
    stableCounts: async page => ({hodograph: await hodographBoard(page)}),
};
const phQuinticPilot = phPilotRow({
    id: 'ph-quintic', path: `${BASE}/ph/quintic`,
    titles: {sl: 'Kvintična PH-krivulja', en: 'Quintic PH curve'},
    steps: 5, minFrames: 11, // 2 + 3 + 2 + 2 + 2 frames
    controls: [[-2, -1], [0.33, 1.07]], offsetFromStep: 3,
});

// These lesson routes share the surface workspace. The expected mesh samples are independently
// evaluated from each authored fixture at the vertices selected by the surface evidence producer.
const patchInventory = require('../docs/reviews/bezier-patches/guided-example-inventory.json');
const patchDemoPaths = {
    'patch-tensor': `${BASE}/patches/tensor`,
    'patch-decasteljau': `${BASE}/patches/decasteljau`,
    'patch-derivatives': `${BASE}/patches/derivatives`,
    'patch-subdivision': `${BASE}/patches/subdivision`,
    'patch-joins': `${BASE}/patches/joins`,
    'patch-triangular': `${BASE}/patches/triangular`,
};
const patchRow = ({id, section, demonstration, titles, steps, minFrames}) => ({
    id,
    path: `${patchDemoPaths[demonstration]}?example=lesson.bezier-patches.${section}.${demonstration}`,
    titles, steps, minFrames,
    setup: async page => {
        await expect.poll(async () => (await h.surfaceEvidence(page)).owners.length, {message: 'patch surface mesh owner is rendered'}).toBeGreaterThan(0);
        return {};
    },
    stepProbe: async (page, ctx, step, label) => {
        const id = `bezier-patches.${section}.${demonstration}`;
        const entry = patchInventory.examples.find(item => item.id === id);
        expect(entry, `generated inventory row ${id}`).toBeTruthy();
        const expected = entry.steps[step - 1]?.expected?.surface;
        expect(expected, `independent generated surface expectation for ${id} at ${label}`).toBeTruthy();
        await h.assertSurfaceEvidence(page, expected, label);
    },
});
const patchBasics = {sl: 'Krivulja se premika', en: 'A curve in motion'};
const patchRows = [
    patchRow({id: 'patch-tensor', section: 'curve-to-patch', demonstration: 'patch-tensor', titles: patchBasics, steps: 1, minFrames: 2}),
    patchRow({id: 'patch-bilinear-patch', section: 'bilinear-patch', demonstration: 'patch-tensor', titles: {sl: 'Središče bilinearne krpe', en: 'The bilinear patch midpoint'}, steps: 1, minFrames: 2}),
    patchRow({id: 'patch-control-net', section: 'control-net', demonstration: 'patch-tensor', titles: {sl: 'Uteži določijo točko krpe', en: 'Weights determine a patch point'}, steps: 1, minFrames: 2}),
    patchRow({id: 'patch-boundary-iso-curves', section: 'boundary-iso-curves', demonstration: 'patch-tensor', titles: {sl: 'Notranja izoparametrična krivulja', en: 'An interior iso-curve'}, steps: 1, minFrames: 2}),
    patchRow({id: 'patch-decasteljau', section: 'tensor-decasteljau', demonstration: 'patch-decasteljau', titles: {sl: 'Dve smeri, ista točka', en: 'Two directions, one point'}, steps: 1, minFrames: 2}),
    patchRow({id: 'patch-properties', section: 'properties', demonstration: 'patch-tensor', titles: {sl: 'Lastnosti mreže in krpe', en: 'Properties of the net and patch'}, steps: 3, minFrames: 6}),
    patchRow({id: 'patch-derivatives', section: 'tensor-derivatives', demonstration: 'patch-derivatives', titles: {sl: 'Odvodi sedlaste krpe', en: 'Derivatives of a saddle patch'}, steps: 1, minFrames: 2}),
    patchRow({id: 'patch-subdivision', section: 'tensor-subdivision', demonstration: 'patch-subdivision', titles: {sl: 'Višanje stopnje in subdivizija', en: 'Degree elevation and subdivision'}, steps: 2, minFrames: 4}),
    patchRow({id: 'patch-joins', section: 'tensor-joins', demonstration: 'patch-joins', titles: {sl: 'Zveznost spojev in čajnik', en: 'Join continuity and the teapot'}, steps: 4, minFrames: 8}),
    patchRow({id: 'patch-triangular', section: 'triangular-patches', demonstration: 'patch-triangular', titles: {sl: 'Trikotna mreža in baricentrične koordinate', en: 'Triangular nets and barycentric coordinates'}, steps: 1, minFrames: 2}),
    patchRow({id: 'patch-square-vs-triangular', section: 'square-vs-triangular', demonstration: 'patch-triangular', titles: {sl: 'Kvadratno in trikotno območje', en: 'Square and triangular domains'}, steps: 1, minFrames: 2}),
];

// Point-set lessons: the readout outside the board follows the scene. data-* is empty while the values overlay is off (the predict steps).
// Per step 1..6: two points (missing), values hidden, +8, -8, +8, 0.
const noteNumber = async (page, id) => { const row = await h.readoutRow(page, id); return (await row.count()) ? (await row.first().textContent()).replace(/−/g, '-').match(/-?\d+(?:[.,]\d+)?/)?.[0].replace(',', '.') ?? '' : ''; };
const ORIENTATION_VALUES = ['', '', '8', '-8', '8', '0'];
const orientation = {
    id: 'orientation',
    path: `${BASE}/compgeo/orientation`,
    titles: {sl: 'Orientacija treh točk', en: 'Orientation of three points'},
    steps: 6,
    minFrames: 12, // 2 frames per step
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => noteNumber(page, 'turn').then(v => v ? String(Number(v)) : v), {message: `orientation value at ${label}`}).toBe(ORIENTATION_VALUES[step - 1]);
    },
};
// Doubled signed area per step 1..7; empty while (steps 1 and 2) the values overlay is off.
const AREA_DOUBLED = ['', '', '42', '-42', '36', '0', '42'];
const polygonArea = {
    id: 'polygon-area',
    path: `${BASE}/compgeo/polygon-area`,
    titles: {sl: 'Ploščina večkotnika in Pickov izrek', en: "Polygon area and Pick's theorem"},
    steps: 7,
    minFrames: 14, // 2 frames per step
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => noteNumber(page, 'doubled').then(async v => v || noteNumber(page, 'signed-sum')).then(v => v ? String(Number(v)) : v), {message: `doubled area at ${label}`}).toBe(AREA_DOUBLED[step - 1]);
    },
};

// Hull trace: orientation tests so far per step 1..7 (slow test at its first pair, twice; slow test done, chain after 5 steps, first wrap, wrapping done, chain at start).
const HULL_TESTS = ['7', '7', '504', '2', '7', '35', '0'];
const convexHull = {
    id: 'convex-hull',
    path: `${BASE}/compgeo/convex-hull`,
    titles: {sl: 'Konveksna ovojnica', en: 'Convex hull'},
    steps: 7,
    minFrames: 17, // 2 frames per step, 3 on steps 3, 4 and 6 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => ((await (await h.readoutRow(page, 'count')).textContent()) || '').trim().split(' ').pop(), {message: `hull test count at ${label}`}).toBe(HULL_TESTS[step - 1]);
    },
};

// Point in polygon: crossings and winding number of the readout per step 1..7 (empty while the values overlay is off, the predict step).
const PIP_CROSSINGS = ['1', '', '3', '3', '2', '2', '1'];
const PIP_WINDING = ['1', '', '1', '1', '0', '2', '1'];
const pointInPolygon = {
    id: 'point-in-polygon',
    path: `${BASE}/compgeo/point-in-polygon`,
    titles: {sl: 'Točka v večkotniku', en: 'Point in polygon'},
    steps: 7,
    minFrames: 16, // 2 frames per step, 3 on steps 5 and 6 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => [await noteNumber(page, 'crossings'), await noteNumber(page, 'winding')], {message: `point in polygon crossings and winding number at ${label}`}).toEqual([PIP_CROSSINGS[step - 1], PIP_WINDING[step - 1]]);
    },
};

// Hull robustness: the chain output entries per step 1..5 (the Kettner steps show the selected cell instead); '' while the output is pending.
const ROBUST_ENTRIES = ['4', '', '5', '9'];
const hullRobustness = {
    id: 'hull-robustness',
    path: `${BASE}/compgeo/hull-robustness`,
    titles: {sl: 'Izrojeni primeri in robustnost', en: 'Degenerate cases and robustness'},
    steps: 7,
    minFrames: 15, // 2 frames per step, 3 on step 1 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        if (step >= 5 && step <= 6) {
            await expect.poll(async () => (await (await h.readoutRow(page, 'cell-title')).textContent()).replace(/\D+/g, ' ').trim(), {message: `hull robustness cell at ${label}`}).toMatch(/^41 48/);
        } else if (step <= 4) {
            await expect.poll(async () => (await (await h.readoutRow(page, 'output')).count()) ? (await (await h.readoutRow(page, 'output')).textContent()).match(/\d+/)[0] : '', {message: `hull robustness output entries at ${label}`}).toBe(ROBUST_ENTRIES[step - 1]);
        }
    },
};

// Bezier hulls: the numbers of the kept-pairs line per lesson step 1..7 (kept of all; the split steps 2 and 3 have no verdict yet, so they show the pairs to test).
const BEZIER_HULLS_NUMBERS = ['1 1', '4', '4', '2 4', '8 256', '1 256', '1 1'];
const bezierHulls = {
    id: 'bezier-hulls',
    path: `${BASE}/compgeo/bezier-hulls`,
    titles: {sl: 'Nazaj k ovojnicam Bézierjevih krivulj', en: 'Back to hulls of Bézier curves'},
    steps: 7,
    minFrames: 17, // 2 frames per step, 3 on steps 1, 4 and 5 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => {
            const kept = await h.readoutRow(page, 'kept');
            const line = (await kept.count()) ? kept : await h.readoutRow(page, 'candidates');
            return ((await line.first().textContent()) || '').match(/\d+/g)?.join(' ');
        }, {message: `bezier hulls pair counts at ${label}`}).toBe(BEZIER_HULLS_NUMBERS[step - 1]);
    },
};

// Ear clipping: the trace step shown per lesson step 1..7 (start, start, first ear test, done, done, done, the comb's done); the number is language independent.
const EAR_STEPS = ['1', '1', '4', '12', '12', '12', '35'];
const earClipping = {
    id: 'ear-clipping',
    path: `${BASE}/compgeo/ear-clipping`,
    titles: {sl: 'Rezanje ušes in izrek o galeriji', en: 'Ear clipping and the art gallery theorem'},
    steps: 7,
    minFrames: 18, // 2 frames per step, 3 on steps 3, 4, 6 and 7 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => ((await (await h.readoutRow(page, 'step')).textContent()) || '').match(/\d+/)?.[0], {message: `ear clipping trace step at ${label}`}).toBe(EAR_STEPS[step - 1]);
    },
};

// Point-set triangulation: the point count n of the readout per lesson step 1..7 (seven points; nine after the inside and outside points of step 5; seven for the Delaunay comparison; the nine hull-lesson points).
const TRI_POINTS = ['7', '7', '7', '7', '9', '7', '9'];
const pointSetTriangulation = {
    id: 'point-set-triangulation',
    path: `${BASE}/compgeo/point-set-triangulation`,
    titles: {sl: 'Triangulacija množice točk', en: 'Triangulating a set of points'},
    steps: 7,
    minFrames: 16, // 2 frames per step, 3 on steps 3 and 7 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => ((await (await h.readoutRow(page, 'n')).textContent()) || '').match(/\d+/)?.[0], {message: `triangulation point count at ${label}`}).toBe(TRI_POINTS[step - 1]);
    },
};

// Delaunay: the trace step counter "Korak k od N" (k = trace index + 1) per lesson step 1..7 (quad start, predict, test of ac, test of bd after the flip, T0 start, first test of the seven points, test of the square's diagonal); the number is language independent.
const DELAUNAY_STEPS = ['1', '1', '2', '4', '1', '2', '2'];
const delaunay = {
    id: 'delaunay',
    path: `${BASE}/compgeo/delaunay`,
    titles: {sl: 'Delaunayeva triangulacija in Lawsonove zamenjave', en: 'Delaunay triangulation and Lawson flips'},
    steps: 7,
    minFrames: 16, // 2 frames per step, 3 on steps 3 and 7 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => ((await (await h.readoutRow(page, 'step')).textContent()) || '').match(/\d+/)?.[0], {message: `delaunay trace step at ${label}`}).toBe(DELAUNAY_STEPS[step - 1]);
    },
};

// Voronoi: steps 1..3 hide the diagram readout (no spoiler), steps 4..7 show it with 7 vertices on the seven-point scenes.
const voronoi = {
    id: 'voronoi',
    path: `${BASE}/compgeo/voronoi`,
    titles: {sl: 'Voronojev diagram in dualnost', en: 'The Voronoi diagram and duality'},
    steps: 7,
    minFrames: 15, // 2 frames per step, 3 on step 5 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        const readout = await h.readoutRow(page, 'vertices');
        if (step <= 3) await expect(readout, `voronoi readout hidden at ${label}`).toHaveCount(0);
        else await expect(readout.first(), `voronoi vertex readout at ${label}`).toContainText(/\b7\b/);
    },
};

// Voronoi degenerate sites (B5): steps 1..2 show no diagram readout and no four-point readout (no spoiler); 3, 4, 6, 7 read the incircle determinant; step 5 reads four lines.
const DEGENERATE_INCIRCLE = [null, null, /D = 0/, /D = -30/, null, /D = 0/, /D = 0/];
// The vertex readout under the four-point panel (both languages): count, then the degrees.
const DEGENERATE_VERTICES = [null, null, /: 1; \D+: 4\./, /: 2; \D+: 3, 3\./, null, /: 1; \D+: 4\./, /: 1; \D+: 4\./];
const voronoiDegenerate = {
    id: 'voronoi-degenerate',
    path: `${BASE}/compgeo/voronoi-degenerate`,
    titles: {sl: 'Izrojena mesta: kocirkularne in kolinearne točke', en: 'Degenerate sites: cocircular and collinear points'},
    steps: 7,
    minFrames: 16, // 2 frames per step, 3 on steps 3 and 4 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        const fourPoint = await h.readoutRow(page, 'incircle');
        if (step <= 2) {
            await expect((await h.readoutRow(page, 'lines')), `degenerate diagram readout hidden at ${label}`).toHaveCount(0);
            await expect(fourPoint, `degenerate four-point readout hidden at ${label}`).toHaveCount(0);
        } else if (step === 5) {
            await expect((await h.readoutRow(page, 'lines')), `degenerate lines readout at ${label}`).toContainText(/4/);
            await expect((await h.readoutRow(page, 'vertices')), `degenerate no vertices at ${label}`).toContainText(/0/);
            await expect((await h.readoutRow(page, 'collinear')), `degenerate collinear message at ${label}`).toHaveText(/\S/); // attached with text: the tools are hidden while the card is read
            await expect(fourPoint, `degenerate four-point readout hidden for collinear sites at ${label}`).toHaveCount(0);
        } else {
            await expect(fourPoint.first(), `degenerate incircle readout at ${label}`).toContainText(DEGENERATE_INCIRCLE[step - 1]);
            await expect((await h.readoutRow(page, 'four-vertices')).first(), `degenerate vertex readout at ${label}`).toContainText(DEGENERATE_VERTICES[step - 1]);
        }
    },
};

// Curve geometry L1/L2: a text of the board (the readout) that must show per lesson step 1..7; the patterns accept the Slovenian comma and the English point.
const PARAMETRIC_READOUTS = [null, /\(1; 1\).*1[.,]4142/s, /9[.,]4248/, /3[.,]1416/, /\([-\u2212]1; [-\u2212]1\)/, /\(ost\)|\(cusp\)/, /(?<![\d.,])8(?![.,]?\d).*9[.,]4248/s];
const parametricGeometry = {
    id: 'curve-parametric',
    path: `${BASE}/curve-geometry/parametric`,
    titles: {sl: 'Parametrične in polarne krivulje', en: 'Parametric and polar curves'},
    steps: 7,
    minFrames: 15, // 2 frames per step, 3 on step 3 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        // Step 1 keeps the Orodja card open for Play (no readouts card); the other steps open Odčitki (declared rows and the cusp note; the board text is gone).
        const readout = PARAMETRIC_READOUTS[step - 1];
        if (readout) await expect(page.locator('#board-card-readouts').filter({hasText: readout}).first(), `parametric readout at ${label}`).toBeVisible();
        // Step 1 asks for a prediction: no trace is drawn before Play; every later step shows the whole curve.
        await expect.poll(async () => (await boardStats(page)).visibleCurves, {message: `parametric trace at ${label}`}).toBe(step === 1 ? 0 : 1);
    },
};
const CURVATURE_READOUTS = [/0[.,]2357/, /63[.,]43/, /(?<![\d.,])1[.,]5(?![.,]?\d)/, /(?<![\d.,])2(?![.,]?\d).*0[.,]5(?![.,]?\d)/s, /0[.,]6667/, /(neskončen|infinite)/, /(?<![\d.,])2(?![.,]?\d).*0[.,]5(?![.,]?\d)/s];
 // the Odčitki card (declared rows and notes; the board text is gone): end a number with a lookahead, not a word boundary
const curvatureGeometry = {
    id: 'curve-curvature',
    path: `${BASE}/curve-geometry/curvature`,
    titles: {sl: 'Ukrivljenost in krivinska krožnica', en: 'Curvature and the osculating circle'},
    steps: 7,
    minFrames: 16, // 2 frames per step, 3 on steps 4 and 5 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect(page.locator('#board-card-readouts').filter({hasText: CURVATURE_READOUTS[step - 1]}).first(), `curvature readout at ${label}`).toBeVisible();
    },
};

// Curvature comb: the Odčitki card (a declared note, the board caption is gone) names the join with the largest jump on the spline steps 3..6. The cubic steps 1 and 2 have no join, so they check that the comb is hidden, then drawn.
const COMB_READOUTS = [null, null, /1[.,]3333.*0[.,]6667.*[-−]0[.,]6667/s, /0[.,]598.*0[.,]598/s, /0[.,]1217.*[-−]0[.,]5635.*[-−]0[.,]6852/s, /0[.,]1217.*[-−]0[.,]1409.*[-−]0[.,]2625/s];
const curvatureComb = {
    id: 'curve-comb',
    path: `${BASE}/curve-geometry/comb`,
    titles: {sl: 'Glavnik ukrivljenosti in stiki zlepkov', en: 'Curvature comb and spline joins'},
    steps: 6,
    minFrames: 13, // 2 frames per step, 3 on step 1 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        const readout = COMB_READOUTS[step - 1];
        if (readout) await expect(page.locator('#board-card-readouts').filter({hasText: readout}).first(), `comb readout at ${label}`).toBeVisible();
        else await expect.poll(async () => (await boardStats(page)).visibleCurves, {message: `comb curves at ${label}`}).toBe(step === 1 ? 1 : 3);
    },
};

// Evolute: the Odčitki card names the evolute point E of each step (steps 1..3 and 6 the parabola at t = 0.75, step 4 its cusp at t = 0.5, step 5 the first cusp of the S-cubic at t = 0.19).
const EVOLUTE_READOUTS = [/\([-−]0[.,]5; 1[.,]25\)/, /\([-−]0[.,]5; 1[.,]25\)/, /\([-−]0[.,]5; 1[.,]25\)/, /\(0; 0[.,]5\)/, /\(0[.,]6332; 0[.,]1598\)/, /\([-−]0[.,]5; 1[.,]25\)/];
const curveEvolute = {
    id: 'curve-evolute',
    path: `${BASE}/curve-geometry/evolute`,
    titles: {sl: 'Evoluta', en: 'Evolute'},
    steps: 6,
    minFrames: 13, // 2 frames per step, 3 on step 3 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect(page.locator('#board-card-readouts').filter({hasText: EVOLUTE_READOUTS[step - 1]}).first(), `evolute readout at ${label}`).toBeVisible();
    },
};

// Offset: the Odčitki card names the distance d of each step (steps 1, 3 and 4 d = -1/2, steps 2 and 6 d = -1/4, step 5 d = -1).
const OFFSET_READOUTS = [/[-−]0[.,]5(?![\d.,])/, /[-−]0[.,]25(?![\d.,])/, /[-−]0[.,]5(?![\d.,])/, /[-−]0[.,]5(?![\d.,])/, /[-−]1(?![\d.,])/, /[-−]0[.,]25(?![\d.,])/];
const curveOffset = {
    id: 'curve-offset',
    path: `${BASE}/curve-geometry/offset`,
    titles: {sl: 'Vzporedne krivulje', en: 'Offset curves'},
    steps: 6,
    minFrames: 13, // 2 frames per step, 3 on step 5 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect(page.locator('#board-card-readouts').filter({hasText: OFFSET_READOUTS[step - 1]}).first(), `offset readout at ${label}`).toBeVisible();
    },
};

// Envelope: the Odčitki card names the number of lines of each step (4, 64, 200, then 21), and step 6 the collinear note.
const ENVELOPE_READOUTS = [/(Število premic|Number of lines)\s*4(?![\d.,])/, /(Število premic|Number of lines)\s*64(?![\d.,])/, /(Število premic|Number of lines)\s*200(?![\d.,])/, /(Število premic|Number of lines)\s*21(?![\d.,])/, /(Število premic|Number of lines)\s*21(?![\d.,])/, /(isti premici|one line)/, /(Število premic|Number of lines)\s*21(?![\d.,])/];
const curveEnvelope = {
    id: 'curve-envelope',
    path: `${BASE}/curve-geometry/envelope`,
    titles: {sl: 'Ovojnica premic', en: 'The envelope of lines'},
    steps: 7,
    minFrames: 15, // 2 frames per step, 3 on step 4 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect(page.locator('#board-card-readouts').filter({hasText: ENVELOPE_READOUTS[step - 1]}).first(), `envelope readout at ${label}`).toBeVisible();
    },
};

// Interval sweep: the trace step shown per lesson step 1..7 (start, start, third entering event, e entered, done, done, the second sample's start); the number is language independent.
const INTERVAL_STEPS = ['1', '1', '7', '21', '26', '26', '1'];
const intervalSweep = {
    id: 'interval-sweep',
    path: `${BASE}/compgeo/interval-sweep`,
    titles: {sl: 'Pometanje intervalov', en: 'Interval sweep'},
    steps: 7,
    minFrames: 17, // 2 frames per step, 3 on steps 3, 4 and 5 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => ((await (await h.readoutRow(page, 'step')).textContent()) || '').match(/\d+/)?.[0], {message: `interval sweep trace step at ${label}`}).toBe(INTERVAL_STEPS[step - 1]);
    },
};

// Interpolation I1: the weight sentences (declared notes of the Odčitki card since task 08 lane L43) per lesson step 1..7 (Lagrange point at t=3/2, the point outside the hull at s=5/6, Bezier (2, 1.875), weights at t=1/2, t=3/2, five points, t=3/2).
const INTERPOLATION_READOUTS = [/Lagrange.*\(2, 2[.,]8125\)/s, /\(3[.,]75, 2[.,]1875\)/, /Bézier.*\(2, 1[.,]875\)/s, /0[.,]3125; 0[.,]9375; [-−]0[.,]3125; 0[.,]0625/, /[-−]0[.,]0625; 0[.,]5625; 0[.,]5625; [-−]0[.,]0625/, /\[0, 4\]/, /\(2, 2[.,]8125\)/];
const interpolationLagrange = {
    id: 'interp-lagrange',
    path: `${BASE}/interpolation/lagrange`,
    titles: {sl: 'Skozi točke ali blizu njih', en: 'Through the points or near them'},
    steps: 7,
    minFrames: 15, // 2 frames per step, 3 on step 3 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect(page.locator('[data-note]:visible').filter({hasText: INTERPOLATION_READOUTS[step - 1]}).first(), `interpolation readout note at ${label}`).toBeVisible();
    },
};

// Interpolation I3: the board has only a status line (no tangent or point readout), so the probe is the mode text per step 1..6: Hermite for steps 1-2, Catmull-Rom with tension 1 for steps 3-6.
// Hermite status per lesson step 1..6: the mode puck (steps 1-2 Hermite with no tension puck, steps 3-6 Catmull-Rom with the tension puck at 1) since task 08 lane L43; the board caption is gone.
const HERMITE_MODES = ["hermite", "hermite", "catmull-rom", "catmull-rom", "catmull-rom", "catmull-rom"];
const interpolationHermite = {
    id: 'interp-hermite',
    path: `${BASE}/interpolation/hermite`,
    titles: {sl: 'Hermiteova interpolacija in Catmull-Romov zlepek', en: 'Hermite interpolation and the Catmull-Rom spline'},
    steps: 6,
    minFrames: 14, // 2 frames per step, 3 on steps 2 and 3 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        const mode = HERMITE_MODES[step - 1];
        await expect(page.locator(`.puck-strip [data-puck-key="hermite-mode"] [role="radio"][data-value="${mode}"][aria-checked="true"]`), `hermite mode puck at ${label}`).toHaveCount(1);
        await expect(page.locator('.puck-strip [data-puck-key="hermite-tension"]'), `hermite tension puck at ${label}`).toHaveCount(mode === 'hermite' ? 0 : 1);
    },
};

// Interpolation I2 (Runge): the readouts per lesson step 1..6 are [degree, grid maximum, place of the maximum or '' when not quoted]; the lesson quotes the grid maximum from step 3 on.
const RUNGE_STEPS = [['6', '', ''], ['10', '', ''], ['10', '1.916', '0.9402'], ['10', '0.1092', ''], ['20', '59.82', ''], ['10', '1.916', '']];
const rungeReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(',', '.');
const interpolationRunge = {
    id: 'interp-runge',
    path: `${BASE}/interpolation/runge`,
    titles: {sl: 'Rungejev pojav in Čebiševe točke', en: 'The Runge phenomenon and Chebyshev nodes'},
    steps: 6,
    minFrames: 12, // 2 frames per step
    stepProbe: async (page, ctx, step, label) => {
        const [degree, max, at] = RUNGE_STEPS[step - 1];
        await expect.poll(() => rungeReadout(page, 'degree'), {message: `runge degree at ${label}`}).toBe(degree);
        if (max) await expect.poll(() => rungeReadout(page, 'grid-max'), {message: `runge grid maximum at ${label}`}).toBe(max);
        if (at) await expect.poll(() => rungeReadout(page, 'grid-max-at'), {message: `runge place of the maximum at ${label}`}).toBe(at);
    },
};

// Interpolation I4 (least squares): the sum-of-squares readout per lesson step 1..6 (the manual line y = 2, y = x + 1, the outlier line, the best line, the quadratic, the default); the number is language independent once the decimal comma is normalised.
const LSQ_SUMS = ['5', '1', '8.7', '0.7', '0.45', '0.7'];
const lsqReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(',', '.');
const interpolationLeastSquares = {
    id: 'interp-least-squares',
    path: `${BASE}/interpolation/least-squares`,
    titles: {sl: 'Metoda najmanjših kvadratov', en: 'Least squares'},
    steps: 6,
    minFrames: 12, // 2 frames per step
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => lsqReadout(page, 'sum'), {message: `least-squares sum of squares at ${label}`}).toBe(LSQ_SUMS[step - 1]);
        if (step === 2) await expect.poll(() => lsqReadout(page, 'optimal-sum'), {message: `least-squares minimum at ${label}`}).toBe('0.7');
    },
};

// Segment intersections: the trace step shown per lesson step 1..7 (start, start, step 12, step 10, step 17, done, the degenerate example's step 16); the number is language independent.
const SEGMENT_STEPS = ['1', '1', '12', '10', '17', '47', '16'];
const segmentIntersections = {
    id: 'segment-intersections',
    path: `${BASE}/compgeo/segment-intersections`,
    titles: {sl: 'Presečišča daljic', en: 'Segment intersections'},
    steps: 7,
    minFrames: 16, // 2 frames per step, 3 on steps 4 and 6 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => ((await (await h.readoutRow(page, 'step')).textContent()) || '').match(/\d+/)?.[0], {message: `segment sweep trace step at ${label}`}).toBe(SEGMENT_STEPS[step - 1]);
    },
};

// Monotone partition (sweep task 19): the trace step shown per lesson step 1..8 (start, start, step 6, step 7, step 9, done, the second example's done, start), counted from 1; the number is language independent.
const MONOTONE_STEPS = ['1', '1', '6', '7', '9', '15', '21', '1'];
const monotonePartition = {
    id: 'monotone-partition',
    path: `${BASE}/compgeo/monotone-partition`,
    titles: {sl: 'Razdelitev na monotone večkotnike', en: 'Partitioning into monotone polygons'},
    steps: 8,
    minFrames: 17, // 2 frames per step, 3 on step 6 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => ((await (await h.readoutRow(page, 'step')).textContent()) || '').match(/\d+/)?.[0], {message: `monotone partition trace step at ${label}`}).toBe(MONOTONE_STEPS[step - 1]);
    },
};

// Monotone triangulation (sweep task 20): the trace step shown per lesson step 1..7 (16, 20, 22, 24, 29, 44, 1), counted from 1; the number is language independent.
const MONOTONE_TRIANGULATION_STEPS = ['16', '20', '22', '24', '29', '44', '1'];
const monotoneTriangulation = {
    id: 'monotone-triangulation',
    path: `${BASE}/compgeo/monotone-triangulation`,
    titles: {sl: 'Triangulacija monotonega večkotnika', en: 'Triangulating a monotone polygon'},
    steps: 7,
    minFrames: 15, // 2 frames per step, 3 on step 6 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => ((await (await h.readoutRow(page, 'step')).textContent()) || '').match(/\d+/)?.[0], {message: `monotone triangulation trace step at ${label}`}).toBe(MONOTONE_TRIANGULATION_STEPS[step - 1]);
    },
};

// Interpolation I5: the step and vertex-count notes of the Odčitki card differ on every step (step, vertices): 0/4, 1/8, 2/16, 0/4, 2/13, 3/32; the rule puck names the rule.
const SUBDIVISION_READOUTS = [
    [0, 4, 'chaikin'], [1, 8, 'chaikin'], [2, 16, 'chaikin'], [0, 4, 'four-point'], [2, 13, 'four-point'], [3, 32, 'chaikin'],
];
const interpolationSubdivision = {
    id: 'interp-subdivision',
    path: `${BASE}/interpolation/subdivision`,
    titles: {sl: 'Subdivizijske krivulje: Chaikinovo in štiritočkovno pravilo', en: 'Subdivision curves: the Chaikin and four-point rules'},
    steps: 6,
    minFrames: 13, // 2 frames per step, 3 on step 3 (calculation)
    stepProbe: async (page, ctx, step, label) => {
        const [round, vertices, rule] = SUBDIVISION_READOUTS[step - 1];
        await expect(page.locator('[data-note]:visible').filter({hasText: new RegExp(`(Korak|Step) ${round} (od|of) 6`)}).first(), `subdivision step note at ${label}`).toBeVisible();
        await expect(page.locator('[data-note]:visible').filter({hasText: new RegExp(`: ${vertices}$`)}).first(), `subdivision vertex note at ${label}`).toBeVisible();
        await expect(page.locator(`.puck-strip [data-puck-key="subdiv-rule"] [role="radio"][data-value="${rule}"][aria-checked="true"]`), `subdivision rule puck at ${label}`).toHaveCount(1);
    },
};

// Numerical methods N1, N2 and N3 (root-finding): the board caption names the revealed step count, the status line the end of a run. Steps per scene: 0, 1, 3, 4, 1, 0, then 0, 2 (repeat status), 1, 4, 1, 0, 0, then the secant scenes 0, 1, 4, 4, 0 (horizontal secant), 1 (root found), 0.
const ROOT_FINDING_STEP_COUNTS = [0, 1, 3, 4, 1, 0, 0, 2, 1, 4, 1, 0, 0, 0, 1, 4, 4, 0, 1, 0];
const rootFinding = {
    id: 'root-finding',
    path: `${BASE}/analysis/root-finding`,
    titles: {sl: 'Tangentna (Newtonova) in sekantna metoda', en: "Newton's method and the secant method"},
    steps: 20,
    minFrames: 45, // 2 frames per step plus a calculation frame for each of 5 worked-example steps
    offscreenSteps: [11], // x1 = 12.2 lies far right of the window on purpose
    stepProbe: async (page, ctx, step, label) => {
        await expect((await h.readoutRow(page, 'step')).locator('dd').first(), `root-finding step count at ${label}`).toHaveText(String(ROOT_FINDING_STEP_COUNTS[step - 1]));
        if (step === 8) await expect(page.locator(`[data-root-finding-status="repeated-iterate"]`).first(), `repeat status at ${label}`).toBeAttached();
        if (step === 5 || step === 19) await expect(page.locator(`[data-root-finding-status="root-found"]`).first(), `root found at ${label}`).toBeAttached();
        if (step === 18) await expect(page.locator(`[data-root-finding-status="flat-secant"]`).first(), `horizontal secant at ${label}`).toBeAttached();
    },
};

// Numerical methods N4 (quadrature): the readout panel shows the approximation, the exact value and the error of each scene; the real-graph test of
// numericalQuadratureGuidedLesson.test.ts checks every scene state, so this row carries no probe hooks.
const quadrature = {
    id: 'quadrature',
    path: `${BASE}/analysis/quadrature`,
    titles: {sl: 'Trapezno in Simpsonovo pravilo', en: 'The trapezoid and Simpson rules'},
    steps: 7,
    minFrames: 16, // 2 frames per step plus a calculation frame for each of 2 worked-example steps
};

// Numerical methods N5 (Euler): the readout panel shows the steps, the approximation, the exact value and the errors of each scene; the real-graph test of
// numericalEulerGuidedLesson.test.ts checks every scene state, so this row carries no probe hooks.
const eulerMethod = {
    id: 'euler-method',
    path: `${BASE}/analysis/euler-method`,
    titles: {sl: 'Polje smeri in Eulerjeva metoda', en: "Direction field and Euler's method"},
    steps: 7,
    minFrames: 16, // 2 frames per step plus a calculation frame for each of 2 worked-example steps
};

// School function graphs S1 (graph transformations) and S2 (inverse functions and the logarithm); the real-graph test of
// schoolFunctionGraphsGuidedLessons.test.ts checks every scene state, so these rows carry no hooks.
const functionTransformation = {
    id: 'function-transformation',
    path: `${BASE}/functions/transformations`,
    titles: {sl: 'Preoblikovanje grafov funkcij', en: 'Graph transformations'},
    steps: 7,
    minFrames: 15, // 2 frames per step plus a calculation frame for each of 1 worked-example steps
};
const functionInverse = {
    id: 'function-inverse',
    path: `${BASE}/functions/inverse`,
    titles: {sl: 'Inverzne funkcije in logaritem', en: 'Inverse functions and the logarithm'},
    steps: 7,
    minFrames: 15, // 2 frames per step plus a calculation frame for each of 1 worked-example steps
};
const polynomialZeros = {
    id: 'polynomial-zeros',
    path: `${BASE}/functions/polynomial-zeros`,
    titles: {sl: 'Ničle polinoma in večkratnost', en: 'Polynomial zeros and multiplicity'},
    steps: 7,
    minFrames: 16, // 2 frames per step plus a calculation frame for each of 2 worked-example steps
};
const rationalFunction = {
    id: 'rational-function',
    path: `${BASE}/functions/rational-functions`,
    titles: {sl: 'Racionalne funkcije: ničle, poli, luknje in asimptote', en: 'Rational functions: zeros, poles, holes, asymptotes'},
    steps: 7,
    minFrames: 15, // 2 frames per step plus a calculation frame for each of 1 worked-example steps
};
const geometricSeries = {
    id: 'geometric-series',
    path: `${BASE}/functions/geometric-series`,
    titles: {sl: 'Geometrijska vrsta in delne vsote', en: 'Geometric series and partial sums'},
    steps: 8,
    minFrames: 17, // 2 frames per step plus a calculation frame for each of 1 worked-example steps
};
const conicFocal = {
    id: 'conic-focal',
    path: `${BASE}/functions/conics`,
    titles: {sl: 'Stožnice: gorišče, vodnica, ekscentričnost in most do Bézierja', en: 'Conics: focus, directrix, eccentricity and the Bézier bridge'},
    steps: 7,
    minFrames: 17, // 2 frames per step plus a calculation frame for each of 3 worked-example steps
};

// Coons patch: the shown-surface select differs along the lesson. Per step 1..7: S, Lc, Ld, S, S, S (one corner moved, linked corners off), S.
// The corner status (met at every step but 6, mismatch there) is the declared status at the top of the Odčitki card; its text is read at every step (SL and EN walks).
const COONS_SHOWN = ['s', 'lc', 'ld', 's', 's', 's', 's'];
const COONS_MET = /^(Vse štiri robne krivulje se stikajo v vogalih\.|All four boundary curves meet at the corners\.)$/;
const COONS_MISMATCH = /^(Vogal \(u, v\) = .+: krajišči sta narazen za .+\.|Corner \(u, v\) = .+: the end points are .+ apart\.)$/;
const COONS_NO_INTERPOLATION = /^(Coonsova ploskev S ne interpolira robnih krivulj: .+|The Coons patch S does not interpolate the boundary curves: .+)$/;
// The corner status lines: in the desktop's Odčitki card, on the phone at the top of Razlaga (docs/specs/parameter-semantics-and-sweep-fixes.md, C3).
async function coonsStatusProbe(page, step, label) {
    const status = page.locator('#board-card-readouts [data-status-line], [data-phone="status"] [data-status-line]');
    if (step === 6) {
        await expect.poll(() => status.evaluateAll(lines => lines.map(line => line.getAttribute('data-status-line'))), {message: `Coons corner status ids at ${label}`})
            .toEqual([expect.stringMatching(/^corner-/), 'no-interpolation']);
        const texts = (await status.allInnerTexts()).map(text => text.replace(/^!\s*/, '').trim());
        expect(texts[0], `Coons mismatch text at ${label}`).toMatch(COONS_MISMATCH);
        expect(texts[1], `Coons no-interpolation text at ${label}`).toMatch(COONS_NO_INTERPOLATION);
    } else {
        await expect.poll(() => status.evaluateAll(lines => lines.map(line => line.getAttribute('data-status-line'))), {message: `Coons corner status at ${label}`}).toEqual(['corners']);
        expect((await status.first().innerText()).replace(/^✓\s*/, '').trim(), `Coons met text at ${label}`).toMatch(COONS_MET);
    }
}
const coonsPatch = {
    id: 'patch-coons',
    path: `${BASE}/patches/coons`,
    titles: {sl: 'Coonsova ploskev iz štirih robnih krivulj', en: 'The Coons patch from four boundary curves'},
    steps: 7,
    minFrames: 16, // the SL and EN walks visit 16 frames (prediction and reveal per guided step, calculation frames on steps 4 and 5)
    phoneProbe: (page, step, label) => coonsStatusProbe(page, step, label), // the 390 px walk reads the status lines on the phone too
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => page.getByRole('radiogroup', {name: /^(Ploskev|Surface)$/}).getByRole('radio', {checked: true}).innerText().then(s => s.trim().toLowerCase()), {message: `Coons shown surface at ${label}`}).toBe(COONS_SHOWN[step - 1]);
        await h.readoutRow(page, 'centre'); // unfolds the Odčitki card
        await coonsStatusProbe(page, step, label);
    },
};

// Fourier series F1 and F3: the real-graph test of fourierSeriesGuidedLessons.test.ts checks every scene state, so this row carries no hooks.
const fourierSeries = {
    id: 'fourier-series',
    path: `${BASE}/analysis/fourier-series`,
    titles: {sl: 'Fourierova vrsta: delne vsote in Gibbsov pojav', en: 'Fourier series: partial sums and the Gibbs phenomenon'},
    steps: 13,
    minFrames: 28, // 2 frames per step plus a calculation frame for each of 2 worked-example steps
};

// Fourier coefficients F2 and F4: the real-graph test of fourierCoefficientsGuidedLessons.test.ts checks every scene state, so this row carries no hooks.
const fourierCoefficients = {
    id: 'fourier-coefficients',
    path: `${BASE}/analysis/fourier-coefficients`,
    titles: {sl: 'Fourierovi koeficienti: projekcije in pojemanje', en: 'Fourier coefficients: projections and decay'},
    steps: 14,
    minFrames: 30, // 2 frames per step plus a calculation frame for each of 2 worked-example steps
};

// Projective conics K1 (cross-ratio); the real-graph test of projectiveConicsGuidedLessons.test.ts checks every scene state, so this row carries no hooks.
const projectiveCrossRatio = {
    id: 'projective-cross-ratio',
    path: `${BASE}/projective/cross-ratio`,
    titles: {sl: 'Dvorazmerje', en: 'Cross-ratio'},
    steps: 7,
    minFrames: 16, // 2 frames per step plus a calculation frame for each of 2 worked-example steps
};

// B-spline basis L1: the real-graph test of bsplineBasisGuidedLessons.test.tsx checks every scene state, so this row carries no hooks.
const bsplineBasis = {
    id: 'bspline-basis',
    path: `${BASE}/bspline/basis`,
    titles: {sl: 'Bazne funkcije B-zlepka', en: 'The B-spline basis functions'},
    steps: 6,
    minFrames: 12, // at least 2 frames per step
};

// Projective conics K2 (Pascal); the real-graph test of projectiveConicsGuidedLessons.test.ts checks every scene state, so this row carries no hooks.
const projectivePascal = {
    id: 'projective-pascal',
    path: `${BASE}/projective/pascal`,
    titles: {sl: 'Pascalov izrek', en: "Pascal's theorem"},
    steps: 7,
    minFrames: 16, // 2 frames per step plus a calculation frame for each of 2 worked-example steps
};

// Projective conics K3 (pole and polar); the real-graph test of projectivePoleLesson.test.ts checks every scene state, so this row carries no hooks.
const projectivePolePolar = {
    id: 'projective-pole-polar',
    path: `${BASE}/projective/pole-polar`,
    titles: {sl: 'Pol in polara', en: 'Pole and polar'},
    steps: 7,
    minFrames: 15, // 2 frames per step plus a calculation frame for each of 1 worked-example steps
};

// B-spline de Boor L2: bsplineDeBoorGuidedLessons.test.tsx checks every scene state on the real graph, so this row carries no hooks.
const bsplineDeBoor = {
    id: 'bspline-deboor',
    path: `${BASE}/bspline/deboor`,
    titles: {sl: 'Krivulja B-zlepka in de Boorov postopek', en: 'The B-spline curve and de Boor\'s algorithm'},
    steps: 6,
    minFrames: 12, // at least 2 frames per step
};

// B-spline knot insertion L3: bsplineInsertionGuidedLessons.test.tsx checks every scene state on the real graph, so this row carries no hooks.
const bsplineInsertion = {
    id: 'bspline-insertion',
    path: `${BASE}/bspline/insertion`,
    titles: {sl: 'Vstavljanje vozla in večkratnost', en: 'Knot insertion and multiplicity'},
    steps: 6,
    minFrames: 12, // at least 2 frames per step
};

// B-spline Bezier extraction L4: bsplineExtractionGuidedLessons.test.tsx checks every scene state on the real graph, so this row carries no hooks.
const bsplineExtraction = {
    id: 'bspline-extraction',
    path: `${BASE}/bspline/extraction`,
    titles: {sl: 'Izvlek Bézierjevih odsekov', en: 'Bézier extraction'},
    steps: 6,
    minFrames: 12, // at least 2 frames per step
};

// B-spline NURBS circle L5: bsplineNurbsGuidedLessons.test.tsx checks every scene state on the real graph, so this row carries no hooks.
const bsplineNurbs = {
    id: 'bspline-nurbs',
    path: `${BASE}/bspline/nurbs`,
    titles: {sl: 'NURBS in krog', en: 'NURBS and the circle'},
    steps: 6,
    minFrames: 12, // at least 2 frames per step
};

// B-spline blossom L6: bsplineBlossomGuidedLessons.test.tsx checks every scene state on the real graph, so this row carries no hooks.
const bsplineBlossom = {
    id: 'bspline-blossom',
    path: `${BASE}/bspline/blossom`,
    titles: {sl: 'Cvetenje (polarna oblika)', en: 'Blossoming (polar form)'},
    steps: 6,
    minFrames: 12, // at least 2 frames per step
};

// Projective conics K4 (five points, rational quadratic Bezier arc); projectiveFivePointLesson.test.ts checks every scene state on the real graph, so this row carries no hooks.
const projectiveFivePoint = {
    id: 'projective-five-point',
    path: `${BASE}/projective/five-point`,
    titles: {sl: 'Stožnica skozi pet točk', en: 'A conic through five points'},
    steps: 9,
    minFrames: 19, // 2 frames per step plus a calculation frame for each of 1 worked-example steps
};

// Projective conics K5 (one conic, three views); projectiveThreeViewsLesson.test.ts checks every scene state on the real graph, so this row carries no hooks.
const projectiveThreeViews = {
    id: 'projective-three-views',
    path: `${BASE}/projective/three-views`,
    titles: {sl: 'Ena stožnica, trije pogledi', en: 'One conic, three views'},
    steps: 7,
    minFrames: 15, // 2 frames per step plus a calculation frame for each of 1 worked-example steps
};

// Probability P1 (density and probability as area): the area-percent readout per lesson step 1..6 (the interval -4 to 4, the bounds -1.5 and 0.5, mu +- sigma, N(1; 1.5^2) with mu +- sigma, N(100; 15^2) with 85 and 130, the default); language independent once the decimal comma is normalised.
const DENSITY_PERCENTS = ['99.99', '62.47', '68.27', '68.27', '81.86', '68.27'];
const densityReadout = async (page, id) => (await (await h.readoutRow(page, id)).locator('dd').evaluate(domText)).replace(/−/g, '-').replace(',', '.');
const probabilityDensity = {
    id: 'prob-density',
    path: `${BASE}/probability/density`,
    titles: {sl: 'Gostota in verjetnost kot ploščina', en: 'Density and probability as area'},
    steps: 6,
    minFrames: 12, // 2 frames per step
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => densityReadout(page, 'area-percent'), {message: `density area percent at ${label}`}).toBe(DENSITY_PERCENTS[step - 1]);
    },
};

// Probability P2 (binomial to normal): the exact P(X <= k) readout per lesson step 1..6 (B(20; 1/2) k = 10, k = 8, k = 8 without the
// correction, B(50; 1/2) k = 22, B(100; 0.02) k = 2, the default); trailing zeros are dropped (0,5881).
const BINOMIAL_EXACT = ['0.5881', '0.25172', '0.25172', '0.23994', '0.67669', '0.25172'];
const probabilityBinomialNormal = {
    id: 'prob-binomial-normal',
    path: `${BASE}/probability/binomial-normal`,
    titles: {sl: 'Od binomske k normalni porazdelitvi', en: 'From binomial to normal'},
    steps: 6,
    minFrames: 12, // 2 frames per step
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => densityReadout(page, 'exact'), {message: `binomial exact readout at ${label}`}).toBe(BINOMIAL_EXACT[step - 1]);
    },
};

// Probability P3 (central limit theorem): the Kolmogorov distance readout per lesson step 1..7 (uniform n = 1, 2, 5; skewed n = 3;
// uniform n = 5; skewed n = 10 with the distribution function; the default).
const CLT_DISTANCE = ['0.05718', '0.01644', '0.00572', '0.02492', '0.00572', '0.01248', '0.05718'];
const probabilityClt = {
    id: 'prob-clt',
    path: `${BASE}/probability/clt`,
    titles: {sl: 'Centralni limitni izrek brez naključja', en: 'The central limit theorem without randomness'},
    steps: 7,
    minFrames: 14, // 2 frames per step
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => densityReadout(page, 'kolmogorov'), {message: `CLT distance readout at ${label}`}).toBe(CLT_DISTANCE[step - 1]);
    },
};

// Probability P4 (summary statistics): the interquartile range readout per lesson step 1..6 (school data; 8 to 30; box plot;
// plus a far dot; the exclusive quartile rule; the default) and the mean readout.
const SUMMARY_MEAN = ['5.857143', '9', '9', '10.375', '5.857143', '5.857143'];
const SUMMARY_Q3 = ['6.5', '6.5', '6.5', '13.5', '7', '6.5'];
const probabilitySummary = {
    id: 'prob-summary',
    path: `${BASE}/probability/summary`,
    titles: {sl: 'Aritmetična sredina, mediana in standardni odklon', en: 'Mean, median and standard deviation'},
    steps: 6,
    minFrames: 12, // 2 frames per step
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => densityReadout(page, 'mean'), {message: `summary mean readout at ${label}`}).toBe(SUMMARY_MEAN[step - 1]);
        await expect.poll(() => densityReadout(page, 'q3'), {message: `summary Q3 readout at ${label}`}).toBe(SUMMARY_Q3[step - 1]);
    },
};

// Probability P5 (correlation): the correlation coefficient readout per lesson step 1..6 (scatter plot; residuals; one point
// moved to (3, 8); the parabola; the line of x on y; the default).
const CORRELATION_R = ['0.92338', '0.92338', '0.8468', '0', '0.92338', '0.92338'];
const probabilityCorrelation = {
    id: 'prob-correlation',
    path: `${BASE}/probability/correlation`,
    titles: {sl: 'Korelacija in regresijska premica', en: 'Correlation and the regression line'},
    steps: 6,
    minFrames: 12, // 2 frames per step
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => densityReadout(page, 'r'), {message: `correlation r readout at ${label}`}).toBe(CORRELATION_R[step - 1]);
    },
};

// Fortune's algorithm (sweep task 25): the trace step shown per lesson step 1..7 (readout "Korak k od 8"); the number is language independent.
const FORTUNE_STEPS = ['1', '1', '3', '4', '5', '7', '8'];
const fortune = {
    id: 'fortune',
    path: `${BASE}/compgeo/fortune`,
    titles: {sl: 'Fortunov algoritem', en: "Fortune's algorithm"},
    steps: 7,
    minFrames: 17, // 2 frames per step, 3 on steps 5, 6 and 7 (calculation)
    // Steps 5 and 6 (trace steps 5 and 7): the two beach-line breakpoints have run far up the unbounded Voronoi rays
    // from (∓1/2, 1) in directions (∓1, 2), to about (±31.5, 63); the frame shows those rays' "continues" markers instead.
    offscreenSteps: [5, 6],
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(async () => ((await (await h.readoutRow(page, 'step')).textContent()) || '').match(/\d+/)?.[0], {message: `Fortune trace step at ${label}`}).toBe(FORTUNE_STEPS[step - 1]);
    },
};

// Epicycles F5: the real-graph test of epicyclesGuidedLessons.test.ts checks every scene state, so this row carries no hooks.
const epicycles = {
    id: 'epicycles',
    path: `${BASE}/analysis/epicycles`,
    titles: {sl: 'Epicikli: sklenjena krivulja kot vsota vrtečih se krogov', en: 'Epicycles: a closed curve as a sum of rotating circles'},
    steps: 9,
    minFrames: 19, // 2 frames per step plus a calculation frame for each of 1 worked-example steps
};

// Degree reduction: the end-point mode per step 1..7; only step 5 frees the end points.
const REDUCTION_MODES = ['fixed', 'fixed', 'fixed', 'fixed', 'free', 'fixed', 'fixed'];
const degreeReduction = {
    id: 'reduction',
    path: `${BASE}/bezier/reduction`,
    titles: {sl: 'Nižanje stopnje', en: 'Degree reduction'},
    steps: 7,
    minFrames: 16,
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => page.locator('[data-puck-key="reduction-mode"] [role="radio"][aria-checked="true"]').getAttribute('data-value'), {message: `reduction mode at ${label}`}).toBe(`reduction-${REDUCTION_MODES[step - 1]}`);
    },
};

// Arc-length parametrization: no scene plays, so the Play control stays unpressed.
const arcLengthParam = {
    id: 'arc-length-param',
    path: `${BASE}/bezier/arc-length`,
    titles: {sl: 'Naravna parametrizacija', en: 'Arc-length parametrization'},
    steps: 7,
    minFrames: 15,
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => page.locator('.arc-playback [data-action="play-pause"]').getAttribute('data-playing'), {message: `arc playback at ${label}`}).toBe('false');
    },
};

// Bezier clipping: the tolerance exponent per step 1..8; only step 6 (the tangent pair) is at 10^-10.
const CLIPPING_TOLERANCES = ['6', '6', '6', '6', '6', '10', '6', '6'];
const bezierClipping = {
    id: 'bezier-clipping',
    path: `${BASE}/bezier/clipping`,
    titles: {sl: 'Presečišča z Bézierovim rezanjem', en: 'Intersections by Bézier clipping'},
    steps: 8,
    minFrames: 18, // 6 steps of 2 frames and 2 of 3
    stepProbe: async (page, ctx, step, label) => {
        await expect.poll(() => page.locator('[data-bezier-clipping="tolerance"] select').inputValue(), {message: `clipping tolerance at ${label}`}).toBe(CLIPPING_TOLERANCES[step - 1]);
    },
};

const LESSONS = [bezierClipping, degreeReduction, arcLengthParam, bezierHulls, bsplineBlossom, conicFocal, bsplineNurbs, fortune, bsplineExtraction, bsplineInsertion, voronoi, voronoiDegenerate, monotoneTriangulation, monotonePartition, probabilityDensity, probabilityBinomialNormal, probabilityClt, probabilitySummary, probabilityCorrelation, interpolationLeastSquares, interpolationRunge, bsplineDeBoor, bsplineBasis, segmentIntersections, rootFinding, quadrature, eulerMethod, projectiveCrossRatio, projectivePascal, projectivePolePolar, projectiveFivePoint, projectiveThreeViews, fourierSeries, fourierCoefficients, epicycles, functionTransformation, functionInverse, polynomialZeros, rationalFunction, geometricSeries, interpolationSubdivision, interpolationHermite, interpolationLagrange, intervalSweep, parametricGeometry, curvatureGeometry, earClipping, pointSetTriangulation, delaunay, convexHull, pointInPolygon, hullRobustness, orientation, polygonArea, bezierPilot, decasteljauPilot, affinePilot, elevationPilot, rationalPilot, rationalDecasteljauPilot, phCubicPilot, phQuinticPilot, ...patchRows, coonsPatch, bernstein,rationalElevation, weighted, uniformPh, subdivision, repeatedSubdivision, rationalSubdivision, extrapolation, rationalExtrapolation,
    alternativeDeCasteljau, farin, circle, splineCn, splineC1, splineC2, splineG1, splineG1Symmetric, splineParameterization, linear, exponential, trigonometric, continuity, derivative, definiteIntegral, areaBetween, arcLength, bisection, meanValue, accumulation, darboux, extrema, convexity, taylor, sequence, uniformConvergence, complexMultiplication, fixedPoint, linearMap, linearMapComposition, complexReciprocal, complexRoots, complexPower, complexEuler, unitCircle, triangleSolver, lineGeometry, isometries, circleConstruction, latticePaths, countingTree, curveKinematics, mechanicsDescent, triangleCentres, inscribedAngle, eulerLine, simsonLine, inversionLesson, curvatureComb, curveEvolute, curveOffset, curveEnvelope, waves, recursionGrowth, recursionCobweb, randomnessGalton, linearProgram, levelSetsSurface, linearSystem, pendulumPhase, linearizationPhase, logisticMap, solids];
// Exit/re-entry runs on one row per restoration mechanism; src/learning/runtime/lessonRestorationContract.tsx covers every lesson.
const EXIT_SAMPLE = new Set(['linear-function', 'repeated-subdivision', 'farin', 'spline-c1', 'ph-cubic', 'decasteljau', 'bisection']);

// ---------------------------------------------------------------- Generic tests
async function openLesson(page, row, language) {
    await h.useLanguage(page, language);
    const separator = row.path.includes('?') ? '&' : '?';
    const canonical = new URL(row.path, 'https://bezeg.invalid').searchParams.has('example');
    await page.goto(canonical ? row.path : `${row.path}${separator}learn=1`, {waitUntil: 'domcontentloaded'});
    await expect(lessonPanel(page)).toBeVisible();
}

const pressOn = async (page, locator) => { await locator.focus(); await page.keyboard.press('Enter'); await settle(page); };
// Walks every frame from the current one to completion: observe(label) runs on each frame, visible points must stay in
// the board view (offscreenSteps excepted) and Next is clicked with a real pointer, so board labels must not cover it.
// Returns what the caller asserts with expectCompleteWalk.
async function walkFrames(page, row, observe) {
    const visited = [];
    const blocked = [];
    const offscreen = [];
    let completed = false;
    for (let guard = 0; guard < 60 && !completed; guard += 1) {
        // Every iteration after the first starts right after the settle() that ends the previous one.
        const label = await progress(page, guard > 0);
        visited.push(label.match(/\d+/g).map(Number));
        const finishing = await isFinishing(page);
        await observe(label);
        await collectOffscreen(page, row, label, offscreen);
        // A generous timeout: a loaded machine may still be laying out; an intercepting board label keeps failing until
        // the timeout and is reported below.
        try {
            await nextButton(page).click({timeout: 15000});
        } catch (error) {
            const lines = error.message.split(String.fromCharCode(10)).map(line => line.trim()).filter(Boolean);
            blocked.push(`${label}: ${lines.find(line => line.includes('intercepts')) || `click failed: ${lines.at(-1)}`}`);
            await pressOn(page, nextButton(page));
        }
        await settle(page);
        if (finishing) completed = true;
    }
    return {visited, blocked, offscreen, completed};
}
async function expectCompleteWalk(page, {visited, blocked, offscreen, completed}, row, minFrames, width) {
    expect(completed, 'the 60-frame guard expired before the lesson completed').toBe(true);
    await expect(lessonPanel(page)).toContainText(/Example complete|Vodeni primer je končan/);
    expect(blocked, `Next not pointer-clickable at ${width} (an intercepting element, or the click failed as reported)`).toEqual([]);
    expect(offscreen, `visible board points outside the lesson view at ${width}`).toEqual([]);
    // Exact in-order sequence: step 1 frames 1..n1, step 2 frames 1..n2, ... up to row.steps. A step never reached
    // contributes a placeholder frame, so skipping a whole step fails too.
    const expected = [];
    for (let step = 1; step <= row.steps; step += 1) {
        const frameCount = visited.find(entry => entry[0] === step)?.[3];
        if (frameCount === undefined) expected.push([step, row.steps, 1, 'never reached']);
        for (let frame = 1; frame <= (frameCount ?? 0); frame += 1) expected.push([step, row.steps, frame, frameCount]);
    }
    expect(visited, 'frames visited in order (step, steps, frame, frames)').toEqual(expected);
    expect(visited.length, 'frames visited').toBeGreaterThanOrEqual(minFrames);
}
// Records the frame's visible points that fall outside the board view, unless the row declares the step as intended.
async function collectOffscreen(page, row, label, found) {
    if (row.offscreenSteps?.includes(stepNumber(label))) return;
    const outside = await h.offscreenPoints(page);
    if (outside.length) found.push(`${label}: ${outside.join(' ')}`);
}

// Shared runtime behaviour (GuidedLesson.tsx) is identical for every lesson, so it is tested once on these rows.
const SHARED_RUNTIME_ROWS = [bernstein, farin, splineG1];

// The Exit tests are declared between the rows, not inside them: Playwright shards by declaration order, and rows with an
// Exit test sit close together, which put all seven on one CI shard. exitAfter maps a row id to the Exit row registered after it.
const exitRows = LESSONS.filter(row => EXIT_SAMPLE.has(row.id));
const exitAfter = new Map(exitRows.map((row, index) => [LESSONS[Math.floor((index + 0.5) * LESSONS.length / exitRows.length)].id, row]));

for (const row of LESSONS) {
    const minFrames = row.minFrames ?? 10;

    test.describe(`Lesson ${row.id}`, () => {
        test.setTimeout(60_000);

        test('sl: ?learn=1 walks every frame in order with pointer clicks on Next and completes', async ({page}) => {
            await openLesson(page, row, 'sl');
            await expectLessonIdentity(page, row.titles.sl);
            await expect(backButton(page)).toBeDisabled();
            const ctx = row.setup ? await row.setup(page) : undefined;
            const walk = await walkFrames(page, row, async label => {
                if (row.stepProbe) await row.stepProbe(page, ctx, stepNumber(label), label);
            });
            await expectCompleteWalk(page, walk, row, minFrames, 'desktop');
        });

        test('en 390x844: every frame in order keeps points in view, math blocks inside the viewport and Next pointer-clickable', async ({page}) => {
            await page.setViewportSize({width: 390, height: 844});
            await openLesson(page, row, 'en');
            await expectLessonIdentity(page, row.titles.en);
            await expect(backButton(page)).toBeDisabled();
            const lesson = lessonPanel(page);
            // Inside the phone boundary Exit is an item of the top bar's "more" menu, so the button that opens it is checked.
            for (const control of [nextButton(page), h.phoneMoreButton(page)]) {
                await expect(control).toBeVisible();
                const box = await control.boundingBox();
                expect(box.x).toBeGreaterThanOrEqual(-1);
                expect(box.x + box.width).toBeLessThanOrEqual(391);
            }
            const overflowing = [];
            const walk = await walkFrames(page, row, async label => {
                if (row.phoneProbe) await row.phoneProbe(page, stepNumber(label), label);
                const blocks = lesson.locator('.guided-lesson-worked-example, .guided-lesson-notation');
                if (await blocks.count() === 0) return;
                const {scrollWidth, innerWidth} = await page.evaluate(() => ({
                    scrollWidth: document.scrollingElement.scrollWidth, innerWidth: window.innerWidth}));
                if (scrollWidth > innerWidth + 1) overflowing.push(`${label}: scrollWidth ${scrollWidth} > ${innerWidth}`);
                // The lesson panel clips its own overflow, so the page width alone cannot reveal a block that escapes it:
                // the notation and worked-example boxes themselves must stay inside the viewport.
                const escaping = await blocks.evaluateAll(
                    (boxes, width) => boxes.map(block => block.getBoundingClientRect()).filter(box => box.right > width + 1 || box.left < -1).map(box => `${Math.round(box.left)}..${Math.round(box.right)}`), innerWidth);
                if (escaping.length) overflowing.push(`${label}: math block outside the ${innerWidth}px viewport (${escaping.join(', ')})`);
            });
            await expectCompleteWalk(page, walk, row, minFrames, '390 px');
            expect(overflowing, 'calculation/notation frames with overflow at 390 px').toEqual([]);
            await expect(page.locator('#jgbox')).toBeVisible();
            await noHorizontalOverflow(page);
        });

    });
    if (exitAfter.has(row.id)) exitTest(exitAfter.get(row.id));
}

function exitTest(row) {
    test.describe(`Lesson ${row.id} exit`, () => {
        test.setTimeout(90_000);
        test('en: Exit restores the user state and re-entering twice keeps board counts stable', async ({page}) => {
            await h.useLanguage(page, 'en');
            await page.goto(row.path, {waitUntil: 'domcontentloaded'});
            const ctx = row.setup ? await row.setup(page) : undefined;
            if (row.assertBaseline) await row.assertBaseline(page, ctx);
            const saved = row.prepareUserState ? await row.prepareUserState(page, ctx) : undefined;
            const probe = async label => { if (row.stepProbe) await row.stepProbe(page, ctx, stepNumber(label), label); };
            await learnButton(page).click();
            await expect(lessonPanel(page)).toBeVisible();
            await expectLessonIdentity(page, row.titles.en);
            await advanceToStep(page, row.exitStep ?? 3);
            // Short Back check: step one frame away (Back, or Next when this is the first frame) and return by the opposite move.
            const here = await progress(page);
            const onFirstFrame = await backButton(page).isDisabled();
            await (onFirstFrame ? advance : back)(page);
            const neighbour = await progress(page);
            expect(neighbour, 'moving one frame changes the frame').not.toBe(here);
            await probe(neighbour);
            await (onFirstFrame ? back : advance)(page);
            expect(await progress(page), 'the opposite move returns to the same frame').toBe(here);
            await probe(here);
            if (row.prepareUserState && row.duringLesson) await row.duringLesson(page, ctx, saved);
            // Dialog focus and Escape cancellation are shared runtime, owned by lesson-experience-checks.cjs (Taylor).
            await exitAndConfirm(page);
            await expect(lessonPanel(page)).toHaveCount(0);
            if (row.prepareUserState) await row.assertUserState(page, ctx, saved);
            const snapshot = async () => {
                const stats = await boardStats(page);
                return {curves: stats.curves, points: stats.points, total: stats.total, ...(row.stableCounts ? await row.stableCounts(page, ctx) : {})};
            };
            const baseline = await snapshot();
            const step = row.reentryStep ?? 3;
            for (let round = 0; round < 2; round += 1) {
                await learnButton(page).click();
                await expect(lessonPanel(page)).toBeVisible();
                await advanceToStep(page, step);
                if (row.stepProbe) await row.stepProbe(page, ctx, step, `round ${round} step ${step}`);
                await exitAndConfirm(page);
                await expect(lessonPanel(page)).toHaveCount(0);
                await expect.poll(snapshot, {message: `board counts after round ${round}`}).toEqual(baseline);
            }
        });
    });
}

// ---------------------------------------------------------------- Shared lesson runtime
test.describe('Shared lesson runtime', () => {
    test.setTimeout(60_000);

    for (const row of SHARED_RUNTIME_ROWS) {
        test.describe(`on ${row.id}`, () => {
            test('header language switch re-titles the open lesson without resetting the frame or scene', async ({page}) => {
                await openLesson(page, row, 'sl');
                await expectLessonIdentity(page, row.titles.sl);
                await advanceToStep(page, 2);
                const label = await progress(page);
                const scene = await boardStats(page);
                await changeHeaderLanguage(page, 'en');
                await expectLessonIdentity(page, row.titles.en);
                await expect(exitButton(page)).toBeVisible();
                // "Korak 2 od 5 · Okvir 1 od 3" -> "Step 2/5 · Frame 1 of 3": same numbers, new language.
                const numbers = text => text.match(/\d+/g).join('/');
                expect(numbers(await progress(page)), 'the switch keeps the frame').toBe(numbers(label));
                expect(await progress(page)).not.toBe(label);
                expect(await boardStats(page), 'the switch keeps the lesson scene').toEqual(scene);
            });

            test('Next is reachable via Tab and activated with Enter', async ({page}) => {
                await openLesson(page, row, 'en');
                const before = await progress(page);
                await h.pressNextWithKeyboard(page);
                await expect.poll(() => progress(page)).not.toBe(before);
            });

            test('Back is lossless in both directions and the English lesson completes', async ({page}) => {
                const lastStep = new RegExp(`Step ${row.steps}/${row.steps}`);
                await openLesson(page, row, 'en');
                await expectLessonIdentity(page, row.titles.en);
                const ctx = row.setup ? await row.setup(page) : undefined;
                const probe = async label => { if (row.stepProbe) await row.stepProbe(page, ctx, stepNumber(label), label); };
                const trail = [];
                for (let guard = 0; guard < 40; guard += 1) {
                    const label = await progress(page);
                    trail.push(label);
                    if (lastStep.test(label)) break;
                    await advance(page);
                }
                expect(new Set(trail.map(stepNumber)).has(row.steps)).toBe(true);
                for (let index = trail.length - 2; index >= 0; index -= 1) {
                    await back(page);
                    const label = await progress(page);
                    expect(label).toBe(trail[index]);
                    await probe(label);
                }
                await expect(backButton(page)).toBeDisabled();
                for (let index = 1; index < trail.length; index += 1) {
                    await advance(page);
                    const label = await progress(page);
                    expect(label).toBe(trail[index]);
                    await probe(label);
                }
                await stepToCompletion(page);
            });
        });
    }
});

// ---------------------------------------------------------------- Extras: Bernstein
test.describe('Bernstein extras', () => {
    test.setTimeout(60_000);

    test('stacked-area step reflects the switch ON and stepping back/forth does not accumulate curves', async ({page}) => {
        await openLesson(page, bernstein, 'en');
        for (let guard = 0; guard < 20; guard += 1) {
            if (/Step 4[/]5/.test(await progress(page))) break;
            await advance(page);
        }
        expect(await progress(page)).toMatch(/Step 4[/]5/);
        const stacked = stackedSwitch(page);
        await expect.poll(() => stacked.isChecked(), {message: 'stacked switch ON at the stacked-area step'}).toBe(true);
        expect(await degree(page)).toBe(3);
        const stackedStats = await boardStats(page);
        expect(stackedStats.curves).toBeGreaterThanOrEqual(4);
        expect(stackedStats.curves).toBeLessThanOrEqual(12);

        // Step 3 (degree 3, not stacked) as the comparison point.
        await back(page);
        expect(await progress(page)).toMatch(/Step 3[/]5/);
        const calcStats = await boardStats(page);
        await expect.poll(() => stacked.isChecked()).toBe(false);
        const stackedCounts = [];
        const calcCounts = [calcStats.curves];
        for (let round = 0; round < 5; round += 1) {
            await advance(page);
            expect(await progress(page)).toMatch(/Step 4[/]5/);
            await expect.poll(() => stacked.isChecked()).toBe(true);
            stackedCounts.push((await boardStats(page)).curves);
            await back(page);
            expect(await progress(page)).toMatch(/Step 3[/]5/);
            calcCounts.push((await boardStats(page)).curves);
        }
        const unique = array => [...new Set(array)];
        expect(unique(stackedCounts), `stacked-step curve counts ${stackedCounts}`).toEqual([stackedStats.curves]);
        expect(unique(calcCounts), `step-3 curve counts ${calcCounts}`).toEqual([calcStats.curves]);
    });

    test('Back all the way to the first frame after a forward walk lands on the first frame', async ({page}) => {
        await openLesson(page, bernstein, 'en');
        const first = await progress(page);
        await advance(page); await advance(page); await advance(page);
        const third = await progress(page);
        await back(page); await back(page);
        expect(await progress(page)).not.toBe(third);
        await advance(page); await advance(page);
        expect(await progress(page)).toBe(third);
        await back(page); await back(page); await back(page);
        expect(await progress(page)).toBe(first);
        await expect(backButton(page)).toBeDisabled();
    });

    test('?learn=1 exit restores degree 1 / stacked off and re-entry does not accumulate objects', async ({page}) => {
        await openLesson(page, bernstein, 'en');
        for (let guard = 0; guard < 20; guard += 1) {
            if (/Step 4[/]5/.test(await progress(page))) break;
            await advance(page);
        }
        await exitAndConfirm(page);
        await expect(lessonPanel(page)).toHaveCount(0);
        await expect.poll(() => degree(page)).toBe(1);
        await expect.poll(async () => (await stackedSwitch(page)).isChecked()).toBe(false);
        const afterFirst = await boardStats(page);
        for (let round = 0; round < 3; round += 1) {
            await learnButton(page).click();
            await expect(lessonPanel(page)).toBeVisible();
            await advance(page); await advance(page); await advance(page);
            await exitAndConfirm(page);
            await expect(lessonPanel(page)).toHaveCount(0);
        }
        await expect.poll(() => degree(page)).toBe(1);
        const afterRepeat = await boardStats(page);
        expect(afterRepeat.curves).toBe(afterFirst.curves);
        expect(afterRepeat.total, 'board object total stable across re-entry').toBe(afterFirst.total);
    });
});

// ---------------------------------------------------------------- Extras: rational elevation
test.describe('Rational elevation extras', () => {
    test.setTimeout(60_000);

    test('?learn=1 completes with 5 then 6 points and labels; Exit restores the entry scene', async ({page}) => {
        await openLesson(page, rationalElevation, 'en');
        const lesson = lessonPanel(page);
        await expect.poll(async () => (await boardStats(page)).points).toBe(4);
        const pointsByLabel = [];
        let sawFive = false;
        let sawSix = false;
        let maxLabels = 0;
        // Frame-level walk. Elevation is applied by the lesson's action button or scene entry.
        for (let guard = 0; guard < 40; guard += 1) {
            const label = await progress(page);
            const action = lesson.locator('.guided-lesson-actions button:not(.guided-lesson-continue)');
            if (await action.count()) {
                await action.first().click();
                await settle(page);
            }
            const stats = await boardStats(page);
            pointsByLabel.push(`${label} => points ${stats.points}, labels ${stats.labels}`);
            if (stats.points === 5) sawFive = true;
            if (stats.points === 6) sawSix = true;
            maxLabels = Math.max(maxLabels, stats.labels);
            const finishing = await isFinishing(page);
            await nextButton(page).click();
            await settle(page);
            if (finishing) break;
        }
        test.info().annotations.push({type: 'points-trace', description: pointsByLabel.join('\n')});
        await expect(lesson).toContainText(/Example complete/i);
        expect(sawFive, `5 control points seen:\n${pointsByLabel.join('\n')}`).toBe(true);
        expect(sawSix, `6 control points seen:\n${pointsByLabel.join('\n')}`).toBe(true);
        expect(maxLabels, `weight labels visible on some step:\n${pointsByLabel.join('\n')}`).toBeGreaterThan(0);

        const completed = await boardStats(page);
        expect(completed.points, 'completion keeps the elevated scene available').toBe(6);
        expect(completed.labels, 'completion keeps the weight labels visible').toBeGreaterThan(0);
        await exitButton(page).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(lessonPanel(page)).toHaveCount(0);
        await expect.poll(() => boardStats(page), {message: 'Exit restores the entry scene after completion'}).toMatchObject({points: 4, labels: 0, curves: 1});
    });
});

test.describe('Rational elevation outside lessons', () => {
    test.setTimeout(60_000);
    const RATIONAL = rationalElevation.path;

    async function selectCurve(page) {
        await page.locator('#board-card-tools button[aria-controls="inspector-edit"]').click();
        await page.locator('.workspace-curve-picker button').first().click();
        await expect(page.locator('.workspace-curve-picker button[aria-pressed="true"]')).toHaveCount(1);
    }

    test('Dvigni stopnjo with weight labels shown rebuilds points (4 -> 5 -> 6) and labels', async ({page}) => {
        await h.useLanguage(page, 'en');
        await page.goto(RATIONAL, {waitUntil: 'domcontentloaded'});
        await expect.poll(async () => (await boardStats(page)).points).toBe(4);
        await selectCurve(page);
        await h.openInspectorTab(page, 'display');
        await page.getByRole('checkbox', {name: 'Weights', exact: true}).check();
        await h.openInspectorTab(page, 'edit');
        await expect.poll(async () => (await boardStats(page)).labels).toBeGreaterThanOrEqual(4);
        // Graph commands (Elevate degree) are only offered while no curve is selected.
        await page.getByRole('button', {name: 'Clear selection'}).click();
        await expect.poll(async () => (await boardStats(page)).labels, {message: 'weight labels survive deselect'}).toBeGreaterThanOrEqual(4);
        await page.getByRole('button', {name: 'Elevate degree'}).click();
        await expect.poll(async () => (await boardStats(page)).points).toBe(5);
        await expect.poll(async () => (await boardStats(page)).labels, {message: 'weight labels rebuilt for 5 points'}).toBeGreaterThanOrEqual(5);
        await page.getByRole('button', {name: 'Elevate degree'}).click();
        await expect.poll(async () => (await boardStats(page)).points).toBe(6);
        await expect.poll(async () => (await boardStats(page)).labels).toBeGreaterThanOrEqual(6);
    });

    test('Farin points on the elevation route (seeded stored preset) then Elevate degree rebuilds sliders', async ({page}) => {
        // The elevation route offers no Farin switch in its UI; the only reachable way to have
        // Farin sliders active here is a stored preset with showingFarinPoints:true.
        await h.useLanguage(page, 'en');
        await page.addInitScript(() => {
            const preset = {id: 'smoke-farin', data: [['JSXRationalBezierCurve', {
                points: [[-4, -3], [-3, 3], [3, 3], [4, -3]], weights: [1, 2, 1, 1],
                state: {showingJxgPoints: true, showingControlPolygon: false, showingConvexHull: false, subdivisionT: 0.5,
                    extrapolationT: 1.2, showingWeights: false, weightNumber: 1, showingFarinPoints: true},
            }]]};
            localStorage.setItem('bezeg-2.0:preset-rational-bezier-elevation', JSON.stringify({data: [preset]}));
        });
        await page.goto(RATIONAL, {waitUntil: 'domcontentloaded'});
        await page.locator('#board-card-tools button[aria-controls="inspector-save"]').click();
        await page.locator('#inspector-save').locator('li[data-preset-id="smoke-farin"] button.preset-row-select').click();
        await expect.poll(async () => (await boardStats(page)).sliders, {message: '3 Farin sliders for 4 points'}).toBe(3);
        await page.locator('#board-card-tools button[aria-controls="inspector-edit"]').click();
        await page.getByRole('button', {name: 'Elevate degree'}).click();
        await expect.poll(async () => (await boardStats(page)).points).toBe(5);
        await expect.poll(async () => (await boardStats(page)).sliders, {message: '4 Farin sliders for 5 points'}).toBe(4);
        await page.getByRole('button', {name: 'Elevate degree'}).click();
        await expect.poll(async () => (await boardStats(page)).points).toBe(6);
        await expect.poll(async () => (await boardStats(page)).sliders).toBe(5);
    });
});

// ---------------------------------------------------------------- Extras: observation flow
// Observation frames open a task card above the live tools (graph unlocked, no catcher). Hiding it leaves a compact reopen tab over the graph.
test.describe('Observation flow', () => {
    test.setTimeout(60_000);
    const graph = page => page.locator('section.workspace-graph');
    const locked = async page => (await graph(page).getAttribute('data-lesson-locked')) === 'true';
    const pressOn = async (page, locator) => { await locator.focus(); await page.keyboard.press('Enter'); await settle(page); };
    const panelFocused = page => page.evaluate(() => document.activeElement?.matches('section.guided-lesson'));
    const nextFocused = page => nextButton(page).evaluate(element => document.activeElement === element);
    const reopenFocused = page => h.reopenButton(page).evaluate(element => document.activeElement === element);
    async function toFirstObservation(page) {
        for (let guard = 0; guard < 10; guard += 1) {
            if (await h.observationFrame(page).count()) return;
            await advance(page);
        }
        throw new Error('no observation frame reached');
    }

    test('the observation task card leaves the graph unlocked, hide and reopen preserve the frame and Next advances; focus follows', async ({page}) => {
        await openLesson(page, extrapolation, 'en');
        await toFirstObservation(page);
        const observationLabel = await progress(page);
        expect(await locked(page), 'graph unlocked while the observation task card is open').toBe(false);
        await expect(page.locator('.guided-lesson-graph-catcher'), 'no catcher hides the task card on a graph click').toHaveCount(0);
        await expect(page.locator('.workspace-inspector')).toBeVisible();
        expect(await nextFocused(page), 'Next keeps focus after the activation that reached the frame').toBe(true);

        await pressOn(page, h.hideButton(page));
        await expect(lessonPanel(page)).toBeHidden();
        expect(await locked(page), 'graph unlocked while instructions are hidden').toBe(false);
        expect(await reopenFocused(page), 'compact reopen tab takes focus').toBe(true);
        const tabBox = await h.reopenButton(page).boundingBox();
        expect(tabBox, 'compact tab has a rendered target').not.toBeNull();
        // Card-head buttons are 28 px with a fine pointer and 44 px on touch (task 11 board cards, CardShell.css).
        const minimum = await page.evaluate(() => (matchMedia('(pointer: coarse)').matches ? 44 : 28));
        expect(Math.min(tabBox.width, tabBox.height), `compact tab target is at least ${minimum} px`).toBeGreaterThanOrEqual(minimum);
        // The graph accepts input now: a slider change reaches the board.
        // The parameter t is a board puck (task 08 lane L41); the keyboard moves it.
        const slider = page.locator('.puck-strip [data-puck-key="extrapolation-t"] [role="slider"]');
        const startValue = Number(await slider.getAttribute('aria-valuenow'));
        await slider.focus();
        await slider.press('ArrowLeft');
        await expect.poll(async () => Number(await slider.getAttribute('aria-valuenow'))).toBeLessThan(startValue);

        // Reopen before testing Escape: dismissal should only run while the panel is visible.
        await pressOn(page, h.reopenButton(page));
        await expect(lessonPanel(page)).toBeVisible();
        expect(await progress(page)).toBe(observationLabel);
        expect(await locked(page), 'graph still unlocked while the reopened task card is visible').toBe(false);
        expect(await panelFocused(page), 'focus returns to the reopened overlay').toBe(true);

        // Escape from a header control hides the panel visually and focuses the surviving reopen action.
        await page.getByRole('button', {name: 'Presentation mode'}).focus();
        await page.keyboard.press('Escape');
        await settle(page);
        await expect(lessonPanel(page)).toBeHidden();
        expect(await reopenFocused(page), 'Escape returns focus to the compact reopen tab').toBe(true);
        expect(await locked(page), 'Escape leaves the graph available').toBe(false);

        // Reopen instructions: same frame, graph locked again, focus on the panel.
        await pressOn(page, h.reopenButton(page));
        await expect(nextButton(page)).toBeVisible();
        expect(await progress(page)).toBe(observationLabel);
        expect(await locked(page), 'graph unlocked after reopening the task card').toBe(false);
        expect(await panelFocused(page), 'focus returns to the overlay').toBe(true);
        const blocker = await nextButton(page).evaluate(button => {
            const r = button.getBoundingClientRect();
            const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return top === button || button.contains(top) ? null : top ? `${top.tagName}.${top.className?.baseVal ?? top.className}` : 'outside viewport';
        });
        expect(blocker, 'the reopened overlay leaves Next on top at its center').toBeNull();

        // Progression is available only inside the expanded overlay.
        await pressOn(page, nextButton(page));
        await expect(nextButton(page)).toBeVisible();
        const after = await progress(page);
        expect(after, 'Next advanced past the observation frame').not.toBe(observationLabel);
        expect(stepNumber(after)).toBe(stepNumber(observationLabel) + 1);
        // Task 04 slice 3a: reading frames leave the graph and the tools operable, so no frame locks the graph any more.
        expect(await locked(page), 'reading frames leave the graph unlocked').toBe(false);
        expect(await nextFocused(page), 'Next keeps focus after advancing').toBe(true);
        // Back from the next frame returns to the observation frame.
        await back(page);
        expect(await progress(page)).toBe(observationLabel);
    });

    test('Next on the last observation frame completes the lesson and unlocks the graph', async ({page}) => {
        await openLesson(page, extrapolation, 'en');
        for (let guard = 0; guard < 40; guard += 1) {
            await advance(page);
            if (await h.observationFrame(page).count() && await isFinishing(page)) break;
        }
        await pressOn(page, h.hideButton(page));
        await pressOn(page, h.reopenButton(page));
        await pressOn(page, nextButton(page));
        await expect(page.locator('section.guided-lesson.guided-lesson-complete')).toBeVisible();
        expect(await locked(page), 'graph free after completion').toBe(false);
    });

    test('playback pauses when instructions reopen and Next advances', async ({page}) => {
        await openLesson(page, {path: `${BASE}/bezier/decasteljau`}, 'en');
        await toFirstObservation(page);
        await pressOn(page, h.hideButton(page));
        // Folded, the lesson card's own controls are hidden with its body; playback is the strip's animation group beside the t puck.
        const playGroup = page.getByRole('group', {name: 'Construction animation', exact: true});
        const play = playGroup.getByRole('button').first();
        await expect(play, 'the board strip offers playback on an animated frame').toBeVisible();
        const t = () => page.getByRole('slider', {name: 'Parameter t'}).first().getAttribute('aria-valuenow');
        await play.click();
        const first = await t();
        await expect.poll(t, {message: 'playback moves the t slider'}).not.toBe(first);
        await pressOn(page, h.reopenButton(page));
        const frozen = await t();
        await page.waitForTimeout(700);
        expect(await t(), 'playback paused behind the overlay').toBe(frozen);

        await pressOn(page, h.hideButton(page));
        await play.click();
        await page.waitForTimeout(250);
        await pressOn(page, h.reopenButton(page));
        await pressOn(page, nextButton(page));
        const afterContinue = await t();
        await page.waitForTimeout(700);
        expect(await t(), 'no playback behind the next overlay').toBe(afterContinue);
    });
});

require('./lesson-experience-checks.cjs')();

test.describe('Inversion extras', () => {
    test.setTimeout(90_000);

    test('T5 centre point: X = C has no image and the panel says so', async ({page}) => {
        await openLesson(page, inversionLesson, 'en');
        await advanceToStep(page, 3);
        // The inspector is inert while the lesson text is shown; hiding the instructions opens it for editing.
        await h.hideButton(page).click();
        await expect(lessonPanel(page)).toBeHidden();
        // Orodja opens folded on the board workspace; unfold it to reach the point fields.
        await h.openToolsCard(page);
        await expect(page.getByLabel('X, x', {exact: true})).toBeEnabled();
        await page.getByLabel('X, x', {exact: true}).fill('0');
        await page.getByLabel('X, y', {exact: true}).fill('0');
        await page.keyboard.press('Tab');
        await expect(page.getByText('The point X is the centre of inversion C, so it has no image.').first()).toBeVisible();
    });
});
