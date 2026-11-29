import {message, type Message, renderMessage, t} from "../../localization";
import {formatNumber, MINUS_SIGN, NumberLanguage} from "../../analysis/format";
import {ExactImage} from "../../compgeo/inversionModel";
import {Rational, RationalPoint} from "../../compgeo/rational";
import {exactText} from "./notablePointsText";
import {InversionPlaceId, InversionView} from "./inversionView";

/**
 * The words of the inversion graph, a pure function of the derived figure shared by the inspector and the board chip.
 * No React, JSXGraph or board state; `translate` is `t` (or the `useT()` value). Every number comes from the model, which never
 * returns a non-finite value.
 */
export interface InversionRow {
    readonly id: string;
    readonly text: string;
    /** True when the board does not currently show the object this row describes (outside the view, or beyond the draw cap). */
    readonly outsideView: boolean;
}

export interface InversionTexts {
    /** `no-centre`, `invalid`, or the focus with its case (`point`, `centre`, `circle-to-line`, `secant`, `right-angle`, ...). */
    readonly state: string;
    readonly chip: string;
    readonly rows: readonly InversionRow[];
}

const pointText = (p: RationalPoint) => `(${exactText(p.x)}, ${exactText(p.y)})`;

/** The coefficient and the variable, "x", "−y", "3x". */
function term(coefficient: Rational, variable: string): string {
    const text = exactText(coefficient.sign() < 0 ? coefficient.neg() : coefficient);
    return `${text === "1" ? "" : text}${variable}`;
}

/** The line `a x + b y = c` of the model as text, "x = 2", "x − y = 0", "2x + 3y = 6". */
export function lineText(image: Extract<ExactImage, {kind: "line"}>): string {
    const parts: string[] = [];
    const pieces: [Rational, string][] = [[image.a, "x"], [image.b, "y"]];
    for (const [coefficient, variable] of pieces) {
        if (coefficient.isZero()) continue;
        const body = term(coefficient, variable);
        if (parts.length === 0) parts.push(coefficient.sign() < 0 ? `${MINUS_SIGN}${body}` : body);
        else parts.push(coefficient.sign() < 0 ? `${MINUS_SIGN} ${body}` : `+ ${body}`);
    }
    return `${parts.join(" ")} = ${exactText(image.c)}`;
}

/** Why the board does not show an object: outside the current view box, or beyond the model's draw cap (not drawn at any zoom). */
type Hidden = false | "view" | "cap";

function hidden(outsideView: boolean, beyondCap: boolean): Hidden {
    return beyondCap ? "cap" : outsideView ? "view" : false;
}

function withOutside(text: string, where: Hidden, translate: typeof t): string {
    if (where === false) return text;
    return `${text}; ${translate(where === "cap" ? "inversion_beyond_cap" : "notable_outside_view")}`;
}

