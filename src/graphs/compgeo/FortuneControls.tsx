import React from "react";
import {renderMessage, useT} from "../../localization";
import {siteNames, type FortuneNote, type FortuneRun} from "./fortuneRun";
import {fortuneNoteMessages, fortuneRefusalMessage} from "./fortuneNotes";
import {FORTUNE_EXAMPLE_IDS, type FortuneExampleId} from "./fortunePresetCollection";
import {PlaybackButtons, playbackBlocks} from "../base/controls/PlaybackButtons";
import {LiveReadout} from "../base/controls/LiveReadout";
import {ExampleSelect} from "./ExampleSelect";
import {useStatusReadout} from "../base/controls/useStatusReadout";
import {stepCounterText} from "../base/controls/StepCounter";

export interface FortuneControlActions {
    nextStep(): void;
    playPause(): void;
    reset(): void;
    loadExample(id: FortuneExampleId): void;
}

export interface FortuneControlsProps {
    run: FortuneRun;
    step: number;
    playing: boolean;
    /** The example the sites are now, or undefined for a custom set (a dragged, added or random set). */
    exampleId: FortuneExampleId | undefined;
    actions: FortuneControlActions;
}


const EXAMPLE_LABEL = {
    "example-1": "fortune_example_1", "example-2": "fortune_example_2", collinear: "fortune_example_collinear",
    cocircular: "fortune_example_cocircular", random: "fortune_example_random",
} as const;

function refusalText(run: FortuneRun): string | undefined {
    const refusal = fortuneRefusalMessage(run);
    return refusal ? renderMessage(refusal) : undefined;
}

/** The note lines of one step: what the event did, then a line per false alarm it caused. */
export function noteLines(note: FortuneNote | undefined): string[] {
    return fortuneNoteMessages(note).map(renderMessage);
}

/**
 * Next step / Play / Pause / Reset, the example sites and a live region that announces the step, the event and the beach line
 * of the Fortune sweep (spec C5, task 23a); the readouts themselves are the declaration's notes. An unavailable button stays
 * focusable (`aria-disabled`).
 */
export function FortuneControls(props: FortuneControlsProps) {
    const t = useT();
    const {run, step, playing, exampleId, actions} = props;
    const refusal = refusalText(run);
    const atEnd = step >= run.length - 1;
    const view = run.view(step);
    const lines = noteLines(run.note(step));
    const beach = view ? view.state.beach : [];
    const result = run.result;
    const stepText = stepCounterText(t, step, run.length);
    const beachText = beach.length ? t("fortune_beach", {value0: siteNames(beach)}) : t("fortune_beach_empty");
    // The announcement follows the step, Play/Pause and a refusal, never a drag frame: a drag recomputes the run at the same
    // step, and a screen reader must not hear every move. Silent while Play runs (the region's mute).
    const announcement = !view || refusal ? "" : [stepText, ...lines, view.done ? "" : beachText].filter(Boolean).map(part => /[.!?:]$/.test(part) ? part : `${part}.`).join(" ");
    const liveReadout = useStatusReadout(announcement, true);
    return <>
        <div className="inspector-group">
            <PlaybackButtons placement="graph" groupLabel={t("fortune_controls_label")} nextLabel={t("next_step")} playing={playing}
                             {...playbackBlocks({ready: Boolean(result), atStart: step === 0, atEnd, playing, stepsWhilePlaying: true})}
                             onNext={actions.nextStep} onPlayPause={actions.playPause}
                             onReset={() => actions.reset()}/>
            <p className="inspector-help">{t("fortune_playback_note")}</p>
        </div>
        <div className="inspector-group" data-fortune="examples">
            <ExampleSelect label={t("fortune_examples_group")} current={exampleId} onChoose={actions.loadExample}
                           options={FORTUNE_EXAMPLE_IDS.map(id => ({id, text: t(EXAMPLE_LABEL[id])}))}/>
        </div>
        <div className="inspector-group" data-fortune-status="">
            <LiveReadout readout={liveReadout} muted={playing} dataAttribute="fortune-live"/>
        </div>
    </>;
}
