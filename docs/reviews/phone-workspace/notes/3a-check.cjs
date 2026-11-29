// Browser checks of slice 3a against a running production preview (just preview 4491). Run: node docs/reviews/phone-workspace/notes/3a-check.cjs
const {chromium} = require('@playwright/test');
const fs = require('node:fs');
const BASE = 'http://127.0.0.1:4491/bezeg-2.0';
const SHOTS = 'docs/reviews/phone-workspace/shots/3a';
const out = [];
const log = (name, ok, detail = '') => { out.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' - ' + detail : ''}`); console.log(out[out.length - 1]); };

// The layout function's numbers at text scale 1, exploring, half (phoneLayout.ts): bar 44, sheet = room - ceil(0.5 * H).
const expectedBoard = (w, h) => ({x: 0, y: 44, width: w, height: h - 44 - (h - 44 - Math.ceil(h * 0.5))});

async function scene(page) {
    return page.evaluate(() => {
        const boards = Object.values(window.JXG.boards);
        return boards.map(b => ({points: Object.values(b.objects).filter(o => o.elType === 'point' && !o.visProp?.visible === false).map(p => [p.X(), p.Y()].map(v => Math.round(v * 1e6) / 1e6))}));
    });
}

(async () => {
    fs.mkdirSync(SHOTS, {recursive: true});
    const browser = await chromium.launch({headless: true});
    const errors = [];
    const newPage = async (w, h) => {
        const context = await browser.newContext({viewport: {width: w, height: h}, hasTouch: true, isMobile: w < 700, deviceScaleFactor: 2});
        const page = await context.newPage();
        page.on('console', m => { if (m.type() === 'error') errors.push(`${m.text()}`); });
        page.on('pageerror', e => errors.push(`pageerror ${e.message}`));
        return page;
    };

    // 1. 390x844 with the flag
    let page = await newPage(390, 844);
    await page.goto(`${BASE}/analysis/taylor?phone=1`, {waitUntil: 'networkidle'});
    await page.waitForSelector('[data-phone="top-bar"]');
    const rect = async sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; }, sel);
    const board = await rect('#jgbox');
    const want = expectedBoard(390, 844);
    log('390x844 board at the layout rect', ['x', 'y', 'width', 'height'].every(k => Math.abs(board[k] - want[k]) <= 1), JSON.stringify({board, want}));
    log('top bar, sheet present', await page.locator('[data-phone="top-bar"]').count() === 1 && await page.locator('[data-phone="sheet"]').count() === 1);
    log('page header hidden', !(await page.locator('.workspace-heading').isVisible()) && !(await page.locator('.app-header').isVisible()));
    log('no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    log('top bar content', (await page.locator('[data-phone="top-bar"]').innerText()).length > 0, (await page.locator('[data-phone="top-bar"]').innerText()).replace(/\n/g, ' | '));
    await page.screenshot({path: `${SHOTS}/taylor-390x844.png`});

    // menu: open, Escape, focus returns
    await page.locator('.phone-menu-button').click();
    const items = await page.locator('.phone-menu [role^="menuitem"]').allInnerTexts();
    await page.keyboard.press('Escape');
    log('menu opens with items and Escape returns focus', items.length === 3 && await page.evaluate(() => document.activeElement?.classList.contains('phone-menu-button')), items.join(' / '));

    // 4. resize across the boundary keeps the board element and the scene
    await page.evaluate(() => { document.getElementById('jgbox').__marker = 'kept'; });
    const sceneBefore = JSON.stringify(await scene(page));
    await page.setViewportSize({width: 1280, height: 800}); await page.waitForTimeout(600);
    const desktopOk = await page.locator('[data-phone]').count() === 0 && await page.locator('.workspace-heading').isVisible();
    log('1280x800 with ?phone=1 shows the desktop presenter', desktopOk);
    const markerDesktop = await page.evaluate(() => document.getElementById('jgbox').__marker);
    await page.setViewportSize({width: 390, height: 844}); await page.waitForTimeout(600);
    const markerBack = await page.evaluate(() => document.getElementById('jgbox').__marker);
    const sceneAfter = JSON.stringify(await scene(page));
    log('same #jgbox across 390 -> 1280 -> 390', markerDesktop === 'kept' && markerBack === 'kept' && await page.locator('[data-phone="top-bar"]').count() === 1);
    log('scene points equal after the round trip', sceneBefore === sceneAfter, sceneBefore.slice(0, 120));
    const boardBack = await rect('#jgbox');
    log('board back at the layout rect', ['x', 'y', 'width', 'height'].every(k => Math.abs(boardBack[k] - want[k]) <= 1), JSON.stringify(boardBack));

    // touch pan on the board
    const b = await rect('#jgbox');
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y}]});
    await touch('touchStart', cx, cy); for (let i = 1; i <= 8; i++) await touch('touchMove', cx + i * 8, cy + i * 3); await touch('touchEnd');
    await page.waitForTimeout(400);
    log('page still phone presenter after touch pan', await page.locator('[data-phone="top-bar"]').count() === 1);
    await page.close();

    // 2. without the flag, narrow
    page = await newPage(390, 844);
    await page.goto(`${BASE}/analysis/taylor`, {waitUntil: 'networkidle'});
    log('without ?phone=1 the desktop presenter shows', await page.locator('[data-phone]').count() === 0 && await page.locator('.workspace-heading').isVisible());
    await page.close();

    // De Casteljau playback across the boundary
    page = await newPage(390, 844);
    await page.goto(`${BASE}/bezier/decasteljau?phone=1`, {waitUntil: 'networkidle'});
    await page.waitForTimeout(500);
    // the phone presenter has no Play control yet (3c); start via the desktop group at 1280, then cross into the phone.
    await page.setViewportSize({width: 1280, height: 800}); await page.waitForTimeout(600);
    await page.evaluate(() => { document.getElementById('jgbox').__marker = 'dc'; });
    const play = page.getByRole('button', {name: /Predvajaj|Play/i}).first();
    const playCount = await play.count();
    if (playCount) {
        await play.click();
        const tOf = () => page.evaluate(() => { const b = Object.values(window.JXG.boards)[0]; return Object.values(b.objects).filter(o => o.elType === 'point').map(p => p.X() + ',' + p.Y()).join(';'); });
        const t1 = await tOf(); await page.waitForTimeout(500);
        await page.setViewportSize({width: 390, height: 844}); await page.waitForTimeout(700);
        const t2 = await tOf(); await page.waitForTimeout(700);
        const t3 = await tOf();
        log('De Casteljau keeps playing across the boundary', t1 !== t2 && t2 !== t3 && await page.evaluate(() => document.getElementById('jgbox').__marker) === 'dc', `phone=${await page.locator('[data-phone="top-bar"]').count()}`);
    } else log('De Casteljau play button found', false, 'no Play button at 1280');
    await page.close();

    // shots
    for (const [w, h] of [[360, 740], [844, 390]]) {
        page = await newPage(w, h);
        await page.goto(`${BASE}/analysis/taylor?phone=1`, {waitUntil: 'networkidle'});
        await page.waitForSelector('[data-phone="top-bar"]');
        await page.waitForTimeout(500);
        const r = await rect('#jgbox'), s = await rect('[data-phone="sheet"]');
        log(`${w}x${h} board rect`, true, JSON.stringify({board: r, sheet: s}));
        await page.screenshot({path: `${SHOTS}/taylor-${w}x${h}.png`});
        await page.close();
    }
    log('console errors during all runs', errors.length === 0, errors.slice(0, 5).join(' || '));
    fs.writeFileSync('docs/reviews/phone-workspace/notes/3a-checks.md', '# 3a browser checks\n\n```\n' + out.join('\n') + '\n```\n');
    await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
