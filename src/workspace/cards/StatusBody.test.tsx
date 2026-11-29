import {act, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import type {StatusLine} from '../../graphs/base/declare/graphDeclaration';
import {message, setLanguage} from '../../localization';
import {MeasurePassContext} from './MeasurePass';
import {outcomeStatusLines, StatusBody, statusAnnouncement} from './StatusBody';

beforeEach(() => { setLanguage('sl'); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());

const LINES: StatusLine[] = [
    {id: 'ok', text: message('coons_corners_met'), tone: 'success'},
    {id: 'bad', text: message('coons_no_interpolation'), tone: 'warning'},
    {id: 'plain', text: message('coons_interior_note')},
];

describe('StatusBody', () => {
    test('a card shows only the lines with an outcome', () => {
        expect(outcomeStatusLines(LINES).map(line => line.id)).toEqual(['ok', 'bad']);
        expect(outcomeStatusLines(undefined)).toEqual([]);
    });

    test('renders each line with its tone and a mark that is not colour', () => {
        const {container} = render(<StatusBody lines={LINES}/>);
        const line = (id: string) => container.querySelector<HTMLElement>(`[data-status-line="${id}"]`)!;
        expect(line('ok').dataset.tone).toBe('success');
        expect(line('ok').classList.contains('is-success')).toBe(true);
        expect(line('ok').querySelector('.ws-status-mark')?.textContent).toBe('✓');
        expect(line('bad').classList.contains('is-warning')).toBe(true);
        expect(line('bad').querySelector('.ws-status-mark')?.textContent).toBe('!');
        expect(line('bad').textContent).toContain('Coonsova ploskev S ne interpolira');
        expect(line('plain').querySelector('.ws-status-mark')).toBeNull();
    });

    test('has a polite live region that carries only the warnings', () => {
        render(<StatusBody lines={LINES}/>);
        const live = screen.getByRole('status');
        expect(live.getAttribute('aria-live')).toBe('polite');
        expect(live.textContent).toBe(statusAnnouncement(LINES).replace(/\n/g, ' '));
        expect(live.textContent).toContain('ne interpolira');
        expect(live.textContent).not.toContain('stikajo');
    });

    test('an unchanged warning is not announced again on a re-render', () => {
        const {rerender} = render(<StatusBody lines={LINES}/>);
        const live = screen.getByRole('status');
        const mutations: string[] = [];
        new MutationObserver(records => records.forEach(r => mutations.push(r.type))).observe(live, {childList: true, characterData: true, subtree: true});
        rerender(<StatusBody lines={[...LINES]}/>);
        act(() => { vi.advanceTimersByTime(2000); });
        expect(live.textContent).toContain('ne interpolira');
        expect(mutations).toEqual([]);
    });

    test('renders nothing for no lines, and no live region in the measure pass', () => {
        const {container, rerender} = render(<StatusBody lines={[]}/>);
        expect(container.firstChild).toBeNull();
        rerender(<StatusBody lines={undefined}/>);
        expect(container.firstChild).toBeNull();
        rerender(<MeasurePassContext.Provider value={true}><StatusBody lines={LINES}/></MeasurePassContext.Provider>);
        expect(container.querySelector('[data-status-line]')).not.toBeNull();
        expect(screen.queryByRole('status')).toBeNull();
    });
});