export function inversionTexts(view: InversionView, translate: typeof t, language: NumberLanguage, outside: ReadonlySet<InversionPlaceId>,
                               radius: number): InversionTexts {
    const num = (value: number) => formatNumber(value, language, 3);
    const row = (id: string, text: string, where: Hidden = false): InversionRow => ({id, text: withOutside(text, where, translate), outsideView: where !== false});
    if (view.kind === "no-centre") {
        const text = translate("inversion_no_centre");
        return {state: "no-centre", chip: text, rows: [row("no-centre", text)]};
    }
    const invalid = (): InversionTexts => {
        const text = translate("inversion_invalid");
        return {state: "invalid", chip: text, rows: [row("invalid", text)]};
    };
    if (view.focus === "point") {
        const point = view.point;
        if (!point || point.kind === "invalid") return invalid();
        if (point.kind === "centre") {
            const text = translate("inversion_centre_no_image");
            return {state: "centre", chip: text, rows: [row("centre", text)]};
        }
        const isOutside = hidden(outside.has("image"), point.board === undefined);
        const image = translate("inversion_point_image", {value0: pointText(point.exact)});
        const position = translate(point.position === "inside" ? "inversion_pos_inside" : point.position === "on" ? "inversion_pos_on" : "inversion_pos_outside", {value0: "X"});
        return {
            state: "point",
            chip: withOutside(image, isOutside, translate),
            rows: [row("image", image, isOutside), row("position", position), row("product", translate("inversion_point_product", {value0: radius * radius}))],
        };
    }
    if (view.focus === "source") {
        const source = view.source;
        if (!source || source.kind === "invalid") return invalid();
        const isCircle = view.sourceKind === "circle";
        const kind = isCircle
            ? translate(source.throughCentre ? "inversion_kind_circle_to_line" : "inversion_kind_circle_to_circle")
            : translate(source.throughCentre ? "inversion_kind_line_to_self" : "inversion_kind_line_to_circle");
        const state = isCircle ? (source.throughCentre ? "circle-to-line" : "circle-to-circle") : (source.throughCentre ? "line-to-self" : "line-to-circle");
        const isOutside = hidden(outside.has("source-image"), source.shape === "circle" && source.board === undefined);
        const exact = source.exact;
        const image = exact.kind === "line"
            ? translate("inversion_image_line", {value0: lineText(exact)})
            : translate("inversion_image_circle", {value0: pointText(exact.centre), value1: exactText(exact.r2)});
        return {state, chip: kind, rows: [row("kind", kind), row("image", image, isOutside)]};
    }
    if (view.focus === "power") {
        const power = view.power;
        if (!power || power.kind === "invalid") return invalid();
        const rows: InversionRow[] = [
            row("power", translate("inversion_power_value", {value0: exactText(power.power)})),
            row("position", translate(power.position === "inside" ? "inversion_power_inside" : power.position === "on" ? "inversion_power_on" : "inversion_power_outside")),
        ];
        const secant = power.secant;
        if (secant.kind === "two") {
            const rad = (power.thetaDeg * Math.PI) / 180;
            const dx = Math.cos(rad);
            const dy = Math.sin(rad);
            const along = (p: {x: number; y: number}) => (p.x - view.centre.x) * dx + (p.y - view.centre.y) * dy;
            rows.push(row("secant", translate("inversion_secant_two", {value0: num(along(secant.A)), value1: num(along(secant.B)), value2: num(secant.product)})));
        } else {
            rows.push(row("secant", translate(secant.kind === "miss" ? "inversion_secant_miss" : "inversion_secant_tangent")));
        }
        rows.push(row("tangent", power.tangent
            ? translate("inversion_tangent_length", {value0: num(power.tangent.length)})
            : translate("inversion_tangent_none")));
        return {state: "secant", chip: translate("inversion_chip_power", {value0: exactText(power.power)}), rows};
    }
    const angle = view.angle;
    if (!angle || angle.kind === "invalid") return invalid();
    if (angle.kind !== "angle") {
        const key = angle.kind === "no-intersection" ? "inversion_angle_none" : angle.kind === "tangent" ? "inversion_angle_tangent"
            : angle.kind === "coincident" ? "inversion_angle_coincident" : "inversion_angle_centre";
        const text = translate(key);
        return {state: angle.kind, chip: text, rows: [row("angle-case", text)]};
    }
    const isOutside = hidden(outside.has("q-image"), angle.imageBoard === undefined);
    const right = Math.abs(angle.before.unsigned - 90) < 1e-9 && Math.abs(angle.after.unsigned - 90) < 1e-9;
    const rows: InversionRow[] = right
        ? [row("angle-right", translate("inversion_angle_right", {value0: 90}), isOutside)]
        : [
            row("angle-before", translate("inversion_angle_before", {value0: num(angle.before.unsigned), value1: num(angle.before.signed)})),
            row("angle-after", translate("inversion_angle_after", {value0: num(angle.after.unsigned), value1: num(angle.after.signed)}), isOutside),
            row("angle-flip", translate("inversion_angle_flip")),
        ];
    return {
        state: right ? "right-angle" : "angle",
        chip: translate("inversion_chip_angle", {value0: num(angle.before.unsigned), value1: num(angle.after.unsigned)}),
        rows,
    };
}

/**
 * The text of the chip drawn on the board: the state sentence, unless an Odčitki row (the declaration's notes) already says exactly
 * that, then nothing. The notes always open with the state sentence, so the board is left free of a repeat; the sentence itself still
 * serves as the live announcement (`inversionTexts(...).chip`).
 */
export function boardChipText(view: InversionView, translate: typeof t, language: NumberLanguage, outside: ReadonlySet<InversionPlaceId>,
                              radius: number): string {
    const chip = inversionTexts(view, translate, language, outside, radius).chip;
    const shown = inversionNotes(view, language).map(note => renderMessage(note.text));
    return shown.includes(chip) ? "" : chip;
}

/** The ids of the sentences the inspector shows (the declaration's notes, in the panel's order). */
export type InversionNoteId =
    | "chip" | "image" | "position" | "product" | "kind" | "power" | "secant" | "tangent" | "angle-right" | "angle-before" | "angle-after" | "angle-flip";

export interface InversionNote {readonly id: InversionNoteId; readonly text: Message}

/**
 * The same sentences as {@link inversionTexts} as catalog messages, for the declaration: pure data from the figure, in the panel's
 * order, the status sentence first and a row that repeats it left out (as the panel does). An image merely outside the current view
 * is not marked (that needs the board's view); one beyond the draw cap is, as it is a fact of the figure.
 */
