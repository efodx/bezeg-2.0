// Slice 3b browser check (run: node docs/reviews/phone-workspace/notes/3b-check.cjs against `just preview 4492`).
const {chromium} = require('playwright');
const fs = require('fs');
const BASE = 'http://localhost:4492';
const ROUTES = ['/bezeg-2.0/analysis/taylor?phone=1', '/bezeg-2.0/bezier/decasteljau?phone=1'];
const SIZES = [[360, 740], [390, 844], [320, 640], [844, 390]];
const SHOTS = 'docs/reviews/phone-workspace/shots/3b';
fs.mkdirSync(SHOTS, {recursive: true});
const out = [];
const log = (...args) => { const line = args.join(' '); out.push(line); console.log(line); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function touchDrag(cdp, x, y0, y1) {
    const point = y => [{x, y, id: 1}];
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: point(y0)});
    const steps = 8;
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: point(y0 + (y1 - y0) * i / steps)}); await sleep(16); }
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
}

(async () => {
    const browser = await chromium.launch();
    let failures = 0;
    const check = (ok, message) => { if (!ok) failures++; log(ok ? 'ok  ' : 'FAIL', message); };
    for (const route of ROUTES) for (const [w, h] of SIZES) {
        const tag = `${route.split('?')[0].split('/').pop()} ${w}x${h}`;
        const context = await browser.newContext({viewport: {width: w, height: h}, hasTouch: true, isMobile: true, deviceScaleFactor: 2});
        const page = await context.newPage();
        const errors = [];
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('pageerror', e => errors.push(String(e)));
        await page.goto(BASE + route);
        await page.waitForSelector('[data-phone="sheet"]', {timeout: 20000});
        await sleep(1200);
        const cdp = await context.newCDPSession(page);
        const geometry = () => page.evaluate(() => {
            const rect = el => { const r = el.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right}; };
            const stage = document.querySelector('.workspace-board-stage');
            const style = stage.style;
            const board = rect(document.getElementById('jgbox'));
            const sheet = rect(document.querySelector('[data-phone="sheet"]'));
            const bar = rect(document.querySelector('[data-phone="top-bar"]'));
            return {board, sheet, bar, expected: {x: parseFloat(style.getPropertyValue('--phone-board-x')), y: parseFloat(style.getPropertyValue('--phone-board-y')),
                w: parseFloat(style.getPropertyValue('--phone-board-w')), h: parseFloat(style.getPropertyValue('--phone-board-h'))},
                height: document.querySelector('[data-phone="sheet"]').getAttribute('data-height'),
                overflow: document.documentElement.scrollWidth - window.innerWidth, bodyOverflow: document.body.scrollWidth - window.innerWidth,
                first: document.querySelector('.workspace-board-stage').firstElementChild.className};
        });
        const landscape = w > h;
        const verify = async label => {
            await sleep(400);
            const g = await geometry();
            const near = (a, b) => Math.abs(a - b) < 1.5;
            check(near(g.board.x, g.expected.x) && near(g.board.y, g.expected.y) && near(g.board.w, g.expected.w) && near(g.board.h, g.expected.h), `${tag} ${label}: board rect equals layout (${JSON.stringify(g.board)} vs ${JSON.stringify(g.expected)})`);
            const apart = landscape ? g.board.r <= g.sheet.x + 1 : g.board.b <= g.sheet.y + 1;
            check(apart, `${tag} ${label}: sheet does not overlap board (board bottom ${g.board.b}, sheet top ${g.sheet.y}, left ${g.sheet.x})`);
            check(g.sheet.b <= h + 1 && g.sheet.r <= w + 1, `${tag} ${label}: sheet within window`);
            check(g.overflow <= 0 && g.bodyOverflow <= 0, `${tag} ${label}: no horizontal overflow (${g.overflow}, ${g.bodyOverflow})`);
            return g;
        };
        const g0 = await verify('initial');
        check(g0.first === 'phone-top-bar-host', `${tag}: top bar host is first in the stage (${g0.first})`);
        if (!landscape) {
            for (const target of ['full', 'peek', 'half']) {
                for (let i = 0; i < 3; i++) {
                    const current = (await geometry()).height;
                    if (current === target) break;
                    const order = ['peek', 'half', 'full'];
                    const up = order.indexOf(target) > order.indexOf(current);
                    await page.locator(`[data-phone="sheet-${up ? 'taller' : 'shorter'}"]`).tap();
                    await sleep(300);
                }
                const g = await verify(`height ${target}`);
                check(g.height === target, `${tag}: reached ${target}`);
            }
            // touch drag on the handle: half -> up to full, then down to peek
            const box = await page.locator('[data-phone="sheet-handle"]').boundingBox();
            const x = box.x + box.width / 2, y = box.y + box.height / 2;
            const full = await page.evaluate(() => 0);
            void full;
            await touchDrag(cdp, x, y, y - 400);
            await sleep(400);
            check((await geometry()).height === 'full', `${tag}: touch drag up snaps to full`);
            await verify('after drag up');
            const box2 = await page.locator('[data-phone="sheet-handle"]').boundingBox();
            await touchDrag(cdp, box2.x + box2.width / 2, box2.y + box2.height / 2, box2.y + 700);
            await sleep(400);
            check((await geometry()).height === 'peek', `${tag}: touch drag down snaps to peek`);
            await verify('after drag down');
            await page.locator('[data-phone="sheet-taller"]').tap();
            await sleep(300);
        }
        for (const id of ['params', 'readouts', 'tools']) {
            await page.locator(`[data-phone="tab-${id}"]`).tap();
            await sleep(500);
            const info = await page.evaluate(id => {
                const panel = document.querySelector(`[data-phone="tab-panel"][data-tab="${id}"]`);
                return {hidden: panel.hidden, text: panel.innerText.trim().length, scrollable: panel.parentElement.scrollHeight > panel.parentElement.clientHeight};
            }, id);
            check(!info.hidden && (id === 'params' || info.text > 0), `${tag}: tab ${id} shows content (${info.text} chars)`);
            if (w === 360 && h === 740 || landscape && w === 844) await page.screenshot({path: `${SHOTS}/${route.includes('taylor') ? 'taylor' : 'decasteljau'}-${w}x${h}-${id}.png`});
        }
        await verify('after tabs');
        if (!landscape) {
            // 200 % text
            await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; window.dispatchEvent(new Event('resize')); });
            await sleep(600);
            const g = await verify('200% text');
            const clipped = await page.evaluate(() => {
                const sheet = document.querySelector('[data-phone="sheet"]').getBoundingClientRect();
                const bad = [];
                for (const el of document.querySelectorAll('.phone-handle-row > *, .phone-tabs [role="tab"]')) {
                    const r = el.getBoundingClientRect();
                    if (r.bottom > sheet.bottom + 1 || r.height < 30) bad.push(el.className + ':' + r.height);
                }
                const tabs = document.querySelector('.phone-tabs');
                return {bad, tabsTall: tabs.getBoundingClientRect().height, textFits: [...document.querySelectorAll('.phone-tabs [role="tab"]')].every(t => t.scrollHeight <= t.clientHeight + 1)};
            });
            check(clipped.bad.length === 0 && clipped.textFits, `${tag}: 200% handle row and tabs not clipped ${JSON.stringify(clipped)}`);
            if (w === 360 && h === 740) await page.screenshot({path: `${SHOTS}/${route.includes('taylor') ? 'taylor' : 'decasteljau'}-${w}x${h}-200pct.png`});
            void g;
        }
        check(errors.length === 0, `${tag}: no console errors ${errors.slice(0, 3).join(' | ')}`);
        await context.close();
    }
    await browser.close();
    fs.writeFileSync('docs/reviews/phone-workspace/notes/3b-checks.md', '# 3b browser checks\n\n```\n' + out.join('\n') + '\n```\n');
    console.log('failures', failures);
})();
