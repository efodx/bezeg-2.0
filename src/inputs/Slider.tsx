import {currentLanguage, useT} from "../localization";
import {useEffect, useId, useRef, useState} from "react";
import Form from 'react-bootstrap/Form';
import {formatNumber} from "../analysis/format";
import {NumberInput} from "./NumberInput";
import {stepKeyDelta} from "./stepKeys";
import {joinIds} from "./describedBy";
import "./Slider.css";

interface SliderProps {
    min: number;
    max: number;
    step?: number;
    /** The change of Shift with an arrow, PageUp and PageDown; defaults to ten steps. */
    bigStep?: number;
    /** The shown value. The slider is controlled: the caller updates it in response to `onChange`. */
    value: number;
    onChange: ((arg: number) => any);
    /** When set, typed text in the exact field calls this instead of `onChange`, so a caller can treat typed values differently from drags; the field's step keys still call `onChange`. */
    onTypedChange?: ((arg: number) => any);
    /** The specific name of the parameter (for example "α" or "Število točk"); shown above the slider and used as its accessible name. */
    customText: string;
    help?: string
    /** Digits shown for the value and the bounds. Defaults to 0 for a positive integer step, otherwise to the step's own decimals (at least 2). */
    decimals?: number;
    /** Formats the shown value and the min/max labels (for example as multiples of π) as read-only text; a precise number field is then not offered. */
    formatValue?: (value: number) => string
    /** Disables the slider and its number field; the caller says why (for example in `help`). */
    disabled?: boolean
    /** Shown by the number field when the caller refuses a typed in-range value (by returning false from `onChange`). */
    rejectedHint?: string
    /**
     * A period (for example 360 for degrees): the exact field and the arrow and page keys wrap the value into [0, period) instead of
     * refusing it, so typed 370 gives 10 and ArrowDown at 0 gives 359. The field then has no range hint.
     */
    cyclic?: number
    /** Digits and precision of the exact field when finer than the slider step (for example 2 for a whole-degree slider that accepts 12,5). */
    fieldDecimals?: number
    /** The spacing of the values `onChange` accepts; a typed off-grid value is rounded to the nearest one and the field says so (see `NumberInput`). */
    grid?: number
    /** Why the slider cannot be changed now. The range stays focusable (no native disabled) but inert, and the reason is shown and described. */
    unavailableReason?: string
    /** The text of the range thumb for assistive technology (for example with a unit); the shown value and the exact field are unchanged. */
    valueText?: (value: number) => string
    /** Leaves out the min and max labels, for a cyclic slider whose two ends are neighbours rather than extremes. */
    hideBounds?: boolean
    /** Ids of elements that describe the slider (for example a readout of what it controls); added to the range input's and the exact field's own descriptions. */
    describedBy?: string
    /** Mouse hover over the track reports the value a press there would give (snapped to the step), and `null` when the pointer leaves or presses. */
    onHoverValue?: (value: number | null) => void
}

/** Together longer than this, the two bounds would squeeze the track below about 150 px at the inspector's 286 px, so they drop to a row under it. */
const INLINE_BOUNDS_CHARACTERS = 16;

/** The range thumb's width in px (`Slider.css` sets 20); its centre cannot reach the outer half-thumb of the track. */
const THUMB_WIDTH = 20;

/** Decimal places of a step as written (0.05 has 2, 0.015 has 3); a step in exponent notation counts as 6. */
function stepDecimals(step: number): number {
    const text = String(step);
    if (text.includes("e")) return 6;
    return text.split(".")[1]?.length ?? 0;
}

