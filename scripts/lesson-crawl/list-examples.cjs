// Prints `<chapter> <route> <example>` for every example link of the given chapters: node list-examples.cjs <base> <chapter>...
const {chromium} = require('playwright');
(async () => {
    const [base, ...chapters] = process.argv.slice(2);
    const b = await chromium.launch(); const p = await b.newPage();
    for (const c of chapters) {
        await p.goto(`${base}/bezeg-2.0/learn/${c}`, {waitUntil: 'networkidle'});
        const hs = [...new Set(await p.$$eval('a[href*="example="]', as => as.map(a => a.getAttribute('href'))))];
        for (const h of hs) { const u = new URL(h, base); console.log(c, u.pathname.replace(/\/$/, '').split('/').pop(), u.searchParams.get('example')); }
    }
    await b.close();
})();
