const {test, expect} = require('@playwright/test');
const {useLearningLevel} = require('./settings-smoke-helpers.cjs');
const demonstrations = require('./smoke-catalog.cjs');
const clips = demonstrations.filter(demonstration => demonstration.hasMotion).map(demonstration => demonstration.id);
// Demonstrations without a manifest motion entry keep their still poster; they are exempt from the clip assertions below
// and the exemption disappears on its own once the manifest gains their clip.
const posterOnly = demonstrations.filter(demonstration => !demonstration.hasMotion && demonstration.hasPoster).map(demonstration => demonstration.id);
// POSTER_PENDING Demonstrations (src/demonstrationPosterPending.ts) have neither poster nor clip yet: an empty frame.
const posterPending = demonstrations.filter(demonstration => !demonstration.hasPoster).map(demonstration => demonstration.id);
test.beforeEach(() => {
    for (const id of posterOnly) test.info().annotations.push({type: 'motion-exempt', description: `${id}: no manifest motion entry, still poster expected`});
});
const card = (page, id) => page.locator('#demonstration-card-' + id);
test.use({reducedMotion: 'no-preference'});

async function openEnglish(page, pathname = '/bezeg-2.0/demonstrations') {
    await useLearningLevel(page);
    await page.addInitScript(() => localStorage.setItem('bezeg-2.0:bezeg-language', 'en'));
    await page.goto(pathname, {waitUntil: 'domcontentloaded'});
}
async function playing(entry, hover = true, {loop = true} = {}) {
    if (hover) await entry.locator('.demonstration-preview-media').hover();
    const video = entry.locator('video[src]');
    await expect(video).toHaveCount(1);
    await expect.poll(() => video.evaluate(v => ({ready:v.readyState >= 2, playing:!v.paused, width:v.videoWidth, height:v.videoHeight})))
        .toEqual({ready:true, playing:true, width:720, height:440});
    expect(await video.evaluate(v => v.muted && v.playsInline && !v.controls)).toBe(true);
    expect(await video.evaluate(v => v.loop)).toBe(loop);
    await expect(video).toHaveAttribute('aria-hidden', 'true');
    return video;
}

// Batched form of `playing` for the catalogue-wide loops: one in-page pass per run scrolls each card into view, raises
// the pointer-enter that real hover would, waits for its video to decode and play, then releases the pointer. Failures
// name the card id and its last observed state (one browser round trip instead of about ten per card).
async function expectAllClipsPlaying(page, ids) {
    const failures = await page.evaluate(async (cardIds) => {
        const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
        const state = entry => {
            const videos = entry.querySelectorAll('video[src]');
            if (videos.length !== 1) return {problem: `expected 1 video[src], found ${videos.length}`};
            const v = videos[0];
            const observed = {ready: v.readyState >= 2, playing: !v.paused, width: v.videoWidth, height: v.videoHeight};
            const problem = !observed.ready || !observed.playing || observed.width !== 720 || observed.height !== 440 ? 'not decoding/playing 720x440'
                : !(v.muted && v.playsInline && !v.controls) ? 'not muted/inline/controlless'
                : !v.loop ? 'not looping'
                : v.getAttribute('aria-hidden') !== 'true' ? 'aria-hidden is not true' : '';
            return {problem, observed};
        };
        const failed = [];
        for (const id of cardIds) {
            const entry = document.getElementById('demonstration-card-' + id);
            const media = entry?.querySelector('.demonstration-preview-media');
            if (!media) {failed.push(`${id}: card or preview media missing`); continue;}
            media.scrollIntoView({block: 'center'});
            media.dispatchEvent(new PointerEvent('pointerover', {bubbles: true, pointerType: 'mouse'}));
            let last = state(entry);
            for (const deadline = Date.now() + 15_000; last.problem && Date.now() < deadline;) {await sleep(50); last = state(entry);}
            if (last.problem) failed.push(`${id}: ${last.problem} ${JSON.stringify(last.observed ?? {})}`);
            media.dispatchEvent(new PointerEvent('pointerout', {bubbles: true, pointerType: 'mouse'}));
        }
        return failed;
    }, ids);
    expect(failures, 'clips that did not decode and play').toEqual([]);
}

