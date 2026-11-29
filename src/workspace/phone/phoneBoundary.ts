// The one place that decides whether the phone presenter runs (docs/specs/phone-graph-workspace.md, P2 and O4b).
import {useContext, useEffect, useState} from 'react';
import {SiteContext} from '../../graphs/context/react/SiteContext';

/** The phone boundary: phones, and short landscape viewports. A size rule, not a pointer rule. */
export const PHONE_BOUNDARY_QUERY = '(max-width: 700px), (max-height: 500px)';

/** Whether the window is inside the phone boundary. The listener is removed on unmount. */
export function usePhoneBoundary(): boolean {
    const [matches, setMatches] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        && window.matchMedia(PHONE_BOUNDARY_QUERY).matches);
    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return;
        const query = window.matchMedia(PHONE_BOUNDARY_QUERY);
        const update = () => setMatches(query.matches);
        update();
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);
    return matches;
}

/**
 * Whether the phone presenter shows: the window is inside the phone boundary and the workspace is not in Presentation. There is no
 * Presentation on phones (O4b), so a window that is already presenting keeps the desktop presenter, with its exit button, when it
 * crosses the boundary; leaving Presentation then lets the phone presenter take over.
 */
export function usePhonePresenter(): boolean {
    const insideBoundary = usePhoneBoundary();
    const {fullScreen} = useContext(SiteContext);
    return insideBoundary && !fullScreen.fullScreen;
}
