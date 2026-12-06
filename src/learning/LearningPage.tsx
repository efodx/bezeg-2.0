import React, {useEffect, useRef} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {useLanguage, useT} from '../localization';
import {levelNames, useLearningLevel} from './levelPreference';
import {allTopicsPath, learningLevelBrowseChapterIds, learningLevelChapterIds, learningLevelGuidance} from './learningLevelGuidance';
import {maturaCurriculum, maturaRefresher} from './maturaCurriculum';
import {MATURA_RETURN_SEARCH} from './maturaReturn';
import {demonstrationPreviewAssets} from '../demonstrationPreviewAssets';
import type {DemonstrationId} from '../demonstrations';
import {learningChapters} from './learningChapters';
import {bezierChapter} from './content/bezierChapter';
import {getChapterGuidedExamples} from './chapter/guidedExamples';
import type {LessonLanguage, LocalizedText} from './model';
import {useTypesetMath} from './useTypesetMath';
import './LearningPage.css';

const topicPreviews: Record<string, {demonstration: DemonstrationId; alt: LocalizedText}> = {
    foundations: {demonstration: 'bernstein', alt: {sl: 'Grafi Bernsteinovih baznih polinomov na intervalu od 0 do 1.', en: 'Graphs of the Bernstein basis polynomials on the interval from 0 to 1.'}},
    'bezier-curves': {demonstration: 'bezier', alt: {sl: 'Bézierjeva krivulja in črtkana povezava njenih kontrolnih točk.', en: 'A Bézier curve with the dashed polygon connecting its control points.'}},
    'rational-curves': {demonstration: 'rational', alt: {sl: 'Racionalna Bézierjeva krivulja s kontrolnim poligonom in prikazanimi utežmi.', en: 'A rational Bézier curve with its control polygon and displayed weights.'}},
    splines: {demonstration: 'spline-cn', alt: {sl: 'Zlepek dveh krivuljnih odsekov s kontrolnimi točkami na obeh straneh spoja.', en: 'A spline joining two curve segments, with control points on both sides of the join.'}},
    'ph-curves': {demonstration: 'ph-cubic', alt: {sl: 'Kubična PH-krivulja z dvema prikazanima krivuljama in dolžino loka.', en: 'A cubic PH curve with two displayed curves and an arc-length value.'}},
    parametrization: {demonstration: 'uniform-parameterization', alt: {sl: 'Vzorčne točke na krivulji so označene z razmiki, ki se po loku razlikujejo.', en: 'Sample points are marked along a curve with visibly varying distances along the arc.'}},
    'bezier-patches': {demonstration: 'patch-tensor', alt: {sl: 'Tenzorska Bézierjeva krpa s kontrolno mrežo v tridimenzionalnem pogledu.', en: 'A tensor-product Bézier patch with its control net in a three-dimensional view.'}},
    'linear-maps': {demonstration: 'linear-map', alt: {sl: 'Mreža, enotski kvadrat in njuni sliki pri linearni preslikavi ravnine.', en: 'A grid and the unit square with their images under a linear map of the plane.'}},
    'convexity-hulls': {demonstration: 'convex-hull', alt: {sl: 'Točke v ravnini in njihova konveksna ovojnica kot večkotnik.', en: 'Points in the plane and their convex hull drawn as a polygon.'}},
    'triangulations-voronoi': {demonstration: 'ear-clipping', alt: {sl: 'Petkotnik z zarezo, razrezan na tri trikotnike.', en: 'A notched pentagon cut into three triangles.'}},
    'triangle-geometry': {demonstration: 'triangle-centres', alt: {sl: 'Trikotnik z označenimi znamenitimi točkami in očrtano krožnico.', en: 'A triangle with its notable points and circumcircle marked.'}},
    'sweep-algorithms': {demonstration: 'segment-intersections', alt: {sl: 'Štiri daljice v ravnini s pometalno premico in presečišči.', en: 'Four segments in the plane with a sweep line and their intersection points.'}},
    'analytic-lines': {demonstration: 'line-geometry', alt: {sl: 'Premica skozi dve točki z odčitkom implicitne, eksplicitne in odsekovne oblike.', en: 'A line through two points with the readout of the implicit, explicit and intercept forms.'}},
    isometries: {demonstration: 'isometries', alt: {sl: 'Dve zrcali, trikotnik in njegovi sliki v zrcalih z odčitkom sestavljenega gibanja.', en: 'Two mirrors, a triangle and its images in the mirrors with the readout of the composite motion.'}},
    'circle-geometry': {demonstration: 'circle-construction', alt: {sl: 'Krožnica s točko zunaj nje, krožnica nad premerom do točke in obe tangenti z dotikališčema.', en: 'A circle with a point outside it, the circle over the diameter to the point and both tangents with their points of contact.'}},
    trigonometry: {demonstration: 'unit-circle', alt: {sl: 'Enotska krožnica s točko pri izbranem kotu ter njenima koordinatama kosinusom in sinusom.', en: 'The unit circle with a point at the chosen angle and its coordinates, the cosine and the sine.'}},
    'complex-maps': {demonstration: 'complex-reciprocal', alt: {sl: 'Točka, njena obratna vrednost in enotska krožnica v kompleksni ravnini.', en: 'A point, its reciprocal and the unit circle in the complex plane.'}},
    'functions-and-calculus': {demonstration: 'derivative', alt: {sl: 'Graf kvadratne funkcije z označeno tangentno premico pri izbrani točki.', en: 'A quadratic function graph with a tangent line marked at a selected point.'}},
    'school-function-graphs': {demonstration: 'function-transformation', alt: {sl: 'Graf kvadratne funkcije, ki je premaknjen, raztegnjen in zrcaljen, z njegovim senčnim izvirnikom.', en: 'The graph of a quadratic function shifted, stretched and reflected, with its original shown as a ghost.'}},
    'numerical-methods': {demonstration: 'root-finding', alt: {sl: 'Graf funkcije z začetnim približkom in tangento, ki seka os x.', en: 'The graph of a function with a starting iterate and a tangent meeting the x-axis.'}},
    'projective-conics': {demonstration: 'projective-pascal', alt: {sl: 'Elipsa s šestimi točkami, včrtanim šestkotnikom in premico skozi presečišča nasprotnih stranic.', en: 'An ellipse with six points, an inscribed hexagon, and the line through the intersections of opposite sides.'}},
    'fourier-series': {demonstration: 'fourier-series', alt: {sl: 'Graf pravokotnega vala z delno vsoto Fourierove vrste, ki ob skoku preseže vrednost vala.', en: 'The graph of a square wave with a Fourier partial sum that overshoots the wave at the jump.'}},
    combinatorics: {demonstration: 'lattice-paths', alt: {sl: 'Mreža s potjo, ki gre samo desno in gor, in števili poti v točkah mreže, ki zapišejo Pascalov trikotnik.', en: 'A grid with a route that goes only right and up, and the numbers of routes at the grid points that write Pascal triangle.'}},
    probability: {demonstration: 'prob-density', alt: {sl: 'Standardna normalna krivulja s pobarvano ploščino med −1 in 1 ter izpisom verjetnosti.', en: 'The standard normal curve with the area between −1 and 1 shaded and a probability readout.'}},
    interpolation: {demonstration: 'interp-lagrange', alt: {sl: 'Lagrangeev polinom skozi štiri točke, ki zapusti ovojnico točk, in Bézierjeva krivulja, ki ostane v njej.', en: 'A Lagrange polynomial through four points leaving their hull, and a Bézier curve staying inside it.'}},
    'level-sets': {demonstration: 'linear-program', alt: {sl: 'Dopustno območje v ravnini s štirimi oglišči in premica cilja, ki drsi čez območje do zadnjega oglišča.', en: 'A feasible region in the plane with four vertices and the objective line sliding across it to the last vertex.'}},
    randomness: {demonstration: 'prob-simulation', alt: {sl: 'Galtonova deska z desetimi vrstami klinov: kopica kroglic v enajstih predalih in stolpci zakona.', en: 'A Galton board with ten rows of pegs: the heap of balls in eleven slots and the bars of the law.'}},
    'solids': {demonstration: 'solids', alt: {sl: 'Kocka, prerezana z ravnino, z izrisanim presekom.', en: 'A cube cut by a plane, with the section drawn.'}},
    'phase-portraits': {demonstration: 'logistic-map', alt: {sl: 'Parabola logistične preslikave pri parametru 2,9, diagonala in izhodišče pajkove mreže z začetkom 0,2.', en: 'The parabola of the logistic map at the parameter 2.9, the diagonal and the start of the cobweb at 0.2.'}},
    recursion: {demonstration: 'recursion-growth', alt: {sl: 'Graf prvih členov aritmetičnega zaporedja z začetnim členom 3 in razliko 2 ter odčitka člena in vsote.', en: 'A graph of the first terms of an arithmetic sequence with first term 3 and difference 2, and the readouts of the term and the sum.'}},
    waves: {demonstration: 'waves', alt: {sl: 'Dva kosinusna vala in njuna vsota na skupnem grafu s kazalci.', en: 'Two cosine waves and their sum on one graph with phasors.'}},
    'mechanical-curves': {demonstration: 'mechanics-descent', alt: {sl: 'Premica, krožni lok in cikloida od točke A do točke B s kroglicami.', en: 'A line, a circular arc and a cycloid from point A to point B with beads.'}},
    kinematics: {demonstration: 'curve-kinematics', alt: {sl: 'Cikloida s točko, puščico hitrosti na tangenti in puščico pospeška.', en: 'A cycloid with a point, the velocity arrow on the tangent and the acceleration arrow.'}},
    'curve-geometry': {demonstration: 'curve-parametric', alt: {sl: 'Krog, ki se kotali po osi x, z označeno točko in cikloido, ki jo ta točka opiše.', en: 'A circle rolling along the x axis, with a marked point and the cycloid that point traces.'}},
    'advanced-bezier': {demonstration: 'patch-coons', alt: {sl: 'Coonsova ploskev, sestavljena iz štirih robnih krivulj, v tridimenzionalnem pogledu.', en: 'A Coons patch built from four boundary curves, in the three-dimensional view.'}},
    'b-splines': {demonstration: 'bspline-basis', alt: {sl: 'Bazne funkcije kvadratnega B-zlepka z vozelnim vektorjem, ki je pritrjen na krajiščih.', en: 'The basis functions of a quadratic B-spline with a knot vector clamped at the ends.'}},
    analysis: {demonstration: 'bisection', alt: {sl: 'Graf kvadratne funkcije z intervalom in razpoloviščem pri bisekcijski metodi.', en: 'A quadratic graph with an interval and midpoint for the bisection method.'}},
};

