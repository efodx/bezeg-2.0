// The phone presenter's parameter rows (task 09 slice 3c): full-width rows for a graph's declared parameters, rendered by the
// sheet's Parametri tab and the lesson's Razlaga tab. They read and write through the graph's arbiter as the puck does (key by
// key, `learner`), keep the puck's roles, names, value text, refusals and typed entry, and drag relative to the finger (fineness.ts).
import {useCallback, useEffect, useId, useReducer, useRef, useState, useSyncExternalStore} from 'react';
import type {KeyboardEvent, PointerEvent as ReactPointerEvent} from 'react';
import {createPortal} from 'react-dom';
import type BaseGraph from '../../../graphs/base/BaseGraph';
import type {BaseGraphState} from '../../../graphs/base/BaseGraph';
import type {ActionDeclaration, ChoiceParameter, CountParameter, RangeParameter, ToggleParameter} from '../../../graphs/base/declare/graphDeclaration';
import {PlaybackButtons, playbackBlocks} from '../../../graphs/base/controls/PlaybackButtons';
import {hasPuckLiveValues} from '../../../graphs/base/controls/PuckOwnership';
import {formatNumber} from '../../../analysis/format';
import {stepKeyMove} from '../../../inputs/stepKeys';
import {currentLanguage, renderMessage, useLanguage, useT} from '../../../localization';
import type {Message} from '../../../localization';
import {entryDecimalsOf, formatRange, parseEntry, snapValue, stepRange, type EntryResult} from '../../pucks/pucksModel';
import {PuckSymbol, bareName, spokenName} from '../../pucks/puckSymbol';
import {parseDecimal} from '../../../inputs/NumberInput';
import {dragDelta} from './fineness';
import './phoneParams.css';

type Graph = BaseGraph<BaseGraphState>;

/** A parameter whose row carries its run's playback: the declared actions that start and reset it (as `PuckStrip`). */
const PLAYBACK: Readonly<Record<string, {readonly play: string; readonly reset: string}>> = {
    'decasteljau-t': {play: 'play', reset: 'reset'},
};

const noSubscribe = () => () => undefined;
const noSnapshot = (): number | undefined => undefined;
const DRAG_THRESHOLD = 3;

/** The value of a number parameter, the write as the learner, its refusal and the hold that stops a running playback. */
function useNumberParameter(graph: Graph, key: string) {
    const read = useCallback(() => {
        const arbiter = graph.parameters;
        return !arbiter || !arbiter.keys().includes(key) ? Number.NaN : Number(arbiter.read(key));
    }, [graph, key]);
    const stored = useSyncExternalStore(graph.store.subscribe, read);
    // A parameter the graph drives outside its store while it runs (playing t) shows that value.
    const live = hasPuckLiveValues(graph) ? graph.puckLiveValue(key) : undefined;
    const liveValue = useSyncExternalStore(live?.subscribe ?? noSubscribe, live?.getSnapshot ?? noSnapshot);
    const [refusal, setRefusal] = useState<string | undefined>();
    const write = useCallback((next: number): boolean => {
        const result = graph.parameters?.write(key, next, 'learner');
        setRefusal(result?.status === 'refused-domain' ? result.error.message : undefined);
        return result?.status === 'applied';
    }, [graph, key]);
    const hold = useCallback(() => graph.parameters?.hold(key) ?? (() => undefined), [graph, key]);
    return {value: liveValue ?? stored, write, hold, refusal, clearRefusal: () => setRefusal(undefined)};
}

function RowLabel({label, symbol}: {label: Message; symbol?: string}) {
    const name = renderMessage(label);
    return <span className="phone-param-label" title={spokenName(name, symbol)}>
        <span>{bareName(name, symbol)}</span>{symbol && <>{' '}<PuckSymbol tex={symbol}/></>}
    </span>;
}

const Notice = ({text}: {text?: string}) => <div className="phone-param-notice" role="status" aria-live="polite">{text}</div>;

