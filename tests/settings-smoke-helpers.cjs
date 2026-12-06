const {expect} = require('@playwright/test');

const levelStorageKey = 'bezeg-2.0:bezeg-learning-level';
const settings = page => page.getByText(/^(Settings|Nastavitve)$/).and(page.locator('.app-header :is(summary, button)'));

async function useLearningLevel(page, level = 'university') {
    await page.addInitScript(({key, value}) => localStorage.setItem(key, value), {key: levelStorageKey, value: level});
}

async function changeHeaderLanguage(page, language) {
    const dropdown = settings(page);
    await dropdown.click();
    const selector = page.locator('#bezeg-language');
    await selector.selectOption(language);
    await expect(selector).toHaveValue(language);
    if (await selector.isVisible()) await selector.press('Escape');
}

module.exports = {changeHeaderLanguage, levelStorageKey, settings, useLearningLevel};