// Strands group the suggested order; together they list every chapter exactly once.
export const learningStrands: readonly {id: string; title: LocalizedText; chapters: readonly string[]}[] = [
    {id: 'curves', title: {sl: 'Krivulje', en: 'Curves'}, chapters: ['foundations', 'bezier-curves', 'rational-curves', 'splines', 'b-splines', 'interpolation', 'ph-curves', 'parametrization', 'curve-geometry', 'kinematics', 'mechanical-curves']},
    {id: 'surfaces', title: {sl: 'Ploskve in napredne teme', en: 'Surfaces and advanced topics'}, chapters: ['bezier-patches', 'advanced-bezier']},
    {id: 'maps', title: {sl: 'Preslikave ravnine', en: 'Maps of the plane'}, chapters: ['linear-maps', 'complex-maps', 'isometries']},
    {id: 'computational-geometry', title: {sl: 'Računska geometrija', en: 'Computational geometry'}, chapters: ['convexity-hulls', 'triangulations-voronoi', 'sweep-algorithms']},
    {id: 'plane-geometry', title: {sl: 'Geometrija ravnine', en: 'Plane geometry'}, chapters: ['triangle-geometry', 'analytic-lines', 'circle-geometry', 'projective-conics']},
    {id: 'functions', title: {sl: 'Funkcije in analiza', en: 'Functions and analysis'}, chapters: ['functions-and-calculus', 'school-function-graphs', 'trigonometry', 'analysis', 'solids', 'recursion', 'phase-portraits', 'numerical-methods', 'level-sets', 'fourier-series', 'waves', 'combinatorics', 'probability', 'randomness']},
];

