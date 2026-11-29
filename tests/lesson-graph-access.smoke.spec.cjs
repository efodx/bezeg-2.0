const {test, expect} = require('@playwright/test');
const h = require('./lesson-smoke-helpers.cjs');

h.failOnRuntimeErrors();

// Tools are hidden (visibility: hidden) while the docked card is read at 701 px and wider (ADR 0061), so readouts are
// read from DOM text, whitespace-normalised the way rendered text was, instead of innerText.
const domText = element => element.textContent.replace(/\s+/g, ' ').trim();
const BASE = '/bezeg-2.0';
const readout = async (page, id) => (await h.readoutRow(page, id)).locator('dd').evaluate(domText);
const boundStatuses = page => page.locator('[data-taylor-status]').evaluateAll(elements => elements.map(element => element.getAttribute('data-taylor-status')));

async function boardSnapshot(page) {
    return page.locator('#jgbox').evaluate(container => {
        const board = Object.values(window.JXG?.boards || {}).find(candidate => candidate.container === container.id || candidate.containerObj === container);
        if (!board) throw new Error('main board missing');
        const rect = container.getBoundingClientRect();
        // JSXGraph pools axis tick labels: a board that was narrower for a while (the lesson column, ADR 0061) keeps the
        // labels it made then, hidden. They are the axis's own, so the count is of everything else.
        const tickLabels = new Set();
        for (const object of Object.values(board.objects)) {
            if (object.elType === 'ticks') for (const label of object.labels || []) if (label) tickLabels.add(label.id);
        }
        return {
            id: board.id,
            view: board.getBoundingBox().map(value => Number(value.toFixed(6))),
            size: {width: Math.round(rect.width), height: Math.round(rect.height)},
            objects: Object.keys(board.objects).filter(id => !tickLabels.has(id)).length,
        };
    });
}

// Taylor's degree is a puck: Enter on the focused value opens its entry field, Enter in the field commits.
async function setDegree(page, degree) {
    await page.getByRole('spinbutton', {name: /^Degree( n)?$/}).focus();
    await page.keyboard.press('Enter');
    const entry = page.locator('.puck-input');
    await entry.fill(String(degree));
    await entry.press('Enter');
}

async function reachTaylorLagrangeObservation(page) {
    const panel = h.lessonPanel(page);
    for (let guard = 0; guard < 40; guard += 1) {
        if (await panel.isVisible() && (await panel.innerText()).includes('A higher degree and the Lagrange bound')
            && await h.observationFrame(page).isVisible()) return;
        await h.advance(page);
    }
    throw new Error('Taylor Step 2 Lagrange observation was not reached');
}

