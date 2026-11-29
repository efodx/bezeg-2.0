// @vitest-environment jsdom
import {useState} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {PhoneSheet} from './PhoneSheet';
import type {SheetHeight} from './phoneLayout';
import {DEFAULT_SHEET_VIEW, nearestHeight, readSheetView, shiftHeight, SHEET_STORAGE_KEY, writeSheetView} from './sheetState';

const TOPS = {peek: 600, half: 400, full: 250} as const;
const RECT = {x: 0, y: 400, width: 390, height: 300};

function Harness({start = 'half', landscape = false, onHeight, onTab}: {start?: SheetHeight; landscape?: boolean; onHeight?: (h: SheetHeight) => void; onTab?: (id: string) => void}) {
    const [height, setHeight] = useState<SheetHeight>(start);
    const [tab, setTab] = useState('params');
    return <PhoneSheet rect={RECT} landscape={landscape} height={height} tops={TOPS} onHeight={h => { onHeight?.(h); setHeight(h); }}
        tabs={[{id: 'params', label: 'Parametri', content: <input aria-label="field"/>}, {id: 'readouts', label: 'Odčitki', content: 'readouts'}, {id: 'tools', label: 'Orodja', content: 'tools'}]}
        tab={tab} onTab={id => { onTab?.(id); setTab(id); }}/>;
}
const handle = () => document.querySelector<HTMLElement>('[data-phone="sheet-handle"]')!;
const height = () => document.querySelector('[data-phone="sheet"]')!.getAttribute('data-height');

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('the sheet handle', () => {
    it('changes height with the up and down buttons and stops at the ends, keeping focus on the pressed button', () => {
        render(<Harness/>);
        const taller = document.querySelector<HTMLElement>('[data-phone="sheet-taller"]')!;
        taller.focus();
        fireEvent.click(taller);
        expect(height()).toBe('full');
        fireEvent.click(taller);
        expect(height()).toBe('full');
        expect(taller.getAttribute('aria-disabled')).toBe('true');
        expect(document.activeElement).toBe(taller);
        const shorter = document.querySelector<HTMLElement>('[data-phone="sheet-shorter"]')!;
        fireEvent.click(shorter); fireEvent.click(shorter);
        expect(height()).toBe('peek');
    });

    it('changes height with ArrowUp and ArrowDown on the focused handle', () => {
        render(<Harness/>);
        fireEvent.keyDown(handle(), {key: 'ArrowUp'});
        expect(height()).toBe('full');
        fireEvent.keyDown(handle(), {key: 'ArrowDown'});
        fireEvent.keyDown(handle(), {key: 'ArrowDown'});
        expect(height()).toBe('peek');
    });

    it('lowers one height on Escape inside the sheet and leaves focus where it was; a handled Escape is left alone', () => {
        render(<Harness start="full"/>);
        const field = screen.getByLabelText('field');
        field.focus();
        fireEvent.keyDown(field, {key: 'Escape'});
        expect(height()).toBe('half');
        expect(document.activeElement).toBe(field);
        field.addEventListener('keydown', event => event.preventDefault());
        fireEvent.keyDown(field, {key: 'Escape'});
        expect(height()).toBe('half');
    });

    it('moves only the sheet during a drag and reports the nearest height once, on release', () => {
        const changes = vi.fn();
        render(<Harness onHeight={changes}/>);
        const sheet = document.querySelector<HTMLElement>('[data-phone="sheet"]')!;
        fireEvent.pointerDown(handle(), {pointerId: 1, clientY: 400});
        fireEvent.pointerMove(handle(), {pointerId: 1, clientY: 350});
        fireEvent.pointerMove(handle(), {pointerId: 1, clientY: 300});
        fireEvent.pointerMove(handle(), {pointerId: 1, clientY: 270});
        expect(changes).not.toHaveBeenCalled();
        expect(sheet.style.transform).toBe('translateY(-130px)');
        fireEvent.pointerUp(handle(), {pointerId: 1, clientY: 270});
        expect(changes).toHaveBeenCalledTimes(1);
        expect(changes).toHaveBeenCalledWith('full');
        expect(sheet.style.transform).toBe('');
    });

    it('clamps the drag between the full and peek positions, ignores a second pointer and snaps down', () => {
        const changes = vi.fn();
        render(<Harness onHeight={changes}/>);
        const sheet = document.querySelector<HTMLElement>('[data-phone="sheet"]')!;
        fireEvent.pointerDown(handle(), {pointerId: 1, clientY: 400});
        fireEvent.pointerDown(handle(), {pointerId: 2, clientY: 100});
        fireEvent.pointerMove(handle(), {pointerId: 2, clientY: 100});
        fireEvent.pointerMove(handle(), {pointerId: 1, clientY: 900});
        expect(sheet.style.transform).toBe('translateY(200px)');
        fireEvent.pointerUp(handle(), {pointerId: 1, clientY: 900});
        expect(changes).toHaveBeenCalledOnce();
        expect(height()).toBe('peek');
    });

    it('does nothing on a cancelled drag', () => {
        const changes = vi.fn();
        render(<Harness onHeight={changes}/>);
        fireEvent.pointerDown(handle(), {pointerId: 1, clientY: 400});
        fireEvent.pointerMove(handle(), {pointerId: 1, clientY: 260});
        fireEvent.pointerCancel(handle(), {pointerId: 1});
        expect(changes).not.toHaveBeenCalled();
        expect(height()).toBe('half');
    });

    it('has no handle and no heights in the landscape panel, and Escape does nothing there', () => {
        const changes = vi.fn();
        render(<Harness landscape onHeight={changes}/>);
        expect(document.querySelector('[data-phone="sheet-handle"]')).toBeNull();
        expect(screen.getAllByRole('tab')).toHaveLength(3);
        fireEvent.keyDown(screen.getByRole('tablist'), {key: 'Escape'});
        expect(changes).not.toHaveBeenCalled();
    });
});