/** A locked row says why, as the desktop puck does (`puck_locked`); the control points at it with aria-describedby. */
const LockText = ({id, locked}: {id: string; locked: boolean}) => {
    const t = useT();
    return locked ? <div className="phone-param-lock" id={id} data-phone-lock="">{t('puck_locked')}</div> : null;
};

/** The value as a text field: a tap selects it, Enter or leaving commits it through the puck's parse and refusal, Escape reverts. */
function ValueField(props: {spoken: string; shown: string; unit?: string; parse(text: string): EntryResult | {ok: false; reason: 'number' | 'range' | 'whole'}; refuse(reason: 'number' | 'range' | 'whole'): string;
    commit(value: number): void; hold(): () => void; inputMode: 'decimal' | 'numeric'; readOnly?: boolean; onNotice(text: string | undefined): void}) {
    const t = useT();
    const [text, setText] = useState<string | null>(null);
    const release = useRef<() => void>();
    // False once an entry ended (Enter or Escape): the blur that follows must not commit the stale `text` of this render.
    const editing = useRef(false);
    const finish = () => { editing.current = false; release.current?.(); release.current = undefined; setText(null); };
    const submit = () => {
        if (text === null) return;
        const result = props.parse(text);
        if (!result.ok) { props.onNotice(props.refuse(result.reason)); finish(); return; }
        props.onNotice(undefined);
        props.commit(result.value);
        finish();
    };
    useEffect(() => () => release.current?.(), []);
    return <input className="phone-param-value" inputMode={props.inputMode} autoComplete="off" enterKeyHint="done" readOnly={props.readOnly} value={text ?? props.shown}
        aria-label={t('puck_entry_label', {value0: props.spoken})} size={Math.max(4, props.shown.length + (props.unit?.length ?? 0) + 1)}
        onFocus={event => { event.currentTarget.select(); setText(props.shown); editing.current = true; release.current = props.hold(); }}
        onChange={event => setText(event.target.value)}
        onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); submit(); event.currentTarget.blur(); }
            else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); props.onNotice(undefined); finish(); event.currentTarget.blur(); }
        }}
        onBlur={() => { if (editing.current && text !== null) submit(); }}/>;
}

interface Drag {startX: number; lastX: number; raw: number; moved: boolean; trackWidth: number; release: () => void}

