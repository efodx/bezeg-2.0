const {test, expect} = require('@playwright/test');
const {useLearningLevel} = require('./settings-smoke-helpers.cjs');
const demonstrations = require('./smoke-catalog.cjs');
const h = require('./lesson-smoke-helpers.cjs');
const catalogEntries = demonstrations.families.flatMap(family => family.demonstrations);
/** Demonstrations whose default scene draws only board text (no curve, line, segment or point). */
const TEXT_SCENE_IDS = ['counting-tree'];
/** Surface routes without a preview recipe whose default scene publishes no editable points (solids orbits a mesh only); the camera stands in for the projection. */
const NO_POINT_SURFACE_IDS = ['solids'];

async function openEnglish(page, pathname) {
    await useLearningLevel(page);
    await page.addInitScript(() => localStorage.setItem('bezeg-2.0:bezeg-language', 'en'));
    await page.goto(pathname, {waitUntil: 'domcontentloaded'});
}

async function expectRenderedWorkspace(page, demonstration) {
    await expect(page.locator('.workspace-heading h1')).toHaveText(demonstration.heading);

    const graph = page.getByRole('region', {name: 'Interactive graph'});
    await expect(graph).toBeVisible();
    const board = graph.locator('#jgbox');
    await expect(board).toBeVisible();
    if (demonstration.view === 'surface') {
        // A surface workspace hosts the JSXGraph SVG surface view (drawn polygons/polylines), not a curve board; the host publishes `data-surface-framing` once rendered.
        // A route may declare that its default scene publishes no editable points (patch-subdivision shows its piece nets): the count is then exact and the camera stands in for the projection.
        const declared = NO_POINT_SURFACE_IDS.includes(demonstration.id) ? 0 : require('../scripts/demonstration-preview-recipes.cjs').recipes[demonstration.id]?.framing.controlPointCount;
        const {inspectSurfaceViewInPage} = require('../scripts/surface-view-evidence.cjs');
        await expect.poll(async () => ({drawn: (await board.evaluate(inspectSurfaceViewInPage)).ok, ...await board.evaluate((container, declaredPoints) => {
            let framing = null;
            try {framing = JSON.parse(container.getAttribute('data-surface-framing') || 'null');} catch {/* not rendered yet */}
            return {
                framed: !!framing && framing.width > 0 && framing.height > 0 && Array.isArray(framing.points) && (declaredPoints === undefined ? framing.points.length > 0 : framing.points.length === declaredPoints),
                projected: !!framing && (declaredPoints === 0 ? Number.isFinite(framing.camera?.distance) : framing.points.some(point => Number.isFinite(point.x) && Number.isFinite(point.y) && point.inFrustum)),
            };
        }, declared)}), {timeout: 20_000}).toEqual({drawn: true, framed: true, projected: true});
    } else {
        // A route whose default scene is board text only (counting-tree opens on its table, axes off) counts its non-empty texts instead.
        const textScene = TEXT_SCENE_IDS.includes(demonstration.id);
        await expect.poll(async () => board.evaluate((container, textScene) => {
            const boards = Object.values(window.JXG?.boards || {});
            const jxgBoard = boards.find(candidate => candidate.container === container.id || candidate.containerObj === container);
            if (!jxgBoard) return 0;
            return Object.values(jxgBoard.objects || {}).filter(object => {
                if (textScene) {
                    if (object.elType !== 'text' || object.visProp?.visible === false || !object.rendNode?.isConnected || !object.rendNode.textContent.trim()) return false;
                    const textStyle = getComputedStyle(object.rendNode);
                    return textStyle.display !== 'none' && textStyle.visibility !== 'hidden';
                }
                if (!['curve', 'line', 'segment', 'point'].includes(object.elType) || object.visProp?.visible === false || object.visProp?.visible === 'false') return false;
                const node = object.rendNode;
                if (!node?.isConnected || !(node.getAttribute?.('d') || node.getAttribute?.('x1') || node.getAttribute?.('cx'))) return false; // curves are paths; lines and segments (polygon borders) are SVG lines; points are ellipses (a point-set scene at step 0 draws only points)
                const style = getComputedStyle(node);
                return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity || 1) > 0;
            }).length;
        }, textScene), {timeout: 20_000}).toBeGreaterThan(0);
    }

    const inspector = page.getByRole('complementary', {name: 'Demonstration tools'});
    await expect(inspector).toBeVisible();
}

