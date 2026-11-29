const {test, expect} = require('@playwright/test');

for (const width of [390, 614, 1280]) {
    test(`Bernstein degree remains uncovered at ${width}px`, async ({page}) => {
        await page.setViewportSize({width, height: 1000});
        await page.goto('/bezeg-2.0/bernstein');
        // Wider than the phone boundary (700 px) the degree is the board count puck "Stopnja" (task 08 lane L57): a spinbutton
        // with a − and a + button. Inside it (390 and 614 px) it is the phone count row of the Parametri tab, which has the
        // same spinbutton and step buttons.
        const phone = width <= 700;
        const controls = phone
            ? page.locator('[data-phone="sheet"] [data-param-key="bernstein-degree"]')
            : page.locator('.puck-strip [data-puck-key="bernstein-degree"]');
        const field = controls.getByRole('spinbutton');
        await expect(field).toHaveAttribute('aria-valuenow', '1');
        const step = phone ? '.phone-param-step' : '.puck-step';
        const minus = controls.locator(step).first();
        const plus = controls.locator(step).last();

        const expectUncovered = async () => {
            await field.scrollIntoViewIfNeeded();
            const [inputBox, minusBox, plusBox] = await Promise.all([
                field.boundingBox(), minus.boundingBox(), plus.boundingBox(),
            ]);
            const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width &&
                a.y < b.y + b.height && b.y < a.y + a.height;
            expect(overlaps(inputBox, minusBox), 'minus does not cover the input').toBe(false);
            expect(overlaps(inputBox, plusBox), 'plus does not cover the input').toBe(false);
            const rowBox = await controls.locator(phone ? '.phone-param-control' : '.puck-stepper').boundingBox();
            for (const control of [field, minus, plus]) {
                const box = await control.boundingBox();
                // Phone targets are at least 44 x 44 px (acceptance criterion 1 of the phone workspace spec).
                if (phone) {
                    expect(box.width, 'phone target width').toBeGreaterThanOrEqual(44);
                    expect(box.height, 'phone target height').toBeGreaterThanOrEqual(44);
                }
                expect(box.x).toBeGreaterThanOrEqual(rowBox.x);
                expect(box.x + box.width).toBeLessThanOrEqual(rowBox.x + rowBox.width + 1);
                // --bezeg-control-height: 44 px on coarse pointers and at 700 px or narrower, 38 px on a wide fine-pointer view.
                // The puck is compact on a fine pointer (22 px step buttons, 11 px numeral): its own control size is not asserted here.
                expect(await control.evaluate(el => {
                    const rect = el.getBoundingClientRect();
                    return el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
                }), 'control remains pointer reachable when the row wraps').toBe(true);
            }
        };
        const value = () => field.getAttribute('aria-valuenow');
        const typeValue = async text => {
            await field.press('Enter');
            const entry = controls.getByRole('textbox');
            await entry.fill(text);
            await entry.press('Enter');
        };
        await expectUncovered();
        await plus.click();
        await expect(field).toHaveAttribute('aria-valuenow', '2');
        await typeValue('4');
        await expect(field).toHaveAttribute('aria-valuenow', '4');
        await field.press('ArrowUp');
        await expect(field).toHaveAttribute('aria-valuenow', '5');
        // Unavailable at the bound: aria-disabled and focusable; pressing it changes nothing.
        await expect(plus).toHaveAttribute('aria-disabled', 'true');
        await plus.focus();
        await page.keyboard.press('Enter');
        await expect(plus).toBeFocused();
        await expect(field).toHaveAttribute('aria-valuenow', '5');
        await minus.click();
        await expect(field).toHaveAttribute('aria-valuenow', '4');
        expect(await value()).toBe('4');

        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        await expectUncovered();
    });
}

// Slice 1a (spec decision 2): typing only edits a draft; Enter or blur commits it, Escape drops it.
// What reached the graph is read from the board itself: every visible point position and curve path.
async function boardSignature(page) {
    return page.locator('#jgbox').evaluate(container => {
        const board = Object.values(window.JXG?.boards || {}).find(candidate => candidate.container === container.id || candidate.containerObj === container);
        if (!board) throw new Error('main board missing');
        const rows = Object.values(board.objects || {}).filter(object => object.visProp?.visible !== false && object.visProp?.visible !== 'false')
            .flatMap(object => {
                if (object.elType === 'point') return [`point ${object.X().toFixed(5)} ${object.Y().toFixed(5)}`];
                const path = object.rendNode?.isConnected && object.rendNode.getAttribute?.('d');
                return path ? [`${object.elType} ${path}`] : [];
            });
        return rows.sort().join('\n');
    });
}
const settleFrames = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 150)))));
const modelValue = async field => Number(await field.getAttribute('aria-valuenow'));

