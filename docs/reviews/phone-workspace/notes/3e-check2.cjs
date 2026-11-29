// Slice 3e browser check, part 2 (run against `just preview 4495`): playback, locked row, count entry, nav styling, stored sheet, picker focus.
const {chromium} = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:4495/bezeg-2.0';
const SHOTS = 'docs/reviews/phone-workspace/shots/3e';
fs.mkdirSync(SHOTS, {recursive: true});
const out = [];
const log = (...args) => { const line = args.join(' '); out.push(line); console.log(line); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
const check = (ok, message) => { if (!ok) failures++; log(ok ? 'ok  ' : 'FAIL', message); };

async function open(browser, route, query, size = [360, 740]) {
    const context = await browser.newContext({viewport: {width: size[0], height: size[1]}, hasTouch: true, isMobile: true, deviceScaleFactor: 2});
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`${BASE}/${route}?${query}`);
    await page.waitForSelector('[data-phone="root"]', {timeout: 30000});
    await sleep(2500);
    return {context, page, errors};
}
const tValue = page => page.evaluate(() => Number(document.querySelector('[data-param-key="decasteljau-t"] [role="slider"]').getAttribute('aria-valuenow')));
const clickAction = (page, action) => page.evaluate(a => document.querySelector(`.phone-param-playback [data-action="${a}"]`).click(), action);