function chapterOutline(chapterId: string, language: LessonLanguage) {
    const chapter = learningChapters.find(entry => entry.id === chapterId)!;
    const sections = chapterId === 'bezier-curves'
        ? bezierChapter[language].sections.map(section => ({id: section.id, title: section.title}))
        : chapter.sections.map(section => ({id: section.id, title: section.title[language]}));
    return sections.map(section => ({...section, examples: getChapterGuidedExamples(chapterId, section.id).length}));
}

// Slovenian nouns take singular, dual, small plural (3–4) and genitive plural forms.
function countLabel(count: number, language: LessonLanguage, sl: readonly [string, string, string, string], en: readonly [string, string]) {
    if (language === 'en') return `${count} ${count === 1 ? en[0] : en[1]}`;
    const rest = count % 100;
    return `${count} ${rest === 1 ? sl[0] : rest === 2 ? sl[1] : rest === 3 || rest === 4 ? sl[2] : sl[3]}`;
}
export const chapterCount = (count: number, language: LessonLanguage) => countLabel(count, language, ['poglavje', 'poglavji', 'poglavja', 'poglavij'], ['chapter', 'chapters']);
const sectionCount = (count: number, language: LessonLanguage) => countLabel(count, language, ['razdelek', 'razdelka', 'razdelki', 'razdelkov'], ['section', 'sections']);
const exampleCount = (count: number, language: LessonLanguage) => countLabel(count, language, ['vodeni primer', 'vodena primera', 'vodeni primeri', 'vodenih primerov'], ['guided example', 'guided examples']);

