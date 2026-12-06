const {test, expect} = require('@playwright/test');
const h = require('./lesson-smoke-helpers.cjs');
const {changeHeaderLanguage} = require('./settings-smoke-helpers.cjs');
h.failOnRuntimeErrors();

const chapter = '/bezeg-2.0/learn/bezier-curves';
const examples = [
    ['bezier-curves.control-points.bezier', 'control-points', '/bezeg-2.0/bezier/curve?example=lesson.bezier-curves.control-points.bezier'],
    ['bezier-curves.parameter.decasteljau-parameter', 'parameter', '/bezeg-2.0/bezier/decasteljau?example=activity.bezier-curves.parameter.decasteljau'],
    ['bezier-curves.interpolation.quartic-interpolation', 'interpolation', '/bezeg-2.0/bezier/decasteljau?example=activity.bezier-curves.interpolation.decasteljau'],
    ['bezier-curves.interpolation.decasteljau', 'interpolation', '/bezeg-2.0/bezier/decasteljau?example=lesson.bezier-curves.interpolation.decasteljau'],
    ['bezier-curves.interpolation.alternative-recursion', 'interpolation', '/bezeg-2.0/bezier/decasteljau2?example=lesson.bezier-curves.interpolation.decasteljau-alternative'],
    ['bezier-curves.bernstein-form.bernstein', 'bernstein-form', '/bezeg-2.0/bernstein?example=lesson.bezier-curves.bernstein-form.bernstein'],
    ['bezier-curves.geometric-properties.convex-hull', 'geometric-properties', '/bezeg-2.0/bezier/curve?example=activity.bezier-curves.geometric-properties.bezier'],
    ['bezier-curves.affine-transformations.affine', 'affine-transformations', '/bezeg-2.0/bezier/affine?example=lesson.bezier-curves.affine-transformations.affine'],
    ['bezier-curves.next-ideas.elevation', 'next-ideas', '/bezeg-2.0/bezier/elevation?example=lesson.bezier-curves.next-ideas.elevation'],
    ['bezier-curves.next-ideas.subdivision', 'next-ideas', '/bezeg-2.0/bezier/subdivision-2?example=lesson.bezier-curves.next-ideas.subdivision'],
    ['bezier-curves.next-ideas.repeated-subdivision', 'next-ideas', '/bezeg-2.0/bezier/subdivision?example=lesson.bezier-curves.next-ideas.repeated-subdivision'],
    ['bezier-curves.next-ideas.extrapolation', 'next-ideas', '/bezeg-2.0/bezier/extrapolation?example=lesson.bezier-curves.next-ideas.extrapolation'],
];
const exampleLink = (page, section, id) => page.locator(`[id="example-bezier-curves-${section}-${id}"]`);
const panel = page => h.lessonPanel(page);
const decasteljauMidpoints = new Map([
    ['bezier-curves.parameter.decasteljau-parameter', [0, 1.75]],
    ['bezier-curves.interpolation.quartic-interpolation', [0, 1.75]],
    ['bezier-curves.interpolation.decasteljau', [0, 1]],
]);

