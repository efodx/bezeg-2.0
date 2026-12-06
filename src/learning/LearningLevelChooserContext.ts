import {createContext, useContext} from 'react';

export type OpenLearningLevelChooser = (trigger: HTMLElement | null) => void;

const LearningLevelChooserContext = createContext<OpenLearningLevelChooser>(() => {});

export const LearningLevelChooserProvider = LearningLevelChooserContext.Provider;

export function useOpenLearningLevelChooser(): OpenLearningLevelChooser {
    return useContext(LearningLevelChooserContext);
}
