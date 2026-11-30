// The bodies of the sheet's Odčitki and Orodja tabs: the same card bodies the desktop presenter shows (cardSpecs.tsx, ToolsBody),
// stacked in the sheet instead of floating as cards. The tab list that holds them is built in PhonePresenter.
import {useT, renderMessage} from '../../localization';
import {PuckOwnershipContext} from '../../graphs/base/controls/PuckOwnership';
import {ToolsBody} from '../cards/ToolsBody';
import {StatusBody, outcomeStatusLines} from '../cards/StatusBody';
import {puckItems, puckOwnedKeys} from '../pucks/PuckStrip';
import {buildCardSpecs, READOUTS_ID, type PresentedGraph} from '../presenter/cardSpecs';
import type {WorkspaceCardHost, ToolsSection} from '../presenter/cardHost';
import {TabList} from './PhoneSheet';

const NO_STRINGS: readonly string[] = [];
const TOOL_SECTIONS: readonly ToolsSection[] = ['edit', 'display', 'save'];

/**
 * The graph's outcome status lines (a warning or a success), shown at the top of Razlaga in a lesson and of Parametri while exploring
 * (docs/specs/parameter-semantics-and-sweep-fixes.md, C2). Every tab stays mounted, so the lines live in one place only: Odčitki leaves them out.
 */
export function PhoneStatus({graph}: {graph: PresentedGraph}) {
    const lines = outcomeStatusLines(graph.getDeclaration()?.status);
    return lines.length > 0 ? <div className="phone-status" data-phone="status"><StatusBody lines={lines}/></div> : null;
}

/** Odčitki: the readouts body, then Legenda and the section cards, each under its own heading (the readouts' own would repeat the tab's name). */
export function PhoneReadouts({graph, host}: {graph: PresentedGraph; host: WorkspaceCardHost}) {
    const declaration = graph.getDeclaration();
    const highlight = host.lesson.active ? host.frame?.highlight ?? NO_STRINGS : NO_STRINGS;
    const cards = declaration ? buildCardSpecs(graph, declaration, highlight, {withStatus: false}) : [];
    return <>
        {cards.map(card => <section key={card.id} className="phone-card" data-phone={`card-${card.id}`}>
            {card.id !== READOUTS_ID && <h3>{renderMessage(card.title)}</h3>}
            {card.body}
        </section>)}
    </>;
}

/** Orodja: its own sub-tabs (Uredi, Prikaz, Shrani) over the graph's panels, which all stay mounted. */
export function PhoneTools({graph, host}: {graph: PresentedGraph; host: WorkspaceCardHost}) {
    const t = useT();
    const declaration = graph.getDeclaration();
    // The phone's Parametri tab lists the board parameters, so Orodja leaves them out as the desktop pucks do.
    const owned = new Set(puckItems(declaration, graph.parameters?.keys()).flatMap(puckOwnedKeys));
    const {section, setSection, panels, locked} = host.tools;
    return <PuckOwnershipContext.Provider value={owned}>
        <TabList label={t('tool_groups')} className="phone-subtabs" selected={section} onSelect={id => setSection(id as ToolsSection)} idFor={id => `phone-tools-tab-${id}`}
            items={TOOL_SECTIONS.map(id => ({id, label: t(id), controls: `inspector-${id}`, dataPhone: `tools-tab-${id}`}))}/>
        <ToolsBody panels={panels} section={section} declared={declaration !== undefined} locked={locked}/>
    </PuckOwnershipContext.Provider>;
}