function RangeRow({graph, parameter}: {graph: Graph; parameter: RangeParameter}) {
    const t = useT();
    useLanguage();
    const language = currentLanguage();
    const {value, write, hold, refusal} = useNumberParameter(graph, parameter.key);
    const [notice, setNotice] = useState<string | undefined>();
    const [finger, setFinger] = useState<{x: number; y: number} | null>(null);
    const lockId = useId();
    const trackRef = useRef<HTMLDivElement>(null);
    const drag = useRef<Drag>();
    const latest = useRef(value);
    useEffect(() => { latest.current = value; });
    const name = renderMessage(parameter.label);
    const spoken = spokenName(name, parameter.symbol);
    const unit = parameter.unit ? renderMessage(parameter.unit) : '';
    const span = parameter.max - parameter.min;
    const locked = parameter.locked === true;
    const fmt = (v: number) => formatRange(v, parameter, language);
    const valueText = unit ? `${fmt(value)} ${unit}` : fmt(value);
    const fraction = span > 0 ? Math.min(1, Math.max(0, (value - parameter.min) / span)) : 0;

    const commit = (next: number) => {
        if (next === latest.current) return;
        const previous = latest.current;
        latest.current = next;
        setNotice(undefined);
        if (!write(next)) latest.current = previous;
    };
    const step = (direction: 1 | -1, size: 'step' | 'big' = 'step') => commit(stepRange(latest.current, parameter, direction, size));
    const entryText = (v: number) => formatNumber(v, language, entryDecimalsOf(parameter));
    const refuse = (reason: 'number' | 'range' | 'whole') => reason === 'number'
        ? t('puck_refuse_number', {value0: fmt(snapValue(parameter.min + span / 2, parameter))})
        : t('puck_refuse_range', {value0: fmt(parameter.min), value1: fmt(parameter.max)});

    const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (locked || event.button > 0) return;
        event.currentTarget.focus();
        try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* a synthetic pointer */ }
        drag.current = {startX: event.clientX, lastX: event.clientX, raw: latest.current, moved: false,
            trackWidth: trackRef.current?.getBoundingClientRect().width ?? 0, release: hold()};
    };
    const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (!d) return;
        if (!d.moved && Math.abs(event.clientX - d.startX) < DRAG_THRESHOLD) return;
        d.moved = true;
        // A drag clamps at the ends even on a cyclic range: wrapping under a finger would jump the value from one end to the other.
        d.raw = Math.min(parameter.max, Math.max(parameter.min, d.raw + dragDelta(event.clientX - d.lastX, span, d.trackWidth, window.innerWidth)));
        d.lastX = event.clientX;
        commit(snapValue(d.raw, parameter));
        setFinger({x: event.clientX, y: event.clientY});
    };
    const endDrag = () => {
        const d = drag.current;
        if (!d) return;
        drag.current = undefined;
        d.release();
        setFinger(null);
    };
    useEffect(() => () => { drag.current?.release(); }, []);

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (locked || event.altKey || event.ctrlKey || event.metaKey) return;
        const move = stepKeyMove(event, true);
        if (move) { event.preventDefault(); step(move.direction, move.size); }
        else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); commit(event.key === 'Home' ? parameter.min : parameter.max); }
    };
    const stepLabel = (key: 'puck_decrease' | 'puck_increase') => t(key, {value0: spoken});
    const noticeText = notice ?? refusal;
    return <div className="phone-param phone-param--range" data-param-key={parameter.key}>
        <div className="phone-param-head">
            <RowLabel label={parameter.label} symbol={parameter.symbol}/>
            <span className="phone-param-field">
                <ValueField spoken={spoken} shown={entryText(value)} unit={unit} inputMode="decimal" readOnly={locked} parse={text => parseEntry(text, parameter)} refuse={refuse}
                    commit={commit} hold={hold} onNotice={setNotice}/>{unit && <span className="phone-param-unit">{unit}</span>}
            </span>
        </div>
        <div className="phone-param-control">
            <button type="button" className="phone-param-step" aria-label={stepLabel('puck_decrease')} aria-disabled={locked || (!parameter.cyclic && value <= parameter.min) || undefined}
                onClick={() => { if (!locked) step(-1); }}>−</button>
            <div ref={trackRef} className="phone-param-track" role="slider" tabIndex={0} aria-label={spoken} aria-orientation="horizontal"
                aria-valuemin={parameter.min} aria-valuemax={parameter.max} aria-valuenow={value} aria-valuetext={valueText} aria-disabled={locked || undefined} aria-describedby={locked ? lockId : undefined}
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
                onBlur={endDrag} onKeyDown={onKeyDown}>
                <span className="phone-param-fill" style={{transform: `scaleX(${fraction})`}}/>
                <span className="phone-param-thumb" style={{left: `${fraction * 100}%`}}/>
            </div>
            <button type="button" className="phone-param-step" aria-label={stepLabel('puck_increase')} aria-disabled={locked || (!parameter.cyclic && value >= parameter.max) || undefined}
                onClick={() => { if (!locked) step(1); }}>+</button>
        </div>
        <Notice text={noticeText}/>
        <LockText id={lockId} locked={locked}/>
        {finger && createPortal(<div className="phone-param-bubble" aria-hidden="true" style={{left: finger.x, top: Math.max(8, finger.y - 72)}}>{valueText}</div>, document.body)}
    </div>;
}