test('the catalogue shows every demonstration in teaching order with useful cards and supported destinations', async ({page}) => {
    // Every card is checked and every poster is awaited in turn, so the time grows with the catalogue (55 s on CI, 2026-11-08).
    test.setTimeout(150_000);
    await openEnglish(page, '/bezeg-2.0/demonstrations');

    await expect(page.getByRole('heading', {level: 1, name: 'Demonstrations'})).toBeVisible();
    await expect(page.getByRole('heading', {level: 1})).toHaveCount(1);
    await expect(page.getByText('Explore by topic. Start with what interests you.')).toBeVisible();
    await expect(page.getByText(`${demonstrations.families.length} topics · ${demonstrations.length} demonstrations`)).toBeVisible();
    await expect(page.getByRole('region', {name: 'A selection of demonstrations'})).toHaveCount(0);

    const catalog = page.getByRole('region', {name: 'All demonstrations'});
    await expect(catalog).toBeVisible();
    const cards = catalog.locator('.demonstrations-catalog-card');
    await expect(cards).toHaveCount(demonstrations.length);
    expect(await cards.locator('.demonstrations-catalog-title').allTextContents()).toEqual(catalogEntries.map(demonstration => demonstration.title));

    // Demonstrations in POSTER_PENDING (src/demonstrationPosterPending.ts) keep an empty preview frame until their capture lands.
    const posterCount = demonstrations.filter(demonstration => demonstration.hasPoster).length;
    await expect(cards.locator('.demonstration-preview-media')).toHaveCount(demonstrations.length);
    const previews = cards.locator('.demonstrations-catalog-preview');
    await expect(previews).toHaveCount(posterCount);
    const imagePreviews = cards.locator('img.demonstrations-catalog-preview');
    await expect(imagePreviews).toHaveCount(posterCount);
    await expect(cards.locator('svg.demonstrations-catalog-svg-preview')).toHaveCount(0);
    await expect(cards.locator('.demonstrations-catalog-lesson')).toHaveCount(demonstrations.filter(demonstration => demonstration.hasLesson).length);
    await expect(page.getByText(/Variant [ABC]/)).toHaveCount(0);
    // The generator keeps a distinct named file and map entry for every route.
    // Vite may deduplicate byte-identical PNGs into one browser URL, so URL
    // uniqueness is not a valid catalog invariant here.

    // One in-page pass over every card (a Playwright round trip per assertion per card made this the slowest catalogue test).
    // Each failure names the demonstration id and the check that failed.
    const expectations = catalogEntries.map((demonstration, index) => ({
        id: demonstration.id, index, title: demonstration.title, path: demonstration.path, hasPoster: demonstration.hasPoster, hasLesson: demonstration.hasLesson,
        familyTitle: demonstrations.families.find(family => family.id === demonstration.family).title,
    }));
    const failures = await cards.first().evaluate(async (first, entries) => {
        const list = [...first.parentElement.querySelectorAll(':scope > .demonstrations-catalog-card')];
        const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
        const text = element => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
        const bad = [];
        const check = (entry, ok, what) => {if (!ok) bad.push(`${entry.id}: ${what}`);};
        if (list.length !== entries.length) return [`catalogue: expected ${entries.length} cards in one container, found ${list.length}`];
        for (const entry of entries) {
            const card = list[entry.index];
            const preview = card.querySelector('.demonstrations-catalog-preview');
            const previewCount = card.querySelectorAll('.demonstrations-catalog-preview').length;
            if (!entry.hasPoster) check(entry, previewCount === 0, `expected no poster, found ${previewCount}`);
            else {
                check(entry, previewCount === 1, `expected 1 poster, found ${previewCount}`);
                check(entry, preview?.getAttribute('width') === '360', `poster width ${preview?.getAttribute('width')}`);
                check(entry, preview?.getAttribute('height') === '220', `poster height ${preview?.getAttribute('height')}`);
                check(entry, preview?.getAttribute('alt') === '', 'poster alt is not empty');
                check(entry, preview?.getAttribute('loading') === (entry.index < 3 ? 'eager' : 'lazy'), `poster loading ${preview?.getAttribute('loading')}`);
            }
            check(entry, text(card.querySelector('.demonstrations-catalog-title')) === entry.title, `title is "${text(card.querySelector('.demonstrations-catalog-title'))}"`);
            check(entry, text(card.querySelector('.demonstrations-catalog-family')).includes(entry.familyTitle), `family label lacks "${entry.familyTitle}"`);
            check(entry, text(card.querySelector('.demonstrations-catalog-copy p')) !== '', 'description is empty');
            const graph = card.querySelector('.demonstrations-catalog-graph');
            check(entry, graph?.getAttribute('aria-label') === `Open demonstration: ${entry.title}`, `graph aria-label "${graph?.getAttribute('aria-label')}"`);
            if (graph instanceof HTMLAnchorElement) check(entry, new URL(graph.getAttribute('href'), location.href).pathname === entry.path, `graph href ${graph.getAttribute('href')}`);
            const lessons = card.querySelectorAll('.demonstrations-catalog-lesson');
            if (entry.hasLesson) {
                const lesson = lessons[0];
                check(entry, lessons.length === 1, `expected 1 guided example link, found ${lessons.length}`);
                check(entry, lesson?.getAttribute('aria-label') === `Guided example: ${entry.title}`, `lesson aria-label "${lesson?.getAttribute('aria-label')}"`);
                if (lesson instanceof HTMLAnchorElement) check(entry, lesson.getAttribute('href') === entry.path + '?learn=1', `lesson href ${lesson.getAttribute('href')}`);
            } else check(entry, lessons.length === 0, `unexpected guided example link (${lessons.length})`);
            if (!entry.hasPoster || !preview) continue;
            preview.scrollIntoView({block: 'center'});
            for (const deadline = Date.now() + 15_000; !(preview.complete && preview.naturalWidth > 0) && Date.now() < deadline;) await sleep(25);
            check(entry, preview.complete && preview.naturalWidth > 0, 'poster image did not load');
        }
        return bad;
    }, expectations);
    expect(failures, 'catalogue card checks that failed').toEqual([]);
});

