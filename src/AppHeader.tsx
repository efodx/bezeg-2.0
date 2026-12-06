import React, {useEffect, useRef, useState} from 'react';
import {Link, NavLink, useLocation} from 'react-router-dom';
import {readDemonstrationReturnContext} from './demonstrationNavigation';
import Logo from './images/elderflower-mark.svg';
import {LanguageSelector} from './localization/LanguageSelector';
import {useT} from './localization';
import {levelNames, useLearningLevel} from './learning/levelPreference';
import {useOpenLearningLevelChooser} from './learning/LearningLevelChooserContext';
import './AppHeader.css';

export function AppHeader() {
    const t = useT();
    const location = useLocation();
    const level = useLearningLevel();
    const openChooser = useOpenLearningLevelChooser();
    const [settingsOpen, setSettingsOpen] = useState(false);
    const settingsButton = useRef<HTMLButtonElement>(null);
    const settings = useRef<HTMLDivElement>(null);
    const returnContext = readDemonstrationReturnContext(location.state);
    const abbreviation = level ? t(`level_abbr_${level}` as 'level_abbr_foundations' | 'level_abbr_secondary' | 'level_abbr_university') : null;
    useEffect(() => {
        if (!settingsOpen) return undefined;
        const closeOutside = (event: PointerEvent) => {
            if (event.target instanceof Node && !settings.current?.contains(event.target)) setSettingsOpen(false);
        };
        document.addEventListener('pointerdown', closeOutside, true);
        return () => document.removeEventListener('pointerdown', closeOutside, true);
    }, [settingsOpen]);
    return <header className="app-header">
        <Link className="app-brand" to="/bezeg-2.0" aria-label={t('bezeg_home')}>
            <img src={Logo} width="36" height="36" alt=""/><span>Bezeg</span>{abbreviation && <small className="app-brand-level">{abbreviation}</small>}
        </Link>
        <div className="app-header-actions">
            <NavLink className="app-topic-toggle" to="/bezeg-2.0/learn" onClick={() => setSettingsOpen(false)}>{t('learning')}</NavLink>
            <NavLink className="app-topic-toggle" to={returnContext?.location ?? '/bezeg-2.0/demonstrations'} state={location.state} onClick={() => setSettingsOpen(false)}>{t('demonstrations')}</NavLink>
            <div ref={settings} className="app-settings" onKeyDown={event => {
                if (event.key === 'Escape' && settingsOpen) {
                    event.preventDefault();
                    event.stopPropagation();
                    setSettingsOpen(false);
                    settingsButton.current?.focus();
                }
            }}>
                <button ref={settingsButton} type="button" className="app-topic-toggle app-settings-trigger"
                    aria-expanded={settingsOpen} aria-controls="app-settings-panel" onClick={() => setSettingsOpen(open => !open)}>
                    {t('settings')}
                </button>
                {settingsOpen && <div id="app-settings-panel" className="app-settings-panel" aria-label={t('settings')}>
                    <div className="app-settings-row">
                        <span className="app-settings-label">{t('learning_level')}</span>
                        <button type="button" className="app-settings-value"
                            aria-label={`${t('learning_level')}: ${level ? t(levelNames[level]) : t('learning_level_not_selected')}`} onClick={() => {
                            setSettingsOpen(false);
                            openChooser(settingsButton.current);
                        }}>
                            <span>{level ? t(levelNames[level]) : t('learning_level_not_selected')}</span>
                            {level && <small>{t('learning_level_current')}</small>}
                        </button>
                    </div>
                    <div className="app-settings-row app-settings-language">
                        <LanguageSelector/>
                    </div>
                </div>}
            </div>
        </div>
    </header>;
}
