// Shared helpers for the data-driven guided-lesson smoke spec (tests/guided-lessons.smoke.spec.cjs).
const {test, expect} = require('@playwright/test');

const lessonPanel = page => page.locator('section.guided-lesson');
// Inside the phone boundary (width up to 700 px or height up to 500 px) the phone presenter hides the lesson's own
// Back/Next row and shows its fixed navigation row under the sheet; each locator matches whichever of the two is shown.
const nextButton = page => page.locator('section.guided-lesson .guided-lesson-nav-next:visible, [data-phone="nav"] [data-phone="next"]');
const backButton = page => page.locator('section.guided-lesson .guided-lesson-nav-back:visible, [data-phone="nav"] [data-phone="prev"]');
const phoneNav = page => page.locator('[data-phone="nav"]');
const phoneMoreButton = page => page.locator('[data-phone="more-button"]');
// A phone action of the "more" menu (menu-hide, menu-exit, menu-reset-view, menu-chapter).
async function phoneMenuAction(page, action) {
    await phoneMoreButton(page).click();
    await page.locator(`[data-phone="${action}"]`).click();
}
// The lesson is a board card since task 04: folding it hides the instructions and unfolding reopens them (same button).
const hideButton = page => page.locator('#board-card-lesson .board-card-fold');
const exitButton = page => lessonPanel(page).getByRole('button', {name: /Exit example|Končaj vodeni primer/});
const observationFrame = page => page.locator('section.guided-lesson.guided-lesson-frame-observation');
const learnButton = page => page.getByRole('button', {name: 'Learn this demonstration'});
const reopenButton = page => page.locator('#board-card-lesson .board-card-fold');
const normalizeTitle = title => title.replace(/\s+/g, ' ').trim().toLowerCase();

async function expectLessonIdentity(page, expectedTitle) {
    const panel = lessonPanel(page);
    await expect(panel).toBeVisible();
    // Inside the phone boundary the page heading is the demonstration's title in the top bar and the lesson's own heading is
    // not drawn; the lesson's name is the "more" menu's heading. (The hidden heading's accessible name repeats a title's
    // mathematics, so the region's name is not compared here.)
    if (await phoneNav(page).count()) {
        await phoneMoreButton(page).click();
        await expect(page.locator('[data-phone="menu-heading"]')).toHaveText(expectedTitle);
        await page.keyboard.press('Escape');
        await expect(page.locator('[data-phone="menu-heading"]')).toHaveCount(0);
        return;
    }
    const panelHeading = panel.getByRole('heading', {level: 2});
    if (await panelHeading.count()) {
        await expect(panelHeading).toHaveText(expectedTitle);
    } else {
        // When the page h1 already names this lesson, production removes the duplicate panel heading but labels the
        // instruction region with that same identity.
        const pageHeading = page.getByRole('main').getByRole('heading', {level: 1});
        await expect(pageHeading).toBeVisible();
        expect(normalizeTitle(await pageHeading.innerText())).toBe(normalizeTitle(expectedTitle));
        await expect(panel).toHaveAttribute('aria-label', expectedTitle);
    }
    await expect(panel).toHaveAccessibleName(expectedTitle);
}

// Patch lessons use the JSXGraph SVG surface view: drawn-view, owner and framing evidence all sit on the same host.
const {inspectSurfaceViewInPage} = require('../scripts/surface-view-evidence.cjs');

async function surfaceEvidence(page) {
    const view = await page.locator('#jgbox').evaluate(inspectSurfaceViewInPage);
    const published = await page.locator('#jgbox').evaluate(host => {
        const parse = name => {
            const raw = host.getAttribute(name);
            if (!raw) throw new Error(`surface lesson is missing ${name}`);
            try { return JSON.parse(raw); }
            catch { throw new Error(`surface lesson has malformed ${name}`); }
        };
        return {framing: parse('data-surface-framing'), owners: parse('data-rendered-surface-owners')};
    });
    return {...published, view};
}

