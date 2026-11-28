#!/usr/bin/env node
/**
 * Task 08 control audit (stream B): turns the raw runtime scan that `src/graphs/orodjaAudit.graphs.test.tsx` leaves in
 * `.command-logs/audit/orodja-scan.json` into `docs/reviews/ux-picks-app-wide/inventory/08-orodja-controls.{json,md}`.
 *
 *   just unit src/graphs/orodjaAudit.graphs.test.tsx   (writes the raw scan)
 *   node scripts/inventory/08-orodja-controls.cjs      (writes the list)
 *
 * Classes are a draft: an entry with `"decided": true` keeps its class and note when the file is regenerated.
 * The lesson check is a text match (label stem found in the demonstration's lesson files or chapter prose); it cannot
 * see a step that asks for the control without naming it.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const outDir = path.join(root, 'docs/reviews/ux-picks-app-wide/inventory');
const rawFile = path.join(root, '.command-logs/audit/orodja-scan.json');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

/** Demonstrations A owns (fuzz triage) or leaves to waves: audited, reported, not fixed here. */
const REPORT_ONLY = {
    circle: 'RationalBezierCurveCircleGraphN (A)', 'bspline-basis': 'bspline basis (A)', 'bspline-deboor': 'bspline deboor (A)',
    'curve-curvature': 'curve geometry (A, assumed id)', 'mechanics-descent': 'descent (A)', 'unit-circle': 'unit circle (A)',
    'prob-binomial-normal': 'binomial-normal (A)', 'counting-tree': 'counting tree (A)', waves: 'waves (not stream B)',
};
const SHELL_DISPLAY_MIN = 8; // a Prikaz item that many graphs render is the shell's, not the graph's

const inventory = JSON.parse(read('docs/reviews/ux-picks-app-wide/inventory/inventory.json')).demonstrations;
const scanned = JSON.parse(fs.readFileSync(rawFile, 'utf8'));
const inventoryIds = new Set(inventory.map(d => d.id));
const missing = [...inventoryIds].filter(id => !scanned.scans[id]);
const extra = Object.keys(scanned.scans).filter(id => !inventoryIds.has(id));

// Catalog text to keys, from sl.ts and its fragments.
const textToKeys = new Map();
const catalogFiles = ['src/localization/sl.ts', ...fs.readdirSync(path.join(root, 'src/localization/fragments')).map(f => 'src/localization/fragments/' + f)];
for (const file of catalogFiles) {
    for (const m of read(file).matchAll(/^\s*"?([a-z0-9_]+)"?:\s*"((?:[^"\\]|\\.)*)"\s*,?\s*$/gm)) {
        const text = m[2].replace(/\\"/g, '"');
        if (!textToKeys.has(text)) textToKeys.set(text, []);
        textToKeys.get(text).push(m[1]);
    }
}

const srcFiles = [];
(function walk(dir) {
    for (const e of fs.readdirSync(path.join(root, dir), {withFileTypes: true})) {
        const rel = dir + '/' + e.name;
        if (e.isDirectory()) walk(rel);
        else if (/\.tsx?$/.test(e.name) && !/\.test\.|testutil/.test(e.name)) srcFiles.push(rel);
    }
})('src/graphs');
(function walkInputs(dir) { for (const e of fs.readdirSync(path.join(root, dir))) if (/\.tsx$/.test(e) && !/test/.test(e)) srcFiles.push(dir + '/' + e); })('src/inputs');
const sourceCache = new Map();
const lines = file => { if (!sourceCache.has(file)) sourceCache.set(file, read(file).split('\n')); return sourceCache.get(file); };