function CountRow({graph, parameter}: {graph: Graph; parameter: CountParameter}) {
    const t = useT();
    useLanguage();
    const language = currentLanguage();
    const {value, write, hold, refusal} = useNumberParameter(graph, parameter.key);
    const latest = useRef(value);
    useEffect(() => { latest.current = value; });
    const spoken = spokenName(renderMessage(parameter.label), parameter.symbol);
    const locked = parameter.locked === true;
    const lockId = useId();
    const fmt = (n: number) => formatNumber(n, language, 0);
    const [entry, setEntry] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | undefined>();
    const inputRef = useRef<HTMLInputElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const refocus = useRef(false);
    const release = useRef<() => void>();
    const commit = (next: number) => {
        const bounded = Math.min(parameter.max, Math.max(parameter.min, next));
        if (bounded === latest.current) return;
        const previous = latest.current;
        latest.current = bounded;
        setNotice(undefined);
        if (!write(bounded)) latest.current = previous;
    };
    const openEntry = (text: string) => { if (locked) return; release.current = hold(); setNotice(undefined); setEntry(text); };
    const closeEntry = (focusBody: boolean) => { release.current?.(); release.current = undefined; refocus.current = focusBody; setEntry(null); };
    useEffect(() => () => release.current?.(), []);
    useEffect(() => {
        if (entry !== null) { const input = inputRef.current; if (input && document.activeElement !== input) { input.focus(); input.select(); } }
        else if (refocus.current) { refocus.current = false; bodyRef.current?.focus(); }
    }, [entry === null]); // eslint-disable-line react-hooks/exhaustive-deps
    // As the puck: a typed whole number inside the range commits through the same write; anything else is refused with its reason.
    const submit = () => {
        if (entry === null) return;
        const parsed = parseDecimal(entry);
        if (!Number.isFinite(parsed)) { setNotice(t('puck_refuse_number', {value0: fmt(parameter.min)})); return; }
        if (!Number.isInteger(parsed) || parsed < parameter.min || parsed > parameter.max) {
            setNotice(t('puck_refuse_whole', {value0: fmt(parameter.min), value1: fmt(parameter.max)}));
            return;
        }
        commit(parsed);
        closeEntry(true);
    };
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (locked || event.altKey || event.ctrlKey || event.metaKey) return;
        const key = event.key;
        if (key === 'ArrowUp' || key === 'ArrowRight') commit(latest.current + 1);
        else if (key === 'ArrowDown' || key === 'ArrowLeft') commit(latest.current - 1);
        else if (key === 'Home' || key === 'End') commit(key === 'Home' ? parameter.min : parameter.max);
        else if (key === 'Enter') openEntry(fmt(latest.current));
        else if (/^[0-9\-−]$/.test(key)) openEntry(key);
        else return;
        event.preventDefault();
    };
    return <div className="phone-param phone-param--count" data-param-key={parameter.key}>
        <div className="phone-param-head"><RowLabel label={parameter.label} symbol={parameter.symbol}/></div>
        <div className="phone-param-control">
            <button type="button" className="phone-param-step" aria-label={t('puck_decrease', {value0: spoken})} aria-disabled={locked || value <= parameter.min || undefined}
                onClick={() => { if (!locked) commit(latest.current - 1); }}>−</button>
            {entry !== null
                ? <input ref={inputRef} className="phone-param-count phone-param-count-input" inputMode="numeric" autoComplete="off" enterKeyHint="done" value={entry}
                    aria-label={t('puck_entry_label', {value0: spoken})} aria-invalid={notice !== undefined} onChange={event => setEntry(event.target.value)}
                    onKeyDown={event => {
                        if (event.key === 'Enter') { event.preventDefault(); submit(); }
                        else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setNotice(undefined); closeEntry(true); }
                    }}
                    onBlur={() => { if (entry !== null) closeEntry(false); }}/>
                : <div ref={bodyRef} className="phone-param-count" role="spinbutton" tabIndex={0} aria-label={spoken} aria-valuemin={parameter.min} aria-valuemax={parameter.max}
                    aria-valuenow={value} aria-valuetext={fmt(value)} aria-disabled={locked || undefined} aria-describedby={locked ? lockId : undefined}
                    onKeyDown={onKeyDown} onClick={() => openEntry(fmt(latest.current))}>{fmt(value)}</div>}
            <button type="button" className="phone-param-step" aria-label={t('puck_increase', {value0: spoken})} aria-disabled={locked || value >= parameter.max || undefined}
                onClick={() => { if (!locked) commit(latest.current + 1); }}>+</button>
        </div>
        <Notice text={notice ?? refusal}/>
        <LockText id={lockId} locked={locked}/>
    </div>;
}

