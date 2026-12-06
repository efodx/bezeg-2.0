import type {LearningLevel} from './levelPreference';
import type {DemonstrationId} from '../demonstrations';
import type {LocalizedText} from './model';

export type LearningLevelGuidance = Readonly<{
    title: LocalizedText;
    path: string;
    demonstration: DemonstrationId;
    description: LocalizedText;
}>;

export const learningLevelGuidance: Record<LearningLevel, LearningLevelGuidance> = {
    foundations: {
        title: {sl: 'Začni s trikotniki', en: 'Start with triangles'},
        path: '/bezeg-2.0/learn/triangle-geometry',
        demonstration: 'triangle-centres',
        description: {sl: 'Razišči središča trikotnika in njihovo geometrijo.', en: 'Explore triangle centres and their geometry.'},
    },
    secondary: {
        title: {sl: 'Ponovitev za maturo', en: 'Matura revision'},
        path: '/bezeg-2.0/learn?path=matura',
        demonstration: 'function-transformation',
        description: {
            sl: 'Urejena ponovitev funkcij, grafov in drugih izbranih tem. Ne pokriva celotne mature.',
            en: 'An ordered review of functions, graphs and selected topics. It does not cover the whole matura.',
        },
    },
    university: {
        title: {sl: 'Začni z odvodom', en: 'Start with derivatives'},
        path: '/bezeg-2.0/learn/functions-and-calculus#derivatives',
        demonstration: 'derivative',
        description: {sl: 'Poveži spremembo funkcije z naklonom tangente.', en: 'Connect function change with the slope of a tangent.'},
    },
};

export const allTopicsPath = '/bezeg-2.0/learn?topics=all';

/** Provisional starting selections; the shared catalogue remains available from each one. */
export const learningLevelChapterIds: Record<LearningLevel, readonly string[]> = {
    foundations: ['triangle-geometry', 'analytic-lines', 'circle-geometry'],
    secondary: ['school-function-graphs', 'trigonometry', 'analytic-lines', 'recursion', 'functions-and-calculus', 'probability', 'combinatorics', 'solids'],
    university: ['functions-and-calculus', 'analysis', 'linear-maps', 'complex-maps', 'interpolation', 'numerical-methods', 'level-sets', 'probability', 'advanced-bezier', 'b-splines'],
};