test('Taylor observation can hide, edit, reopen the same frame, continue and restore on exit', async ({page}) => {
    await h.useLanguage(page, 'en');
    await page.goto(`${BASE}/analysis/taylor`);
    await expect(page.locator('#jgbox')).toBeVisible();
    await expect.poll(async () => (await boardSnapshot(page)).objects).toBeGreaterThan(0);

    await setDegree(page, 7);
    await expect.poll(() => readout(page, 'degree')).toBe('7');
    await h.openToolsCard(page);
    await page.getByRole('switch', {name: 'Show error bound'}).click();
    await expect.poll(() => boundStatuses(page)).toEqual(['revealed']);
    const entryBoard = await boardSnapshot(page);
    const entryBound = await boundStatuses(page);

    await h.learnButton(page).click();
    await expect(h.lessonPanel(page)).toBeVisible();
    await h.settle(page);
    await reachTaylorLagrangeObservation(page);
    const observationProgress = await h.progress(page);
    // An observation frame's task card sits above the live tools (ADR 0061): the tools are visible and not inert.
    // The frame's own control (the degree puck) stays in reach and not locked beside the task card.
    const degreePuck = page.getByRole('spinbutton', {name: /^Degree( n)?$/});
    await expect(degreePuck, 'the frame control stays in reach beside the task card at desktop width').toBeInViewport();
    await expect(degreePuck).toBeEnabled();
    await expect(page.locator('.guided-lesson-graph-catcher')).toHaveCount(0);
    const beforeHide = await boardSnapshot(page);

    await h.hideButton(page).click();
    // Hide folds the lesson card to its title bar (it stays mounted); its controls are no longer shown.
    await expect(h.nextButton(page)).toBeHidden();
    await expect(degreePuck, 'Hide brings the frame control back').toBeInViewport();
    // The readouts card is folded by default; open it to see the readout.
    const readoutsFold = page.locator('#board-card-readouts .board-card-fold');
    if ((await readoutsFold.getAttribute('aria-expanded')) !== 'true') await readoutsFold.click();
    // The degree is the puck itself, so the card lists the derived values.
    await expect(page.locator('#board-card-readouts').getByText('Function f(x)', {exact: true}), 'a tool readout is visible after Hide').toBeVisible();
    await expect(page.locator('section.workspace-graph')).not.toHaveAttribute('data-lesson-locked', 'true');
    const reopen = h.reopenButton(page);
    await expect(reopen).toBeVisible();
    await expect(page.getByRole('spinbutton', {name: /^Degree( n)?$/})).toBeEnabled();

    await setDegree(page, 8);
    await expect.poll(() => readout(page, 'degree')).toBe('8');
    const editedBoard = await boardSnapshot(page);
    expect(editedBoard.id, 'same board after hiding instructions').toBe(beforeHide.id);
    // Designed behaviour (07 view director): Hide folds the lesson card, the free rectangle changes and the director
    // glides once to refit the declared marks to the freed space. The board view therefore need not equal the view
    // before Hide; the learner's stored intent is protected by the entry-view check after Exit below.
    expect(editedBoard.view.every(Number.isFinite), 'a valid view after hiding instructions').toBe(true);
    expect(beforeHide.view.every(Number.isFinite)).toBe(true);

    await reopen.focus();
    await page.keyboard.press('Enter');
    await h.settle(page);
    await expect(h.nextButton(page)).toBeVisible();
    expect(await h.progress(page), 'the observation frame is unchanged after reopening').toBe(observationProgress);
    await expect.poll(() => readout(page, 'degree')).toBe('8');
    const reopenedBoard = await boardSnapshot(page);
    // The view is excluded: reopening unfolds the lesson card, the free rectangle changes and the director glides once
    // to refit (07 view director, "card rectangle change").
    expect({...reopenedBoard, view: null}, 'board identity, size and objects survive reopening').toEqual({...editedBoard, view: null});

    await h.nextButton(page).click();
    await h.settle(page);
    const afterContinue = await h.progress(page);
    expect(afterContinue, 'Continue advances from the observation frame').not.toBe(observationProgress);
    expect(h.stepNumber(afterContinue)).toBe(h.stepNumber(observationProgress) + 1);

    // The director refits when a card's rectangle changes (07 view director), so the entry view comes back only with the
    // entry card layout: fold the readouts card the test unfolded above.
    if ((await readoutsFold.getAttribute('aria-expanded')) === 'true') await readoutsFold.click();
    await h.exitAndConfirm(page);
    await expect(h.lessonPanel(page)).toHaveCount(0);
    await expect.poll(() => readout(page, 'degree')).toBe('7');
    expect(await boundStatuses(page), 'Exit restores the entry error-bound state').toEqual(entryBound);
    const restoredBoard = await boardSnapshot(page);
    expect(restoredBoard.id, 'exit keeps the mounted board').toBe(entryBoard.id);
    // The director fits Taylor's marks again when the lesson ends; that fit is the one the Fit button gives (checked by hand:
    // it shifted the entry view, which came from an earlier fit, by 2.5 along x). The zoom is the entry zoom.
    const span = view => [view[2] - view[0], view[1] - view[3]];
    const [restoredWidth, restoredHeight] = span(restoredBoard.view);
    const [entryWidth, entryHeight] = span(entryBoard.view);
    expect(restoredWidth, 'exit keeps the entry zoom (width)').toBeCloseTo(entryWidth, 3);
    expect(restoredHeight, 'exit keeps the entry zoom (height)').toBeCloseTo(entryHeight, 3);
    expect(restoredBoard.size).toEqual(entryBoard.size);
    expect(restoredBoard.objects).toBe(entryBoard.objects);
    expect(new URL(page.url()).pathname).toBe(`${BASE}/analysis/taylor`);
});