test('each Bézier chapter example opens the shared guided-example surface with its authored graph', async ({page}) => {
    await h.useLanguage(page, 'en');
    await page.goto(chapter);
    await expect(page.locator('.chapter-guided-lessons a[href*="example=activity."]')).toHaveCount(3);
    await expect(page.locator('.chapter-guided-lessons a[href*="?example="]')).toHaveCount(12);
    for (const [id, section, destination] of examples) {
        await page.goto(`${chapter}#${section}`);
        const link = exampleLink(page, section, id);
        await expect(link).toBeVisible();
        await expect(link).toContainText('Guided example');
        await expect(link).toHaveAttribute('href', destination);
        await link.click();
        await expect(panel(page)).toBeVisible();
        await expect(panel(page).getByRole('link', {name: 'Return to chapter', exact: true})).toHaveAttribute('href', `${chapter}#${section}`);
        await expect(panel(page).locator('.guided-lesson-controls > div')).toHaveCount(2);
        await expect(panel(page).locator('.guided-lesson-utilities a')).toHaveCount(1);
        await expect(page.locator('.chapter-activity-context')).toHaveCount(0);
        await expect(page.locator('#jgbox')).toBeVisible();
        await expect.poll(async () => (await h.boardStats(page)).curves).toBeGreaterThan(0);
        await expect(page).toHaveURL(destination);

        if (destination.startsWith('/bezeg-2.0/bezier/decasteljau?')) {
            await expect(page.locator('.decasteljau-animation-heading output')).toHaveText('t = 0.50');
            const midpoint = decasteljauMidpoints.get(id);
            expect(midpoint, `${id} has an authored midpoint check`).toBeDefined();
            await expect.poll(() => h.visiblePoints(page)).toEqual(expect.arrayContaining([midpoint]));
        }
        if (id === 'bezier-curves.bernstein-form.bernstein') {
            await expect(page.locator('.puck-strip [data-puck-key="bernstein-degree"]').getByRole('spinbutton')).toHaveAttribute('aria-valuenow', '1');
            expect((await h.boardStats(page)).curves).toBe(2);
        }
        if (id === 'bezier-curves.control-points.bezier') {
            expect(await h.visiblePoints(page)).toEqual(expect.arrayContaining([[-3, -2], [-3, 2], [3, 2], [3, -2]]));
        }
        if (id === 'bezier-curves.geometric-properties.convex-hull') {
            expect(await h.visiblePoints(page)).toEqual(expect.arrayContaining([[-4, -3], [-3, 2], [2, 2], [3, -2]]));
        }
        if (id === 'bezier-curves.affine-transformations.affine') {
            expect(await h.visiblePoints(page)).toEqual(expect.arrayContaining([[1, 0], [2, 3], [4, 2], [5, -1]]));
        }
    }
});

test('a short chapter example returns midway with its reading position and invoking link restored through Back and Forward', async ({page}) => {
    await h.useLanguage(page, 'en');
    await page.goto(`${chapter}#parameter`);
    const link = exampleLink(page, 'parameter', 'bezier-curves.parameter.decasteljau-parameter');
    await link.scrollIntoViewIfNeeded();
    await link.evaluate(element => element.focus({preventScroll: true}));
    const focusId = await link.getAttribute('id');
    const before = await page.evaluate(() => {
        const section = document.getElementById('parameter');
        return section.getBoundingClientRect().top;
    });
    await page.keyboard.press('Enter');
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.guided-lesson-progress')).toContainText('part 1/2');
    await panel(page).locator('.guided-lesson-nav-next').click();
    await expect(panel(page).locator('.guided-lesson-progress')).toContainText('part 2/2');
    const returnLink = panel(page).getByRole('link', {name: 'Return to chapter', exact: true});
    await returnLink.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(`${chapter}#parameter`);
    await expect(page.locator(`[id="${focusId}"]`)).toBeFocused();
    await expect.poll(() => page.evaluate(before => {
        const section = document.getElementById('parameter');
        return Math.abs(section.getBoundingClientRect().top - before);
    }, before)).toBeLessThan(32);
    await page.goBack();
    await expect(panel(page)).toBeVisible();
    await page.goForward();
    await expect(page.locator(`[id="${focusId}"]`)).toBeFocused();
});

test('a multi-frame authored example advances and returns to its owning chapter section', async ({page}) => {
    await h.useLanguage(page, 'en');
    await page.goto('/bezeg-2.0/learn/foundations#reading-bernstein');
    const link = page.locator('#reading-bernstein .chapter-guided-lessons a[href*="example=lesson.foundations.reading-bernstein.bernstein"]');
    await expect(link).toBeVisible();
    const focusId = await link.getAttribute('id');
    await link.click();
    await expect(panel(page)).toBeVisible();
    const progress = panel(page).locator('.guided-lesson-progress');
    await expect(progress).toContainText('Step 1/5');
    await expect(progress).toContainText('part 1/5');
    for (let frame = 2; frame <= 5; frame += 1) {
        await panel(page).locator('.guided-lesson-nav-next').click();
        await expect(progress).toContainText(`Step 1/5 · part ${frame}/5`);
    }
    await panel(page).locator('.guided-lesson-nav-next').click();
    await expect(progress).toContainText('Step 2/5');
    await expect(progress).toContainText('part 1/2');
    await expect(panel(page).getByRole('link', {name: 'Return to chapter', exact: true})).toHaveAttribute('href', '/bezeg-2.0/learn/foundations#reading-bernstein');
    await panel(page).getByRole('link', {name: 'Return to chapter', exact: true}).click();
    await expect(page).toHaveURL('/bezeg-2.0/learn/foundations#reading-bernstein');
    await expect(page.locator(`[id="${focusId}"]`)).toBeFocused();
    await expect(page.locator('#jgbox')).toHaveCount(0);
});

