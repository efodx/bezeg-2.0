// Slice 3f1 browser check (run against `just preview 4496`): the phone presenter is the default inside the boundary, with no parameter.
const {chromium} = require('playwright');
const BASE = 'http://127.0.0.1:4496/bezeg-2.0';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
const check = (ok, message) => { if (!ok) failures++; console.log(ok ? 'ok  ' : 'FAIL', message); };

async function open(browser, route, size, touch) {
    const context = await browser.newContext({viewport: {width: size[0], height: size[1]}, hasTouch: touch, isMobile: touch});
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`${BASE}/${route}`);
    await sleep(3500);
    return {context, page, errors};
}
const isPhone = page => page.evaluate(() => !!document.querySelector('[data-phone="root"]'));
const hasDesktopCards = page => page.evaluate(() => !!document.querySelector('#board-card-tools'));
const tValue = page => page.evaluate(() => {
    const el = document.querySelector('[role="slider"][aria-label="Parameter t"]');
    return el ? Number(el.getAttribute('aria-valuenow')) : NaN;
});

(async () => {
    const browser = await chromium.launch();
    for (const route of ['analysis/taylor', 'bezier/decasteljau', 'analysis/taylor?learn=1', 'bezier/decasteljau?learn=1']) {
        const phone = await open(browser, route, [390, 844], true);
        check(await isPhone(phone.page), `390x844 touch ${route}: phone presenter without a parameter`);
        check(phone.errors.length === 0, `390x844 ${route}: no console errors ${JSON.stringify(phone.errors)}`);
        await phone.context.close();
        const desktop = await open(browser, route, [1280, 800], false);
        check(!(await isPhone(desktop.page)) && await hasDesktopCards(desktop.page), `1280x800 ${route}: desktop presenter`);
        check(desktop.errors.length === 0, `1280x800 ${route}: no console errors ${JSON.stringify(desktop.errors)}`);
        await desktop.context.close();
    }

    // De Casteljau playback from the phone row, across a resize over the boundary, and a route exit.
    {
        const {context, page, errors} = await open(browser, 'bezier/decasteljau', [390, 844], true);
        const scrollBefore = await page.evaluate(() => window.scrollY);
        check(await page.evaluate(() => document.querySelectorAll('[data-action="play-pause"]').length) === 1, 'phone: exactly one play group');
        const t0 = await tValue(page);
        await page.evaluate(() => document.querySelector('.phone-param-playback [data-action="play-pause"]').click());
        await sleep(900);
        const t1 = await tValue(page);
        check(t1 > t0, `phone: playback advances t (${t0} -> ${t1})`);
        check(await page.evaluate(() => window.scrollY) === scrollBefore, 'phone: no programmatic scroll');
        const box = await page.evaluate(() => { const r = document.querySelector('.phone-param-playback [data-action="play-pause"]').getBoundingClientRect(); return [r.width, r.height]; });
        check(box[0] >= 44 && box[1] >= 44, `phone: Play target ${box.map(Math.round)} is at least 44 px`);
        await page.setViewportSize({width: 1280, height: 800});
        await sleep(1200);
        check(!(await isPhone(page)), 'resize to 1280x800: desktop presenter');
        const t2 = await tValue(page);
        check(t2 > t1, `resize across the boundary: the run kept going and was not reset (${t1} -> ${t2})`);
        await page.setViewportSize({width: 390, height: 844});
        await sleep(1200);
        check(await isPhone(page), 'resize back to 390x844: phone presenter');
        // Route exit: a client-side navigation away stops the run; coming back shows t at rest.
        await page.evaluate(() => { window.history.pushState({}, '', '/bezeg-2.0/demonstrations'); window.dispatchEvent(new PopStateEvent('popstate')); });
        await sleep(1500);
        check(!(await isPhone(page)), 'route exit: the graph is unmounted');
        await page.evaluate(() => window.history.back());
        await sleep(3500);
        const t4 = await tValue(page);
        await sleep(700);
        const t5 = await tValue(page);
        check(t4 === t5, `route exit stopped playback: t at rest after return (${t4} -> ${t5})`);
        check(errors.length === 0, `de casteljau flow: no console errors ${JSON.stringify(errors)}`);
        await context.close();
    }

    // Presentation: a window that is presenting keeps the desktop presenter when it crosses the boundary.
    {
        const {context, page} = await open(browser, 'bezier/decasteljau', [1280, 800], false);
        await page.evaluate(() => [...document.querySelectorAll('.workspace-actions button')].find(b => b.hasAttribute('aria-pressed'))?.click());
        await sleep(800);
        await page.setViewportSize({width: 390, height: 844});
        await sleep(1200);
        check(!(await isPhone(page)), 'Presentation at 390x844: desktop presenter, with its exit button');
        await page.evaluate(() => [...document.querySelectorAll('.workspace-actions button')].find(b => b.getAttribute('aria-pressed') === 'true')?.click());
        await sleep(1200);
        check(await isPhone(page), 'after exiting Presentation: phone presenter takes over');
        await context.close();
    }
    await browser.close();
    console.log(failures ? `${failures} FAILED` : 'all ok');
    process.exit(failures ? 1 : 0);
})();
