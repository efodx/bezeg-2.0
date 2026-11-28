/**
 * Task 08 control audit: reads what a mounted graph itself renders in its Orodja card (Uredi and Prikaz panels), by component
 * marker and by role. Content inside `[data-declared-panel]` is the old panel that CSS hides while the board cards show
 * (`tools.css`), so it is not counted. Test support only.
 */
export type AuditKind = 'slider' | 'count' | 'choice' | 'toggle' | 'number' | 'text' | 'data-editor' | 'readout' | 'legend';
export type AuditItem = {kind: AuditKind; panel: 'edit' | 'display'; label: string; marker: string};
export type AuditScan = {declared: boolean; hasTools: boolean; puckKeys: string[]; items: AuditItem[]};

const PANELS: ReadonlyArray<[AuditItem['panel'], string]> = [['edit', 'inspector-edit'], ['display', 'inspector-display']];

const clean = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();

function labelOf(root: Document, el: Element): string {
    const aria = el.getAttribute('aria-label');
    if (aria) return clean(aria);
    const by = el.getAttribute('aria-labelledby');
    if (by) return clean(by.split(' ').map(id => root.getElementById(id)?.textContent ?? '').join(' '));
    const labels = (el as HTMLInputElement).labels;
    if (labels && labels.length > 0) return clean(labels[0].textContent);
    return clean(el.closest('label')?.textContent) || clean(el.getAttribute('title')) || clean(el.getAttribute('name'));
}

export function scanOrodja(root: Document): AuditScan {
    const card = root.getElementById('board-card-tools');
    const content = card?.querySelector('#inspector-content') ?? null;
    const declared = content?.hasAttribute('data-declared') ?? false;
    const puckKeys = [...root.querySelectorAll('.puck-strip [data-puck-key]')].map(el => el.getAttribute('data-puck-key') ?? '');
    const items: AuditItem[] = [];
    if (!content) return {declared, hasTools: false, puckKeys, items};
    for (const [panel, id] of PANELS) {
        const section = content.querySelector(`#${id}`);
        if (!section) continue;
        const covered = new Set<Element>();
        const visible = (el: Element) => !declared || el.closest('[data-declared-panel]') === null;
        const add = (kind: AuditKind, el: Element, label: string, marker: string, cover: Element[] = [el]) => {
            cover.forEach(c => covered.add(c));
            if (visible(el)) items.push({kind, panel, label: label || '(unlabelled)', marker});
        };
        const free = (el: Element) => !covered.has(el) && ![...covered].some(c => c.contains(el));
        const all = (selector: string) => [...section.querySelectorAll(selector)].filter(free);

        for (const el of all('.slider-field')) add('slider', el, clean(el.querySelector('.form-label')?.textContent), 'Slider');
        for (const el of all('.count-setter')) add('count', el, clean(el.querySelector('.count-setter-label')?.textContent), 'CountSetter');
        for (const el of all('.checkbox-group')) add('choice', el, clean(el.querySelector('.form-label')?.textContent), 'CheckboxGroup');
        for (const el of all('.bool-field')) add('toggle', el, clean(el.querySelector('.bool-field-label')?.textContent), 'BooleanField');
        for (const el of all('fieldset')) {
            if (el.querySelector('.point-list-row')) add('data-editor', el, clean(el.querySelector('legend')?.textContent), 'PointListInput');
        }
        for (const el of all('.point-list-row')) add('data-editor', el.parentElement ?? el, labelOf(root, el), 'PointListInput', [el.parentElement ?? el]);
        for (const el of all('select')) add('choice', el, labelOf(root, el), 'select');
        for (const el of all('[role="radiogroup"]')) add('choice', el, labelOf(root, el), 'radiogroup');
        for (const el of all('[role="combobox"]')) add('choice', el, labelOf(root, el), 'combobox');
        for (const el of all('[role="switch"], input[type="checkbox"]')) add('toggle', el, labelOf(root, el), el.getAttribute('role') ?? 'checkbox');
        for (const el of all('input[type="radio"]')) add('choice', el, labelOf(root, el), 'radio');
        for (const el of all('input[type="range"], [role="slider"]')) add('slider', el, labelOf(root, el), 'range');
        for (const el of all('[role="spinbutton"]')) add('number', el, labelOf(root, el), 'NumberInput');
        for (const el of all('textarea, input[type="text"]:not([role="spinbutton"]), input[type="number"]')) add('text', el, labelOf(root, el), el.tagName.toLowerCase());
        for (const el of all('.function-legend')) add('legend', el, clean(el.querySelector('h3')?.textContent), 'FunctionLegend');
        for (const el of all('.readout-list')) add('readout', el, labelOf(root, el), 'ReadoutList');
        for (const el of all('.readout-scroll-table')) add('readout', el, labelOf(root, el), 'ReadoutScrollTable');
        for (const el of all('.inspector-reveals-title')) add('readout', el, clean(el.textContent), 'ReadoutHeading');
        for (const el of all('.function-readout')) add('readout', el, clean(el.querySelector('h3')?.textContent), 'FunctionReadout');
    }
    // The same label twice in one graph still needs two distinct entries.
    const seen = new Map<string, number>();
    return {declared, hasTools: true, puckKeys, items: items.map(item => {
        const key = `${item.panel}|${item.kind}|${item.label}`;
        const n = (seen.get(key) ?? 0) + 1;
        seen.set(key, n);
        return n === 1 ? item : {...item, label: `${item.label} #${n}`};
    })};
}

/** The stable identity of one audited item in `08-orodja-controls.json`. */
export const auditKey = (id: string, item: Pick<AuditItem, 'panel' | 'kind' | 'label'>): string => `${id}|${item.panel}|${item.kind}|${item.label}`;