test('generated preview mapping and provenance cover the active catalog without a fixed route total', async () => {
    const expectedIds = demonstrations.filter(demonstration => demonstration.hasPoster).map(demonstration => demonstration.id).sort();
    const generated = demonstrations.validateGeneratedPreviews();
    expect(Object.keys(generated.map).sort()).toEqual(expectedIds);
    expect(generated.manifest.captures.map(capture => capture.id).sort()).toEqual(expectedIds);
    expect(generated.manifest.capture.coordinateContextPolicy).toContain('per capture');
    expect(generated.manifest.captures.every(capture => capture.framing.outOfFrameElements.length === 0)).toBe(true);
});

test('catalog filters combine topic and forgiving search, then clear recoverable empty results', async ({page}) => {
    await openEnglish(page, '/bezeg-2.0/demonstrations?topic=%2Fbezeg-2.0%2Fbezier&keep=yes#collection');
    const catalog = page.getByRole('region', {name: 'All demonstrations'});
    const topicNav = catalog.getByRole('navigation', {name: 'Topic'});
    await expect(topicNav.getByRole('button', {name: /^Bézier curves \d+$/})).toHaveAttribute('aria-pressed', 'true');
    const cards = catalog.locator('.demonstrations-catalog-card');
    const family = demonstrations.families.find(item => item.id === '/bezeg-2.0/bezier');
    await expect(cards).toHaveCount(family.demonstrations.length);
    const search = catalog.getByRole('searchbox');
    await search.fill('  BEZIER   curve  ');
    await expect(cards.locator('.demonstrations-catalog-title').first()).toContainText(/Bézier/i);
    await expect(page).toHaveURL(/topic=%2Fbezeg-2\.0%2Fbezier/);
    await expect(page).toHaveURL(/keep=yes/);
    await expect(page).toHaveURL(/#collection$/);

    await search.fill('no matching demonstration');
    await expect(catalog.getByRole('heading', {name: 'No matches'})).toBeVisible();
    await catalog.locator('.demonstration-search-row').getByRole('button', {name: 'Clear search'}).click();
    await expect(cards).toHaveCount(family.demonstrations.length);
    await topicNav.getByRole('button', {name: 'All topics'}).click();
    await expect(cards).toHaveCount(demonstrations.length);
});

test('catalog controls remain readable, focused, touch-sized, and overflow-free across languages and widths', async ({page}) => {
    await openEnglish(page, '/bezeg-2.0/demonstrations');
    const catalog = page.getByRole('region', {name: 'All demonstrations'});
    const cards = catalog.locator('.demonstrations-catalog-card');
    const lessonIndex = demonstrations.findIndex(demonstration => demonstration.hasLesson);
    const focusCard = cards.nth(lessonIndex);
    const graph = focusCard.locator('.demonstrations-catalog-graph');
    const lesson = focusCard.locator('.demonstrations-catalog-lesson');
    for (const width of [390, 724, 1440]) {
        await page.setViewportSize({width, height: 900});
        await expect(graph).toBeVisible();
        if (width === 390) await expect(catalog.getByRole('combobox', {name: 'Topic'})).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `horizontal overflow at ${width}px`).toBe(true);
        for (const action of [graph, lesson]) {
            const box = await action.boundingBox();
            expect(box?.width).toBeGreaterThanOrEqual(44);
            expect(box?.height).toBeGreaterThanOrEqual(44);
        }
        await graph.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await expect(graph).toBeFocused();
        const visibleFocus = await graph.evaluate(element => element.matches(':focus-visible') && getComputedStyle(element).outlineStyle !== 'none');
        expect(visibleFocus).toBe(true);
        const copyFits = await focusCard.locator('.demonstrations-catalog-copy').evaluate(element =>
            [...element.querySelectorAll('*')].every(child => child.scrollWidth <= child.clientWidth + 1));
        expect(copyFits, `card copy is clipped at ${width}px`).toBe(true);
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = '125%'; });
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.setViewportSize({width: 390, height: 540});
    await expect(graph).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.evaluate(() => localStorage.removeItem('bezeg-2.0:bezeg-language'));
    const slPage = await page.context().newPage();
    try {
        await slPage.goto('/bezeg-2.0/demonstrations', {waitUntil: 'domcontentloaded'});
        const slCatalog = slPage.getByRole('region', {name: 'Vse demonstracije'});
        const slCards = slCatalog.locator('.demonstrations-catalog-card');
        await expect(slCards).toHaveCount(demonstrations.length);
        await expect(slCards.first().locator('.demonstrations-catalog-graph')).toHaveAttribute('aria-label', /^Odpri demonstracijo:/);
        await slPage.setViewportSize({width: 390, height: 650});
        expect(await slPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    } finally {
        await slPage.close();
    }
});

