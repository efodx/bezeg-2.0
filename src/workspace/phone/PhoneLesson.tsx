// The phone's lesson (docs/specs/phone-graph-workspace.md, "Following a lesson"): the Razlaga tab and the Nazaj/Naprej row.
// The lesson itself (`GuidedLesson`) is portalled into the host's persistent slot, which Razlaga holds, so its text, formulas and frame
// action are the desktop card's. Its own heading, counter, navigation and "Povrni" row are hidden there (phone.css): the controls
// below are drawn from the lesson's controller (`host.lesson.controller`) and run the same session calls.
import type {CSSProperties} from 'react';
import {useT} from '../../localization';
import {LessonCardBody} from '../cards/LessonCardBody';
import {ReadoutsBody} from '../cards/ReadoutsBody';
import type {WorkspaceCardHost, ToolsSection} from '../presenter/cardHost';
import type {PresentedGraph} from '../presenter/cardSpecs';
import {PhoneStatus, PhoneTools} from './PhoneTabPanels';
import {PhoneParameterList} from './params/PhoneParameterList';

const NO_IDS: readonly string[] = [];
const TOOL_SECTIONS: readonly ToolsSection[] = ['edit', 'display', 'save'];

/** What the open frame asks of the sheet: its used controls, the readouts it talks about and whether Orodja is shown in Razlaga. */
export function frameNeeds(graph: PresentedGraph, host: WorkspaceCardHost) {
    const declaration = graph.getDeclaration();
    const frame = host.lesson.active ? host.frame : undefined;
    const uses = frame?.uses ?? NO_IDS;
    const used = [...(declaration?.parameters ?? []), ...(declaration?.actions ?? [])].filter(control => uses.includes('key' in control ? control.key : control.id));
    const inTools = used.filter(control => control.placement === 'tools');
    const toolsSection = inTools.map(control => control.tab ?? control.section).find((tab): tab is ToolsSection => TOOL_SECTIONS.includes(tab as ToolsSection));
    const highlight = frame?.highlight ?? NO_IDS;
    // A frame that opens Orodja shows the section in Razlaga, unless the rows it uses already bring its controls there.
    const showsTools = (frame?.open ?? []).includes('tools') && inTools.length === 0;
    const showsReadouts = highlight.length > 0 || (frame?.open ?? []).includes('readouts');
    return {declaration, uses, highlight, toolsSection, showsTools, showsReadouts};
}

/** The Razlaga tab: the lesson's text, "Povrni", the frame's used controls, its highlighted readouts and the Orodja section it opens. */
export function PhoneLessonPanel({graph, host, toolsHere}: {graph: PresentedGraph; host: WorkspaceCardHost; toolsHere: boolean}) {
    const t = useT();
    const {declaration, uses, highlight, showsTools, showsReadouts} = frameNeeds(graph, host);
    const controller = host.lesson.controller;
    const complete = controller?.complete === true;
    const marked = new Set(highlight);
    const groups = (declaration?.readouts ?? [])
        .map(group => ({...group, rows: marked.size > 0 ? group.rows.filter(row => marked.has(row.id)) : group.rows}))
        .filter(group => group.rows.length > 0);
    const notes = (declaration?.notes ?? []).filter(note => marked.size === 0 || marked.has(note.id));
    return <div className="phone-lesson">
        {!complete && <PhoneStatus graph={graph}/>}
        <div data-phone="lesson-text" className="phone-lesson-text"><LessonCardBody slot={host.lesson.slot}/></div>
        {controller?.graphDiffers && !complete && <div className="phone-lesson-restore">
            <button type="button" data-phone="restore" title={t('guided_lesson_restore_title')} onClick={controller.restore}>
                <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4.5 8a6 6 0 1 1-.6 4.2M4.5 3.5V8H9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                <span>{t('guided_lesson_restore')}</span>
            </button>
        </div>}
        {!complete && uses.length > 0 && <div className="phone-lesson-uses" data-phone="lesson-uses"><PhoneParameterList graph={graph} keys={uses}/></div>}
        {!complete && showsReadouts && declaration && <section className="phone-card" data-phone="lesson-readouts">
            <h3>{t('shell_card_readouts')}</h3>
            <ReadoutsBody formula={marked.size === 0 ? declaration.formula : undefined} groups={groups} notes={notes} highlight={highlight}
                legend={declaration.legend} drawnObject={id => graph.drawnObject(id)}/>
        </section>}
        {!complete && showsTools && toolsHere && <section className="phone-card" data-phone="lesson-tools"><h3>{t('shell_card_tools')}</h3><PhoneTools graph={graph} host={host}/></section>}
    </div>;
}

/** The counter's own words, set on two lines: the step bold, the part under it. The text, separator included, is unchanged. */
function Counter({text}: {text: string}) {
    const at = text.indexOf(' · ');
    if (at < 0) return <>{text}</>;
    return <><span className="phone-nav-step">{text.slice(0, at)}</span><span className="phone-nav-sep">{' · '}</span><span className="phone-nav-part">{text.slice(at + 3)}</span></>;
}

/** The fixed row under the sheet: Nazaj and Naprej of equal width around the step counter. On the closing card only the exit remains. */
export function PhoneNavRow({host, style, onNavigate, onExit}: {host: WorkspaceCardHost; style: CSSProperties; onNavigate: (go: () => void) => void; onExit: () => void}) {
    const t = useT();
    const controller = host.lesson.controller;
    return <nav className="phone-nav" data-phone="nav" style={style} aria-label={t('guided_lesson_navigation')}>
        {controller?.complete ? <button type="button" className={`phone-nav-button phone-nav-single${controller.hasChapter ? '' : ' phone-nav-primary'}`} data-phone="next" onClick={onExit}>{t('finish_lesson_short')}</button> : <>
            <button type="button" className="phone-nav-button" data-phone="prev" aria-label={t('guided_lesson_previous_frame_accessible')}
                disabled={!controller || controller.atFirst} onClick={() => controller && onNavigate(controller.back)}>{t('guided_lesson_previous_frame_short')}</button>
            <div className="phone-nav-counter" data-phone="counter" role="status" aria-live="polite">
                {controller ? <Counter text={t('guided_lesson_counter', {value0: controller.stepIndex + 1, value1: controller.stepCount, value2: controller.frameIndex + 1, value3: controller.frameCount})}/> : ''}
            </div>
            <button type="button" className="phone-nav-button phone-nav-primary" data-phone="next" aria-label={controller?.atLast ? t('finish_lesson_accessible') : t('guided_lesson_next_frame_accessible')}
                disabled={!controller} onClick={() => controller && onNavigate(controller.next)}>{controller?.atLast ? t('finish_lesson_short') : t('guided_lesson_next_frame_short')}</button>
        </>}
    </nav>;
}
