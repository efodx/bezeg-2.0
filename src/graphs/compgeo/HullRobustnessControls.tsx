import React from "react";
import {useT} from "../../localization";
import {ChoiceSelect} from "../../inputs/ChoiceSelect";
import {PuckOwnedGroup} from "../base/controls/PuckOwnership";
import Slider from "../../inputs/Slider";
import {
    DUPLICATE_RULES, DuplicateRule, KETTNER_PANELS, KETTNER_SIZE, KettnerCellReadout, KettnerPanel,
    parseDuplicateRule, parseKettnerPanel, parsePopRule, parseRobustnessMode, POP_RULES, PopRule, ROBUSTNESS_MODES,
    RobustnessMode, signSymbol,
} from "./hullRobustnessReadout";

type Translate = ReturnType<typeof useT>;

export interface RobustnessChoiceActions {
    setMode(mode: RobustnessMode): void;
    setPopRule(pop: PopRule): void;
    setDuplicateRule(duplicates: DuplicateRule): void;
    setPanel(panel: KettnerPanel): void;
    setCell(i: number, j: number): void;
}

const modeText = (t: Translate, mode: RobustnessMode) => mode === "chain" ? t("hullrobust_mode_chain") : t("hullrobust_mode_kettner");
const popText = (t: Translate, pop: PopRule) => pop === "non-left" ? t("hullrobust_pop_non_left") : t("hullrobust_pop_right");
const duplicatesText = (t: Translate, duplicates: DuplicateRule) => duplicates === "merge" ? t("hullrobust_duplicates_merge") : t("hullrobust_duplicates_keep");
const panelText = (t: Translate, panel: KettnerPanel) => panel === "inexact" ? t("hullrobust_panel_inexact") : t("hullrobust_panel_exact");

/** The view choice (the chain or the Kettner map), shown above either mode's controls. */
export function RobustnessModeSelect(props: {mode: RobustnessMode; actions: RobustnessChoiceActions}) {
    const t = useT();
    return <div className="inspector-group" data-hull-robustness="mode">
        <ChoiceSelect label={t("hullrobust_mode_label")} value={props.mode}
                      options={ROBUSTNESS_MODES.map(id => ({value: id, text: modeText(t, id)}))}
                      onChange={value => { const next = parseRobustnessMode(value); if (next) props.actions.setMode(next); }}/>
    </div>;
}

export interface ChainChoicesProps {
    pop: PopRule;
    duplicates: DuplicateRule;
    actions: RobustnessChoiceActions;
}

/** The two rule choices of the chain mode. The active rule is named in the readout below the playback controls. */
export function ChainChoices(props: ChainChoicesProps) {
    const t = useT();
    return <PuckOwnedGroup className="inspector-group" params={[...POP_RULES, ...DUPLICATE_RULES]} data-hull-robustness="rules">
        <ChoiceSelect label={t("hullrobust_pop_label")} value={props.pop}
                      options={POP_RULES.map(id => ({value: id, text: popText(t, id)}))}
                      onChange={value => { const next = parsePopRule(value); if (next) props.actions.setPopRule(next); }}/>
        <ChoiceSelect label={t("hullrobust_duplicates_label")} value={props.duplicates}
                      options={DUPLICATE_RULES.map(id => ({value: id, text: duplicatesText(t, id)}))}
                      onChange={value => { const next = parseDuplicateRule(value); if (next) props.actions.setDuplicateRule(next); }}/>
        <p className="inspector-help">{t("hullrobust_change_note")}</p>
    </PuckOwnedGroup>;
}

export interface KettnerControlsProps {
    panel: KettnerPanel;
    cell: KettnerCellReadout;
    actions: RobustnessChoiceActions;
}

/** The Kettner map's controls and readout: panel choice, the cell fields, the selected cell, the counts, the legend. */
export function KettnerControls(props: KettnerControlsProps) {
    const t = useT();
    const {cell, panel, actions} = props;
    const last = KETTNER_SIZE - 1;
    return <>
        <PuckOwnedGroup className="inspector-group" params={KETTNER_PANELS} data-hull-robustness="panel">
            <ChoiceSelect label={t("hullrobust_panel_label")} value={panel}
                          options={KETTNER_PANELS.map(id => ({value: id, text: panelText(t, id)}))}
                          onChange={value => { const next = parseKettnerPanel(value); if (next) actions.setPanel(next); }}/>
            <p className="inspector-help">{t("hullrobust_legend")}</p>
        </PuckOwnedGroup>
        <div className="inspector-group" data-hull-robustness="cell-fields">
            <Slider customText={t("hullrobust_cell_i")} value={cell.i} min={0} max={last} step={1}
                    onChange={value => { actions.setCell(value, cell.j); }}/>
            <Slider customText={t("hullrobust_cell_j")} value={cell.j} min={0} max={last} step={1}
                    onChange={value => { actions.setCell(cell.i, value); }}/>
            <p className="inspector-help">{t("hullrobust_keyboard_note")}</p>
        </div>
        {/* The selected cell's one-sentence title is the live status; its readout rows are the declaration's. */}
        <p className="visually-hidden" role="status" data-hull-robustness="cell-title">
            {t("hullrobust_cell_title", {value0: cell.i, value1: cell.j, value2: signSymbol(cell.exact), value3: signSymbol(cell.naive)})}</p>
        <div className="inspector-group" data-hull-robustness="counts">
            <p className="inspector-help">{t("hullrobust_counts_scope")}</p>
            <p className="inspector-help" data-hull-robustness="setup">{t("hullrobust_setup")}</p>
        </div>
    </>;
}