test('unknown topic values fall back safely and topic navigation participates in browser history', async ({page}) => {
    await openEnglish(page, '/bezeg-2.0/demonstrations?topic=unknown-family');
    const catalog = page.getByRole('region', {name: 'All demonstrations'});
    const cards = catalog.locator('.demonstrations-catalog-card');
    await expect(cards).toHaveCount(demonstrations.length);
    const topicNav = catalog.getByRole('navigation', {name: 'Topic'});
    await expect(topicNav.getByRole('button', {name: 'All topics'})).toHaveAttribute('aria-pressed', 'true');

    await topicNav.getByRole('button', {name: /PH curves/}).click();
    const phCount = demonstrations.families.find(family => family.id === '/bezeg-2.0/ph').demonstrations.length;
    await expect(cards).toHaveCount(phCount);
    await expect(page).toHaveURL(/topic=%2Fbezeg-2\.0%2Fph/);
    await page.goBack();
    await expect(cards).toHaveCount(demonstrations.length);
    await expect(topicNav.getByRole('button', {name: 'All topics'})).toHaveAttribute('aria-pressed', 'true');
    await page.goForward();
    await expect(cards).toHaveCount(phCount);
});

test('opening a filtered catalogue card and going back restores its query, topic, scroll position, and focus', async ({page}) => {
    await openEnglish(page, '/bezeg-2.0/demonstrations?topic=%2Fbezeg-2.0%2Fbezier&q=bezier');
    const catalog = page.getByRole('region', {name: 'All demonstrations'});
    const cards = catalog.locator('.demonstrations-catalog-card');
    await expect(cards).toHaveCount(demonstrations.families.find(family => family.id === '/bezeg-2.0/bezier').demonstrations.length);
    const targetCard = cards.last();
    const graphLink = targetCard.locator('.demonstrations-catalog-graph');
    await graphLink.scrollIntoViewIfNeeded();
    await graphLink.focus();
    const savedScrollY = await page.evaluate(() => window.scrollY);
    await graphLink.click();
    await expect(page.locator('.workspace-heading h1')).toBeVisible();
    await page.goBack();
    await expect(catalog).toBeVisible();
    await expect(catalog.getByRole('searchbox')).toHaveValue('bezier');
    await expect(catalog.getByRole('navigation', {name: 'Topic'}).getByRole('button', {name: /^Bézier curves \d+$/})).toHaveAttribute('aria-pressed', 'true');
    await expect(graphLink).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(Math.max(0, savedScrollY - 40));
});

