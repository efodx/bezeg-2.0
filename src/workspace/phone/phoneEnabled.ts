// The one place that decides whether the phone presenter runs (docs/tasks/ux-picks-app-wide/09-phone-presenter.md, step 3).
// Until the last slice makes it the default, it runs only inside the phone boundary AND with `?phone=1`, so phone users keep the
// desktop presenter at narrow width in between. That slice deletes the flag and this hook returns the boundary alone.
import {useLocation} from 'react-router-dom';
import {useGraphAdjacentPlayback} from '../../graphs/base/useGraphAdjacentPlayback';

export const PHONE_FLAG_PARAM = 'phone';

export function phoneFlagSet(search: string): boolean {
    return new URLSearchParams(search).get(PHONE_FLAG_PARAM) === '1';
}

/** Whether the phone presenter shows: the window is inside the phone boundary (`(max-width: 700px), (max-height: 500px)`) and the flag is set. */
export function usePhonePresenter(): boolean {
    const insideBoundary = useGraphAdjacentPlayback();
    const {search} = useLocation();
    return insideBoundary && phoneFlagSet(search);
}
