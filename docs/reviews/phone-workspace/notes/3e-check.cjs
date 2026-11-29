// Slice 3e browser check (run: node docs/reviews/phone-workspace/notes/3e-check.cjs against `just preview 4495`).
const {chromium} = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:4495/bezeg-2.0';
const ROUTES = ['analysis/taylor', 'bezier/decasteljau'];
const SHOTS = 'docs/reviews/phone-workspace/shots/3e';
fs.mkdirSync(SHOTS, {recursive: true});
const out = [];
const log = (...args) => { const line = args.join(' '); out.push(line); console.log(line); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
const check = (ok, message) => { if (!ok) failures++; log(ok ? 'ok  ' : 'FAIL', message); };

async function open(browser, route, {w, h, query = 'phone=1', lang, zoomText, touch = true}) {
    const context = await browser.newContext({viewport: {width: w, height: h}, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2});
    if (lang) await context.addInitScript(code => { try { localStorage.setItem('bezeg-2.0:bezeg-language', code); } catch { /* none */ } }, lang);
    const page = await context.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`${BASE}/${route}?${query}`);
    await page.waitForSelector('[data-phone="root"]', {timeout: 30000});
    if (zoomText) { await page.addStyleTag({content: 'html { font-size: 200% !important; }'}); await page.evaluate(() => window.dispatchEvent(new Event('resize'))); }
    await sleep(2500);
    return {context, page, errors};
}

