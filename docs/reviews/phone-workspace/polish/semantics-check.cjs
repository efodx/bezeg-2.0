// Browser check of the phone rows' shared range semantics at 390x844 against a preview on 4499.
const {chromium} = require('@playwright/test');
const base = 'http://127.0.0.1:4499/bezeg-2.0';

(async () => {
    const browser = await chromium.launch({headless: true});
    const ctx = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    for (const [route, key, steps] of [['simson-line', 'simson-t', 'cyclic'], ['simson-line', 'simson-epsilon', 'stops'], ['probability/binomial-normal', 'binomial-p', 'entry']]) {
        await page.goto(`${base}/${route}`, {waitUntil: 'networkidle'});
        await page.waitForTimeout(1000);
        const tab = page.locator('[data-phone="tab-params"]').first();
        if (await tab.count()) await tab.tap();
        await page.waitForTimeout(400);
        const row = page.locator(`[data-param-key="${key}"]`).first();
        if (!(await row.count())) {
            console.log(route, key, 'ROW MISSING', page.url(), await page.locator('[data-phone^="tab-"]').evaluateAll(e => e.map(x => x.getAttribute('data-phone'))),
                await page.locator('[data-param-key]').evaluateAll(e => e.map(x => x.getAttribute('data-param-key'))));
            continue;
        }
        const slider = row.getByRole('slider');
        const field = row.getByRole('textbox');
        const val = async () => field.inputValue();
        const out = [await val()];
        if (steps === 'cyclic') {
            await slider.focus();
            await field.fill('360'); await field.press('Enter'); out.push(await val());
            await row.getByRole('button').nth(1).tap(); out.push(await val());
            await row.getByRole('button').nth(0).tap(); out.push(await val());
            await slider.focus(); await slider.press('ArrowRight'); out.push(await val());
        } else if (steps === 'stops') {
            await slider.focus();
            await slider.press('ArrowRight'); out.push(await val());
            await row.getByRole('button').nth(1).tap(); out.push(await val());
            await row.getByRole('button').nth(0).tap(); out.push(await val());
            await field.fill('0,04'); await field.press('Enter'); out.push(await val());
        } else {
            await field.fill('0,1234'); await field.press('Enter'); out.push(await val());
        }
        console.log(route, key, steps, JSON.stringify(out));
    }
    console.log('console errors:', JSON.stringify(errors));
    await browser.close();
})();