// Inside the phone boundary the lesson is the sheet's Razlaga tab with the fixed Nazaj/Naprej row under it (docs/specs/phone-graph-workspace.md).
test('a guided example stays keyboard-accessible at narrow width and enlarged text', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await h.useLanguage(page, 'en');
    await page.goto(`${chapter}#parameter`);
    await exampleLink(page, 'parameter', 'bezier-curves.parameter.decasteljau-parameter').click();
    const text = page.locator('[data-phone="lesson-text"]');
    await expect(text).toBeVisible();
    // The phone layout reads the text scale on resize, as when a device's text size changes.
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; window.dispatchEvent(new Event('resize')); });
    const sheet = page.locator('[data-phone="sheet"]');
    const next = page.locator('[data-phone="nav"] [data-phone="next"]');
    const more = page.locator('[data-phone="more-button"]');
    for (const action of [next, more]) {
        await expect(action).toBeInViewport({ratio: 1});
        const box = await action.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
    await h.noHorizontalOverflow(page);

    // Tab from the Razlaga tab reaches the lesson text and the frame's own controls, then Naprej, in that order.
    const area = () => page.evaluate(() => {
        const active = document.activeElement;
        if (active?.closest('[data-phone="lesson-text"]')) return 'text';
        if (active?.closest('[data-phone="lesson-uses"]')) return 'controls';
        if (active?.closest('[data-phone="nav"]')) return active.getAttribute('data-phone') === 'next' ? 'next' : 'back';
        return 'other';
    });
    await sheet.getByRole('tab', {name: 'Explanation', exact: true}).focus();
    const visited = [];
    for (let presses = 0; presses < 80 && visited.at(-1) !== 'next'; presses += 1) {
        await page.keyboard.press('Tab');
        const now = await area();
        if (now !== visited.at(-1)) visited.push(now);
    }
    expect(visited.at(-1), 'Tab reaches Naprej').toBe('next');
    const rank = {text: 0, controls: 1, back: 2, next: 3};
    const order = visited.filter(name => name !== 'other').map(name => rank[name]);
    expect(order, 'text, the frame controls, Nazaj, Naprej in document order').toEqual([...order].sort((a, b) => a - b));
    expect(await page.evaluate(() => document.activeElement?.getBoundingClientRect().bottom), 'the focused Naprej is in the window').toBeLessThanOrEqual(844);

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-phone="counter"]')).toContainText('part 2/2');
    await page.keyboard.press('Shift+Tab');
    expect(await area(), 'Nazaj follows after the first frame').toBe('back');

    // The "more" menu: Hide lowers the sheet to its peek; the Explanation tab brings it back, both by keyboard.
    await more.focus();
    await page.keyboard.press('Enter');
    const hide = page.locator('[data-phone="menu-hide"]');
    await expect(hide).toBeVisible();
    await hide.focus();
    await page.keyboard.press('Enter');
    await expect(sheet).toHaveAttribute('data-height', 'peek');
    await expect(next, 'Naprej stays reachable while the sheet is at its peek').toBeInViewport({ratio: 1});
    await sheet.getByRole('tab', {name: 'Explanation', exact: true}).focus();
    await page.keyboard.press('Enter');
    await expect(sheet).not.toHaveAttribute('data-height', 'peek');
    await expect(text).toBeVisible();
});

test('a Splines chapter prompt does not widen the page with enlarged text', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await h.useLanguage(page, 'en');
    await page.goto('/bezeg-2.0/learn/splines#worked-join');
    await expect(page.locator('#worked-join .chapter-exploration-prompt')).toBeVisible();
    await page.evaluate(async () => {
        document.documentElement.style.fontSize = '200%';
        await document.fonts.ready;
        await window.MathJax?.startup?.promise;
        await window.MathJax?.typesetPromise?.([document.querySelector('.chapter-article')]);
    });
    const dimensions = await page.evaluate(() => ({width: innerWidth, scrollWidth: document.documentElement.scrollWidth}));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.width + 1);
});