const layoutReport = page => page.evaluate(() => {
    const phone = name => document.querySelector(`[data-phone="${name}"]`);
    const board = document.getElementById('jgbox').getBoundingClientRect();
    const nav = phone('nav');
    const sheet = phone('sheet').getBoundingClientRect();
    const clipped = [];
    for (const el of document.querySelectorAll('.phone-presenter button, .phone-presenter [role="tab"], .phone-presenter [role="menuitem"], .phone-nav-counter, .phone-param-label, .phone-title')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible' && !el.matches('.phone-title')) clipped.push(`${el.textContent.trim().slice(0, 24)} (${el.scrollWidth}>${el.clientWidth})`);
        if (el.matches('.phone-tabs [role="tab"]')) continue;
        if (r.left < -1 || r.right > innerWidth + 1) clipped.push(`${el.textContent.trim().slice(0, 24)} outside window x ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    const lines = el => { const range = document.createRange(); range.selectNodeContents(el); return new Set([...range.getClientRects()].map(r => Math.round(r.top / 4))).size; };
    for (const b of document.querySelectorAll('.phone-nav button')) if (lines(b) > 1) clipped.push(`nav button "${b.textContent.trim()}" wraps to ${lines(b)} lines`);
    const tabs = [...document.querySelectorAll('.phone-tabs [role="tab"]')].map(t => t.getBoundingClientRect());
    tabs.forEach((r, i) => { if (i > 0 && r.left < tabs[i - 1].right - 1) clipped.push(`tab ${i} overlaps tab ${i - 1}`); });
    for (const t of document.querySelectorAll('.phone-tabs [role="tab"]')) if (t.scrollWidth > t.clientWidth + 1) clipped.push(`tab "${t.textContent}" text wider than the tab`);
    const strip = document.querySelector('.phone-tabs');
    if (strip && strip.scrollWidth > strip.clientWidth + 1 && getComputedStyle(strip).overflowX !== 'auto') clipped.push('tab strip overflows without scrolling');
    const navButtons = nav ? [...nav.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(); return {w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), text: b.textContent.trim()}; }) : [];
    return {
        docScrollW: document.documentElement.scrollWidth, innerW: innerWidth, innerH: innerHeight, bodyScrollH: document.documentElement.scrollHeight,
        board: [Math.round(board.width), Math.round(board.height)], sheetBottom: Math.round(sheet.bottom), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, navButtons, clipped,
        panelsOverflowX: (() => { const p = document.querySelector('.phone-panels'); return p ? p.scrollWidth - p.clientWidth : 0; })(),
    };
});

async function sizeCase(browser, route, w, h, label, options = {}) {
    const lesson = options.lesson;
    const {context, page, errors} = await open(browser, route, {w, h, query: lesson ? 'phone=1&learn=1' : 'phone=1', ...options});
    const tag = `${route.split('/').pop()} ${label} ${lesson ? 'lesson' : 'exploring'}`;
    const r = await layoutReport(page);
    check(r.docScrollW <= r.innerW, `${tag}: no document horizontal overflow (${r.docScrollW} <= ${r.innerW})`);
    check(r.panelsOverflowX <= 0, `${tag}: panels no horizontal overflow (${r.panelsOverflowX})`);
    check(r.clipped.length === 0, `${tag}: nothing clipped or outside the window ${r.clipped.join(' | ')}`);
    log(`    ${tag}: board ${r.board.join('x')} navTop ${r.navTop} sheetBottom ${r.sheetBottom} nav ${JSON.stringify(r.navButtons)}`);
    if (lesson) {
        check(r.navButtons.length >= 2 && r.navButtons.every(b => b.bottom <= r.innerH + 1 && b.top >= 0), `${tag}: Nazaj/Naprej inside the window`);
        if (r.navButtons.length === 2) check(Math.abs(r.navButtons[0].w - r.navButtons[1].w) <= 1, `${tag}: Nazaj/Naprej equal width ${r.navButtons[0].w}/${r.navButtons[1].w}`);
    }
    if (options.shot) await page.screenshot({path: `${SHOTS}/${options.shot}.png`});
    check(errors.length === 0, `${tag}: console errors ${errors.length} ${errors.slice(0, 2).join(' || ')}`);
    await context.close();
}

// Tab order and focus visibility.
async function keyboardCase(browser, route, w, h, label, lesson) {
    const {context, page, errors} = await open(browser, route, {w, h, query: lesson ? 'phone=1&learn=1' : 'phone=1', touch: false});
    const tag = `${route.split('/').pop()} kbd ${label} ${lesson ? 'lesson' : 'exploring'}`;
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.mouse.click(1, 1);
    const seq = [];
    const bad = [];
    for (let i = 0; i < 60; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
            const el = document.activeElement;
            if (!el || el === document.body) return {group: 'body'};
            const r = el.getBoundingClientRect();
            const nav = document.querySelector('[data-phone="nav"]');
            const navRect = nav ? nav.getBoundingClientRect() : null;
            const navTop = navRect && r.left < navRect.right && r.right > navRect.left ? navRect.top : innerHeight;
            const group = el.closest('.phone-top-bar') ? 'topbar' : el.closest('#jgbox') ? 'board' : el.closest('.phone-handle-row') ? 'handle'
                : el.closest('.phone-tabs') ? 'tabs' : el.closest('.phone-panels') ? 'panel' : el.closest('.phone-nav') ? 'nav' : 'other';
            const cs = getComputedStyle(el);
            const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 || cs.boxShadow !== 'none';
            const inGroupNav = group === 'nav';
            const visible = r.top >= -1 && r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= (inGroupNav ? innerHeight : navTop) + 1 && r.height > 0;
            return {group, label: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 28), role: el.getAttribute('role') || el.tagName.toLowerCase(), visible, outline, y: Math.round(r.top)};
        });
        seq.push(info);
        if (info.group === 'body') break;
        if (!info.visible) bad.push(`${info.group}:${info.label} not visible (y ${info.y})`);
        if (!info.outline) bad.push(`${info.group}:${info.label} no focus indicator`);
    }
    const groups = seq.map(s => s.group).filter((g, i, all) => i === 0 || g !== all[i - 1]);
    log(`    ${tag}: order ${groups.join(' > ')} (${seq.length} stops)`);
    const expected = lesson ? ['topbar', 'board', 'handle', 'tabs', 'panel', 'nav'] : ['topbar', 'board', 'handle', 'tabs', 'panel'];
    const filtered = groups.filter(g => g !== 'other' && g !== 'body');
    const landscape = w > h;
    const wanted = landscape ? expected.filter(g => g !== 'handle') : expected;
    check(filtered.join() === wanted.join() || filtered.join() === wanted.filter(g => g !== 'board').join(), `${tag}: group order ${filtered.join(' > ')} (expected ${wanted.join(' > ')}, board optional)`);
    check(bad.length === 0, `${tag}: every stop visible with a focus indicator ${bad.slice(0, 6).join(' | ')}`);
    await page.screenshot({path: `${SHOTS}/kbd-${tag.replace(/[ ]/g, '-')}.png`});
    // Operate: "..." with Enter opens the menu, Escape returns focus.
    await page.focus('[data-phone="more-button"]');
    await page.keyboard.press('Enter');
    check(await page.evaluate(() => !!document.querySelector('.phone-menu')), `${tag}: Enter on the menu button opens the menu`);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    check(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-phone') === 'more-button' && !document.querySelector('.phone-menu')), `${tag}: Escape closes it and returns focus to the button`);
    // Tabs by arrows, handle by keys.
    await page.focus('.phone-tabs [role="tab"][aria-selected="true"]');
    const before = await page.evaluate(() => document.querySelector('.phone-tabs [role="tab"][aria-selected="true"]').textContent);
    await page.keyboard.press('ArrowRight');
    const after = await page.evaluate(() => document.querySelector('.phone-tabs [role="tab"][aria-selected="true"]').textContent);
    check(before !== after, `${tag}: arrow key moves the tab ("${before}" -> "${after}")`);
    if (!landscape) {
    await page.focus('.phone-handle');
    const h0 = await page.evaluate(() => document.querySelector('[data-phone="sheet"]').getAttribute('data-height'));
    await page.keyboard.press('ArrowUp');
    await sleep(300);
    const h1 = await page.evaluate(() => document.querySelector('[data-phone="sheet"]').getAttribute('data-height'));
    check(h0 !== h1, `${tag}: handle ArrowUp changes the height (${h0} -> ${h1})`);
    }
    if (lesson) {
        await page.focus('[data-phone="next"]');
        const c0 = await page.evaluate(() => document.querySelector('[data-phone="counter"]').textContent);
        await page.keyboard.press('Enter');
        await sleep(500);
        const c1 = await page.evaluate(() => document.querySelector('[data-phone="counter"]').textContent);
        check(c0 !== c1, `${tag}: Enter on Naprej advances ("${c0}" -> "${c1}")`);
        await page.focus('[data-phone="prev"]');
        await page.keyboard.press('Space');
        await sleep(500);
        const c2 = await page.evaluate(() => document.querySelector('[data-phone="counter"]').textContent);
        check(c2 === c0, `${tag}: Space on Nazaj returns ("${c2}")`);
    }
    check(errors.length === 0, `${tag}: console errors ${errors.length} ${errors.slice(0, 2).join(' || ')}`);
    await context.close();
}

async function englishWalk(browser, route) {
    const {context, page, errors} = await open(browser, route, {w: 360, h: 740, query: 'phone=1&learn=1', lang: 'en'});
    const tag = `${route.split('/').pop()} EN 360x740`;
    check(await page.evaluate(() => /Back|Next|Previous/i.test(document.querySelector('[data-phone="nav"]').textContent)), `${tag}: nav row is English (${await page.evaluate(() => document.querySelector('[data-phone="nav"]').textContent.trim())})`);
    let presses = 0; let clippedAll = [];
    for (;;) {
        const r = await layoutReport(page);
        clippedAll = clippedAll.concat(r.clipped);
        if (r.navButtons.length === 2 && Math.abs(r.navButtons[0].w - r.navButtons[1].w) > 1) clippedAll.push(`unequal nav ${JSON.stringify(r.navButtons)}`);
        if (r.docScrollW > r.innerW) clippedAll.push('doc overflow');
        if (presses === 2) await page.screenshot({path: `${SHOTS}/en-${route.split('/').pop()}-360x740-lesson.png`});
        const label = await page.evaluate(() => document.querySelector('[data-phone="next"]').textContent.trim());
        if (/Finish|Done/i.test(label) || presses > 60) break;
        await page.click('[data-phone="next"]');
        presses++;
        await sleep(400);
    }
    check(clippedAll.length === 0, `${tag}: walked ${presses} frames, nothing clipped, nav equal width ${clippedAll.slice(0, 4).join(' | ')}`);
    // Untranslated Slovenian letters in phone chrome.
    const leftover = await page.evaluate(() => [...document.querySelectorAll('.phone-presenter button, .phone-presenter [role="tab"], .phone-top-bar')].map(e => e.textContent.trim()).filter(t => /[čšž]/i.test(t)));
    check(leftover.length === 0, `${tag}: no Slovenian letters in phone chrome ${leftover.join(' | ')}`);
    check(errors.length === 0, `${tag}: console errors ${errors.length} ${errors.slice(0, 2).join(' || ')}`);
    await context.close();
}

(async () => {
    const browser = await chromium.launch();
    for (const route of ROUTES) {
        for (const lesson of [false, true]) {
            await sizeCase(browser, route, 320, 640, '320x640', {lesson, shot: lesson ? `320x640-${route.split('/').pop()}-lesson` : undefined});
            await sizeCase(browser, route, 360, 740, '360x740 200%text', {lesson, zoomText: true, shot: lesson ? `text200-${route.split('/').pop()}-lesson` : undefined});
            await sizeCase(browser, route, 320, 640, '320x640 200%text', {lesson, zoomText: true});
            await sizeCase(browser, route, 844, 390, '844x390', {lesson, shot: lesson ? `844x390-${route.split('/').pop()}-lesson` : undefined});
            await sizeCase(browser, route, 640, 400, '640x400 (1280x800 at 200% zoom)', {lesson});
        }
        for (const lesson of [false, true]) {
            await keyboardCase(browser, route, 390, 844, '390x844', lesson);
            await keyboardCase(browser, route, 640, 400, '640x400', lesson);
        }
        await englishWalk(browser, route);
    }
    fs.writeFileSync('docs/reviews/phone-workspace/notes/3e-checks-browser.txt', out.join('\n') + '\n');
    log(failures === 0 ? 'ALL OK' : `${failures} FAILURES`);
    await browser.close();
})();
