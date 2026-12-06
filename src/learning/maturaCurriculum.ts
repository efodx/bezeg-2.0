import type {LocalizedText} from './model';
import {familyChapters} from './content/familyChapters';

export type MaturaSection = Readonly<{chapterId: string; sectionId: string; title: LocalizedText; note?: LocalizedText}>;
export type MaturaStrand = Readonly<{id: string; title: LocalizedText; sections: readonly MaturaSection[]}>;

function sections(chapterId: string, ids: readonly string[]): readonly MaturaSection[] {
    const chapter = familyChapters.find(entry => entry.id === chapterId);
    if (!chapter) return [];
    return ids.flatMap(sectionId => {
        const section = chapter.sections.find(entry => entry.id === sectionId);
        return section ? [{chapterId, sectionId, title: section.title}] : [];
    });
}

/** A focused, ordered route through existing school-aligned content; it is not an exam syllabus. */
export const maturaCurriculum: readonly MaturaStrand[] = [
    {id: 'functions', title: {sl: 'Funkcije in grafi', en: 'Functions and graphs'}, sections: sections('school-function-graphs', [
        'function-transformation', 'function-inverse', 'polynomial-zeros', 'rational-function', 'geometric-series',
    ])},
    {id: 'trigonometry', title: {sl: 'Trigonometrija in trikotniki', en: 'Trigonometry and triangles'}, sections: sections('trigonometry', [
        'radian-sine-cosine', 'addition-formulas', 'sine-rule', 'cosine-rule', 'solve-triangle',
    ])},
    {id: 'coordinate-geometry', title: {sl: 'Premice in analitična geometrija', en: 'Lines and coordinate geometry'}, sections: sections('analytic-lines', [
        'forms-of-a-line', 'normal-parallel-perpendicular', 'angle-between-lines', 'distance-point-line', 'intersections',
    ])},
    {id: 'sequences-calculus', title: {sl: 'Zaporedja, odvod in integral', en: 'Sequences, derivatives and integrals'}, sections: [
        ...sections('recursion', ['sequences', 'compound-interest']),
        ...sections('functions-and-calculus', ['derivatives', 'integrals', 'applications']),
    ]},
    {id: 'probability-statistics', title: {sl: 'Verjetnost in statistika', en: 'Probability and statistics'}, sections: [
        ...sections('probability', ['area-and-approximation', 'density', 'binomial-normal']),
        ...sections('probability', ['correlation']).map(section => ({...section, note: {
            sl: 'Neobvezna razširitev: opis povezanosti sodi k maturi; korelacijski koeficient in regresija sta univerzitetni nadgradnji.',
            en: 'Optional enrichment: describing association is matura aligned; the correlation coefficient and regression are a university-level extension.',
        }})),
    ]},
    {id: 'counting', title: {sl: 'Štetje in kombinatorika', en: 'Counting and combinatorics'}, sections: sections('combinatorics', [
        'counting-and-choices', 'pascal-identity', 'binomial-theorem',
    ])},
    {id: 'solid-geometry', title: {sl: 'Prostorska geometrija', en: 'Solid geometry'}, sections: sections('solids', [
        'cube-sections', 'pyramid-sections', 'cavalieri', 'pyramid-cone', 'revolution',
    ])},
];

export const maturaRefresher: MaturaSection = sections('functions-and-calculus', ['function-rules'])[0];