/** The source line that renders the control: the inventory row of this demonstration with the label key, else the first use of the key. */
function locate(demo, label, kind) {
    if (kind === 'readout' || kind === 'legend') {
        const keys = textToKeys.get(label) ?? [];
        return findKey(keys, demo);
    }
    const keys = textToKeys.get(label.replace(/ #\d+$/, '')) ?? [];
    const rows = demo.controls.rows.filter(r => keys.includes(r.label));
    if (rows.length) return {file: rows[0].file, line: rows[0].line, labelKey: rows[0].label, param: paramNear(rows[0].file, rows[0].line)};
    return findKey(keys, demo);
}
function findKey(keys, demo) {
    if (!keys.length) return {};
    const preferred = [demo.graphFile, ...demo.sharedFiles, ...srcFiles];
    for (const file of preferred) {
        if (!file || !fs.existsSync(path.join(root, file))) continue;
        const ls = lines(file);
        for (let i = 0; i < ls.length; i++) {
            if (keys.some(k => ls[i].includes(`'${k}'`) || ls[i].includes(`"${k}"`))) return {file, line: i + 1, labelKey: keys[0], param: paramNear(file, i + 1)};
        }
    }
    return {labelKey: keys[0]};
}
function paramNear(file, line) {
    const ls = lines(file);
    for (let i = Math.max(0, line - 4); i < Math.min(ls.length, line + 3); i++) {
        const m = ls[i].match(/\b(?:param|puckParam|parameter)=\{?["']([A-Za-z0-9_.-]+)["']/);
        if (m) return m[1];
    }
    return undefined;
}

/** Lesson and chapter prose of one demonstration: [{file, line, text}]. */
function lessonText(demo) {
    const out = [];
    for (const file of [...new Set([...demo.lessons.map(l => l.file), ...demo.chapterFiles])]) {
        lines(file).forEach((text, i) => out.push({file, line: i + 1, text}));
    }
    lines('src/learning/content/familyChapters.ts').forEach((text, i) => {
        if (new RegExp(`^\\s*['"]?${demo.id.replace(/[-]/g, '\\-')}['"]?\\s*:`).test(text)) out.push({file: 'src/learning/content/familyChapters.ts', line: i + 1, text});
    });
    return out;
}
const SYMBOL = /^(?:[a-zα-ω][0-9₀-₉]*|\([^)]*\)|[a-zα-ωA-Z]\/[a-z])$/i;
function stem(label) {
    const words = label.replace(/ #\d+$/, '').split(/\s+/);
    while (words.length > 1 && SYMBOL.test(words[words.length - 1])) words.pop();
    return words.join(' ').toLowerCase();
}
function lessonEvidence(demo, label) {
    const s = stem(label);
    if (s.length < 4) return null;
    const hit = lessonText(demo).find(l => l.text.toLowerCase().includes(s));
    if (!hit) return null;
    // A one-word stem ("Mreža", "Krivulja", "Prikaz") also occurs in ordinary prose: only a review lead.
    return {where: `${hit.file}:${hit.line}`, weak: !s.includes(' ')};
}

const SETUP_CHOOSER = /^(primer|funkcija|preslikava|izbira|vrsta|tip)\b/i;
function classify(item, demo) {
    if (item.kind === 'readout') return {cls: 'violation: own readout'};
    if (item.kind === 'legend') return {cls: 'violation: own legend'};
    if (item.kind === 'data-editor' || item.kind === 'text' || /^Nova točka/.test(item.label)) return {cls: 'keep: data editor'};
    if (item.kind === 'choice' && SETUP_CHOOSER.test(item.label)) return {cls: 'keep: setup chooser'};
    const ev = lessonEvidence(demo, item.label);
    if (ev && !ev.weak) return {cls: 'violation: lesson asks for it (should be a puck)', evidence: ev.where};
    if (ev) return {cls: 'keep: no lesson step or chapter prompt asks the learner to set it', review: `one-word label also found in lesson text at ${ev.where}`};
    return {cls: 'keep: no lesson step or chapter prompt asks the learner to set it'};
}

// Display-panel items most graphs render belong to the shell.
const freq = new Map();
for (const id of Object.keys(scanned.scans)) {
    for (const key of new Set(scanned.scans[id].items.filter(i => i.panel === 'display').map(i => `${i.kind}|${i.label}`))) freq.set(key, (freq.get(key) ?? 0) + 1);
}
const shellDisplay = [...freq].filter(([, n]) => n >= SHELL_DISPLAY_MIN).map(([k]) => k).sort();
const shell = new Set(shellDisplay);

const previous = fs.existsSync(path.join(outDir, '08-orodja-controls.json')) ? JSON.parse(read('docs/reviews/ux-picks-app-wide/inventory/08-orodja-controls.json')) : {controls: []};
const decided = new Map(previous.controls.filter(c => c.decided).map(c => [c.key, c]));

const controls = [];
const undeclared = [];
for (const demo of inventory) {
    const scan = scanned.scans[demo.id];
    if (!scan) continue;
    if (!scan.declared) undeclared.push(demo.id);
    for (const item of scan.items) {
        if (item.panel === 'display' && shell.has(`${item.kind}|${item.label}`)) continue;
        const key = `${demo.id}|${item.panel}|${item.kind}|${item.label}`;
        const where = locate(demo, item.label, item.kind);
        const entry = {id: demo.id, key, family: demo.family, panel: item.panel, kind: item.kind, label: item.label, marker: item.marker,
            labelKey: where.labelKey, param: where.param, source: where.file ? `${where.file}:${where.line}` : undefined,
            ...classify(item, demo)};
        if (REPORT_ONLY[demo.id]) entry.reportOnly = REPORT_ONLY[demo.id];
        const kept = decided.get(key);
        if (kept) Object.assign(entry, {cls: kept.cls, note: kept.note, decided: true});
        controls.push(entry);
    }
}

const classes = {};
for (const c of controls) classes[c.cls] = (classes[c.cls] ?? 0) + 1;
const result = {
    generatedBy: 'scripts/inventory/08-orodja-controls.cjs from .command-logs/audit/orodja-scan.json',
    note: 'Authority for src/graphs/orodjaAudit.graphs.test.tsx: every control, readout or legend a graph renders in Orodja (outside [data-declared-panel]) is listed. Delete an entry when you fix it; add one only by decision.',
    totals: {demonstrations: Object.keys(scanned.scans).length, undeclared: undeclared.length, controls: controls.length, byClass: classes, reportOnly: controls.filter(c => c.reportOnly).length},
    missingFromScan: missing, notInInventory: extra,
    undeclared, shellDisplay, controls,
};
fs.mkdirSync(outDir, {recursive: true});
fs.writeFileSync(path.join(outDir, '08-orodja-controls.json'), JSON.stringify(result, null, 1) + '\n');

const esc = s => String(s ?? '').replace(/\|/g, '\\|');
const md = ['# Orodja controls left on each demonstration (task 08 control audit)', '',
    'Generated by `scripts/inventory/08-orodja-controls.cjs` from the runtime scan of `src/graphs/orodjaAudit.graphs.test.tsx`. The JSON beside this file is the guard test\'s authority. Classes are a draft for review.', '',
    `Demonstrations scanned: ${result.totals.demonstrations}; undeclared: ${undeclared.join(', ') || 'none'}; entries: ${controls.length}; report-only: ${result.totals.reportOnly}.`, '',
    '| Class | Entries |', '| --- | ---: |', ...Object.entries(classes).sort().map(([k, n]) => `| ${esc(k)} | ${n} |`), ''];
let family = '';
for (const c of controls.slice().sort((a, b) => (a.family + a.id).localeCompare(b.family + b.id))) {
    if (c.family !== family) { family = c.family; md.push('', `## ${family}`, '', '| Demonstration | Panel | Kind | Label | Param | Source | Class |', '| --- | --- | --- | --- | --- | --- | --- |'); }
    md.push(`| ${c.id}${c.reportOnly ? ' (report-only)' : ''} | ${c.panel} | ${c.kind} | ${esc(c.label)} | ${esc(c.param)} | ${esc(c.source)} | ${esc(c.cls)}${c.evidence ? ' (' + esc(c.evidence) + ')' : ''}${c.review ? ' [review: ' + esc(c.review) + ']' : ''} |`);
}
fs.writeFileSync(path.join(outDir, '08-orodja-controls.md'), md.join('\n') + '\n');
console.log(JSON.stringify({...result.totals, missing, extra, shellDisplay: shellDisplay.length}, null, 1));
