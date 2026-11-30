// Round-1 polish: "-after" shots, a desktop check and a computed-style probe. Usage: node after.cjs [filter]
// Starts `just preview 4498` itself and stops it (process tree) when done.
const {chromium} = require('@playwright/test');
const {spawn, execSync} = require('child_process');
const path = require('path');
const out = path.join(__dirname, 'shots');
const base = 'http://127.0.0.1:4498/bezeg-2.0';
const only = process.argv[2];

const phone = (browser, width, height) => browser.newContext({viewport: {width, height}, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5});
const tap = async (page, sel) => { const l = page.locator(sel).first(); if (await l.count()) { await l.tap().catch(() => {}); await page.waitForTimeout(450); return true; } return false; };
const open = async (ctx, route) => { const page = await ctx.newPage(); await page.goto(`${base}/${route}`, {waitUntil: 'networkidle'}); await page.waitForTimeout(1200); return page; };
const snap = (page, name, opts = {}) => page.screenshot({path: path.join(out, `${name}-after.png`), ...opts});
const full = async page => { await tap(page, '[data-phone="sheet-taller"]'); await tap(page, '[data-phone="sheet-taller"]'); };

const jobs = {
    async tabs(browser) {
        for (const [size, w, h] of [['s390', 390, 844], ['s360', 360, 740], ['l844', 844, 390]]) {
            for (const route of ['curve-geometry/curvature', 'analysis/taylor', 'bezier/decasteljau', 'bspline/deboor']) {
                const key = route.replace(/\//g, '-');
                const ctx = await phone(browser, w, h); const page = await open(ctx, route);
                await snap(page, `${size}-${key}-rest`);
                for (const t of ['tab-params', 'tab-readouts', 'tab-tools']) {
                    await tap(page, `[data-phone="${t}"]`); await snap(page, `${size}-${key}-${t}`);
                    if (size !== 'l844') { await full(page); await snap(page, `${size}-${key}-${t}-full`); await tap(page, '[data-phone="sheet-shorter"]'); await tap(page, '[data-phone="sheet-shorter"]'); }
                }
                await tap(page, '[data-phone="more-button"]'); await snap(page, `${size}-${key}-menu`);
                await ctx.close();
            }
        }
    },
    async fix(browser) {
        for (const [size, w, h, route, t] of [['s390', 390, 844, 'bezier/decasteljau', 'tab-tools'], ['s360', 360, 740, 'bezier/decasteljau', 'tab-tools'],
            ['s390', 390, 844, 'analysis/taylor', 'tab-readouts'], ['s360', 360, 740, 'analysis/taylor', 'tab-readouts']]) {
            const key = route.replace(/\//g, '-');
            const ctx = await phone(browser, w, h); const page = await open(ctx, route);
            await tap(page, `[data-phone="${t}"]`); await full(page); await snap(page, `${size}-${key}-${t}-full`);
            await ctx.close();
        }
    },
    async lesson(browser) {
        let ctx = await phone(browser, 390, 844); let page = await open(ctx, 'analysis/taylor?learn=1');
        await snap(page, 's390-analysis-taylor-L0');
        for (let i = 0; i < 22; i++) { await tap(page, '[data-phone="next"]'); }
        await snap(page, 'lesson-390-closing-card');
        await ctx.close();
        ctx = await phone(browser, 390, 844); page = await open(ctx, 'analysis/taylor?learn=1');
        for (let i = 0; i < 6; i++) await tap(page, '[data-phone="next"]');
        await page.locator('.phone-param-step').nth(1).tap().catch(() => {}); await page.locator('.phone-param-step').nth(1).tap().catch(() => {});
        await page.waitForTimeout(500); await snap(page, 'lesson-390-restore');
        await tap(page, '[data-phone="more-button"]'); await snap(page, 'lesson-390-menu');
        await ctx.close();
        ctx = await phone(browser, 360, 740); page = await open(ctx, 'analysis/taylor?learn=1');
        for (let i = 0; i < 7; i++) await tap(page, '[data-phone="next"]');
        await snap(page, 's360-analysis-taylor-L7'); await ctx.close();
    },
    async desktop(browser) {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        for (const [name, route] of [['desktop-taylor', 'analysis/taylor'], ['desktop-taylor-lesson', 'analysis/taylor?learn=1']]) {
            const page = await open(ctx, route); await snap(page, name);
            const stats = await page.evaluate(() => {
                let rules = 0, matching = 0; const hits = [];
                for (const sheet of document.styleSheets) {
                    let list; try { list = sheet.cssRules; } catch { continue; }
                    const walk = cssRules => { for (const rule of cssRules) {
                        if (rule.cssRules && !rule.selectorText) { walk(rule.cssRules); continue; }
                        if (!rule.selectorText || !/phone-|is-phone/.test(rule.selectorText)) continue;
                        rules++;
                        try { if (document.querySelector(rule.selectorText)) { matching++; hits.push(rule.selectorText); } } catch { /* unsupported selector */ }
                    } };
                    walk(list);
                }
                return {rules, matching, hits: hits.slice(0, 5)};
            });
            console.log(name, JSON.stringify(stats));
            await page.close();
        }
        await ctx.close();
    },
};

(async () => {
    const server = spawn('just', ['preview', '4498'], {shell: true, stdio: 'ignore'});
    try {
        for (let i = 0; i < 60; i++) { try { const r = await fetch(`${base}/`); if (r.ok) break; } catch { /* not yet */ } await new Promise(r => setTimeout(r, 1000)); }
        const browser = await chromium.launch({headless: true});
        for (const name of Object.keys(jobs).filter(n => !only || n === only)) await jobs[name](browser);
        await browser.close();
    } finally {
        try { execSync(`taskkill /pid ${server.pid} /T /F`, {stdio: 'ignore'}); } catch { /* already gone */ }
    }
})();
