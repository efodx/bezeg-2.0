const {test, expect} = require('@playwright/test');
const h = require('./lesson-smoke-helpers.cjs');
const {changeHeaderLanguage, useLearningLevel} = require('./settings-smoke-helpers.cjs');
h.failOnRuntimeErrors();

const chapters = ['foundations', 'bezier-curves', 'rational-curves', 'splines', 'b-splines', 'interpolation', 'ph-curves', 'parametrization', 'curve-geometry', 'kinematics', 'mechanical-curves', 'bezier-patches', 'advanced-bezier', 'linear-maps', 'complex-maps', 'isometries', 'convexity-hulls', 'triangulations-voronoi', 'sweep-algorithms', 'triangle-geometry', 'analytic-lines', 'circle-geometry', 'projective-conics', 'functions-and-calculus', 'school-function-graphs', 'trigonometry', 'analysis', 'solids', 'recursion', 'phase-portraits', 'numerical-methods', 'level-sets', 'fourier-series', 'waves', 'combinatorics', 'probability', 'randomness'];

const patchSections = [
    ['curve-to-patch', 'Od krivulje do krpe', 'From curve to patch'],
    ['bilinear-patch', 'Bilinearna Bézierjeva krpa', 'The bilinear patch'],
    ['control-net', 'Kontrolna mreža in tenzorska definicija', 'Control net and tensor definition'],
    ['boundary-iso-curves', 'Robne krivulje in izoparametrične krivulje', 'Boundary curves and iso-curves'],
    ['tensor-decasteljau', 'De Casteljau na krpi', 'De Casteljau on a patch'],
    ['properties', 'Lastnosti in nelastnosti', 'Properties and non-properties'],
    ['tensor-derivatives', 'Tangentna ravnina, normala in mešani odvod', 'Tangent plane, normal and twist'],
    ['tensor-subdivision', 'Višanje stopnje in subdivizija', 'Degree elevation and subdivision'],
    ['tensor-joins', 'Spajanje krp', 'Joining patches'],
    ['triangular-patches', 'Trikotne Bézierjeve krpe', 'Triangular patches'],
    ['square-vs-triangular', 'Kvadratna ali trikotna krpa', 'Square versus triangular patch'],
];

