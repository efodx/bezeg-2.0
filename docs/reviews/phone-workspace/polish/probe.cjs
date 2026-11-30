// Probe: computed colour and tag of the Orodja headings (round-1 polish). Starts and stops its own preview on 4498.
const {chromium} = require('@playwright/test');
const {spawn, execSync} = require('child_process');
(async () => {
    const server = spawn('just', ['preview', '4498'], {shell: true, stdio: 'ignore'});
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:4498/bezeg-2.0/')).ok) break; } catch { /* not yet */ } await new Promise(r => setTimeout(r, 1000)); }
        const browser = await chromium.launch({headless: true});
        const ctx = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
        const page = await ctx.newPage();
        await page.goto('http://127.0.0.1:4498/bezeg-2.0/bezier/decasteljau', {waitUntil: 'networkidle'});
        await page.waitForTimeout(1000);
        await page.locator('[data-phone="tab-tools"]').tap();
        await page.waitForTimeout(500);
        const rows = await page.evaluate(() => Array.from(document.querySelectorAll("[data-phone=tab-panel]:not([hidden]) *")).filter(el => el.children.length === 0 && /^(Konstrukcija|Izbira krivulje)$/.test(el.textContent.trim()))
            .map(el => `${el.tagName}.${el.className} ${getComputedStyle(el).color} ${getComputedStyle(el).fontWeight} "${el.textContent.slice(0, 24)}"`));
        console.log(rows.join('\n'));
        await browser.close();
    } finally { try { execSync(`taskkill /pid ${server.pid} /T /F`, {stdio: 'ignore'}); } catch { /* gone */ } }
})();