describe('the tab list', () => {
    it('is a tab list with one tab in the tab order, arrow keys moving and selecting, and panels controlled by their tabs', () => {
        render(<Harness/>);
        const tabs = screen.getAllByRole('tab');
        expect(tabs.map(tab => tab.textContent)).toEqual(['Parametri', 'Odčitki', 'Orodja']);
        expect(tabs.map(tab => tab.tabIndex)).toEqual([0, -1, -1]);
        tabs.forEach(tab => expect(document.getElementById(tab.getAttribute('aria-controls')!)).not.toBeNull());
        fireEvent.keyDown(tabs[0], {key: 'ArrowRight'});
        expect(tabs[1].getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabs[1]);
        fireEvent.keyDown(tabs[1], {key: 'ArrowLeft'});
        fireEvent.keyDown(tabs[0], {key: 'ArrowLeft'});
        expect(tabs[2].getAttribute('aria-selected')).toBe('true');
        fireEvent.keyDown(tabs[2], {key: 'Home'});
        expect(tabs[0].getAttribute('aria-selected')).toBe('true');
        fireEvent.keyDown(tabs[0], {key: 'End'});
        expect(document.activeElement).toBe(tabs[2]);
        expect(document.querySelector('[data-phone="tab-panel"]:not([hidden])')!.textContent).toBe('tools');
    });
});

describe('stored sheet state', () => {
    it('restores the stored tab and height and falls back to the default for anything else', () => {
        writeSheetView({tab: 'tools', height: 'full'});
        expect(readSheetView()).toEqual({tab: 'tools', height: 'full'});
        localStorage.setItem(SHEET_STORAGE_KEY, '{broken');
        expect(readSheetView()).toEqual(DEFAULT_SHEET_VIEW);
        localStorage.setItem(SHEET_STORAGE_KEY, JSON.stringify({tab: 'lesson', height: 'tall'}));
        expect(readSheetView()).toEqual(DEFAULT_SHEET_VIEW);
        localStorage.setItem(SHEET_STORAGE_KEY, JSON.stringify({tab: 'readouts', height: 'peek', placements: {a: 1}}));
        expect(readSheetView()).toEqual({tab: 'readouts', height: 'peek'});
    });

    it('snaps to the nearest top and steps within the ends', () => {
        expect(nearestHeight(330, TOPS)).toBe('half');
        expect(nearestHeight(320, TOPS)).toBe('full');
        expect(nearestHeight(520, TOPS)).toBe('peek');
        expect(shiftHeight('full', 1)).toBe('full');
        expect(shiftHeight('peek', -1)).toBe('peek');
    });
});
