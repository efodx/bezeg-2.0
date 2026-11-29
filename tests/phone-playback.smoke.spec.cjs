// Playback inside the phone boundary (docs/specs/phone-graph-workspace.md, "Plan for the skipped phone checks" and the kept goal of
// mobile-graph-playback): every graph that offers Play on the desktop offers it in the phone presenter, in the Orodja tab or beside its
// parameter row, with the graph in view, and pressing it starts playback.
const {test, expect} = require('@playwright/test');
const demonstrations = require('./smoke-catalog.cjs');
const h = require('./lesson-smoke-helpers.cjs');

h.failOnRuntimeErrors();
test.describe.configure({mode: 'parallel'});
// The suite's default is reduced motion, under which many graphs disable Play (the reason is on the button); playback itself is walked with motion allowed.
test.use({reducedMotion: 'no-preference'});

const sheet = page => page.locator('[data-phone="sheet"]');
const playButton = page => page.locator('[data-action="play-pause"]');

test.describe('De Casteljau playback beside the t row', () => {
    for (const view of [{width: 390, height: 844}, {width: 360, height: 740}]) {
        test(`Play, Pause and Reset are shown with the t row and the curve at ${view.width}x${view.height}`, async ({page}) => {
            await h.useLanguage(page, 'en');
            await page.setViewportSize(view);
            await page.goto('/bezeg-2.0/bezier/decasteljau');
            await expect(sheet(page)).toBeVisible();
            const row = sheet(page).locator('.phone-param-with-playback');
            await expect(row, 'the t row carries the playback group').toHaveCount(1);
            const tRow = row.locator('[data-param-key]');
            await expect(tRow).toBeVisible();
            const play = row.locator('[data-action="play-pause"]');
            const reset = row.locator('[data-action="reset"]');
            for (const button of [play, reset]) {
                await expect(button).toBeInViewport({ratio: 1});
                expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
            }
            await expect(page.locator('#jgbox'), 'the curve stays in view').toBeInViewport({ratio: 1});
            // The group sits with the t row: no more than one row height below its slider.
            const [tBox, playBox] = await Promise.all([tRow.boundingBox(), play.boundingBox()]);
            expect(Math.abs(playBox.y - (tBox.y + tBox.height)), 'Play follows the t row').toBeLessThan(tBox.height);
            const t = () => tRow.getByRole('slider').getAttribute('aria-valuenow');
            const before = await t();
            await play.click();
            await expect(play).toHaveAttribute('data-playing', 'true');
            await expect(play, 'Play becomes Pause').toHaveText(/Pause|Premor/i);
            await expect.poll(t, {message: 'playback moves t'}).not.toBe(before);
            await play.click();
            await expect(play).toHaveAttribute('data-playing', 'false');
            await reset.click();
            // The declared run Reset (DecasteljauAnimationControls `onStop`): back to t = 0, stopped, whatever t was before Play.
            await expect.poll(async () => Number(await t()), {message: 'Reset returns t to 0'}).toBe(0);
        });
    }
});

// Every demonstration route (the registry) that shows Play on the desktop is walked at 390x844: its Play is reachable with the graph
// in view and starts playback. One load per route: the viewport changes after the desktop has been read, which keeps the scene.
test.describe('every graph with playback is operable on a phone', () => {
    const routes = demonstrations.filter(demonstration => demonstration.view === 'board' || demonstration.view === 'surface');
    for (const demonstration of routes) {
        test(`${demonstration.id}: Play is reachable and starts playback at 390x844`, async ({page}) => {
            await h.useLanguage(page, 'en');
            await page.setViewportSize({width: 1440, height: 900});
            await page.goto(demonstration.path, {waitUntil: 'domcontentloaded'});
            await expect(page.locator('#jgbox')).toBeVisible();
            await page.locator('[data-board-cards-layer][data-board-settled]').waitFor({state: 'attached'});
            const fold = page.locator('#board-card-tools .board-card-fold');
            if (await fold.count() && (await fold.getAttribute('aria-expanded')) !== 'true') await fold.click();
            // The desktop is the oracle for "this route has playback": its Orodja card or pucks show a Play.
            const onDesktop = await playButton(page).count();
            test.skip(onDesktop === 0, 'no playback on this route');
            // A graph can hold Play back until its precondition is met (Voronoi: a site list first); the phone must then show the same
            // state with the same reason, and Play is not pressed.
            const desktopReason = (await playButton(page).first().getAttribute('aria-disabled')) === 'true' ? await playButton(page).first().getAttribute('title') : null;

            await page.setViewportSize({width: 390, height: 844});
            await expect(sheet(page)).toBeVisible();
            const play = playButton(page).first();
            await expect(play, `the phone presenter offers Play (${demonstration.id})`).toHaveCount(1);
            const tab = await play.evaluate(element => element.closest('[data-tab]')?.getAttribute('data-tab') ?? null);
            expect(tab, 'Play lives in a sheet tab').not.toBeNull();
            if (!(await play.isVisible())) await sheet(page).locator(`#phone-tab-${tab}`).click();
            // Scroll the sheet's panel so Play is whole inside it (Playwright's own scroll stops once half of the button shows).
            await play.evaluate(element => element.scrollIntoView({block: 'center'}));
            await expect(play, 'Play is in the window').toBeInViewport({ratio: 1});
            await expect(page.locator('#jgbox'), 'the graph stays in view').toBeInViewport({ratio: 0.5});
            const box = await play.boundingBox();
            expect(box.height, 'Play is a touch target').toBeGreaterThanOrEqual(44);
            await expect(play).toHaveAttribute('data-playing', 'false');
            if (desktopReason !== null) {
                expect(desktopReason, 'a held-back Play says why').not.toBe('');
                await expect(play, 'the phone holds Play back for the same reason').toHaveAttribute('title', desktopReason);
                await expect(play).toHaveAttribute('aria-disabled', 'true');
                return;
            }
            await play.click();
            await expect(play, 'a press starts playback').toHaveAttribute('data-playing', 'true');
            await play.click();
            await expect(play).toHaveAttribute('data-playing', 'false');
        });
    }
});