test('workspace collection breadcrumb returns to the saved filtered card position', async ({page}) => {
    await openEnglish(page, '/bezeg-2.0/demonstrations?topic=%2Fbezeg-2.0%2Fbezier&q=bezier');
    const catalog = page.getByRole('region', {name: 'All demonstrations'});
    const target = catalog.locator('.demonstrations-catalog-card').last();
    const graph = target.locator('.demonstrations-catalog-graph');
    await graph.scrollIntoViewIfNeeded();
    await graph.focus();
    const savedScrollY = await page.evaluate(() => window.scrollY);
    await graph.click();
    const breadcrumb = page.getByRole('navigation', {name: 'Demonstration breadcrumb'});
    await expect(breadcrumb.getByRole('link', {name: 'Demonstrations'})).toBeVisible();
    await breadcrumb.getByRole('link', {name: 'Demonstrations'}).click();
    await expect(catalog).toBeVisible();
    await expect(catalog.getByRole('searchbox')).toHaveValue('bezier');
    await expect(graph).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(Math.max(0, savedScrollY - 40));
});

test('production deep links retain filters and lesson query/hash through refresh and Exit', async ({page}) => {
    await openEnglish(page, '/bezeg-2.0/demonstrations?topic=%2Fbezeg-2.0%2Fph&q=degree&school=west#cards');
    await page.reload({waitUntil: 'domcontentloaded'});
    await expect(page.getByRole('searchbox')).toHaveValue('degree');
    await expect(page.locator('.demonstrations-catalog-card')).toHaveCount(
        demonstrations.families.find(family => family.id === '/bezeg-2.0/ph').demonstrations.length,
    );
    await expect(page).toHaveURL(/school=west#cards$/);
    await page.goto('/bezeg-2.0/bezier/curve?learn=1&school=west#figure', {waitUntil: 'domcontentloaded'});
    await page.reload({waitUntil: 'domcontentloaded'});
    const lesson = page.locator('section.guided-lesson');
    await expect(lesson).toBeVisible();
    await h.exitAndConfirm(page);
    await expect(page).toHaveURL(/\/bezier\/curve\?school=west&learnChapter=bezier-curves&learnSection=control-points#figure$/);
    await expect(page.locator('#jgbox')).toBeVisible();
    await page.goto('/bezeg-2.0/not-a-demonstration', {waitUntil: 'domcontentloaded'});
    await expect(page.getByRole('link', {name: 'Bezeg · home'})).toBeVisible();
    await expect(page.locator('#jgbox')).toHaveCount(0);
});

for (const demonstration of demonstrations) {
    test(`${demonstration.id} renders its heading, graph, and inspector`, async ({page}) => {
        await openEnglish(page, demonstration.path);
        await expectRenderedWorkspace(page, demonstration);
    });
}
