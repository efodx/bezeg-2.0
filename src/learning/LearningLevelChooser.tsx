import React, {useEffect, useRef} from 'react';
import {LanguageSelector} from '../localization/LanguageSelector';
import {useT, type MessageKey} from '../localization';
import {levelNames, type LearningLevel} from './levelPreference';
import './LearningLevelChooser.css';

const levels: readonly LearningLevel[] = ['foundations', 'secondary', 'university'];
const descriptions = {
    foundations: 'level_foundations_description',
    secondary: 'level_secondary_description',
    university: 'level_university_description',
} as const satisfies Record<LearningLevel, MessageKey>;

export function LearningLevelChooser({currentLevel, canCancel, onChoose, onCancel}: {
    currentLevel: LearningLevel | null;
    canCancel: boolean;
    onChoose: (level: LearningLevel) => void;
    onCancel: () => void;
}) {
    const t = useT();
    const dialog = useRef<HTMLDialogElement>(null);
    const firstChoice = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const element = dialog.current;
        if (!element) return;
        if (typeof element.showModal === 'function') element.showModal();
        else element.setAttribute('open', '');
        firstChoice.current?.focus();
        return () => {
            if (element.open && typeof element.close === 'function') element.close();
            element.removeAttribute('open');
        };
    }, []);

    return <dialog ref={dialog} className="learning-level-dialog" aria-labelledby="learning-level-title"
        onCancel={event => {
            event.preventDefault();
            if (canCancel) onCancel();
        }}>
        <div className="learning-level-dialog-content">
            <h1 id="learning-level-title">{t('learning_level_chooser_title')}</h1>
            <p className="learning-level-intro">{t('learning_level_chooser_intro')}</p>
            <div className="learning-level-language">
                <LanguageSelector/>
            </div>
            <div className="learning-level-options" role="group" aria-label={t('learning_level')}>
                {levels.map((level, index) => <button key={level} ref={index === 0 ? firstChoice : undefined}
                    type="button" className="learning-level-option" aria-pressed={currentLevel === level}
                    onClick={() => onChoose(level)}>
                    <span className="learning-level-option-copy">
                        <strong>{t(levelNames[level])}</strong>
                        <span>{t(descriptions[level])}</span>
                    </span>
                    {currentLevel === level && <span className="learning-level-current">{t('learning_level_current')}</span>}
                </button>)}
            </div>
            {canCancel && <button className="learning-level-cancel" type="button" onClick={onCancel}>{t('cancel')}</button>}
        </div>
    </dialog>;
}