async function assertSurfaceEvidence(page, expected, label) {
    const evidence = await surfaceEvidence(page);
    expect(evidence.view.ok, `drawn SVG surface view at ${label}: ${evidence.view.reason}`).toBe(true);
    expect(evidence.view.view, `surface view kind at ${label}`).toBe('board2d');
    expect(evidence.view.drawables, `drawn polygons/polylines at ${label}`).toBeGreaterThan(0);
    const {framing, owners} = evidence;
    expect(framing.camera, `published camera at ${label}`).toMatchObject(expected.camera);
    expect(framing.meshBounds.inFrustum, `full mesh in frustum at ${label}`).toBe(true);
    expect(framing.meshBounds.left, `mesh left edge at ${label}`).toBeGreaterThanOrEqual(0);
    expect(framing.meshBounds.top, `mesh top edge at ${label}`).toBeGreaterThanOrEqual(0);
    expect(framing.meshBounds.right, `mesh right edge at ${label}`).toBeLessThanOrEqual(framing.width);
    expect(framing.meshBounds.bottom, `mesh bottom edge at ${label}`).toBeLessThanOrEqual(framing.height);
    expect(owners.map(({id, kind}) => ({id, kind})), `surface owners at ${label}`).toEqual(expected.owners.map(({id, kind}) => ({id, kind})));
    for (const owner of owners) {
        expect(owner.geometrySamples, `${owner.id} rendered numerical samples at ${label}`).toHaveLength(3);
        for (const [index, sample] of owner.geometrySamples.entries()) {
            expect(sample.length, `${owner.id} sample ${index} xyz width at ${label}`).toBe(3);
            expect(sample.every(Number.isFinite), `${owner.id} sample ${index} finite at ${label}`).toBe(true);
        }
    }
    for (const wanted of expected.owners) {
        if (wanted.geometrySamples) {
            const actual = owners.find(owner => owner.id === wanted.id);
            wanted.geometrySamples.forEach((sample, index) => sample.forEach((value, axis) =>
                expect(Math.abs(actual.geometrySamples[index][axis] - value), `${wanted.id} fixture sample ${index}.${axis} at ${label}`).toBeLessThanOrEqual(1e-6)));
        }
    }
    return evidence;
}

// Uncaught page errors and console errors fail every test. Call once at file level.
function failOnRuntimeErrors() {
    let runtimeErrors;
    test.beforeEach(({page}) => {
        runtimeErrors = [];
        page.on('pageerror', error => runtimeErrors.push(`pageerror: ${error.message}`));
        page.on('console', message => {
            if (message.type() === 'error') runtimeErrors.push(`console.error: ${message.text()}`);
        });
    });
    test.afterEach(() => {
        expect(runtimeErrors, 'uncaught page errors / console errors').toEqual([]);
    });
}

async function useLanguage(page, language) {
    await page.addInitScript(value => localStorage.setItem('bezeg-2.0:bezeg-language', value), language);
}

