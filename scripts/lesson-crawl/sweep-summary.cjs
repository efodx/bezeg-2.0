// Summarises card-covers-content findings: node sweep-summary.cjs <outDir> [minCurvePct=70]
// Prints counts, then per example: card | object | steps where covered. Curves count only at minCurvePct and above;
// pure numerals were already dropped by the crawl.
const fs = require('fs'), path = require('path');
const dir = process.argv[2], minPct = Number(process.argv[3] || 70);
let frames = 0, examples = 0, flaggedFrames = 0;
const byEx = new Map(), flaggedSteps = new Set(), realSteps = new Set();
for (const c of fs.readdirSync(dir)) {
    const s = path.join(dir, c, 'summary.json'); if (!fs.existsSync(s)) continue;
    const sum = JSON.parse(fs.readFileSync(s, 'utf8'));
    sum.results.forEach(r => { frames += r.frames; examples++; });
    for (const l of fs.readFileSync(path.join(dir, c, 'findings.jsonl'), 'utf8').split('\n').filter(Boolean)) {
        const f = JSON.parse(l);
        if (f.kind !== 'card-covers-content') continue;
        flaggedFrames++;
        const ex = f.example.replace(/^lesson\./, '');
        const step = Number((f.frame.match(/Korak (\d+)\//) || [0, 0])[1]);
        flaggedSteps.add(`${ex}#${step}`);
        for (const part of f.detail.split(' || ')) {
            const m = part.match(/^(\S+): \d+ \[(.*)\]$/); if (!m) continue;
            for (const o of m[2].split('; ')) {
                const pm = o.match(/ (\d+)%$/);
                if (pm && Number(pm[1]) < minPct) continue;
                realSteps.add(`${ex}#${step}`);
                const k = `${m[1]} | ${o}`;
                const map = byEx.get(ex) || new Map(); byEx.set(ex, map);
                (map.get(k) || map.set(k, new Set()).get(k)).add(step);
            }
        }
    }
}
console.log(`examples ${examples} frames ${frames} flaggedFrames ${flaggedFrames} flaggedSteps ${flaggedSteps.size} stepsAfterFilter ${realSteps.size}`);
for (const [ex, map] of byEx) { console.log(ex); for (const [k, st] of map) console.log(`   ${k} | steps ${[...st].sort((a, b) => a - b).join(',')}`); }
