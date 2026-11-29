// Slice 3d browser check (run: node docs/reviews/phone-workspace/notes/3d-check.cjs against `just preview 4494`).
const {chromium} = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:4494/bezeg-2.0';
const ROUTES = ['analysis/taylor', 'bezier/decasteljau'];
const SIZES = [[360, 740], [390, 844]];
const SHOTS = 'docs/reviews/phone-workspace/shots/3d';
fs.mkdirSync(SHOTS, {recursive: true});
const out = [];
const log = (...args) => { const line = args.join(' '); out.push(line); console.log(line); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
const check = (ok, message) => { if (!ok) failures++; log(ok ? 'ok  ' : 'FAIL', message); };

const snapshot = page => page.evaluate(() => {
    const phone = name => document.querySelector(`[data-phone="${name}"]`);
    const board = document.getElementById('jgbox').getBoundingClientRect();
    const sheet = phone('sheet');
    const sheetRect = sheet.getBoundingClientRect();
    // Every visible point of the board must lie inside the board's own rectangle (the proxy for the frame's view marks).
    const jb = Object.values(window.JXG.boards).find(b => b.containerObj === document.getElementById('jgbox'));
    const box = jb.getBoundingBox();
    const outside = [];
    for (const el of Object.values(jb.objects)) {
        if (el.elType !== 'point' || !el.evalVisProp('visible')) continue;
        if (!(el.evalVisProp('size') >= 2)) continue;
        const x = el.X(), y = el.Y();
        if (!isFinite(x) || !isFinite(y)) continue;
        if (x < box[0] || x > box[2] || y > box[1] || y < box[3]) outside.push(`${el.name || el.id}(${x.toFixed(2)},${y.toFixed(2)})`);
    }
    const tab = document.querySelector('[role="tab"][aria-selected="true"]');
    return {
        scrollY: window.scrollY, scrollX: window.scrollX,
        board: [board.x, board.y, board.width, board.height].map(Math.round).join(','),
        sheet: sheet.getAttribute('data-height'), sheetH: Math.round(sheetRect.height), tab: tab && tab.getAttribute('data-phone'),
        counter: phone('counter') ? phone('counter').textContent : '', next: phone('next') ? phone('next').textContent.trim() : '',
        outside,
    };
});

async function bodyLines(page) {
    return page.evaluate(() => {
        const text = document.querySelector('[data-phone="lesson-text"]');
        const panels = document.querySelector('.phone-panels') || text.parentElement;
        const view = panels.getBoundingClientRect();
        const heading = text.querySelector('h3, h2');
        const top = heading ? heading.getBoundingClientRect().bottom : text.getBoundingClientRect().top;
        const tops = [];
        const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (heading && heading.contains(node) || !node.textContent.trim()) continue;
            const range = document.createRange(); range.selectNodeContents(node);
            for (const r of range.getClientRects()) {
                if (r.height < 4 || r.top < top - 1 || r.bottom > view.bottom + 1 || r.top < view.top) continue;
                if (!tops.some(t => Math.abs(t - r.top) < 6)) tops.push(r.top);
            }
        }
        return {lines: tops.length, view: [Math.round(view.top), Math.round(view.bottom)]};
    });
}

(async () => {
    const browser = await chromium.launch();
    for (const route of ROUTES) for (const [w, h] of SIZES) {
        const tag = `${route.split('/').pop()} ${w}x${h}`;
        const context = await browser.newContext({viewport: {width: w, height: h}, hasTouch: true, isMobile: true, deviceScaleFactor: 2});
        const page = await context.newPage();
        const errors = [];
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('pageerror', e => errors.push(String(e)));
        await page.goto(`${BASE}/${route}?phone=1&learn=1`);
        await page.waitForSelector('[data-phone="next"]', {timeout: 30000});
        await sleep(2000);
        const lines = await bodyLines(page);
        check(lines.lines >= 4, `${tag}: ${lines.lines} body lines at rest below the heading (panel ${lines.view})`);
        const first = await snapshot(page);
        const rows = [first];
        log(`${tag} start`, JSON.stringify(first)); await page.screenshot({path: `${SHOTS}/${tag.replace(/[ ]/g, '-')}-frame0.png`});
        const _tapShots = [];
        let presses = 0;
        const _finish = first.next;
        for (;;) {
            const before = await snapshot(page);
            if (/Končaj|Finish|Done/i.test(before.next) && presses > 0) break;
            await page.touchscreen.tap(...(await page.evaluate(() => { const r = document.querySelector('[data-phone="next"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })));
            presses++;
            await sleep(700);
            const after = await snapshot(page);
            rows.push(after);
            if (presses === 4 || presses === 8) { await page.screenshot({path: `${SHOTS}/${tag.replace(/[ ]/g, '-')}-frame${presses}.png`}); }
            if (presses > 80) break;
        }
        log(`${tag} forward presses ${presses}, last counter ${rows[rows.length - 1].counter}`);
        // Back with Nazaj.
        let backs = 0;
        while (backs < presses) {
            const disabled = await page.evaluate(() => document.querySelector('[data-phone="prev"]').disabled);
            if (disabled) break;
            await page.touchscreen.tap(...(await page.evaluate(() => { const r = document.querySelector('[data-phone="prev"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })));
            backs++;
            await sleep(500);
            rows.push(await snapshot(page));
        }
        check(backs === presses, `${tag}: Nazaj ${backs} times returns to the first frame (forward ${presses})`);
        const scrolled = rows.filter(r => r.scrollY !== 0 || r.scrollX !== 0).length;
        const boardMoved = new Set(rows.map(r => r.board)).size;
        const heights = new Set(rows.map(r => r.sheet));
        const outsides = rows.map((r, i) => r.outside.length ? `#${i} ${r.counter}: ${r.outside.join(' ')}` : null).filter(Boolean);
        check(scrolled === 0, `${tag}: window never scrolled (${scrolled} of ${rows.length} reads)`);
        check(boardMoved === 1, `${tag}: board rect constant (${boardMoved} distinct: ${[...new Set(rows.map(r => r.board))].join(' | ')})`);
        check(heights.size === 1, `${tag}: sheet height constant (${[...heights].join(',')})`);
        check(outsides.length === 0, `${tag}: all visible points inside the board (${outsides.length} frames with points outside)${outsides.length ? '\n    ' + outsides.slice(0, 8).join('\n    ') : ''}`);
        check(errors.length === 0, `${tag}: console errors ${errors.length} ${errors.slice(0, 3).join(' || ')}`);
        await context.close();
    }
    await browser.close();
    fs.writeFileSync('docs/reviews/phone-workspace/notes/3d-checks-walk.txt', out.join('\n') + '\n');
    log(failures === 0 ? 'ALL OK' : `${failures} FAILURES`);
})();
