// Prints every chapter from the union of active-level Learn collections and its example-link count.
const {chromium} = require('playwright');

const levels = ['foundations', 'secondary', 'university'];
const deadlineMs = 120_000;

(async () => {
    const base = process.argv[2] || 'http://localhost:4399';
    const deadline = Date.now() + deadlineMs;
    const browser = await chromium.launch();
    const chapterIds = new Set();
    const chapters = new Map();
    const remainingTimeout = () => {
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error(`Lesson crawl exceeded its ${deadlineMs}ms deadline`);
        return remaining;
    };

    try {
        for (const level of levels) {
            const context = await browser.newContext();
            try {
                await context.addInitScript(selectedLevel => {
                    localStorage.setItem('bezeg-2.0:bezeg-learning-level', selectedLevel);
                }, level);
                const page = await context.newPage();
                page.setDefaultNavigationTimeout(remainingTimeout());
                await page.goto(`${base}/bezeg-2.0/learn?topics=all`, {waitUntil: 'networkidle', timeout: remainingTimeout()});
                const ids = await page.$$eval('.learning-family[id]', rows => rows.map(row => row.id));
                if (ids.length === 0) throw new Error(`The ${level} All topics page rendered no chapters; check level choice and page readiness`);
                ids.forEach(id => chapterIds.add(id));
            } finally {
                await context.close();
            }
        }

        if (chapterIds.size === 0) throw new Error('The active-level indexes produced no chapters');
        const context = await browser.newContext();
        try {
            const page = await context.newPage();
            for (const id of chapterIds) {
                page.setDefaultNavigationTimeout(remainingTimeout());
                await page.goto(`${base}/bezeg-2.0/learn/${id}`, {waitUntil: 'networkidle', timeout: remainingTimeout()});
                const sections = await page.locator('.chapter-section').count();
                if (sections === 0) throw new Error(`Chapter ${id} rendered no sections`);
                const count = await page.$$eval('a[href*="example="]', links => new Set(links.map(link => link.getAttribute('href'))).size);
                chapters.set(id, count);
            }
        } finally {
            await context.close();
        }

        for (const [id, count] of chapters) console.log(id, count);
    } finally {
        await browser.close();
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