async function editFirstPoint(page, x) {
    const editor = page.locator('.curve-point-controls').first();
    if ((await editor.count()) === 0) await page.locator('.workspace-curve-picker button').first().click();
    const field = editor.getByRole('spinbutton', {name: 'p₀, x'});
    // With one curve and none selected, the editor sits in a closed "Keyboard point entry" disclosure.
    if (!(await field.isVisible())) await page.locator('summary', {hasText: /^(Keyboard point entry|Vnos točk s tipkovnico)$/}).first().click();
    await field.fill(String(x));
    await field.press('Enter');
    await expect.poll(() => h.visiblePoints(page)).toEqual(expect.arrayContaining([[x, -3], [-3, 2], [2, 2], [3, -2]]));
}

test('completion keeps the example graph editable and Continue in chapter returns to the owner', async ({page}) => {
    await h.useLanguage(page, 'en');
    await page.goto(`${chapter}#control-points`);
    await exampleLink(page, 'control-points', 'bezier-curves.control-points.bezier').click();
    await expect(panel(page)).toBeVisible();
    const progress = panel(page).locator('.guided-lesson-progress');
    const authoredFrames = [3, 2, 2, 3, 3, 2];
    for (let step = 1; step <= authoredFrames.length; step += 1) {
        for (let frame = 1; frame <= authoredFrames[step - 1]; frame += 1) {
            await expect(progress).toContainText(`Step ${step}/6`);
            await expect(progress).toContainText(`part ${frame}/${authoredFrames[step - 1]}`);
            if (step < authoredFrames.length || frame < authoredFrames[step - 1]) {
                await panel(page).locator('.guided-lesson-nav-next').click();
            }
        }
    }
    await panel(page).locator('.guided-lesson-nav-next').click();
    await expect(page.locator('section.guided-lesson.guided-lesson-complete')).toBeVisible();
    await expect(panel(page).getByRole('button', {name: 'Continue in chapter', exact: true})).toBeVisible();
    expect(await h.visiblePoints(page)).toEqual(expect.arrayContaining([[-4, -3], [-3, 2], [2, 2], [3, -2]]));
    await editFirstPoint(page, -5);
    await panel(page).getByRole('button', {name: 'Continue in chapter', exact: true}).click();
    await expect(page).toHaveURL(`${chapter}#control-points`);
    await expect(page.locator('#jgbox')).toHaveCount(0);
});

test('legacy chapter activity and direct lesson links resolve to chapter-owned guided examples; free exploration stays open', async ({page}) => {
    await h.useLanguage(page, 'en');
    await page.goto('/bezeg-2.0/bezier/decasteljau?chapter=bezier-curves&activity=curve-parameter');
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).getByRole('link', {name: 'Return to chapter', exact: true})).toHaveAttribute('href', `${chapter}#parameter`);
    await page.goto('/bezeg-2.0/bezier/decasteljau?learn=1');
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.guided-lesson-chapter-return')).toHaveAttribute('href', `${chapter}#interpolation`);
    await expect(page).toHaveURL(/learn=1&learnChapter=bezier-curves&learnSection=interpolation/);

    await page.goto('/bezeg-2.0/bezier/decasteljau');
    await expect(panel(page)).toHaveCount(0);
    await expect(page.locator('#jgbox')).toBeVisible();
    await expect.poll(async () => (await h.boardStats(page)).curves).toBeGreaterThan(0);

    await page.goto('/bezeg-2.0/spline/c1spline?explore=splines.worked-join.spline-c1');
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).getByRole('link', {name: 'Return to chapter', exact: true})).toHaveAttribute('href', '/bezeg-2.0/learn/splines#worked-join');
    expect(await h.visiblePoints(page)).toEqual(expect.arrayContaining([[0, 0], [0.5, 0], [1.5, 2], [2, 4]]));
});

test('reading at 390px and enlarged text retains local formula overflow and direct section access', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto(chapter);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    for (const language of ['sl', 'en']) {
        await changeHeaderLanguage(page, language);
        await page.evaluate(async () => {
            await window.MathJax?.startup?.promise;
            await window.MathJax?.typesetPromise?.([document.querySelector('.chapter-article')]);
            window.scrollTo(0, 0);
        });
        await h.noHorizontalOverflow(page, `${language} chapter top at 390px and 200% text`);
    }
    await page.locator('.chapter-contents-mobile summary').click();
    await page.locator('.chapter-contents-mobile').getByRole('link', {name: /A parameter selects/}).click();
    await expect(page).toHaveURL(/#parameter$/);
    expect(await page.locator('#jgbox').count()).toBe(0);
});
