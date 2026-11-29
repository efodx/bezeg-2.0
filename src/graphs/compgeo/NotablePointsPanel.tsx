import React from "react";
import {ChoiceSelect} from "../../inputs/ChoiceSelect";
import {useLanguage, useT} from "../../localization";
import {CentreId, NOTABLE_EXAMPLES, NotableAnalysis, NotableExampleId} from "../../compgeo/notablePointsModel";
import {LiveReadout} from "../base/controls/LiveReadout";
import {useStatusReadout} from "../base/controls/useStatusReadout";
import {notableTexts} from "./notablePointsText";

export interface NotablePointsPanelProps {
    analysis: NotableAnalysis;
    outsideView: ReadonlySet<CentreId>;
}

/**
 * The live region of the notable-points graph, which keeps its element mounted so changes are announced. The readouts
 * themselves are the declaration's (Odčitki card).
 */
export function NotablePointsPanel(props: NotablePointsPanelProps) {
    const t = useT();
    const {language} = useLanguage();
    const {analysis} = props;
    const texts = analysis.kind === "missing" ? undefined : notableTexts(analysis, t, language, props.outsideView);
    // The one announcement of the graph: the state sentence the chip shows (decision 63).
    const stateText = analysis.kind === "missing" ? t("notable_missing", {value0: 3 - analysis.have}) : texts?.chip ?? "";
    const liveReadout = useStatusReadout(stateText, true);
    return <LiveReadout readout={liveReadout} dataAttribute="notable-live"/>;
}

/** The example chooser, placed by the graph after the point rows. */
export function NotablePointsExampleSelect(props: {exampleId: NotableExampleId | undefined; onExample(id: NotableExampleId): void}) {
    const t = useT();
    const names: Readonly<Record<NotableExampleId, string>> = {
        default: t("notable_example_default"), obtuse: t("notable_example_obtuse"),
        right: t("notable_example_right"), degenerate: t("notable_example_degenerate"),
    };
    return <div data-notable-example>
        <ChoiceSelect label={t("notable_example_label")} value={props.exampleId ?? "custom"}
                      options={[...NOTABLE_EXAMPLES.map(example => ({value: example.id, text: names[example.id]})),
                          ...(props.exampleId === undefined ? [{value: "custom", text: t("notable_example_custom")}] : [])]}
                      onChange={id => {
                          const found = NOTABLE_EXAMPLES.find(example => example.id === id);
                          if (found) props.onExample(found.id);
                      }}/>
    </div>;
}