export default function Slider(props: SliderProps) {
    const t = useT();
    const id = useId();
    const [hint, setHint] = useState<string | undefined>();
    const language = currentLanguage();
    const {step = (props.max - props.min) / 100} = props;
    const integer = Number.isInteger(step) && step > 0;
    const fieldDecimals = props.fieldDecimals;
    const decimals = props.decimals ?? (integer ? 0 : Math.max(2, stepDecimals(step)));
    const {cyclic, unavailableReason} = props;
    const inert = props.disabled || unavailableReason !== undefined;
    // Rounds before wrapping, so noise just below the period lands on 0 rather than on the period itself.
    const wrap = (value: number) => {
        if (cyclic === undefined) return value;
        const rounded = Math.round(value * 1e9) / 1e9;
        return ((rounded % cyclic) + cyclic) % cyclic + 0;
    };
    const exact = props.formatValue === undefined;
    const show = props.formatValue ?? ((value: number) => formatNumber(value, language, decimals));
    const bounds = props.hideBounds ? undefined : {min: show(props.min), max: show(props.max), inline: show(props.min).length + show(props.max).length <= INLINE_BOUNDS_CHARACTERS};
    // True between a reported value and its `null`, so an unmount while hovered ends the caller's preview.
    const hovering = useRef(false);
    const reportHover = props.onHoverValue;
    useEffect(() => () => { if (hovering.current) reportHover?.(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const hover = (value: number | null) => {
        hovering.current = value !== null;
        setHint(value === null ? undefined : t("puck_preview_value", {value0: show(value)}));
        props.onHoverValue?.(value);
    };
    return <Form className="slider-field">
        <div className="slider-label"><Form.Label htmlFor={id}>{props.customText}</Form.Label>
            {exact
                ? <NumberInput label={t("number_field_label", {value0: props.customText})} hideLabel compact value={props.value} min={cyclic === undefined ? props.min : undefined}
                               max={cyclic === undefined ? props.max : undefined} step={step} bigStep={props.bigStep}
                               decimals={fieldDecimals ?? decimals} integer={integer && fieldDecimals === undefined} grid={props.grid} disabled={props.disabled}
                               unavailableReason={unavailableReason} reasonShownElsewhere describedBy={joinIds(unavailableReason && `${id}-reason`, props.describedBy)} rejectedHint={props.rejectedHint}
                               onChange={value => (props.onTypedChange ?? props.onChange)(wrap(value))}
                               onStepChange={value => props.onChange(wrap(value))}/>
                : <output htmlFor={id}>{show(props.value)}</output>}</div>
        <div className="slider-track" data-bounds={bounds === undefined ? "none" : bounds.inline ? "inline" : "caption"}>
            {bounds && <span className="slider-bound" aria-hidden="true">{bounds.min}</span>}
            <Form.Range id={id} aria-describedby={joinIds(props.help && `${id}-help`, unavailableReason && `${id}-reason`, props.describedBy)} min={props.min}
                    max={props.max} value={props.value} disabled={props.disabled} aria-disabled={unavailableReason !== undefined ? true : undefined}
                    style={{'--slider-fill': `${props.max > props.min ? Math.min(100, Math.max(0, (props.value - props.min) / (props.max - props.min) * 100)) : 0}%`} as React.CSSProperties}
                    step={step} aria-valuetext={props.valueText ? props.valueText(props.value) : show(props.value)}
                    onKeyDown={e => {
                        // An arrow is the browser's own one step; the big step is ours so that every control shares it.
                        if (inert || (cyclic === undefined && !e.shiftKey && e.key.startsWith("Arrow"))) return;
                        const delta = stepKeyDelta(e, step, props.bigStep, true);
                        if (delta === undefined) return;
                        e.preventDefault();
                        const next = cyclic === undefined
                            ? Math.round(Math.min(props.max, Math.max(props.min, props.value + delta)) * 1e9) / 1e9
                            : wrap(props.value + delta);
                        if (next !== props.value) props.onChange(next);
                    }}
                    onPointerMove={props.onHoverValue === undefined ? undefined : e => {
                        if (inert || e.pointerType !== "mouse" || e.buttons !== 0) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        if (rect.width <= 0) return;
                        // The native thumb's centre runs from half a thumb width inside each end (THUMB_WIDTH, as in Slider.css), so a click at x gives this value.
                        const inset = Math.min(THUMB_WIDTH / 2, rect.width / 2 - 0.5);
                        const fraction = Math.min(1, Math.max(0, (e.clientX - rect.left - inset) / (rect.width - 2 * inset)));
                        const snapped = props.min + Math.round(fraction * (props.max - props.min) / step) * step;
                        hover(Math.round(Math.min(props.max, snapped) * 1e9) / 1e9);
                    }}
                    onPointerLeave={props.onHoverValue === undefined ? undefined : () => hover(null)}
                    onPointerDown={props.onHoverValue === undefined ? undefined : () => hover(null)}
                    onChange={e => { if (!inert) props.onChange(Number(e.target.value)); }}></Form.Range>
            {bounds && <span className="slider-bound" aria-hidden="true">{bounds.max}</span>}
            {hint && <span className="hover-hint" aria-hidden="true">{hint}</span>}
        </div>
        {unavailableReason && <p id={`${id}-reason`} className="inspector-help">{unavailableReason}</p>}
        {props.help && <p id={`${id}-help`} className="inspector-help">{props.help}</p>}
    </Form>;
}