export function inversionNotes(view: InversionView, language: NumberLanguage): readonly InversionNote[] {
    const num = (value: number) => formatNumber(value, language, 3);
    const capped = (text: Message, beyondCap: boolean): Message => beyondCap
        ? message("inversion_decl_beyond", {value0: text, value1: message("inversion_beyond_cap")}) : text;
    const note = (id: InversionNoteId, text: Message): InversionNote => ({id, text});
    const only = (text: Message): readonly InversionNote[] => [note("chip", text)];
    /** The status sentence, then the rows that differ from it. */
    const withRows = (chip: Message, rows: readonly InversionNote[]): readonly InversionNote[] =>
        [note("chip", chip), ...rows.filter(row => JSON.stringify(row.text) !== JSON.stringify(chip))];
    if (view.kind === "no-centre") return only(message("inversion_no_centre"));
    const invalid = () => only(message("inversion_invalid"));
    if (view.focus === "point") {
        const point = view.point;
        if (!point || point.kind === "invalid") return invalid();
        if (point.kind === "centre") return only(message("inversion_centre_no_image"));
        const image = capped(message("inversion_point_image", {value0: pointText(point.exact)}), point.board === undefined);
        const position = message(point.position === "inside" ? "inversion_pos_inside" : point.position === "on" ? "inversion_pos_on" : "inversion_pos_outside", {value0: "X"});
        const radius = view.inversion.radius;
        return withRows(image, [note("image", image), note("position", position), note("product", message("inversion_point_product", {value0: radius * radius}))]);
    }
    if (view.focus === "source") {
        const source = view.source;
        if (!source || source.kind === "invalid") return invalid();
        const isCircle = view.sourceKind === "circle";
        const kind = message(isCircle
            ? (source.throughCentre ? "inversion_kind_circle_to_line" : "inversion_kind_circle_to_circle")
            : (source.throughCentre ? "inversion_kind_line_to_self" : "inversion_kind_line_to_circle"));
        const exact = source.exact;
        const image = capped(exact.kind === "line"
            ? message("inversion_image_line", {value0: lineText(exact)})
            : message("inversion_image_circle", {value0: pointText(exact.centre), value1: exactText(exact.r2)}), source.shape === "circle" && source.board === undefined);
        return withRows(kind, [note("kind", kind), note("image", image)]);
    }
    if (view.focus === "power") {
        const power = view.power;
        if (!power || power.kind === "invalid") return invalid();
        const rows: InversionNote[] = [
            note("power", message("inversion_power_value", {value0: exactText(power.power)})),
            note("position", message(power.position === "inside" ? "inversion_power_inside" : power.position === "on" ? "inversion_power_on" : "inversion_power_outside")),
        ];
        const secant = power.secant;
        if (secant.kind === "two") {
            const rad = (power.thetaDeg * Math.PI) / 180;
            const dx = Math.cos(rad);
            const dy = Math.sin(rad);
            const along = (p: {x: number; y: number}) => (p.x - view.centre.x) * dx + (p.y - view.centre.y) * dy;
            rows.push(note("secant", message("inversion_secant_two", {value0: num(along(secant.A)), value1: num(along(secant.B)), value2: num(secant.product)})));
        } else {
            rows.push(note("secant", message(secant.kind === "miss" ? "inversion_secant_miss" : "inversion_secant_tangent")));
        }
        rows.push(note("tangent", power.tangent
            ? message("inversion_tangent_length", {value0: num(power.tangent.length)})
            : message("inversion_tangent_none")));
        return withRows(message("inversion_chip_power", {value0: exactText(power.power)}), rows);
    }
    const angle = view.angle;
    if (!angle || angle.kind === "invalid") return invalid();
    if (angle.kind !== "angle") {
        return only(message(angle.kind === "no-intersection" ? "inversion_angle_none" : angle.kind === "tangent" ? "inversion_angle_tangent"
            : angle.kind === "coincident" ? "inversion_angle_coincident" : "inversion_angle_centre"));
    }
    const beyond = angle.imageBoard === undefined;
    const right = Math.abs(angle.before.unsigned - 90) < 1e-9 && Math.abs(angle.after.unsigned - 90) < 1e-9;
    const rows: InversionNote[] = right
        ? [note("angle-right", capped(message("inversion_angle_right", {value0: 90}), beyond))]
        : [
            note("angle-before", message("inversion_angle_before", {value0: num(angle.before.unsigned), value1: num(angle.before.signed)})),
            note("angle-after", capped(message("inversion_angle_after", {value0: num(angle.after.unsigned), value1: num(angle.after.signed)}), beyond)),
            note("angle-flip", message("inversion_angle_flip")),
        ];
    return withRows(message("inversion_chip_angle", {value0: num(angle.before.unsigned), value1: num(angle.after.unsigned)}), rows);
}
