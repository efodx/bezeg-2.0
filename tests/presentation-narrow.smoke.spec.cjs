// Presentation survives a window that narrows into the phone boundary (docs/specs/phone-graph-workspace.md, O4b; task 09 slice 3g):
// the desktop presenter, with its exit button and its one-column lesson, stays until Presentation ends, and then the phone presenter takes over.
const {test, expect} = require('@playwright/test');
const h = require('./lesson-smoke-helpers.cjs');

h.failOnRuntimeErrors();

test('a window that narrows to 390x844 during Presentation keeps a usable graph, lesson and exit', async ({page}) => {
    await h.useLanguage(page, 'en');
    await page.setViewportSize({width: 1280, height: 800});
    await page.goto('/bezeg-2.0/bezier/decasteljau?learn=1', {waitUntil: 'domcontentloaded'});
    const workspace = page.locator('.demonstration-workspace');
    await expect(page.locator('.guided-lesson').first()).toBeVisible();
    await page.getByRole('button', {name: 'Presentation mode'}).click();
    await expect(workspace).toHaveClass(/is-presenting/);

    await page.setViewportSize({width: 390, height: 844});
    await expect(workspace, 'Presentation keeps the desktop presenter inside the boundary').toHaveClass(/is-presenting/);
    await expect(workspace).not.toHaveClass(/is-phone-presenter/);
    await expect(page.locator('[data-phone="sheet"]')).toHaveCount(0);
    await expect(page.locator('#jgbox')).toBeVisible();
    const exit = page.getByRole('button', {name: 'Exit presentation'});
    await expect(exit).toBeVisible();

    // The lesson reads in the page under the graph and Next advances it.
    const lesson = page.locator('.guided-lesson').first();
    await expect(lesson).toBeVisible();
    const progress = lesson.locator('[role="status"]').first();
    const before = await progress.textContent();
    const next = lesson.locator('.guided-lesson-nav-next').first();
    await next.scrollIntoViewIfNeeded();
    // Fractional CSS pixels can leave a subpixel sliver outside the viewport after scrolling.
    await expect(next, 'Next is essentially fully visible').toBeInViewport({ratio: 0.99});
    await next.click();
    await expect(progress).not.toHaveText(before ?? '');
    const box = await page.locator('#jgbox').boundingBox();
    expect(box && box.width, 'the board fits the window width').toBeLessThanOrEqual(390);

    // Leaving Presentation lets the phone presenter take over.
    await exit.scrollIntoViewIfNeeded();
    await exit.click();
    await expect(workspace).toHaveClass(/is-phone-presenter/);
    await expect(page.locator('[data-phone="sheet"]')).toBeVisible();
});