// Counts live JSXGraph objects whose SVG node is attached to the main board.
function boardStats(page) {
    return page.locator('#jgbox').evaluate(container => {
        if (container.hasAttribute('data-surface-framing')) return {curves: 0, visibleCurves: 0, drawnCurves: 0, curveIds: [], points: 0, sliders: 0, labels: 0, total: 0};
        const board = Object.values(window.JXG?.boards || {}).find(candidate => candidate.container === container.id || candidate.containerObj === container);
        if (!board) throw new Error('main board missing');
        // JSXGraph adds default axes, ticks, and axis labels to board.objects. Their
        // number depends on the viewport scale, so exclude that board infrastructure
        // from the graph-owned object total used by lesson leak checks.
        const axisInfrastructure = new Set();
        const visitAxisObject = object => {
            if (!object || (typeof object !== 'object' && typeof object !== 'function') || axisInfrastructure.has(object)) return;
            axisInfrastructure.add(object);
            for (const key of ['childElements', 'ticks', 'labels']) {
                const children = object[key];
                if (children && typeof children === 'object') Object.values(children).forEach(visitAxisObject);
            }
            visitAxisObject(object.defaultTicks);
        };
        for (const axis of [board.defaultAxes?.x, board.defaultAxes?.y]) {
            visitAxisObject(axis);
            if (!axis) continue;
            for (const ancestor of Object.values(axis.ancestors || {})) visitAxisObject(ancestor);
            visitAxisObject(axis.point1);
            visitAxisObject(axis.point2);
        }
        const graphOwnedTotal = Object.values(board.objects).filter(object => !axisInfrastructure.has(object)).length;
        const stats = {curves: 0, visibleCurves: 0, drawnCurves: 0, curveIds: [], points: 0, sliders: 0, labels: 0, total: graphOwnedTotal};
        for (const object of Object.values(board.objects)) {
            const connected = Boolean(object.rendNode?.isConnected);
            const visible = object.visPropCalc?.visible !== false;
            if (object.elType === 'curve' && connected) {
                stats.curves += 1;
                stats.curveIds.push(object.id);
                if (visible) stats.visibleCurves += 1;
                // Count visible rendered geometry, including straight curves represented by
                // only two JSXGraph points. A collapsed remainder has zero SVG path length.
                if (visible && object.rendNode?.getTotalLength?.() > 0.01) stats.drawnCurves += 1;
            }
            if (object.elType === 'point' && visible && connected) stats.points += 1;
            if (object.elType === 'slider') stats.sliders += 1;
            // Weight labels are smart labels rendered as text nodes with this class.
            const cls = String(object.rendNode?.className?.baseVal ?? object.rendNode?.className ?? '');
            if (['text', 'smartlabel'].includes(object.elType) && connected && visible && cls.includes('smart-label-point2')) stats.labels += 1;
        }
        return stats;
    });
}

// drawnCurves excludes the 2-point zero-length remainder curve the subdivision graphs leave at t = 1.
// Weight labels ("w_{i}=1.5", Slovenian "w_{i}=1{,}5") currently shown on the board, in label order.
function boardWeights(page) {
    return page.locator('#jgbox').evaluate(container => {
        const board = Object.values(window.JXG?.boards || {}).find(candidate => candidate.container === container.id || candidate.containerObj === container);
        const weights = [];
        for (const object of Object.values(board.objects)) {
            if (!['text', 'smartlabel'].includes(object.elType) || !object.rendNode?.isConnected || object.visPropCalc?.visible === false) continue;
            const match = /w_\{(\d+)\}=(-?\d+(?:(?:\.|\{,\})\d+)?)/.exec(String(object.plaintext ?? ''));
            if (match) weights.push([Number(match[1]), Number(match[2].replace('{,}', '.'))]);
        }
        return weights.sort((a, b) => a[0] - b[0]).map(entry => entry[1]);
    });
}

// Visible board points as [x, y] pairs rounded to 2 decimals.
function visiblePoints(page) {
    return page.locator('#jgbox').evaluate(container => {
        if (container.hasAttribute('data-surface-framing')) return [];
        const board = Object.values(window.JXG?.boards || {}).find(candidate => candidate.container === container.id || candidate.containerObj === container);
        return Object.values(board.objects)
            .filter(object => object.elType === 'point' && object.rendNode?.isConnected && object.visPropCalc?.visible !== false)
            .map(object => [Number(object.X().toFixed(2)), Number(object.Y().toFixed(2))]);
    });
}

