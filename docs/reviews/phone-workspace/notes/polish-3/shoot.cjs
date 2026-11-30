// Shoots the phone sheet on the Orodja tab and the Taylor Razlaga tab. Usage: node shoot.cjs <base> <outdir>
const {chromium} = require('@playwright/test');
const path = require('path');
const [base, out] = process.argv.slice(2);
(async () => {
    const browser = await chromium.launch({headless: true});
    const ctx = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5});
    const page = await ctx.newPage();
    await page.goto(`${base}/bezier/decasteljau`, {waitUntil: 'networkidle'});
    await page.waitForTimeout(1200);
    await page.locator('[data-phone="tab-tools"]').tap();
    await page.waitForTimeout(600);
    await page.locator('[data-phone="sheet"]').screenshot({path: path.join(out, 'tools-sheet.png')});
    await page.goto(`${base}/analysis/taylor`, {waitUntil: 'networkidle'});
    await page.waitForTimeout(1200);
    await page.locator('[data-phone="sheet"]').screenshot({path: path.join(out, 'taylor-sheet.png')});
    await browser.close();
})();