export function LearningPage() {
    const {language} = useLanguage();
    const t = useT();
    const level = useLearningLevel();
    const location = useLocation();
    const mainRef = useRef<HTMLElement>(null);
    useTypesetMath(mainRef, language);
    const search = new URLSearchParams(location.search);
    const maturaPath = search.get('path') === 'matura';
    const allTopics = search.get('topics') === 'all' || (Boolean(location.hash) && !maturaPath);
    useEffect(() => {
        if (maturaPath) {
            const section = document.getElementById(location.hash.slice(1));
            if (section) section.scrollIntoView();
            else window.scrollTo(0, 0);
            return;
        }
        const topic = document.getElementById(location.hash.slice(1));
        if (topic && learningChapters.some(chapter => `#${chapter.id}` === location.hash)) topic.scrollIntoView();
        else window.scrollTo(0, 0);
    }, [location.hash, maturaPath]);

    const visibleChapterIds = level
        ? allTopics ? learningLevelBrowseChapterIds[level] : learningLevelChapterIds[level]
        : undefined;
    const visibleChapters = visibleChapterIds ? learningChapters.filter(chapter => visibleChapterIds.includes(chapter.id)) : learningChapters;
    const visibleStrands = learningStrands.map(strand => ({...strand, chapters: strand.chapters.filter(id => visibleChapters.some(chapter => chapter.id === id))}))
        .filter(strand => strand.chapters.length > 0);

    if (maturaPath) return <main className="learning-page" ref={mainRef}>
        <div className="learning-page-inner" data-content-column>
            <header className="learning-heading learning-matura-heading">
                <h1>{learningLevelGuidance.secondary.title[language]}</h1>
                <p className="learning-lead">{language === 'sl'
                    ? 'Urejena pot skozi šolsko usmerjene teme v Bezegu. Ponovi povezane vsebine in odpri vodene primere ob grafu.'
                    : 'An ordered route through school-aligned topics available in Bezeg. Review connected material and open guided examples alongside the graph.'}</p>
                <p className="learning-counts">{language === 'sl'
                    ? 'Izbor tem za ponovitev; ne pokriva celotne mature.'
                    : 'A selection for revision; it does not cover the whole matura.'}</p>
                <Link className="learning-open learning-start" to={allTopicsPath}>{language === 'sl' ? 'Vse teme' : 'All topics'}<span aria-hidden="true"> →</span></Link>
            </header>
            {maturaRefresher && <section className="learning-matura-refresher" id="matura-refresher" aria-labelledby="matura-refresher-title">
                <h2 id="matura-refresher-title">{language === 'sl' ? 'Kratek medpredmetni uvod' : 'A short cross-level refresher'}</h2>
                <p>{language === 'sl'
                    ? 'Pred grafi funkcij ponovi, kako funkcija vsakemu dovoljenemu vhodu priredi en izhod. To je univerzitetno poglavje o funkcijah in računu; razdelek o funkcijah kot pravilih z domeno je dovolj za to pot.'
                    : 'Before working with function graphs, review how a function assigns one output to each allowed input. This is a university-level Functions and calculus chapter; its section on functions as rules with a domain is enough for this path.'}</p>
                <Link className="learning-read" to={`/bezeg-2.0/learn/${maturaRefresher.chapterId}${MATURA_RETURN_SEARCH}#${maturaRefresher.sectionId}`}>
                    {language === 'sl' ? 'Odpri kratko ponovitev' : 'Open the short refresher'}<span aria-hidden="true"> →</span>
                </Link>
            </section>}
            {maturaCurriculum.map((strand, strandIndex) => <section className="learning-matura-strand" id={strand.id} key={strand.id} aria-labelledby={`matura-strand-${strand.id}`}>
                <h2 id={`matura-strand-${strand.id}`}>{strand.title[language]}</h2>
                <ol start={maturaCurriculum.slice(0, strandIndex).reduce((count, item) => count + item.sections.length, 1)}>
                    {strand.sections.map(section => <li key={`${section.chapterId}#${section.sectionId}`}>
                        <Link to={`/bezeg-2.0/learn/${section.chapterId}${MATURA_RETURN_SEARCH}#${section.sectionId}`}>{section.title[language]}</Link>
                        {section.note && <p className="learning-matura-note">{section.note[language]}</p>}
                    </li>)}
                </ol>
            </section>)}
        </div>
    </main>;

    const totals = visibleChapters.reduce((sum, chapter) => {
        const outline = chapterOutline(chapter.id, language);
        return {sections: sum.sections + outline.length, examples: sum.examples + outline.reduce((total, section) => total + section.examples, 0)};
    }, {sections: 0, examples: 0});

    return <main className="learning-page" ref={mainRef}>
        <div className="learning-page-inner" data-content-column>
            <header className="learning-heading">
                <h1>{allTopics && language === 'sl' ? 'Vse teme za učenje' : allTopics ? 'All learning topics' : language === 'sl' ? 'Uči se z branjem in raziskovanjem' : 'Learn through reading and exploration'}</h1>
                <p className="learning-lead">{level && !allTopics
                    ? (language === 'sl' ? `Začetne teme za ${t(levelNames[level])}. Vrstni red je le predlog; vsako poglavje lahko odpreš samostojno.` : `Starting topics for ${t(levelNames[level])}. The order is only a suggestion; any chapter opens on its own.`)
                    : language === 'sl'
                        ? 'Preberi razdelek, odpri vodeni primer ob grafu in se vrni k branju. Vrstni red je le predlog; vsako poglavje lahko odpreš samostojno.'
                        : 'Read a section, open its guided example on the graph, then return to reading. The order is only a suggestion; any chapter opens on its own.'}</p>
                <p className="learning-counts">{chapterCount(visibleChapters.length, language)} · {sectionCount(totals.sections, language)} · {exampleCount(totals.examples, language)}</p>
                {level && <div className="learning-start-actions">
                    {level === 'secondary' && !allTopics && <Link className="learning-open" to={learningLevelGuidance.secondary.path}>{learningLevelGuidance.secondary.title[language]}<span aria-hidden="true"> →</span></Link>}
                    <Link className="learning-open" to={allTopics ? '/bezeg-2.0/learn' : allTopicsPath}>
                        {allTopics ? (language === 'sl' ? 'Začetne teme' : 'Starting topics') : (language === 'sl' ? 'Vse teme' : 'All topics')}<span aria-hidden="true"> →</span>
                    </Link>
                </div>}
            </header>
            {visibleStrands.map(strand => <section className="learning-strand" key={strand.id} aria-labelledby={`strand-${strand.id}`}>
                <h2 id={`strand-${strand.id}`}>{strand.title[language]}</h2>
                <ol className="learning-path" start={learningChapters.findIndex(chapter => chapter.id === strand.chapters[0]) + 1}>
                    {strand.chapters.map(chapterId => {
                        const chapter = learningChapters.find(entry => entry.id === chapterId)!;
                        const preview = topicPreviews[chapter.id];
                        const outline = chapterOutline(chapter.id, language);
                        const examples = outline.reduce((total, section) => total + section.examples, 0);
                        const path = `/bezeg-2.0/learn/${chapter.id}`;
                        return <li className="learning-family" id={chapter.id} key={chapter.id}>
                            {/* A Demonstration without a captured poster yet (linear-map, until its media task) shows no thumbnail. */}
                            {demonstrationPreviewAssets[preview.demonstration] && <Link className="learning-thumb" to={path} tabIndex={-1}>
                                <img src={demonstrationPreviewAssets[preview.demonstration]} alt={preview.alt[language]} width="720" height="440" loading="lazy"/>
                            </Link>}
                            <h3 className="learning-topic-heading" id={`${chapter.id}-heading`}><Link to={path}>{chapter.title[language]}</Link></h3>
                            <p className="learning-topic-body">{chapter.purpose[language]}</p>
                            <div className="learning-actions">
                            <Link className="learning-read" to={path}>{language === 'sl' ? 'Preberi poglavje' : 'Read the chapter'}<span aria-hidden="true"> →</span></Link>
                            <details className="learning-outline">
                                <summary>{language === 'sl' ? 'Vsebina' : 'Contents'}<span className="learning-outline-meta">{sectionCount(outline.length, language)} · {exampleCount(examples, language)}</span></summary>
                                <ol>{outline.map(section => <li key={section.id}>
                                    <Link to={`${path}#${section.id}`}>{section.title}</Link>
                                    {section.examples > 0 && <span className="learning-outline-examples">{exampleCount(section.examples, language)}</span>}
                                </li>)}</ol>
                            </details>
                            </div>
                        </li>;
                    })}
                </ol>
            </section>)}
        </div>
    </main>;
}

export default LearningPage;