test('visible previews wait for hover and loop without buttons or unhovered media requests', async ({page}) => {
    const requests = [], types = [];
    page.on('request', r => {if (/\.webm(?:\?|$)/.test(r.url())) requests.push(r.url());});
    page.on('response', r => {if (/\.webm(?:\?|$)/.test(r.url())) types.push(r.headers()['content-type']);});
    await page.setViewportSize({width:1440, height:1000});
    await openEnglish(page);
    await expect(page.locator('.demonstrations-catalog-card')).toHaveCount(demonstrations.length);
    await expect(page.locator('.demonstration-preview-control')).toHaveCount(0);
    await expect(page.locator('video[src]')).toHaveCount(0);
    expect(requests).toHaveLength(0);
    expect(await card(page, 'bezier').locator('.demonstration-preview-stage > .demonstration-card-open').evaluate(a => a.getBoundingClientRect().height)).toBeGreaterThan(0);
    const video = await playing(card(page, 'bezier'));
    expect(requests.length).toBeGreaterThan(0);
    const visibleSources = await page.locator('video[src]').evaluateAll(videos => videos.map(v => {
        const bounds = v.getBoundingClientRect();
        return {src: v.src, visible: bounds.bottom > 0 && bounds.top < innerHeight && bounds.right > 0 && bounds.left < innerWidth};
    }));
    expect(visibleSources.every(item => item.visible)).toBe(true);
    expect(requests.every(url => visibleSources.some(item => item.src === url))).toBe(true);
    await expect.poll(() => video.evaluate(v => v.currentTime), {intervals:[100]}).toBeGreaterThan(3.5);
    await expect.poll(() => video.evaluate(v => v.currentTime), {timeout:3000, intervals:[100]}).toBeLessThan(1.5);
    await playing(card(page, 'bezier'));
    expect(types.every(type => type?.startsWith('video/webm'))).toBe(true);
});

test('every clip decodes as it enters view and unloads offscreen', async ({page}) => {
    await openEnglish(page);
    await expectAllClipsPlaying(page, clips);
    await page.evaluate(() => window.scrollTo(0, 0));
    const lastEntry = card(page, clips.at(-1));
    await expect.poll(() => lastEntry.evaluate(entry => entry.getBoundingClientRect().top > innerHeight)).toBe(true);
    await expect(lastEntry.locator('video[src]')).toHaveCount(0);
});

