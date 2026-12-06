const {test, expect} = require('@playwright/test');
const {failOnRuntimeErrors, noHorizontalOverflow, phoneMoreButton} = require('./lesson-smoke-helpers.cjs');
const {levelStorageKey, settings, useLearningLevel} = require('./settings-smoke-helpers.cjs');

const home = '/bezeg-2.0';
const learn = `${home}/learn`;
const catalog = `${home}/demonstrations`;
const brand = page => page.locator('.app-brand');
const savedLevel = page => page.evaluate(key => localStorage.getItem(key), levelStorageKey);
const inEnglish = page => page.addInitScript(() => localStorage.setItem('bezeg-2.0:bezeg-language', 'en'));
const chooserTitle = /Choose a learning level/i;

failOnRuntimeErrors();

for (const route of [`${home}/`, learn, catalog]) {
    test(`a first visit to ${route} offers levels in the chosen language`, async ({page}) => {
        await page.goto(route);
        const language = page.getByRole('combobox', {name: 'Jezik'});
        await expect(language).toHaveValue('sl');
        await expect(brand(page)).toHaveText('Bezeg');
        expect(await savedLevel(page)).toBeNull();

        await language.selectOption('en');
        await expect(page.getByRole('heading', {name: chooserTitle})).toBeVisible();
        for (const name of [/School foundations/i, /Secondary school/i, /University/i]) {
            await expect(page.getByRole('button', {name})).toBeVisible();
        }
        await page.getByRole('button', {name: /Secondary school/i}).click();
        await expect(page).toHaveURL(new RegExp(`${home}/?$`));
        await expect(page.getByRole('heading', {level: 1, name: 'Mathematics you can move.'})).toBeVisible();
        await expect(brand(page)).toHaveAttribute('href', home);
        expect(await savedLevel(page)).toBe('secondary');

        await page.reload();
        await expect(page.getByRole('main').getByRole('link', {name: /Matura revision/i})).toBeVisible();
        await expect(page.getByRole('heading', {name: chooserTitle})).toHaveCount(0);
    });
}

test.describe('Settings at 310px', () => {
    test.use({viewport: {width: 310, height: 740}, hasTouch: true});

    test('keyboard and touch can reopen the chooser and switch the level independently of language', async ({page}) => {
        await inEnglish(page);
        await page.goto(home);
        await page.getByRole('button', {name: /University/i}).tap();
        await expect(brand(page)).toContainText('UNI');

        const dropdown = settings(page);
        await dropdown.press('Enter');
        const level = page.getByRole('button', {name: /Learning level.*University/i});
        await expect(level).toBeVisible();
        await expect(page.getByRole('combobox', {name: 'Language'})).toHaveValue('en');
        await noHorizontalOverflow(page);
        for (const target of [dropdown, level, page.getByRole('combobox', {name: 'Language'})]) {
            expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        }

        await level.press('Enter');
        const chooser = page.getByRole('dialog');
        await expect(chooser).toBeVisible();
        await expect(chooser.getByRole('button', {name: /University.*Current/i})).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(chooser).toHaveCount(0);
        await expect(dropdown).toBeFocused();

        await dropdown.tap();
        await page.getByRole('combobox', {name: 'Language'}).selectOption('sl');
        expect(await savedLevel(page)).toBe('university');
        const panel = page.locator('#app-settings-panel');
        await expect(panel).toBeVisible();
        const bounds = await panel.boundingBox();
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(310);
        await noHorizontalOverflow(page);
        await page.keyboard.press('Escape');
        await settings(page).tap();
        await page.getByRole('button', {name: /Učna raven/i}).tap();
        await page.getByRole('button', {name: /Srednja šola/i}).tap();
        await expect(brand(page)).toContainText('SŠ');
        await expect(page).toHaveURL(new RegExp(`${home}/?$`));
        expect(await savedLevel(page)).toBe('secondary');
        await noHorizontalOverflow(page);
    });

    test('a phone Demonstration can reopen the same chooser without leaving the graph', async ({page}) => {
        await inEnglish(page);
        await useLearningLevel(page, 'secondary');
        const route = `${home}/bezier/decasteljau`;
        await page.goto(route);
        const more = phoneMoreButton(page);
        await expect(page.locator('#jgbox')).toBeVisible();
        await more.tap();
        await page.getByRole('menuitem', {name: /Learning level.*Secondary school/i}).tap();
        const chooser = page.getByRole('dialog');
        await expect(chooser.getByRole('button', {name: /Secondary school.*Current/i})).toBeVisible();
        await chooser.getByRole('button', {name: 'Cancel', exact: true}).tap();
        await expect(page).toHaveURL(route);
        await expect(more).toBeFocused();
        expect(await savedLevel(page)).toBe('secondary');
    });
});

