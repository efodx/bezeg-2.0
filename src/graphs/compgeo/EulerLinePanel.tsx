import React from "react";
import {ChoiceSelect} from "../../inputs/ChoiceSelect";
import {useLanguage, useT} from "../../localization";
import {EULER_EXAMPLES, EulerAnalysis, EulerExampleId} from "../../compgeo/eulerLineModel";
import {LiveReadout} from "../base/controls/LiveReadout";
import {useStatusReadout} from "../base/controls/useStatusReadout";
import {EulerPlaceId, eulerChip, eulerTexts} from "./eulerLineText";

export interface EulerLinePanelProps {
    analysis: EulerAnalysis;
    outsideView: ReadonlySet<EulerPlaceId>;
}

/**
 * The one announcement of the Euler line graph: the state sentence the chip shows (decision 63), in a live region. The
 * readouts themselves are the declaration's (Odčitki card).
 */
export function EulerLinePanel(props: EulerLinePanelProps) {
    const t = useT();
    const {language} = useLanguage();
    const {analysis} = props;
    const texts = analysis.kind === "missing" || analysis.kind === "degenerate" ? undefined : eulerTexts(analysis, t, language, props.outsideView);
    const stateText = analysis.kind === "missing" ? t("notable_missing", {value0: 3 - analysis.have})
        : analysis.kind === "degenerate" ? eulerChip(analysis, t) : texts?.chip ?? "";
    const liveReadout = useStatusReadout(stateText, true);
    return <LiveReadout readout={liveReadout} dataAttribute="euler-live"/>;
}

/** The example chooser, placed by the graph after the point rows. */
export function EulerLineExampleSelect(props: {exampleId: EulerExampleId | undefined; onExample(id: EulerExampleId): void}) {
    const t = useT();
    const names: Readonly<Record<EulerExampleId, string>> = {
        default: t("euler_example_default"), right: t("euler_example_right"), isosceles: t("euler_example_isosceles"),
        "near-equilateral": t("euler_example_near_equilateral"), degenerate: t("euler_example_degenerate"),
    };
    return <div data-euler-example>
        <ChoiceSelect label={t("notable_example_label")} value={props.exampleId ?? "custom"}
                      options={[...EULER_EXAMPLES.map(example => ({value: example.id, text: names[example.id]})),
                          ...(props.exampleId === undefined ? [{value: "custom", text: t("notable_example_custom")}] : [])]}
                      onChange={id => {
                          const found = EULER_EXAMPLES.find(example => example.id === id);
                          if (found) props.onExample(found.id);
                      }}/>
    </div>;
}