test('every preview decodes at 390px without horizontal overflow', async ({page}) => {
    await page.setViewportSize({width:390, height:900});
    await openEnglish(page);
    await expectAllClipsPlaying(page, clips);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('demonstrations without a manifest motion clip keep their still poster', async ({page}) => {
    await openEnglish(page);
    for (const id of posterOnly) {
        const entry = card(page, id);
        await entry.locator('.demonstration-preview-media').scrollIntoViewIfNeeded();
        await entry.locator('.demonstration-preview-media').hover();
        await expect(entry.locator('img')).toBeVisible();
        await expect(entry.locator('video[src]')).toHaveCount(0);
    }
    for (const id of posterPending) {
        const entry = card(page, id);
        await entry.locator('.demonstration-preview-media').scrollIntoViewIfNeeded();
        await entry.locator('.demonstration-preview-media').hover();
        await expect(entry.locator('img')).toHaveCount(0);
        await expect(entry.locator('video[src]')).toHaveCount(0);
    }
});

for (const width of [1440, 390]) {
    test(`restored previews play and retain reduced-motion posters at ${width}px`, async ({page}) => {
        await page.setViewportSize({width, height: 900});
        await openEnglish(page);
        for (const id of ['ph-quintic', 'subdivision']) {
            const entry = card(page, id);
            await entry.locator('.demonstration-preview-media').scrollIntoViewIfNeeded();
            const video = await playing(entry);
            await expect.poll(() => video.evaluate(v => v.currentTime), {intervals:[100]}).toBeGreaterThan(0.5);
            await page.emulateMedia({reducedMotion:'reduce'});
            await expect(entry.locator('video[src]')).toHaveCount(0);
            await expect(entry.locator('img')).toBeVisible();
            await page.emulateMedia({reducedMotion:'no-preference'});
            await playing(entry);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
}

test('hover and keyboard focus activate previews and leaving both restores posters', async ({page}) => {
    await page.setViewportSize({width:1440, height:1800});
    await openEnglish(page, '/bezeg-2.0/demonstrations?topic=%2Fbezeg-2.0%2Fbezier');
    const first = card(page, 'bezier'), video = await playing(first);
    await video.evaluate(v => {v.dataset.smokeIdentity = 'same-loop';});
    const previewLink = first.locator('.demonstration-preview-stage > .demonstration-card-open');
    await previewLink.focus();
    await expect(video).toHaveAttribute('data-smoke-identity', 'same-loop');
    await page.mouse.move(0, 0);
    await playing(first, false);
    await expect(video).toHaveAttribute('data-smoke-identity', 'same-loop');
    await page.getByRole('searchbox').focus();
    await expect(first.locator('video[src]')).toHaveCount(0);
    await playing(card(page, 'affine'));
    await page.getByRole('searchbox').fill('not-a-demonstration');
    await expect(page.locator('video[src]')).toHaveCount(0);
});

test('reduced motion keeps posters and cancels active loops', async ({page}) => {
    const requests = [];
    page.on('request', r => {if (/\.webm(?:\?|$)/.test(r.url())) requests.push(r.url());});
    await page.emulateMedia({reducedMotion:'reduce'});
    await openEnglish(page);
    await card(page, 'affine').scrollIntoViewIfNeeded();
    await expect(page.locator('video[src]')).toHaveCount(0);
    expect(requests).toHaveLength(0);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await playing(card(page, 'affine'));
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(page.locator('video[src]')).toHaveCount(0);
    await expect(card(page, 'affine').locator('img')).toBeVisible();
});

test('failed media retains a usable poster and navigation at 390px', async ({page}) => {
    await page.setViewportSize({width:390, height:844});
    await page.route('**/*.webm', route => route.abort());
    await openEnglish(page);
    const entry = card(page, 'bezier');
    await entry.scrollIntoViewIfNeeded();
    await entry.locator('.demonstration-preview-media').hover();
    await expect(entry.locator('video[src]')).toHaveCount(0);
    await expect(entry.locator('img')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(entry.getByRole('button')).toHaveCount(0);
    await entry.locator('.demonstrations-catalog-title a').click();
    await expect(page).toHaveURL(/\/bezier\/curve$/);
    await expect(page.locator('#jgbox')).toBeVisible();
});

/** Inside the phone boundary the picker is a menu item of the top bar's "more" button, not a header button. */
async function openPicker(page, tap = false) {
    const press = locator => (tap ? locator.tap() : locator.click());
    await press(page.locator('[data-phone="more-button"]'));
    await press(page.getByRole('menuitem', {name: 'Switch demonstration', exact: true}));
}

test('picker starts hovered loops and disposes them on close', async ({page}) => {
    await page.setViewportSize({width:390, height:844});
    await openEnglish(page, '/bezeg-2.0/bezier/curve');
    await openPicker(page);
    const dialog = page.getByRole('dialog', {name:'Switch demonstration', exact:true});
    await playing(card(dialog, 'bezier'));
    await dialog.getByRole('button', {name:'Close', exact:true}).click();
    await expect(page.locator('video[src]')).toHaveCount(0);
    await expect(page.locator('#jgbox')).toBeVisible();
    await openPicker(page);
    await playing(card(dialog, 'bezier'));
    expect(await dialog.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
});

test('delayed media retains the poster and cannot revive a filtered card', async ({page}) => {
    let release, requested = false;
    const gate = new Promise(resolve => {release = resolve;});
    await page.route('**/*.webm', async route => {requested = true; await gate; await route.continue().catch(() => {});});
    try {
        await openEnglish(page);
        const entry = card(page, 'bezier');
        await entry.locator('.demonstration-preview-media').hover();
        await expect.poll(() => requested).toBe(true);
        await expect(entry.locator('img')).toBeVisible();
        await expect(entry.locator('video')).not.toHaveClass(/is-frame-ready/);
        await page.getByRole('searchbox').fill('Bernstein');
        await expect(page.locator('video[src]')).toHaveCount(0);
        release();
        await expect(page.locator('video[src]')).toHaveCount(0);
    } finally {release();}
});

const catalogByChoiceName = new Map(demonstrations.map(demonstration =>
    [`${demonstrations.families.find(family => family.id === demonstration.family).title}: ${demonstration.title}`, demonstration]));
// The homepage carousel draws its six entries at random per page load: read them from the page and resolve each in the catalogue.
async function drawnCarousel(opening) {
    const choices = opening.locator('.demonstrations-opening-choice');
    await expect(choices).toHaveCount(6);
    const names = await choices.evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')));
    return names.map(name => {
        const demonstration = catalogByChoiceName.get(name);
        expect(demonstration, `carousel choice "${name}" is a catalogue demonstration`).toBeTruthy();
        return demonstration;
    });
}

test('carousel shares the catalog clip and disposes it when its slide changes', async ({page}) => {
    await openEnglish(page, '/bezeg-2.0');
    const opening = page.locator('.demonstrations-opening');
    const drawn = await drawnCarousel(opening);
    const clipIndexes = drawn.map((demonstration, index) => demonstration.hasMotion ? index : -1).filter(index => index >= 0);
    expect(clipIndexes.length, 'at least two drawn demonstrations carry a clip').toBeGreaterThanOrEqual(2);
    const first = clipIndexes[0];
    const other = clipIndexes[1];
    const choices = opening.locator('.demonstrations-opening-choice');
    await opening.hover();
    const selected = opening.locator('.demonstrations-opening-image[data-selected="true"]');
    if (first > 0) await choices.nth(first).click();
    const initial = await playing(selected, first === 0, {loop: first === 0});
    const source = await initial.getAttribute('src');
    const initialElement = await initial.elementHandle();
    await expect(opening.locator('.demonstration-preview-control')).toHaveCount(0);
    await choices.nth(other).click();
    await expect.poll(() => initialElement.evaluate(v => v.paused && !v.hasAttribute('src'))).toBe(true);
    const next = await playing(selected, false, {loop: false});
    expect(await next.getAttribute('src')).not.toBe(source);
    await expect(opening.locator('video[src]')).toHaveCount(1);

    await choices.nth(first).click();
    const returned = await playing(selected, true, {loop: false});
    expect(await returned.getAttribute('src')).toBe(source);
    await expect.poll(() => returned.evaluate(v => v.loop && !v.paused), {timeout: 8000}).toBe(true);

    // The carousel clip is the catalogue card's clip (client-side navigation keeps the draw).
    await page.getByRole('link', {name: /All demonstrations/}).click();
    expect(await (await playing(card(page, drawn[first].id))).getAttribute('src')).toBe(source);
});

test.describe('touch viewport playback', () => {
    test.use({hasTouch: true, isMobile: true, viewport: {width: 390, height: 844}});

    test('catalog plays on visibility, unloads below half, and taps navigate immediately', async ({page}) => {
        await openEnglish(page);
        expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true);
        const entry = card(page, 'bezier');
        const frame = entry.locator('.demonstration-preview-media');
        await frame.scrollIntoViewIfNeeded();
        const first = await playing(entry, false);
        await expect.poll(() => first.evaluate(v => v.currentTime)).toBeGreaterThan(0.2);
        await frame.evaluate(e => window.scrollBy(0, e.getBoundingClientRect().top + e.getBoundingClientRect().height * 0.65));
        await expect(entry.locator('video[src]')).toHaveCount(0);
        await frame.scrollIntoViewIfNeeded();
        await playing(entry, false);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await entry.locator('.demonstration-preview-stage > .demonstration-card-open').tap();
        await expect(page).toHaveURL(/\/bezier\/curve$/);
        await expect(page.locator('#jgbox')).toBeVisible();
    });

    test('touch reduced motion suppresses requests and restores autoplay when disabled', async ({page}) => {
        const requests = [];
        page.on('request', r => {if (/\.webm(?:\?|$)/.test(r.url())) requests.push(r.url());});
        await page.emulateMedia({reducedMotion: 'reduce'});
        await openEnglish(page);
        const entry = card(page, 'bezier');
        await entry.locator('.demonstration-preview-media').scrollIntoViewIfNeeded();
        await expect(page.locator('video[src]')).toHaveCount(0);
        expect(requests).toHaveLength(0);
        await page.emulateMedia({reducedMotion: 'no-preference'});
        await playing(entry, false);
        await page.emulateMedia({reducedMotion: 'reduce'});
        await expect(page.locator('video[src]')).toHaveCount(0);
        await expect(entry.locator('img')).toBeVisible();
    });

    test('touch homepage and picker autoplay without hover and dispose on navigation or close', async ({page}) => {
        await openEnglish(page, '/bezeg-2.0');
        const opening = page.locator('.demonstrations-opening');
        const drawn = await drawnCarousel(opening);
        // The initial card loops; a tapped card plays one selection pass. Prefer the initial card when it has a clip.
        const clipIndex = drawn.findIndex(demonstration => demonstration.hasMotion);
        expect(clipIndex, 'a drawn demonstration carries a clip').toBeGreaterThanOrEqual(0);
        if (clipIndex > 0) await opening.locator('.demonstrations-opening-choice').nth(clipIndex).tap();
        const selected = opening.locator('.demonstrations-opening-image[data-selected="true"]');
        await selected.locator('.demonstration-preview-media').scrollIntoViewIfNeeded();
        await playing(selected, false, {loop: clipIndex === 0});
        await page.goto('/bezeg-2.0/bezier/curve', {waitUntil: 'domcontentloaded'});
        await expect(page.locator('video[src]')).toHaveCount(0);
        await openPicker(page, true);
        const dialog = page.getByRole('dialog', {name: 'Switch demonstration', exact: true});
        const entry = card(dialog, 'bezier');
        await entry.locator('.demonstration-preview-media').scrollIntoViewIfNeeded();
        await playing(entry, false);
        await dialog.getByRole('button', {name: 'Close', exact: true}).tap();
        await expect(page.locator('video[src]')).toHaveCount(0);
        await expect(page.locator('#jgbox')).toBeVisible();
    });
});
