import {afterEach, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {cleanup, fireEvent} from '@testing-library/react';
import DegreeReductionGraph from '../../graphs/curves/reduction/DegreeReductionGraph';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT, waitUntil} from '../../graphs/base/realGraphTestHarness';
import {setLanguage} from '../../localization';

vi.mock('../../mathjax/loadMathJax', () => ({typesetMath: () => Promise.resolve(), loadMathJax: () => Promise.resolve({})}));
vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});

// Task 08 lesson sweep, reduction step 3: opening "Opombe (n)" in Odčitki grew the shown card's content, but the card kept its
// closed height and Orodja below it covered the notes, because the measured (hidden) copy of the card never opened.
// jsdom lays nothing out: a board of 1000 x 700 and a card height of 150 plus 24 per row (so a row count change is a height change).
beforeAll(() => {
    installBoardShims();
    const box = (w: number, h: number): DOMRect => ({x: 0, y: 0, left: 0, top: 0, right: w, bottom: h, width: w, height: h, toJSON: () => ({})}) as DOMRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
        if (this.classList.contains('board-cards-layer')) return box(1000, 700);
        if (this.hasAttribute('data-card-id')) {
            const rows = this.querySelectorAll('[data-card-row]').length;
            return box(parseFloat(this.style.width || this.parentElement?.style.width || '') || 200, 100 + 24 * rows);
        }
        if (this.hasAttribute('data-card-head')) return box(200, 32);
        return box(600, 400);
    };
});
beforeEach(() => { setLanguage('sl'); window.localStorage.clear(); });
afterEach(cleanup);

const shownCard = (id: string) => document.querySelector<HTMLElement>(`.board-cards-layer [data-card-id="${id}"]`);
const cardHeight = (id: string) => parseFloat(shownCard(id)?.style.height || shownCard(id)?.style.minHeight || '0');

describe('the Odčitki notes disclosure', () => {
    test('opening it is measured, so the card is laid out at its opened height', async () => {
        mountGraph(new DegreeReductionGraph());
        await waitUntil(() => shownCard('readouts') !== null);
        const more = shownCard('readouts')!.querySelector<HTMLElement>('.ws-more');
        expect(more, 'the graph has more notes than the first one').not.toBeNull();
        const closedRows = shownCard('readouts')!.querySelectorAll('[data-card-row]').length;
        const closedHeight = cardHeight('readouts');
        fireEvent.click(more!);
        await waitUntil(() => shownCard('readouts')!.querySelectorAll('[data-card-row]').length > closedRows);
        // The hidden measure copy shows the same notes as the shown card.
        const measured = document.querySelector('[data-measure-layer] [data-card-id="readouts"]')!;
        await waitUntil(() => measured.querySelectorAll('[data-note]').length === shownCard('readouts')!.querySelectorAll('[data-note]').length);
        expect(measured.querySelectorAll('[data-note]').length).toBeGreaterThan(1);
        await waitUntil(() => cardHeight('readouts') > closedHeight);
    });
});