interface Option {readonly value: string; readonly label: string; readonly text?: string}

/** A segmented choice: radio buttons, arrows move and select (as `ChoicePuck`). */
function ChoiceRow(props: {rowKey: string; label: Message; symbol?: string; options: readonly Option[]; value: string; onSelect(value: string): void}) {
    const {options, value, onSelect} = props;
    const refs = useRef<(HTMLButtonElement | null)[]>([]);
    const selected = Math.max(0, options.findIndex(option => option.value === value));
    const move = (to: number) => {
        const index = (to + options.length) % options.length;
        onSelect(options[index].value);
        refs.current[index]?.focus();
    };
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const key = event.key;
        if (key === 'ArrowRight' || key === 'ArrowDown') move(selected + 1);
        else if (key === 'ArrowLeft' || key === 'ArrowUp') move(selected - 1);
        else if (key === 'Home') move(0);
        else if (key === 'End') move(options.length - 1);
        else return;
        event.preventDefault();
    };
    return <div className="phone-param phone-param--choice" data-param-key={props.rowKey}>
        <div className="phone-param-head"><RowLabel label={props.label} symbol={props.symbol}/></div>
        <div className="phone-param-segments" role="radiogroup" aria-label={spokenName(renderMessage(props.label), props.symbol)} onKeyDown={onKeyDown}>
            {options.map((option, index) => <button key={option.value} ref={element => { refs.current[index] = element; }} type="button" role="radio" data-value={option.value}
                className="phone-param-segment" aria-checked={index === selected} aria-label={option.label} tabIndex={index === selected ? 0 : -1}
                onClick={() => { if (index !== selected) onSelect(option.value); }}>{option.text ?? option.label}</button>)}
        </div>
    </div>;
}

function ChoiceParameterRow({graph, parameter}: {graph: Graph; parameter: ChoiceParameter}) {
    const key = parameter.key;
    const read = useCallback(() => {
        const arbiter = graph.parameters;
        return !arbiter || !arbiter.keys().includes(key) ? '' : String(arbiter.read(key));
    }, [graph, key]);
    const value = useSyncExternalStore(graph.store.subscribe, read);
    useLanguage();
    if (value === '') return null;
    return <ChoiceRow rowKey={key} label={parameter.label} symbol={parameter.symbol} value={value}
        options={parameter.options.map(option => ({value: option.value, label: renderMessage(option.label), text: option.short ? renderMessage(option.short) : undefined}))}
        onSelect={next => { graph.parameters?.write(key, next, 'learner'); }}/>;
}

function ToggleRow({rowKey, label, pressed, onToggle}: {rowKey: string; label: string; pressed: boolean; onToggle(): void}) {
    return <div className="phone-param phone-param--toggle" data-param-key={rowKey}>
        <button type="button" role="switch" className="phone-param-switch" aria-checked={pressed} aria-label={label} onClick={onToggle}>
            <span className="phone-param-label">{label}</span>
            <span className="phone-param-switch-track" aria-hidden="true"><span className="phone-param-switch-thumb"/></span>
        </button>
    </div>;
}

function ToggleParameterRow({graph, parameter}: {graph: Graph; parameter: ToggleParameter}) {
    const key = parameter.key;
    const read = useCallback(() => graph.parameters?.keys().includes(key) ? Boolean(graph.parameters.read(key)) : false, [graph, key]);
    const on = useSyncExternalStore(graph.store.subscribe, read);
    useLanguage();
    return <ToggleRow rowKey={key} label={renderMessage(parameter.label)} pressed={on} onToggle={() => { graph.parameters?.write(key, !on, 'learner'); }}/>;
}

