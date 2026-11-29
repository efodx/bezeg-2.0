// Slice 3d browser check 2: acceptance 5 (touch edits and Povrni), Ponastavi pogled, English Taylor completion, shots.
// Run: node docs/reviews/phone-workspace/notes/3d-check2.cjs against `just preview 4494`.
const {chromium} = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:4494/bezeg-2.0';
const SHOTS = 'docs/reviews/phone-workspace/shots/3d';
fs.mkdirSync(SHOTS, {recursive: true});
const out = [];
const log = (...args) => { const line = args.join(' '); out.push(line); console.log(line); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
const check = (ok, message) => { if (!ok) failures++; log(ok ? 'ok  ' : 'FAIL', message); };
const ph = name => `[data-phone="${name}"]`;

async function touch(cdp, type, points) { await cdp.send('Input.dispatchTouchEvent', {type, touchPoints: points.map(([x, y], id) => ({x, y, id}))}); }
async function drag(cdp, [x0, y0], [x1, y1], steps = 10) {
    await touch(cdp, 'touchStart', [[x0, y0]]);
    for (let i = 1; i <= steps; i++) { await touch(cdp, 'touchMove', [[x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps]]); await sleep(16); }
    await touch(cdp, 'touchEnd', []);
}
async function pinch(cdp, [cx, cy], from, to, steps = 10) {
    const at = d => [[cx - d, cy], [cx + d, cy]];
    await touch(cdp, 'touchStart', at(from));
    for (let i = 1; i <= steps; i++) { await touch(cdp, 'touchMove', at(from + (to - from) * i / steps)); await sleep(16); }
    await touch(cdp, 'touchEnd', []);
}
const centre = (page, selector) => page.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, selector);
const tap = async (page, selector) => page.touchscreen.tap(...await centre(page, selector));
const boardBox = page => page.evaluate(() => {
    const jb = Object.values(window.JXG.boards).find(b => b.containerObj === document.getElementById('jgbox'));
    return jb.getBoundingBox().map(v => +v.toFixed(3));
});
const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-2);
const ctxFor = async (browser, w, h) => {
    const context = await browser.newContext({viewport: {width: w, height: h}, hasTouch: true, isMobile: true, deviceScaleFactor: 2});
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    return {context, page, errors, cdp: await context.newCDPSession(page)};
};
const sliderRow = page => page.evaluate(() => {
    const handle = document.querySelector('[data-phone="lesson-uses"] [data-param-key] [role="slider"]');
    if (!handle) return undefined;
    const row = handle.closest('[data-param-key]');
    const r = handle.getBoundingClientRect(); const track = (handle.parentElement || handle).getBoundingClientRect();
    return {key: row.getAttribute('data-param-key'), now: handle.getAttribute('aria-valuenow'), x: r.x + r.width / 2, y: r.y + r.height / 2, left: row.getBoundingClientRect().left, right: row.getBoundingClientRect().right};
});
const nextUntil = async (page, predicate, max = 40) => {
    for (let i = 0; i < max; i++) {
        if (await predicate()) return true;
        if (/Končaj|Finish|Done/i.test((await page.textContent(ph('next'))) || '')) return false;
        await tap(page, ph('next')); await sleep(600);
    }
    return predicate();
};