(async () => {
    const browser = await chromium.launch();

    // De Casteljau playback on the real graph.
    {
        const {context, page, errors} = await open(browser, 'bezier/decasteljau', 'phone=1');
        const hasRow = await page.evaluate(() => !!document.querySelector('[data-param-key="decasteljau-t"]'));
        check(hasRow, 'decasteljau: Parametri has the t row');
        const buttons = await page.evaluate(() => [...document.querySelectorAll('.phone-param-playback button')].map(b => b.getAttribute('data-action') + ':' + (b.getAttribute('aria-label') || b.textContent.trim()) + (b.disabled || b.getAttribute('aria-disabled') === 'true' ? ' (off)' : '')));
        log('    playback buttons', JSON.stringify(buttons));
        const t0 = await tValue(page);
        await clickAction(page, 'play-pause');
        await sleep(900);
        const t1 = await tValue(page);
        await sleep(600);
        const t2 = await tValue(page);
        check(t1 !== t0 && t2 !== t1, `play: t moves (${t0} -> ${t1} -> ${t2})`);
        await clickAction(page, 'play-pause');
        await sleep(300);
        const p1 = await tValue(page);
        await sleep(700);
        const p2 = await tValue(page);
        check(p1 === p2, `pause: t holds (${p1} then ${p2})`);
        await clickAction(page, 'reset');
        await sleep(400);
        const r = await tValue(page);
        check(r === 0, `reset: t returns to 0 (${r})`);
        await clickAction(page, 'play-pause');
        await sleep(600);
        const moving = await tValue(page);
        const box = await page.evaluate(() => { const b = document.querySelector('[data-param-key="decasteljau-t"] [role="slider"]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
        await page.touchscreen.tap(box[0], box[1]);
        await sleep(300);
        const s1 = await tValue(page);
        await sleep(800);
        const s2 = await tValue(page);
        check(moving > 0 && s1 === s2, `touching the track stops playback (moving at ${moving}, then ${s1} and ${s2})`);
        const playing = await page.evaluate(() => document.querySelector('.phone-param-playback [data-action="play-pause"]').getAttribute('data-playing'));
        check(playing === 'false', `play button shows paused after the touch (data-playing=${playing})`);
        check(errors.length === 0, `decasteljau playback: console errors ${errors.length} ${errors.slice(0, 2).join(' || ')}`);
        await context.close();
    }

    // Stored sheet view restored after reload; picker focus return.
    {
        const {context, page, errors} = await open(browser, 'bezier/decasteljau', 'phone=1');
        await page.click('.phone-tabs [role="tab"]:nth-child(3)');
        await page.focus('.phone-handle');
        await page.keyboard.press('ArrowUp');
        await sleep(300);
        const set = await page.evaluate(() => ({tab: document.querySelector('[role="tab"][aria-selected="true"]').getAttribute('data-phone'), height: document.querySelector('[data-phone="sheet"]').getAttribute('data-height')}));
        await page.reload();
        await page.waitForSelector('[data-phone="root"]');
        await sleep(2000);
        const back = await page.evaluate(() => ({tab: document.querySelector('[role="tab"][aria-selected="true"]').getAttribute('data-phone'), height: document.querySelector('[data-phone="sheet"]').getAttribute('data-height')}));
        check(set.tab === back.tab && set.height === back.height && set.tab !== 'params', `stored sheet view restored after reload (${JSON.stringify(set)} -> ${JSON.stringify(back)})`);
        await page.click('[data-phone="more-button"]');
        const items = await page.evaluate(() => [...document.querySelectorAll('.phone-menu [role="menuitem"]')].map(e => e.getAttribute('data-phone') + ':' + e.textContent.trim()));
        log('    menu items', JSON.stringify(items));
        const switcher = await page.evaluate(() => { const el = [...document.querySelectorAll('.phone-menu [role="menuitem"]:not([data-phone])')][0]; if (!el) return false; el.click(); return true; });
        if (switcher) {
            await sleep(800);
            const dialog = await page.evaluate(() => !!document.querySelector('dialog.demonstration-picker[open]'));
            check(dialog, 'picker opens from the menu');
            await page.keyboard.press('Escape');
            await sleep(500);
            const focus = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-phone'));
            check(focus === 'more-button', `closing the picker returns focus to the menu button (focus on ${focus})`);
        } else log('    no demonstration switch item in the menu on this route: picker focus return not exercised');
        check(errors.length === 0, `stored sheet: console errors ${errors.length} ${errors.slice(0, 2).join(' || ')}`);
        await context.close();
    }

    // Locked row, count typed entry and nav styling on Taylor.
    {
        const {context, page, errors} = await open(browser, 'analysis/taylor', 'phone=1');
        const uniform = await open(browser, 'analysis/uniform-convergence', 'phone=1');
        const upage = uniform.page;
        await upage.focus('[data-param-key="uniform-r"] [role="slider"]');
        await upage.keyboard.press('End');
        await upage.focus('[data-param-key="uniform-x"] [role="slider"]');
        await upage.keyboard.press('End');
        await sleep(500);
        const found = await upage.evaluate(() => !!document.querySelector('[data-phone-lock]'));
        check(found, 'a locked row shows its lock text (uniform convergence, x = 1 pins r)');
        if (found) {
            log('    lock text:', await upage.evaluate(() => document.querySelector('[data-phone-lock]').textContent));
            await upage.locator('[data-phone-lock]').first().evaluate(el => el.closest('.phone-param').scrollIntoView({block: 'center'}));
            await upage.locator('.phone-sheet').screenshot({path: `${SHOTS}/locked-row-360x740.png`});
            const described = await upage.evaluate(() => { const lock = document.querySelector('[data-phone-lock]'); return lock.closest('.phone-param').querySelector('[aria-describedby]').getAttribute('aria-describedby') === lock.id; });
            check(described, 'the locked slider is described by the lock text');
        }
        check(uniform.errors.length === 0, `uniform rows: console errors ${uniform.errors.length}`);
        await uniform.context.close();
        // Count typed entry in the browser.
        const spin = page.locator('[data-param-key="taylor-degree"] [role="spinbutton"]');
        await spin.click();
        await page.keyboard.type('4');
        await page.keyboard.press('Enter');
        await sleep(300);
        let now = await page.evaluate(() => document.querySelector('[data-param-key="taylor-degree"] [role="spinbutton"]').getAttribute('aria-valuenow'));
        check(now === '4', `count typed entry commits (n = ${now})`);
        check(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('role') === 'spinbutton'), 'focus returns to the count value after Enter');
        await spin.click();
        await page.keyboard.type('99');
        await page.keyboard.press('Enter');
        await sleep(200);
        const notice = await page.evaluate(() => document.querySelector('[data-param-key="taylor-degree"] .phone-param-notice').textContent);
        now = await page.evaluate(() => (document.querySelector('[data-param-key="taylor-degree"] [role="spinbutton"]') || {getAttribute: () => 'field open'}).getAttribute('aria-valuenow'));
        check(notice.length > 0 && now === 'field open', `a refused count entry shows its reason ("${notice}") and keeps the field open`);
        await page.keyboard.press('Escape');
        check(errors.length === 0, `taylor rows: console errors ${errors.length} ${errors.slice(0, 2).join(' || ')}`);
        await context.close();
    }
    {
        const {context, page} = await open(browser, 'analysis/taylor', 'phone=1&learn=1');
        await page.locator('[data-phone="nav"]').screenshot({path: `${SHOTS}/nav-first-frame-360.png`});
        await page.click('[data-phone="next"]');
        await sleep(500);
        await page.locator('[data-phone="nav"]').screenshot({path: `${SHOTS}/nav-second-frame-360.png`});
        const style = await page.evaluate(() => { const n = getComputedStyle(document.querySelector('[data-phone="next"]')); const p = getComputedStyle(document.querySelector('[data-phone="prev"]')); return {next: n.backgroundColor, nextColor: n.color, prev: p.backgroundColor}; });
        log('    nav styles', JSON.stringify(style));
        check(style.next === 'rgb(36, 76, 55)' && style.prev !== style.next, 'Naprej is the shell green, Nazaj is not');
        await context.close();
    }
    fs.writeFileSync('docs/reviews/phone-workspace/notes/3e-checks-browser2.txt', out.join('\n') + '\n');
    log(failures === 0 ? 'ALL OK' : `${failures} FAILURES`);
    await browser.close();
})();
