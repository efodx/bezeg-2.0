import {useT} from "./localization";
import React, {useCallback, useRef, useState, useSyncExternalStore} from 'react';
import {navigationFailureSnapshot, subscribeNavigationFailure, clearNavigationFailure} from './learning/chapter/navigationFailure';
import './App.css';
import {Outlet, useLocation, useNavigate} from "react-router-dom";
import {SideBotanicals, showsSideBotanicals} from './sideBotanicals/SideBotanicals';
import {SiteContext} from "./graphs/context/react/SiteContext";
import {AppHeader} from './AppHeader';
import {LearningLevelChooser} from './learning/LearningLevelChooser';
import {LearningLevelChooserProvider} from './learning/LearningLevelChooserContext';
import {currentLearningLevel, setLearningLevel, useLearningLevel, type LearningLevel} from './learning/levelPreference';

function App() {
    const t = useT();
    const navigationFailed = useSyncExternalStore(subscribeNavigationFailure, navigationFailureSnapshot);

    const [fullScreen, setFullScreen] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();
    const level = useLearningLevel();
    const [chooserOpenedFromSettings, setChooserOpenedFromSettings] = useState(false);
    const chooserTrigger = useRef<HTMLElement | null>(null);
    const pathname = location.pathname.replace(/\/+$/, '') || '/';
    const isBrowsingEntry = pathname === '/bezeg-2.0' || pathname === '/bezeg-2.0/learn' || pathname === '/bezeg-2.0/demonstrations';
    const firstVisitChooser = isBrowsingEntry && level === null;
    const chooserOpen = firstVisitChooser || chooserOpenedFromSettings;
    const openChooser = useCallback((trigger: HTMLElement | null) => {
        chooserTrigger.current = trigger;
        setChooserOpenedFromSettings(true);
    }, []);
    const dismissChooser = useCallback(() => {
        setChooserOpenedFromSettings(false);
        const trigger = chooserTrigger.current;
        chooserTrigger.current = null;
        if (trigger) window.setTimeout(() => trigger.focus(), 0);
    }, []);
    const chooseLevel = useCallback((next: LearningLevel) => {
        const previous = currentLearningLevel();
        setLearningLevel(next);
        setChooserOpenedFromSettings(false);
        if (firstVisitChooser || previous !== next) navigate('/bezeg-2.0');
        else {
            const trigger = chooserTrigger.current;
            if (trigger) window.setTimeout(() => trigger.focus(), 0);
        }
        chooserTrigger.current = null;
    }, [firstVisitChooser, navigate]);

    return (<LearningLevelChooserProvider value={openChooser}><SiteContext.Provider
            value={{
                fullScreen: {
                    fullScreen: fullScreen, setFullScreen: setFullScreen,
                }
            }}>
            <div className="App">
                <AppHeader/>
                {chooserOpen && <LearningLevelChooser currentLevel={level} canCancel={!firstVisitChooser}
                    onChoose={chooseLevel} onCancel={dismissChooser}/>}
                {navigationFailed && <aside className="activity-notice" role="alert">
                    <p>{t('chapter_scene_error')}</p>
                    <a href="/bezeg-2.0/learn/bezier-curves">{t('chapter_return')}</a> · <button onClick={clearNavigationFailure}>{t('chapter_dismiss')}</button>
                </aside>}
                {!firstVisitChooser && <Outlet/>}
                {!firstVisitChooser && showsSideBotanicals(pathname) && <SideBotanicals route={pathname}/>}
            </div>
        </SiteContext.Provider></LearningLevelChooserProvider>
    );
}

export default App;