// Visible board points outside the board's current bounding box, as "(x, y)" strings. A lesson view must frame
// every visible point at any canvas aspect; an empty list for a missing board would hide a broken scene, so throw.
function offscreenPoints(page) {
    return page.locator('#jgbox').evaluate(container => {
        if (container.hasAttribute('data-surface-framing')) {
            const framing = JSON.parse(container.getAttribute('data-surface-framing'));
            return framing.points.filter(point => !point.inFrustum).map(point => `${point.id} outside surface view`);
        }
        const board = Object.values(window.JXG?.boards || {}).find(candidate => candidate.container === container.id || candidate.containerObj === container);
        if (!board) throw new Error('main board missing');
        const [left, top, right, bottom] = board.getBoundingBox();
        return Object.values(board.objects)
            .filter(object => object.elType === 'point' && object.rendNode?.isConnected && object.visPropCalc?.visible !== false)
            .filter(object => object.X() < left || object.X() > right || object.Y() > top || object.Y() < bottom)
            .map(object => `(${object.X().toFixed(2)}, ${object.Y().toFixed(2)})`);
    });
}

// Orodja's head icons (a board card since task 04; choosing one also unfolds the card) are addressed by the section they open, so the lookup works in either language.
// Hidden tab sections stay mounted, so their controls are invisible to getByRole until the tab is pressed.
async function openInspectorTab(page, section) {
    const tab = page.locator(`#board-card-tools button[aria-controls="inspector-${section}"]`);
    if ((await tab.getAttribute('aria-pressed')) !== 'true') await tab.click();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
}

// Orodja opens folded when the board is laid out; unfold it so its panels can be operated.
async function openToolsCard(page) {
    // Before the first settled layout Orodja shows unfolded and may then fold to fit: read and click its fold only once settled.
    await page.locator('[data-board-cards-layer][data-board-settled]').waitFor({state: 'attached'});
    const fold = page.locator('#board-card-tools .board-card-fold');
    if ((await fold.getAttribute('aria-expanded')) !== 'true') await fold.click();
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
}

// The Odčitki card row or note with this id, after unfolding the card, any folded group and the "more notes" disclosure so it is rendered (it stays absent when the graph does not show it).
async function readoutRow(page, id) {
    await page.locator('[data-board-cards-layer][data-board-settled]').waitFor({state: 'attached'});
    const row = page.locator(`#board-card-readouts :is([data-card-readout="${id}"], [data-note="${id}"])`);
    const fold = page.locator('#board-card-readouts .board-card-fold');
    if (await fold.count() && (await fold.getAttribute('aria-expanded')) !== 'true') await fold.click();
    const closed = page.locator('#board-card-readouts :is(.ws-group-title, .ws-more)[aria-expanded="false"]');
    for (let attempt = 0; attempt < 8 && !(await row.count()) && await closed.count(); attempt++) await closed.first().click();
    return row;
}

// The integer value of the Nth count stepper (CountSetter): an editable field when the graph sets the count directly, else an output.
async function countSetterValue(page, index) {
    const text = await page.locator('.count-setter').nth(index).evaluate(root => {
        const field = root.querySelector('input');
        return field ? field.value : root.querySelector('output')?.textContent ?? '';
    });
    return Number(text.replace(/\D+/g, ''));
}

// Wait until either the expanded instruction panel or its compact graph tab is available.
// One in-page requestAnimationFrame poll replaces per-attempt round trips; the conditions are the original ones.
async function settle(page) {
    try {
        await page.waitForFunction(() => {
            const visible = element => {
                if (!element) return false;
                const box = element.getBoundingClientRect();
                return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== 'hidden';
            };
            const panel = document.querySelector('section.guided-lesson');
            if (visible(document.querySelector('button.guided-lesson-tab'))
                && !visible(panel && panel.querySelector('.guided-lesson-nav-next'))) return true;
            return /guided-lesson-handoff-visible/.test((panel && panel.getAttribute('class')) || '');
        }, undefined, {polling: 'raf', timeout: 10_000});
    } catch (error) {
        throw new Error(`settle: neither the compact tab (with Next hidden) nor the handoff-visible panel appeared within 10 s: ${error.message.split('\n')[0]}`, {cause: error});
    }
}

