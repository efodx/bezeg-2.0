import type {LearningLevel} from './levelPreference';
import {getDemonstrationCatalog, type DemonstrationId} from '../demonstrations';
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

/** Complete, level-curated chapter collections used by All topics. */
export const learningLevelBrowseChapterIds: Record<LearningLevel, readonly string[]> = {
    foundations: ['triangle-geometry', 'circle-geometry', 'analytic-lines', 'trigonometry'],
    secondary: [
        'school-function-graphs', 'trigonometry', 'analytic-lines', 'recursion', 'functions-and-calculus',
        'probability', 'combinatorics', 'solids', 'triangle-geometry', 'circle-geometry',
    ],
    // University is the broad explorer collection: every current chapter, including useful prerequisites.
    university: [
        'foundations', 'bezier-curves', 'rational-curves', 'splines', 'ph-curves', 'parametrization',
        'functions-and-calculus', 'analysis', 'bezier-patches', 'linear-maps', 'trigonometry', 'analytic-lines',
        'circle-geometry', 'combinatorics', 'isometries', 'complex-maps', 'triangle-geometry', 'convexity-hulls',
        'triangulations-voronoi', 'sweep-algorithms', 'numerical-methods', 'fourier-series', 'projective-conics',
        'b-splines', 'curve-geometry', 'kinematics', 'mechanical-curves', 'waves', 'recursion', 'solids',
        'level-sets', 'phase-portraits', 'randomness', 'advanced-bezier', 'interpolation', 'probability',
        'school-function-graphs',
    ],
};

const foundationsDemonstrationIds: readonly DemonstrationId[] = [
    'triangle-centres', 'circle-construction', 'inscribed-angle', 'line-geometry', 'unit-circle', 'triangle-solver',
];

// School-level selections follow the matura strands, plus the derivative and integral examples used in that path.
const secondaryDemonstrationIds: readonly DemonstrationId[] = [
    'function-transformation', 'function-inverse', 'polynomial-zeros', 'rational-function', 'geometric-series',
    'linear-function', 'exponential-function', 'trigonometric-functions',
    'unit-circle', 'triangle-solver', 'line-geometry', 'recursion-growth', 'recursion-cobweb',
    'derivative', 'definite-integral', 'accumulation', 'area-between-curves', 'arc-length',
    'prob-density', 'prob-binomial-normal', 'prob-clt', 'prob-summary', 'counting-tree', 'lattice-paths',
    'solids', 'triangle-centres', 'inscribed-angle', 'circle-construction',
];

/** Return a level-filtered Demonstrations catalog; null keeps the canonical global catalog. */
export function getLevelDemonstrationCatalog(level: LearningLevel | null) {
    const catalog = getDemonstrationCatalog();
    if (level === null || level === 'university') return catalog;

    const allowed = new Set(level === 'foundations' ? foundationsDemonstrationIds : secondaryDemonstrationIds);
    const demonstrations = catalog.demonstrations.filter(demonstration => allowed.has(demonstration.id));
    const visibleIds = new Set(demonstrations.map(demonstration => demonstration.id));
    return {
        ...catalog,
        demonstrations,
        families: catalog.families.map(family => ({
            ...family,
            demonstrations: family.demonstrations.filter(demonstration => visibleIds.has(demonstration.id)),
        })).filter(family => family.demonstrations.length > 0),
        starting: catalog.starting.filter(entry => visibleIds.has(entry.demonstration.id)),
    };
}