test('shared chapter, section, Demonstration and Guided example links work before choosing a level', async ({page}) => {
    await inEnglish(page);
    await page.goto(`${learn}/bezier-curves`);
    await expect(page.locator('.chapter-section').first()).toBeVisible();
    await page.goto(`${learn}/bezier-curves#parameter`);
    await expect(page.locator('#parameter')).toBeInViewport();
    await page.goto(`${home}/bezier/curve`);
    await expect(page.locator('#jgbox')).toBeVisible();
    await page.goto(`${home}/bezier/curve?example=lesson.bezier-curves.control-points.bezier`);
    await expect(page.locator('.guided-lesson')).toBeVisible();
    await expect(page.getByRole('link', {name: 'Return to chapter'})).toHaveAttribute('href', `${learn}/bezier-curves#control-points`);
    expect(await savedLevel(page)).toBeNull();
    await page.locator('.app-header').getByRole('link', {name: 'Learning', exact: true}).click();
    await expect(page.getByRole('heading', {name: chooserTitle})).toBeVisible();
});

test('a Matura refresher preserves the level and its example returns to the exact section', async ({page}) => {
    await inEnglish(page);
    await page.goto(home);
    await page.getByRole('button', {name: /Secondary school/i}).click();
    await page.getByRole('main').getByRole('link', {name: /Matura revision/i}).click();
    await expect(page).toHaveURL(`${learn}?path=matura`);

    const refresher = `${learn}/functions-and-calculus?from=matura#function-rules`;
    await page.locator(`a[href="${refresher}"]`).click();
    await expect(page).toHaveURL(refresher);
    await expect(page.locator('#function-rules')).toBeInViewport();
    const example = page.locator('#function-rules .chapter-guided-lessons a[href*="example="]').first();
    await example.click();
    await expect(page.locator('.guided-lesson')).toBeVisible();
    await page.getByRole('link', {name: 'Return to chapter'}).click();
    await expect(page).toHaveURL(refresher);
    await expect(example).toBeFocused();
    await page.getByRole('link', {name: /Back to Matura revision/i}).click();
    await expect(page).toHaveURL(`${learn}?path=matura#functions`);
    expect(await savedLevel(page)).toBe('secondary');
});