// Reopens instructions from the compact graph tab; progression stays inside the expanded overlay.
// alreadySettled: the caller's previous action was settle(page) and nothing happened since, so skip the repeat.
async function reveal(page, alreadySettled = false) {
    if (!alreadySettled) await settle(page);
    // The phone's navigation row never hides: the sheet lowering to peek leaves it in place.
    if (await phoneNav(page).count()) {
        await expect(nextButton(page)).toBeVisible();
        return;
    }
    if (!(await nextButton(page).isVisible())) {
        await reopenButton(page).focus();
        await page.keyboard.press('Enter');
        await settle(page);
    }
    await expect(nextButton(page)).toBeVisible();
}

async function progress(page, alreadySettled = false) {
    await reveal(page, alreadySettled);
    // The phone's step counter reads "Step 3/6 · part 1/2", the same numbers as the lesson's own progress line.
    if (await phoneNav(page).count()) return (await page.locator('[data-phone="counter"]').innerText()).replace(/\s+/g, ' ').trim();
    return (await lessonPanel(page).locator('.guided-lesson-progress').innerText()).replace(/\s+/g, ' ').trim();
}

// "Step 3 of 5" / "Korak 3 od 5" -> 3
function stepNumber(label) {
    return Number((label.match(/(\d+)\D+\d+/) || [])[1]);
}

async function isFinishing(page) {
    return /^(Finish example|Končaj in raziskuj graf)$/.test((await nextButton(page).getAttribute('aria-label')) || '');
}

async function advance(page) {
    await reveal(page);
    await nextButton(page).click();
    await settle(page);
}

async function back(page) {
    await reveal(page);
    await backButton(page).click();
    await settle(page);
}

async function exitAndConfirm(page) {
    if (await phoneNav(page).count()) await phoneMenuAction(page, 'menu-exit');
    else await exitButton(page).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', {name: /Exit and restore graph|Zapusti in povrni graf/}).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
}

async function advanceToStep(page, step) {
    for (let guard = 0; guard < 40; guard += 1) {
        if (stepNumber(await progress(page)) >= step) return;
        await advance(page);
    }
    throw new Error(`step ${step} not reached`);
}

// Steps forward until the last frame, recording each progress label; clicks Finish.
async function stepToCompletion(page, perFrame) {
    const seen = [];
    for (let guard = 0; guard < 40; guard += 1) {
        const label = await progress(page);
        seen.push(label);
        if (perFrame) await perFrame(label);
        const finishing = await isFinishing(page);
        await nextButton(page).click();
        await settle(page);
        if (finishing) break;
    }
    await expect(lessonPanel(page)).toContainText(/Example complete|Vodeni primer je končan/);
    return seen;
}

async function noHorizontalOverflow(page) {
    const {scrollWidth, innerWidth} = await page.evaluate(() => ({
        scrollWidth: document.scrollingElement.scrollWidth, innerWidth: window.innerWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
}

// Every MathJax expression in the lesson text is a tab stop (MJX-CONTAINER, accessibility explorer), so the number of
// stops before Next grows with the amount of notation in the first frame: spline-g1 needs 27 presses, bernstein 15.
async function pressNextWithKeyboard(page) {
    let reached = false;
    for (let presses = 0; presses < 60; presses += 1) {
        await page.keyboard.press('Tab');
        const active = await page.evaluate(() => document.activeElement?.className || '');
        if (String(active).includes('guided-lesson-nav-next')) { reached = true; break; }
    }
    expect(reached, 'Next button focused through Tab').toBe(true);
    await page.keyboard.press('Enter');
}

module.exports = {
    phoneNav, phoneMoreButton, phoneMenuAction, lessonPanel, nextButton, backButton, hideButton, exitButton, observationFrame, exitAndConfirm, learnButton, reopenButton, expectLessonIdentity,
    failOnRuntimeErrors, useLanguage, boardStats, boardWeights, visiblePoints, offscreenPoints, surfaceEvidence, assertSurfaceEvidence, settle, reveal, progress, stepNumber, isFinishing,
    advance, back, advanceToStep, stepToCompletion, noHorizontalOverflow, pressNextWithKeyboard,
    openInspectorTab, openToolsCard, readoutRow, countSetterValue,
};