test('Learn opens chapters whose Guided examples return to their owning section', async ({page}) => {
    await useLearningLevel(page);
    await h.useLanguage(page, 'sl');
    await page.goto('/bezeg-2.0/learn?topics=all');
    await expect(page.locator('.learning-family')).toHaveCount(chapters.length);
    expect(await page.locator('.learning-family').evaluateAll(families => families.map(family => family.id))).toEqual(chapters);
    await expect(page.locator('.learning-lessons')).toHaveCount(0);
    await expect(page.locator('.app-header-actions a')).toHaveCount(2);
    await page.locator('#bezier-patches .learning-read').click();
    await expect(page).toHaveURL('/bezeg-2.0/learn/bezier-patches');
    await page.getByRole('link', {name: /Vsa učna vsebina/}).click();
    await expect(page).toHaveURL('/bezeg-2.0/learn#bezier-patches');
    await expect(page.locator('#bezier-patches-heading')).toBeInViewport();
    await page.locator('#analysis .learning-read').click();
    await expect(page).toHaveURL(/\/learn\/analysis$/);
    await page.getByRole('link', {name: /Vsa učna vsebina/}).click();
    await expect(page).toHaveURL(/\/learn#analysis$/);
    await expect(page.locator('#analysis-heading')).toBeInViewport();
    await page.locator('#bezier-curves .learning-read').click();
    await expect(page).toHaveURL(/\/learn\/bezier-curves$/);
    const link = page.locator('#control-points .chapter-guided-lessons a[href*="example=lesson.bezier-curves.control-points.bezier"]');
    const linkId = await link.getAttribute('id');
    await expect(link).toContainText('Vodeni primer');
    await link.click();
    await expect(page).toHaveURL(/example=lesson\.bezier-curves\.control-points\.bezier/);
    await expect(page.locator('#jgbox')).toBeVisible();
    await expect(page.locator('.guided-lesson')).toBeVisible();
    await expect(page.locator('.chapter-activity-context')).toHaveCount(0);
    const readingReturn = page.locator('.guided-lesson-chapter-return[href="/bezeg-2.0/learn/bezier-curves#control-points"]');
    await expect(readingReturn).toBeVisible();
    await readingReturn.click();
    await expect(page).toHaveURL('/bezeg-2.0/learn/bezier-curves#control-points');
    await expect(page.locator(`[id="${linkId}"]`)).toBeFocused();
    await expect(page.locator('.chapter-section')).not.toHaveCount(0);
});

test('Demonstrations catalog guidance opens the chapter-owned example while graph entry remains free exploration', async ({page}) => {
    await useLearningLevel(page);
    await h.useLanguage(page, 'en');
    await page.goto('/bezeg-2.0/demonstrations');
    await page.locator('#demonstration-card-decasteljau-lesson').click();
    await expect(page).toHaveURL(/\/bezier\/decasteljau\?learn=1&learnChapter=bezier-curves&learnSection=interpolation/);
    await expect(page.locator('.guided-lesson')).toBeVisible();
    await expect(page.locator('.guided-lesson-chapter-return')).toHaveAttribute('href', '/bezeg-2.0/learn/bezier-curves#interpolation');

    await page.goto('/bezeg-2.0/bezier/decasteljau');
    await expect(page.locator('.guided-lesson')).toHaveCount(0);
    await expect(page.locator('#jgbox')).toBeVisible();
    await expect.poll(async () => (await h.boardStats(page)).curves).toBeGreaterThan(0);
});

for (const chapter of chapters) {
    test(`${chapter}: production deep link, refresh, contents and translated reading`, async ({page}) => {
        await h.useLanguage(page, 'sl');
        await page.goto(`/bezeg-2.0/learn/${chapter}`);
        const heading = await page.locator('h1').textContent();
        expect(heading.trim().length).toBeGreaterThan(5);
        expect(await page.locator('.chapter-section').count()).toBeGreaterThanOrEqual(({'linear-maps': 7, 'complex-maps': 4, 'isometries': 5, 'kinematics': 5, 'mechanical-curves': 3, 'waves': 5, 'recursion': 5, 'phase-portraits': 5, 'solids': 5, 'randomness': 6, 'level-sets': 5, 'convexity-hulls': 4, 'triangulations-voronoi': 2, 'sweep-algorithms': 3, 'numerical-methods': 2, 'fourier-series': 4, 'school-function-graphs': 2, 'triangle-geometry': 5, 'b-splines': 3, 'curve-geometry': 3, 'advanced-bezier': 5, 'projective-conics': 4, probability: 3, trigonometry: 5, 'analytic-lines': 5, combinatorics: 5, 'circle-geometry': 4})[chapter] ?? 5); // the minimums of familyChapters.test.ts
        if (chapter === 'bezier-patches') {
            expect(await page.locator('.chapter-section').evaluateAll(sections => sections.map(section => section.id)))
                .toEqual(patchSections.map(([id]) => id));
            expect(await page.locator('.chapter-section h2').allTextContents()).toEqual(patchSections.map(([, sl]) => sl));
            for (const [id] of patchSections) {
                await expect(page.locator(`#${id} .chapter-paragraph`).first()).toContainText('Cilj razdelka:');
            }
            await expect(page.locator('.chapter-prerequisites')).toContainText('Bézierjeve krivulje');
            await expect(page.locator('.chapter-prerequisites')).toContainText('/bezeg-2.0/learn/bezier-curves');
            // Section figures are removed (guided example highlights H1); only the guided-example card carries an image.
            await expect(page.locator('#curve-to-patch > .chapter-section-body > .chapter-activity-figure')).toHaveCount(0);
            const sectionFigures = page.locator('#curve-to-patch .chapter-activity-figure');
            await expect(sectionFigures).toHaveCount(1);
            const authoredPreview = sectionFigures.nth(0);
            await expect(authoredPreview.locator('img')).toHaveAttribute('src', /bezier-patches\.curve-to-patch\.patch-tensor/);
            await expect(authoredPreview.locator('img')).toHaveAttribute('alt', /Krpa s šestimi kontrolnimi točkami/);
            await expect(authoredPreview.locator('figcaption')).toContainText('Mreža določa družino krivulj');
            await authoredPreview.scrollIntoViewIfNeeded();
            await expect.poll(() => authoredPreview.locator('img').evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
        }
        await expect(page.locator('#jgbox')).toHaveCount(0);
        await expect(page.locator('mjx-container').first()).toBeVisible();
        await expect(page.locator('mjx-merror, .mjx-merror')).toHaveCount(0);
        const firstSection = await page.locator('.chapter-section').first().getAttribute('id');
        await page.locator(`.chapter-sidebar a[href="#${firstSection}"]`).click();
        await expect(page).toHaveURL(new RegExp(`#${firstSection}$`));
        await page.reload();
        await expect(page.locator(`#${firstSection}`)).toBeInViewport();
        await changeHeaderLanguage(page, 'en');
        await expect(page.locator('h1')).not.toHaveText(heading);
        if (chapter === 'bezier-patches') {
            expect(await page.locator('.chapter-section h2').allTextContents()).toEqual(patchSections.map(([, , en]) => en));
            for (const [id] of patchSections) {
                await expect(page.locator(`#${id} .chapter-paragraph`).first()).toContainText('Learning outcome:');
            }
            await expect(page.locator('.chapter-prerequisites')).toContainText('Bézier curves:');
            await expect(page.locator('.chapter-prerequisites')).toContainText('/bezeg-2.0/learn/bezier-curves');
            const englishSectionFigures = page.locator('#curve-to-patch .chapter-activity-figure');
            await expect(englishSectionFigures).toHaveCount(1);
            const englishAuthoredPreview = englishSectionFigures.nth(0);
            await expect(englishAuthoredPreview.locator('img')).toHaveAttribute('src', /bezier-patches\.curve-to-patch\.patch-tensor/);
            await expect(englishAuthoredPreview.locator('img')).toHaveAttribute('alt', /A patch with six control points and iso-curves/);
            await expect(englishAuthoredPreview.locator('figcaption')).toContainText('The net defines a family of curves');
        }
        await expect(page.locator('mjx-container').first()).toBeVisible();
        await expect(page.locator('mjx-merror, .mjx-merror')).toHaveCount(0);
        await page.setViewportSize({width: 390, height: 844});
        await page.evaluate(async () => {
            await document.fonts.ready;
            // Change text size after the viewport layout has settled, without another resize.
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            document.documentElement.style.fontSize = '200%';
        });
        if (chapter === 'parametrization') {
            // Stress the real action labels independent of the host's installed fonts.
            await page.locator('.chapter-open-activity').evaluateAll(actions => {
                if (actions.length === 0) throw new Error('Parametrization chapter action links are missing.');
                actions.forEach(action => { action.style.letterSpacing = '.12em'; });
            });
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
        expect(overflow).toBe(false);
        if (chapter === 'bezier-patches') {
            for (const language of ['en', 'sl']) {
                await changeHeaderLanguage(page, language);
                await expect(page.locator('.chapter-section h2').first()).toHaveText(patchSections[0][language === 'sl' ? 1 : 2]);
                await expect(page.locator('mjx-container').first()).toBeVisible();
                await expect(page.locator('mjx-merror, .mjx-merror')).toHaveCount(0);
                await expect.poll(() => page.evaluate(() => {
                    const maths = [...document.querySelectorAll('.chapter-formula, .chapter-paragraph mjx-container:not([display="true"])')];
                    const uncontained = maths.filter(math => {
                        const rect = math.getBoundingClientRect();
                        const overflowX = getComputedStyle(math).overflowX;
                        return rect.left < -2 || rect.right > innerWidth + 2 || (math.scrollWidth > math.clientWidth + 2 && !['auto', 'scroll'].includes(overflowX));
                    });
                    return {
                        hasMath: maths.length > 0,
                        pageOverflow: document.documentElement.scrollWidth > innerWidth + 2,
                        uncontained: uncontained.map(math => math.querySelector('math')?.textContent ?? math.closest('section')?.id),
                    };
                })).toEqual({hasMath: true, pageOverflow: false, uncontained: []});
            }
        }
        if (chapter === 'parametrization') {
            await expect(page.locator('.chapter-open-activity').first().locator('span[aria-hidden="true"]')).toBeVisible();
        }
        if (chapter !== 'bezier-curves') {
            const summary = page.locator('.learning-mobile-contents summary');
            await summary.focus();
            await page.keyboard.press('Enter');
            await expect(page.locator('.learning-mobile-contents')).toHaveAttribute('open', '');
            await page.locator(`.learning-mobile-contents a[href="#${firstSection}"]`).click();
            await expect(page.locator(`#${firstSection}-heading`)).toBeFocused();
        }
    });
}
