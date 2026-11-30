// The phone sheet (docs/specs/phone-graph-workspace.md, "The sheet"): a handle row (grab bar, the up/down buttons), a tab list and the
// open tab's content. The tabs come in as an array, so the lesson slice adds Razlaga without touching this file's markup.
//
// The sheet's rectangle comes from the layout. A handle drag moves only the sheet's visual position (a transform); the resting height,
// and so the layout, the board rectangle and the view director's refit, change once, when the pointer is released.
import {useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode} from 'react';
import {useT} from '../../localization';
import type {Rect, SheetHeight} from './phoneLayout';
import {nearestHeight, shiftHeight} from './sheetState';

export interface SheetTab {
    id: string;
    label: string;
    content: ReactNode;
}

export interface PhoneSheetProps {
    rect: Rect;
    /** The right-hand panel: no handle and no heights. */
    landscape: boolean;
    height: SheetHeight;
    /** The sheet's top edge at each resting height (portrait): what a drag snaps to. */
    tops: Readonly<Record<SheetHeight, number>>;
    onHeight: (height: SheetHeight) => void;
    tabs: readonly SheetTab[];
    tab: string;
    onTab: (id: string) => void;
}

interface TabListProps {
    label: string;
    items: readonly {id: string; label: string; controls: string; dataPhone?: string}[];
    selected: string;
    onSelect: (id: string) => void;
    idFor: (id: string) => string;
    className?: string;
}

/** The tab pattern: one tab in the tab order, arrows (and Home/End) move focus and select. */
export function TabList({label, items, selected, onSelect, idFor, className}: TabListProps) {
    const list = useRef<HTMLDivElement>(null);
    // A tab row that does not fit (enlarged text, a narrow window) scrolls sideways: the chosen tab is kept in view.
    useEffect(() => {
        list.current?.querySelector<HTMLElement>(`[id="${idFor(selected)}"]`)?.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
    }, [selected, idFor]);
    const onKeyDown = (event: KeyboardEvent) => {
        const at = items.findIndex(item => item.id === selected);
        const target = event.key === 'ArrowRight' ? (at + 1) % items.length : event.key === 'ArrowLeft' ? (at - 1 + items.length) % items.length
            : event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : -1;
        if (target < 0) return;
        event.preventDefault();
        const next = items[target];
        onSelect(next.id);
        list.current?.querySelector<HTMLElement>(`[id="${idFor(next.id)}"]`)?.focus({preventScroll: true});
    };
    return <div ref={list} role="tablist" aria-label={label} className={className} onKeyDown={onKeyDown}>
        {items.map(item => <button key={item.id} type="button" role="tab" id={idFor(item.id)} data-phone={item.dataPhone}
            aria-selected={item.id === selected} aria-controls={item.controls} tabIndex={item.id === selected ? 0 : -1}
            onClick={() => onSelect(item.id)}>{item.label}</button>)}
    </div>;
}

/** The sheet's step arrows: a drawn chevron, not a text glyph, so it reads at a glance at any text size. */
function Chevron({down}: {down?: boolean}) {
    return <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path d={down ? 'M4 7.5l6 6 6-6' : 'M4 12.5l6-6 6 6'}
        fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

export const sheetTabId = (id: string) => `phone-tab-${id}`;
export const sheetPanelId = (id: string) => `phone-panel-${id}`;

export function PhoneSheet({rect, landscape, height, tops, onHeight, tabs, tab, onTab}: PhoneSheetProps) {
    const t = useT();
    const [dragOffset, setDragOffset] = useState<number | null>(null);
    const drag = useRef<{pointerId: number; startY: number; min: number; max: number} | null>(null);

    const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (drag.current || event.button > 0) return; // one pointer at a time
        try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* a synthetic pointer */ }
        drag.current = {pointerId: event.pointerId, startY: event.clientY, min: tops.full - tops[height], max: tops.peek - tops[height]};
        setDragOffset(0);
    };
    const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        const current = drag.current;
        if (!current || event.pointerId !== current.pointerId) return;
        setDragOffset(Math.min(current.max, Math.max(current.min, event.clientY - current.startY)));
    };
    const endDrag = (event: ReactPointerEvent<HTMLDivElement>, commit: boolean) => {
        const current = drag.current;
        if (!current || event.pointerId !== current.pointerId) return;
        drag.current = null;
        setDragOffset(null);
        if (!commit) return;
        const top = tops[height] + Math.min(current.max, Math.max(current.min, event.clientY - current.startY));
        const next = nearestHeight(top, tops);
        if (next !== height) onHeight(next);
    };
    const onHandleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'ArrowUp') { event.preventDefault(); onHeight(shiftHeight(height, 1)); }
        else if (event.key === 'ArrowDown') { event.preventDefault(); onHeight(shiftHeight(height, -1)); }
    };
    // Escape anywhere in the sheet lowers it one height; focus stays where it is. A control that used Escape itself (a value field) keeps it.
    const onSheetKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || landscape || height === 'peek') return;
        event.preventDefault();
        onHeight(shiftHeight(height, -1));
    };

    const style = {left: rect.x, top: rect.y, width: rect.width, height: rect.height,
        transform: dragOffset === null ? undefined : `translateY(${dragOffset}px)`};
    return <section className={`phone-sheet${dragOffset === null ? '' : ' is-dragging'}${landscape ? ' is-panel' : ''}`} data-phone="sheet" data-height={landscape ? undefined : height}
        aria-labelledby="phone-sheet-heading" style={style} onKeyDown={onSheetKeyDown}>
        <h2 id="phone-sheet-heading" className="visually-hidden">{t('phone_sheet_heading')}</h2>
        {!landscape && <div className="phone-handle-row">
            <div className="phone-handle" data-phone="sheet-handle" role="separator" aria-orientation="horizontal" tabIndex={0}
                aria-label={t('phone_sheet_handle')} aria-valuemin={0} aria-valuemax={2} aria-valuenow={['peek', 'half', 'full'].indexOf(height)}
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={event => endDrag(event, true)}
                onPointerCancel={event => endDrag(event, false)} onKeyDown={onHandleKeyDown}><span aria-hidden="true"/></div>
            <button type="button" className="phone-sheet-step" data-phone="sheet-shorter" aria-label={t('phone_sheet_shorter')}
                aria-disabled={height === 'peek' || undefined} onClick={() => onHeight(shiftHeight(height, -1))}><Chevron down/></button>
            <button type="button" className="phone-sheet-step" data-phone="sheet-taller" aria-label={t('phone_sheet_taller')}
                aria-disabled={height === 'full' || undefined} onClick={() => onHeight(shiftHeight(height, 1))}><Chevron/></button>
        </div>}
        <TabList label={t('phone_sheet_tabs')} className="phone-tabs" selected={tab} onSelect={onTab} idFor={sheetTabId}
            items={tabs.map(entry => ({id: entry.id, label: entry.label, controls: sheetPanelId(entry.id), dataPhone: `tab-${entry.id}`}))}/>
        <div className="phone-panels">
            {tabs.map(entry => <div key={entry.id} role="tabpanel" id={sheetPanelId(entry.id)} aria-labelledby={sheetTabId(entry.id)}
                data-phone="tab-panel" data-tab={entry.id} className="phone-panel" hidden={entry.id !== tab}>{entry.content}</div>)}
        </div>
    </section>;
}
