import {useEffect, useState} from 'react';
import {renderMessage} from '../../localization';
import type {StatusLine} from '../../graphs/base/declare/graphDeclaration';
import {LiveReadout, SettledReadout} from '../../graphs/base/controls/LiveReadout';
import {useIsMeasurePass} from './MeasurePass';
import './cards.css';

export interface StatusBodyProps {
    /** The graph's declared status lines (`GraphDeclaration.status`). */
    lines: readonly StatusLine[] | undefined;
}

/** The tone's mark: a second cue besides colour. Muted and untoned lines carry none. */
const MARKS: Readonly<Record<NonNullable<StatusLine['tone']>, string | undefined>> = {success: '✓', warning: '!', muted: undefined};

/**
 * The lines a card shows: those with an outcome (a warning or a success). Untoned and muted lines are guidance prose that the
 * Orodja panel already shows as help text, so a card that repeated them would say everything twice. Every presenter filters with this.
 */
export function outcomeStatusLines(lines: readonly StatusLine[] | undefined): readonly StatusLine[] {
    return (lines ?? []).filter(line => line.tone === 'warning' || line.tone === 'success');
}

/** What the live region says: the warnings only (a met or neutral status is read on request, not announced), as one sentence-like text. */
export function statusAnnouncement(lines: readonly StatusLine[]): string {
    return lines.filter(line => line.tone === 'warning').map(line => renderMessage(line.text)).join('\n');
}

/** The polite, settled live region; the settled readout publishes only a changed text, so an unchanged warning is not read again. */
function StatusLive({text}: {text: string}) {
    const [readout] = useState(() => new SettledReadout());
    useEffect(() => { readout.report(text); }, [readout, text]);
    useEffect(() => () => readout.cancel(), [readout]);
    return <LiveReadout readout={readout} dataAttribute="card-status-live"/>;
}

/**
 * The declared status lines, each with its tone (success, warning, muted). Used by every presenter (the desktop Odčitki
 * card, the phone sheet): it needs only the lines. Renders nothing when there are none.
 */
export function StatusBody({lines}: StatusBodyProps) {
    const measurePass = useIsMeasurePass();
    if (!lines || lines.length === 0) return null;
    return <div className="ws-status" data-card-status="">
        {lines.map(line => {
            const mark = MARKS[line.tone ?? 'muted'];
            return <p key={line.id} data-card-row="" data-status-line={line.id} data-tone={line.tone}
                className={line.tone === 'warning' ? 'ws-status-line is-warning' : line.tone === 'success' ? 'ws-status-line is-success' : 'ws-status-line'}>
                {mark && <span className="ws-status-mark" aria-hidden="true">{mark}</span>}
                <span>{renderMessage(line.text)}</span>
            </p>;
        })}
        {!measurePass && <StatusLive text={statusAnnouncement(lines)}/>}
    </div>;
}