function Playback({graph, actions, play, reset}: {graph: Graph; actions: readonly ActionDeclaration[]; play: string; reset: string}) {
    const t = useT();
    const playAction = actions.find(action => action.id === play);
    const resetAction = actions.find(action => action.id === reset);
    if (!playAction || !resetAction) return null;
    const playing = playAction.pressed === true;
    return <PlaybackButtons groupLabel={t('animation_controls')} className="phone-param-playback" playing={playing}
        {...playbackBlocks({atStart: !resetAction.enabled, atEnd: false, playing})}
        onPlayPause={() => graph.performAction(playAction.id)} onReset={() => graph.performAction(resetAction.id)}/>;
}

export interface PhoneParameterListProps {
    graph: Graph;
    /** Exactly these parameters (or toggle and group keys), in this order, whatever their placement; absent: the board's. */
    keys?: readonly string[];
}

export function PhoneParameterList({graph, keys}: PhoneParameterListProps) {
    // The declaration carries the state of the actions (pressed, enabled): read again whenever the graph's store changes.
    const [, refresh] = useReducer((n: number) => n + 1, 0);
    useEffect(() => graph.store.subscribe(refresh), [graph]);
    const declaration = graph.getDeclaration();
    if (!declaration) return null;
    const bound = graph.parameters?.keys();
    const actions = declaration.actions ?? [];
    const parameters = declaration.parameters ?? [];
    const groups = new Map<string, {key: string; label: Message; actions: ActionDeclaration[]}>();
    for (const action of actions) {
        if (!action.puck || action.puck === true) continue;
        const group = groups.get(action.puck.group.key);
        if (group) group.actions.push(action); else groups.set(action.puck.group.key, {...action.puck.group, actions: [action]});
    }
    const parameterRow = (parameter: (typeof parameters)[number]) => {
        if (!bound?.includes(parameter.key)) return null;
        return parameter.kind === 'range' ? <RangeRow key={parameter.key} graph={graph} parameter={parameter}/>
            : parameter.kind === 'count' ? <CountRow key={parameter.key} graph={graph} parameter={parameter}/>
                : parameter.kind === 'choice' ? <ChoiceParameterRow key={parameter.key} graph={graph} parameter={parameter}/>
                    : <ToggleParameterRow key={parameter.key} graph={graph} parameter={parameter}/>;
    };
    const actionRow = (id: string) => {
        const action = actions.find(candidate => candidate.id === id);
        if (action && (keys || action.puck === true) && (keys || action.placement === 'board')) return <ToggleRow key={id} rowKey={id} label={renderMessage(action.label)} pressed={action.pressed === true} onToggle={() => graph.performAction(action.id)}/>;
        const group = groups.get(id);
        if (!group || (!keys && group.actions[0].placement !== 'board')) return null;
        const pressed = group.actions.find(member => member.pressed === true) ?? group.actions[0];
        return <ChoiceRow key={id} rowKey={id} label={group.label} value={pressed.id} onSelect={next => graph.performAction(next)}
            options={group.actions.map(member => ({value: member.id, label: renderMessage(member.label), text: member.puck && member.puck !== true ? renderMessage(member.puck.short) : undefined}))}/>;
    };
    const rowFor = (id: string) => {
        const parameter = parameters.find(candidate => candidate.key === id);
        return parameter ? parameterRow(parameter) : actionRow(id);
    };
    const ids = keys ?? [
        ...parameters.filter(parameter => parameter.placement === 'board').map(parameter => parameter.key),
        ...actions.flatMap(action => action.puck === true ? [action.id] : action.puck && action.placement === 'board' ? [action.puck.group.key] : []),
    ].filter((id, index, all) => all.indexOf(id) === index);
    const rows = ids.map(id => {
        const row = rowFor(id);
        const playback = PLAYBACK[id];
        if (!row) return null;
        return playback ? <div key={id} className="phone-param-with-playback">{row}<Playback graph={graph} actions={actions} play={playback.play} reset={playback.reset}/></div> : row;
    });
    return <div className="phone-param-list">{rows}</div>;
}