// The degree puck holds a typed value in its entry field: it reaches the graph on Enter only, Escape drops it, and a value outside 0..5
// or a non-whole number is refused. (The puck has no blur commit: the entry stays open until Enter or Escape.)
test('a typed degree reaches the graph only on Enter, and Escape drops it', async ({page}) => {
    await page.goto('/bezeg-2.0/bernstein');
    const puck = page.locator('.puck-strip [data-puck-key="bernstein-degree"]');
    const field = puck.getByRole('spinbutton');
    await expect(field).toHaveAttribute('aria-valuenow', '1');
    const degree1 = await boardSignature(page);
    expect(degree1.length, 'the board has drawn objects').toBeGreaterThan(0);

    await field.press('Enter');
    const entry = puck.getByRole('textbox');
    await entry.fill('3');
    await settleFrames(page);
    expect(await boardSignature(page), 'typing alone leaves the graph').toBe(degree1);
    await entry.press('Enter');
    await expect(field).toHaveAttribute('aria-valuenow', '3');
    await expect.poll(() => boardSignature(page)).not.toBe(degree1);
    const degree3 = await boardSignature(page);

    await field.press('Enter');
    await entry.fill('9');
    await entry.press('Enter');
    await settleFrames(page);
    await expect(entry, 'a degree above 5 is refused and the entry stays open').toBeVisible();
    await expect(entry).toHaveAttribute('aria-invalid', 'true');
    expect(await boardSignature(page)).toBe(degree3);

    await entry.fill('2');
    await entry.press('Escape');
    await expect(field).toHaveAttribute('aria-valuenow', '3');
    await settleFrames(page);
    expect(await boardSignature(page), 'Escape dropped the draft').toBe(degree3);

    await field.press('Home');
    await expect(field).toHaveAttribute('aria-valuenow', '0');
    await field.press('End');
    await expect(field).toHaveAttribute('aria-valuenow', '5');
});

// The Parameter reza puck (symbol t, id subdivision-t) of /bezier/subdivision-2: range 0.01..0.99, step 0.01, big step 0.1.
// Plain arrows take the small step, Shift+Arrow, PageUp and PageDown the big step, and the value stops at the limits.
test('Shift+Arrow, PageUp and PageDown take the big step on the Parameter reza puck and stop at the limits', async ({page}) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/bezeg-2.0/bezier/subdivision-2');
    const puck = page.getByRole('slider', {name: /Parameter reza/});
    await expect(puck).toBeVisible();
    const range = await puck.evaluate(el => ({min: Number(el.getAttribute('aria-valuemin')), max: Number(el.getAttribute('aria-valuemax')), value: Number(el.getAttribute('aria-valuenow'))}));
    const step = 0.01;
    const big = 0.1;
    expect(range.min).toBeCloseTo(0.01, 6);
    expect(range.max).toBeCloseTo(0.99, 6);
    expect(range.value).toBeCloseTo(0.5, 6);
    const start = await boardSignature(page);
    expect(start.length, 'the board has drawn objects').toBeGreaterThan(0);

    const value = () => modelValue(puck);
    await puck.focus();
    await puck.press('ArrowRight');
    await expect.poll(value).toBeCloseTo(range.value + step, 6);
    await puck.press('Shift+ArrowRight');
    await expect.poll(value).toBeCloseTo(range.value + step + big, 6);
    await puck.press('PageUp');
    await expect.poll(value).toBeCloseTo(range.value + step + 2 * big, 6);
    await puck.press('PageDown');
    await puck.press('Shift+ArrowLeft');
    await expect.poll(value).toBeCloseTo(range.value + step, 6);
    await puck.press('ArrowUp');
    await expect.poll(value).toBeCloseTo(range.value + 2 * step, 6);
    await puck.press('Shift+ArrowDown');
    await expect.poll(value).toBeCloseTo(range.value + 2 * step - big, 6);
    await puck.press('ArrowLeft');
    await puck.press('ArrowDown');
    await expect.poll(value).toBeCloseTo(range.value - big, 6);
    expect(await boardSignature(page), 'the graph follows the puck').not.toBe(start);

    for (let i = 0; i < 12; i++) await puck.press('PageUp');
    await expect.poll(value).toBeCloseTo(range.max, 6);
    await puck.press('PageUp');
    await puck.press('Shift+ArrowRight');
    await settleFrames(page);
    expect(await value(), 'the puck stops at its maximum').toBeCloseTo(range.max, 6);
    const atMax = await boardSignature(page);
    for (let i = 0; i < 12; i++) await puck.press('PageDown');
    await expect.poll(value).toBeCloseTo(range.min, 6);
    await puck.press('PageDown');
    await puck.press('Shift+ArrowLeft');
    await settleFrames(page);
    expect(await value(), 'the puck stops at its minimum').toBeCloseTo(range.min, 6);
    expect(await boardSignature(page), 'the graph moved with the puck').not.toBe(atMax);

    // Enter opens the typed-value field; it commits on Enter and refuses a value outside the range.
    await puck.press('Enter');
    const field = page.getByRole('textbox', {name: /Vnesi vrednost/});
    await field.fill('0,7');
    await field.press('Enter');
    await expect.poll(value).toBeCloseTo(0.7, 6);
    expect(errors, 'no page error at the limits').toEqual([]);
});