(async () => {
    const browser = await chromium.launch();
    for (const route of ['analysis/taylor', 'bezier/decasteljau']) {
        const tag = route.split('/').pop();
        const {context, page, errors, cdp} = await ctxFor(browser, 360, 740);
        await page.goto(`${BASE}/${route}?phone=1&learn=1`);
        await page.waitForSelector(ph('next'), {timeout: 30000}); await sleep(1800);
        // Parameter row drag on a frame that uses a slider.
        const found = await nextUntil(page, async () => !!(await sliderRow(page)));
        check(found, `${tag}: a frame with a used parameter row exists`);
        if (found) {
            const before = await sliderRow(page);
            check(!(await page.$(ph('restore'))), `${tag}: no Povrni before an edit`);
            const target = before.x < (before.left + before.right) / 2 ? before.right - 40 : before.left + 40;
            await drag(cdp, [before.x, before.y], [target, before.y]); await sleep(500);
            const after = await sliderRow(page);
            check(after.now !== before.now, `${tag}: touch drag on row ${before.key} changed ${before.now} -> ${after.now}`);
            check(!!(await page.$(ph('restore'))), `${tag}: Povrni appears after the row edit`);
            log('restore hit target:', await page.evaluate(() => { const b = document.querySelector('[data-phone="restore"]').getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return `${Math.round(b.y)} ${e && (e.getAttribute('data-phone') || e.className)}`; }));
            await tap(page, ph('restore')); await sleep(900); if (await page.$(ph('restore'))) { log('first tap after a touch drag produced no click (any control; Chrome emulation); tapping again'); await tap(page, ph('restore')); await sleep(900); }
            const restored = await sliderRow(page);
            check(restored.now === before.now, `${tag}: Povrni restores the row value (${before.now} -> edited ${after.now} -> ${restored.now})`); check(!(await page.$(ph('restore'))), `${tag}: Povrni goes away after restoring`);
        }
        // A board point drag on a reading frame (a frame that leaves a draggable point).
        const pointAt = () => page.evaluate(() => {
            const jb = Object.values(window.JXG.boards).find(b => b.containerObj === document.getElementById('jgbox'));
            const rect = document.getElementById('jgbox').getBoundingClientRect();
            const p = Object.values(jb.objects).find(el => el.elType === 'point' && el.evalVisProp('visible') && !el.evalVisProp('fixed') && el.evalVisProp('size') >= 2 && el.isDraggable === true && el.coords.scrCoords[1] > 0 && el.coords.scrCoords[1] < rect.width && el.coords.scrCoords[2] > 0 && el.coords.scrCoords[2] < rect.height);
            if (!p) return undefined;
            return {id: p.id, x: rect.x + p.coords.scrCoords[1], y: rect.y + p.coords.scrCoords[2], cx: p.X(), cy: p.Y()};
        });
        const withPoint = await nextUntil(page, async () => !!(await pointAt()), 60);
        if (withPoint) {
            const p = await pointAt();
            await drag(cdp, [p.x, p.y], [p.x + 40, p.y - 25]); await sleep(500);
            const moved = await page.evaluate(id => { const jb = Object.values(window.JXG.boards).find(b => b.containerObj === document.getElementById('jgbox')); const el = jb.objects[id]; return [el.X(), el.Y()]; }, p.id);
            check(Math.hypot(moved[0] - p.cx, moved[1] - p.cy) > 1e-3, `${tag}: touch drag moved board point ${p.id} (${p.cx.toFixed(2)},${p.cy.toFixed(2)}) -> (${moved[0].toFixed(2)},${moved[1].toFixed(2)})`);
            check(!!(await page.$(ph('restore'))), `${tag}: Povrni appears after the board-point edit`);
            await tap(page, ph('restore')); await sleep(900); if (await page.$(ph('restore'))) { log('first tap after a touch drag produced no click; tapping again'); await tap(page, ph('restore')); await sleep(900); }
            const back = await pointAt(); if (!back) log('no draggable point after Povrni'); else { back.cx = back.cx; }
            check(!!back && Math.hypot(back.cx - p.cx, back.cy - p.cy) < 1e-3 && !(await page.$(ph('restore'))), `${tag}: Povrni restores the point (${back && back.cx.toFixed(2)},${back && back.cy.toFixed(2)})`);
        } else log(`${tag}: no frame with a draggable board point found`);
        // A tap on the board does not lower the sheet.
        const h0 = await page.getAttribute(ph('sheet'), 'data-height');
        const brect = await centre(page, '#jgbox'); await page.touchscreen.tap(brect[0], brect[1] - 40); await sleep(300);
        check(await page.getAttribute(ph('sheet'), 'data-height') === h0, `${tag}: a tap on the board keeps the sheet at ${h0}`);
        check(!(await page.$(ph('view-controls'))), `${tag}: no pan/zoom arrows during the lesson`);
        check(errors.length === 0, `${tag}: console errors ${errors.length} ${errors.slice(0, 3).join(' || ')}`);
        await context.close();
    }

    // Ponastavi pogled while exploring and in a lesson, after a pan and a pinch.
    for (const [label, query] of [['exploring', ''], ['lesson', '&learn=1']]) {
        const {context, page, errors, cdp} = await ctxFor(browser, 360, 740);
        await page.goto(`${BASE}/analysis/taylor?phone=1${query}`);
        await page.waitForSelector(ph('sheet'), {timeout: 30000}); await sleep(1800);
        if (label === 'lesson') { await nextUntil(page, async () => (await page.textContent(ph('counter'))).includes('del 2/'), 6); await sleep(600); }
        const home = await boardBox(page);
        const c = await centre(page, '#jgbox');
        await drag(cdp, [c[0] - 60, c[1] - 30], [c[0] + 20, c[1] + 20]); await sleep(300);
        await pinch(cdp, c, 30, 90); await sleep(500);
        const moved = await boardBox(page);
        check(!same(home, moved), `${label}: pan and pinch changed the view ${home} -> ${moved}`);
        await tap(page, ph('more-button')); await sleep(300);
        await tap(page, ph('menu-reset-view')); await sleep(1500);
        const reset = await boardBox(page);
        check(same(home, reset), `${label}: Ponastavi pogled restores ${reset} (was ${home})`);
        check(errors.length === 0, `${label}: console errors ${errors.length} ${errors.slice(0, 3).join(' || ')}`);
        await context.close();
    }

    // English Taylor completion.
    {
        const {context, page, errors} = await ctxFor(browser, 360, 740);
        await page.goto(`${BASE}/analysis/taylor?phone=1&learn=1`);
        await page.waitForSelector(ph('next'), {timeout: 30000}); await sleep(1800);
        await tap(page, ph('more-button')); await sleep(300);
        const english = page.locator('[role="menuitemradio"][lang="en"]');
        const locked = await english.getAttribute('aria-disabled');
        log('English radio aria-disabled during the lesson:', locked);
        await english.tap(); await sleep(1500);
        const counter = await page.textContent(ph('counter'));
        check(/Step 1\/8/.test(counter), `English counter reads "${counter}"`);
        await page.screenshot({path: `${SHOTS}/taylor-en-start.png`});
        let guard = 0;
        while (guard++ < 60 && !/Finish|Done/i.test(await page.textContent(ph('next')))) { await tap(page, ph('next')); await sleep(500); }
        const label = (await page.textContent(ph('next'))).trim();
        log('last frame Naprej label:', label);
        await tap(page, ph('next')); await sleep(1500);
        const closing = await page.evaluate(() => ({text: document.querySelector('[data-phone="lesson-text"]')?.textContent?.slice(0, 120), nextLabel: document.querySelector('[data-phone="next"]')?.textContent, nav: !!document.querySelector('[data-phone="nav"]')}));
        log('after last Naprej:', JSON.stringify(closing));
        await page.screenshot({path: `${SHOTS}/taylor-en-complete.png`});
        const sheetBefore = await page.getAttribute(ph('sheet'), 'data-height');
        if (closing.nextLabel) { await tap(page, ph('next')); await sleep(1500); }
        log('after closing-card action: url', page.url(), 'sheet', await page.getAttribute(ph('sheet'), 'data-height').catch(() => 'gone'), 'was', sheetBefore);
        check(errors.length === 0, `english: console errors ${errors.length} ${errors.slice(0, 3).join(' || ')}`);
        await context.close();
    }
    await browser.close();
    fs.writeFileSync('docs/reviews/phone-workspace/notes/3d-checks-touch.txt', out.join('\n') + '\n');
    log(failures === 0 ? 'ALL OK' : `${failures} FAILURES`);
})().catch(error => { console.error(error); process.exit(1); });