// Phone presenter (inside `(max-width: 700px), (max-height: 500px)`): the lesson is the sheet's Razlaga tab and Nazaj/Naprej are a
// fixed row at the bottom of the window, so a frame change never scrolls the page or moves the board (spec acceptance 2).
test('on a phone Back and Next rest on the bottom of the window and a frame change leaves the page and the board where they are', async ({page}) => {
    await h.useLanguage(page, 'sl');
    await page.setViewportSize({width: 390, height: 844});
    await page.goto(`${BASE}/analysis/taylor?learn=1`);
    await expect(h.phoneNav(page)).toBeVisible();
    await h.settle(page);
    const next = h.nextButton(page);
    const back = h.backButton(page);
    const bottom = locator => locator.evaluate(button => Math.round(button.getBoundingClientRect().bottom));
    await expect(next, 'Next is in the first screen').toBeInViewport({ratio: 1});
    await expect(back, 'Back is in the first screen').toBeInViewport({ratio: 1});
    const restingBottom = await bottom(next);
    expect(restingBottom, 'the row rests on the bottom edge of the window').toBeGreaterThan(844 - 16);
    expect(restingBottom).toBeLessThanOrEqual(844);
    expect(await bottom(back), 'Back is in the same row as Next').toBe(restingBottom);
    const board = () => page.locator('#jgbox').evaluate(element => {
        const rect = element.getBoundingClientRect();
        return [rect.x, rect.y, rect.width, rect.height].map(Math.round);
    });
    const boardBefore = await board();
    expect(await page.evaluate(() => scrollY), 'the page does not scroll').toBe(0);
    // The sheet scrolls its own text; the row stays on the bottom edge while it does.
    await page.locator('[data-phone="sheet"] .phone-panels').evaluate(element => element.scrollBy(0, 60));
    expect(await bottom(next), 'the row stays there while the text scrolls').toBe(restingBottom);

    const progress = await h.progress(page);
    await next.click();
    await h.settle(page);
    expect(await h.progress(page)).not.toBe(progress);
    expect(await page.evaluate(() => scrollY), 'a frame change leaves the page at the top').toBe(0);
    expect(await board(), 'a frame change leaves the board rectangle unchanged').toEqual(boardBefore);
    expect(await bottom(next), 'the row is on the bottom edge again').toBe(restingBottom);
    await expect(page.locator('#jgbox')).toBeInViewport({ratio: 1});
    // A mouse-free walk back: Back works by the same row.
    await back.click();
    await h.settle(page);
    expect(await h.progress(page)).toBe(progress);

    // Beside the graph the row is back in the lesson card's toolbar, before the text.
    await page.setViewportSize({width: 1440, height: 900});
    await expect(h.lessonPanel(page).locator('.guided-lesson-toolbar .guided-lesson-navigation')).toHaveCount(1);
    await expect(h.phoneNav(page)).toHaveCount(0);
    expect(await h.lessonPanel(page).locator('.guided-lesson-navigation').evaluate(element => getComputedStyle(element).position)).toBe('static');
});

// The Presentation part of the former narrow-size check is removed: the phone has no Presentation button (owner decision O4b of
// docs/specs/phone-graph-workspace.md: Presentation is tied to classroom projection, which a phone does not do). Narrow size and 200% text
// are covered by `standalone-learning` (a guided example stays keyboard-accessible at narrow width and enlarged text).

test('touch learners can hide, reopen by touch, and explicitly exit', async ({browser}) => {
    const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    try {
        await h.useLanguage(page, 'en');
        await page.goto(`${BASE}/analysis/taylor?learn=1`);
        const sheet = page.locator('[data-phone="sheet"]');
        await expect(h.nextButton(page)).toBeVisible();
        await h.settle(page);
        const before = await boardSnapshot(page);
        await expect(sheet).not.toHaveAttribute('data-height', 'peek');
        // "More" → Hide lowers the sheet to its peek (the lesson stays mounted and Next stays in reach).
        await h.phoneMoreButton(page).tap();
        await page.locator('[data-phone="menu-hide"]').tap();
        await expect(sheet).toHaveAttribute('data-height', 'peek');
        const tab = sheet.getByRole('tab', {name: 'Explanation', exact: true});
        await expect(tab).toBeVisible();
        const tabBox = await tab.boundingBox();
        expect(tabBox.height, 'the Explanation tab is a touch target').toBeGreaterThanOrEqual(44);
        await tab.tap();
        await expect(sheet).not.toHaveAttribute('data-height', 'peek');
        await expect(page.locator('[data-phone="lesson-text"]')).toBeVisible();
        expect((await boardSnapshot(page)).id, 'the same board after hiding and reopening').toBe(before.id);
        await h.phoneMoreButton(page).tap();
        await page.locator('[data-phone="menu-exit"]').tap();
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.getByRole('button', {name: 'Exit and restore graph', exact: true}).tap();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(h.phoneNav(page)).toHaveCount(0);
        await expect(sheet.getByRole('tab', {name: 'Explanation', exact: true})).toHaveCount(0);
        expect((await boardSnapshot(page)).id, 'exit keeps the board').toBe(before.id);
    } finally {
        await context.close();
    }
});