test('Home, All topics and the full catalog follow the selected learning level', async ({page}) => {
    await inEnglish(page);
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto(home);
    await page.getByRole('button', {name: /Secondary school/i}).click();

    const carousel = page.getByRole('region', {name: 'A selection of demonstrations'});
    const choices = carousel.getByRole('group').getByRole('button');
    await expect(choices).toHaveCount(6);
    const homeRoutes = [];
    for (const choice of await choices.all()) {
        await choice.click();
        homeRoutes.push(await carousel.getByRole('link', {name: /^Open demonstration:/i}).getAttribute('href'));
    }
    expect(new Set(homeRoutes).size).toBe(6);
    expect(homeRoutes).not.toContain(`${home}/bernstein`);
    expect(homeRoutes).not.toContain(`${home}/complex-multiplication`);

    await page.locator('.app-header').getByRole('link', {name: 'Learning', exact: true}).click();
    await expect(page.getByText(/^Starting topics for Secondary school/i)).toBeVisible();
    await page.getByRole('link', {name: 'All topics', exact: true}).click();
    await expect(page).toHaveURL(`${learn}?topics=all`);
    await expect(page.locator('#school-function-graphs .learning-read')).toBeVisible();
    for (const id of ['foundations', 'complex-maps', 'bezier-patches']) {
        await expect(page.locator(`#${id} .learning-read`)).toHaveCount(0);
    }
    await page.locator('.app-header').getByRole('link', {name: 'Demonstrations'}).click();
    await expect(page).toHaveURL(catalog);
    const topics = page.getByRole('navigation', {name: 'Topic'});
    const cards = page.locator('.demonstrations-catalog-card');
    await expect(page.locator('#demonstration-card-function-transformation')).toBeVisible();
    const secondaryCount = await cards.count();
    expect(secondaryCount).toBeGreaterThanOrEqual(6);
    const catalogRoutes = await cards.locator('.demonstrations-catalog-graph').evaluateAll(links => links.map(link => link.getAttribute('href')));
    expect(catalogRoutes).toEqual(expect.arrayContaining(homeRoutes));
    const allTopics = topics.getByRole('button', {name: /^All topics \d+$/});
    await expect(allTopics).toHaveText(new RegExp(`^All topics\\s*${secondaryCount}$`));
    await expect(topics.getByRole('button', {name: /PH curves/})).toHaveCount(0);
    await expect(page.locator('#demonstration-card-bernstein, #demonstration-card-complex-multiplication')).toHaveCount(0);

    const search = page.getByRole('searchbox');
    for (const phrase of ['Bernstein polynomials', 'Complex multiplication']) {
        await search.fill(phrase);
        await expect(page.getByText('No matches', {exact: true})).toBeVisible();
        await page.locator('.demonstration-search-row').getByRole('button', {name: 'Clear search'}).click();
    }
    await topics.getByRole('button', {name: /^Functions and calculus \d+$/}).click();
    await expect(page).toHaveURL(/\?topic=%2Fbezeg-2\.0%2Ffunctions/);
    await allTopics.click();
    await expect(page).toHaveURL(catalog);
    await expect(cards).toHaveCount(secondaryCount);

    await page.goto(`${catalog}?topic=%2Fbezeg-2.0%2Fph&q=trigonometric&keep=yes#collection`);
    await expect(page).toHaveURL(`${catalog}?q=trigonometric&keep=yes#collection`);
    await expect(search).toHaveValue('trigonometric');
    await expect(allTopics).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#demonstration-card-trigonometric-functions')).toBeVisible();

    await settings(page).click();
    await page.getByRole('button', {name: /Learning level.*Secondary school/i}).click();
    await page.getByRole('dialog').getByRole('button', {name: /University/i}).click();
    await expect(page).toHaveURL(new RegExp(`${home}/?$`));
    expect(await savedLevel(page)).toBe('university');
    await page.getByRole('link', {name: 'All learning content'}).click();
    await expect(page.locator('#complex-maps .learning-read')).toBeVisible();
    await page.locator('.app-header').getByRole('link', {name: 'Demonstrations'}).click();
    await expect(page.locator('#demonstration-card-bernstein')).toBeVisible();
    await expect(page.locator('#demonstration-card-complex-multiplication')).toBeVisible();
    expect(await cards.count()).toBeGreaterThan(secondaryCount);
});

test('a secondary learner can open an excluded graph directly and browse the scoped switcher', async ({page}) => {
    await inEnglish(page);
    await useLearningLevel(page, 'secondary');
    const directGraph = `${home}/complex-multiplication`;
    await page.goto(directGraph);
    await expect(page.locator('#jgbox')).toBeVisible();
    const trigger = page.getByRole('button', {name: 'Switch demonstration'});
    await trigger.click();
    const picker = page.getByRole('dialog', {name: 'Switch demonstration'});
    await expect(picker.getByRole('searchbox')).toBeFocused();
    await expect(picker.locator('#demonstration-card-function-transformation')).toBeVisible();
    await expect(picker.locator('#demonstration-card-bernstein, #demonstration-card-complex-multiplication')).toHaveCount(0);
    await picker.getByRole('button', {name: 'Close'}).click();
    await expect(trigger).toBeFocused();
    await expect(page).toHaveURL(directGraph);

    await page.goto(`${learn}/foundations#reading-bernstein`);
    await expect(page.locator('#reading-bernstein')).toBeInViewport();
    expect(await savedLevel(page)).toBe('secondary');
});
