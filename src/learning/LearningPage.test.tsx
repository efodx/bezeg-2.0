import React from 'react';
import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {beforeEach, expect, test, vi} from 'vitest';
import {setLanguage} from '../localization';
import {getDemonstrationCatalog} from '../demonstrations';
import {setLearningLevel} from './levelPreference';
import {learningLevelBrowseChapterIds} from './learningLevelGuidance';
import {LearningPage, chapterCount, learningStrands} from './LearningPage';
import {FamilyChapterPage} from './FamilyChapterPage';
import {ChapterPage} from './ChapterPage';
import {familyChapters} from './content/familyChapters';
import {bezierChapter} from './content/bezierChapter';
import {learningChapters} from './learningChapters';
import {getChapterGuidedExamples, resolveGuidedExample} from './chapter/guidedExamples';

function RouterLocationProbe() {
    const location = useLocation();
    return <output data-testid="router-location" data-hash={location.hash} data-key={location.key}/>;
}

vi.mock('../mathjax/loadMathJax', () => ({typesetMath: async () => undefined}));

beforeEach(() => {
    setLanguage('sl');
    window.scrollTo = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
});

// Families registered before their chapter exists. Each family's F4 chapter slice removes its entry; none is pending now (the combinatorics chapter landed with families-prep F3 batch A).
const FAMILY_CHAPTER_PENDING: readonly string[] = [];

test('Learn contains every family chapter and keeps guided activities inside chapters', () => {
    const {container} = render(<MemoryRouter><LearningPage/></MemoryRouter>);
    const familiesWithChapters = getDemonstrationCatalog().families.map(family => family.id)
        .filter(family => !FAMILY_CHAPTER_PENDING.includes(family));
    expect(learningChapters.some(chapter => FAMILY_CHAPTER_PENDING.includes(chapter.family))).toBe(false);
    // A family may own several chapters (maps: linear and complex).
    expect([...new Set(learningChapters.map(chapter => chapter.family))].sort()).toEqual(familiesWithChapters.sort());
    expect(container.querySelectorAll('.learning-family')).toHaveLength(37);
    expect(container.querySelectorAll('.learning-topic-heading')).toHaveLength(37);
    // Every chapter has a thumbnail: the B-spline posters landed with BS-A-5b; trigonometry, circle geometry, combinatorics, waves, recursion and phase portraits got theirs with families-prep F5 batch 1, level sets (the linear program) with batch 3, analytic lines with batch 4, mechanical curves and randomness with batch 5, kinematics with batch 6, isometries with batch 7, solids with batch 8.
    expect(container.querySelectorAll('.learning-thumb img[loading="lazy"]')).toHaveLength(37);
    expect(learningStrands.flatMap(strand => strand.chapters)).toEqual(learningChapters.map(chapter => chapter.id));
    expect(container.querySelectorAll('.learning-step')).toHaveLength(0);
    for (const chapter of learningChapters) {
        const row = container.querySelector<HTMLElement>(`#${chapter.id}`)!;
        expect(screen.getByRole('heading', {name: chapter.title.sl, level: 3})).toBeInTheDocument();
        expect(within(row).getByRole('link', {name: 'Preberi poglavje'})).toHaveAttribute('href', `/bezeg-2.0/learn/${chapter.id}`);
        const sectionIds = chapter.id === 'bezier-curves' ? bezierChapter.sl.sections.map(section => section.id) : chapter.sections.map(section => section.id);
        expect([...row.querySelectorAll('.learning-outline li a')].map(link => link.getAttribute('href')))
            .toEqual(sectionIds.map(id => `/bezeg-2.0/learn/${chapter.id}#${id}`));
    }
    expect(container.querySelector('#bezier-curves .learning-outline-meta')).toHaveTextContent('8 razdelkov · 12 vodenih primerov');
    expect(container.querySelector('#foundations .learning-outline-meta')).toHaveTextContent('5 razdelkov · 3 vodeni primeri');
    expect(container.querySelectorAll('.learning-lessons')).toHaveLength(0);
    expect([...container.querySelectorAll('a')].filter(link => link.search.includes('learn=1'))).toHaveLength(0);
    expect(container.querySelector('#jgbox')).toBeNull();
});

/** The Slovenian guided-example plural the page uses (one, two, few, other; 101 takes the form of one). */
const examplesSl = (count: number) => {
    const last = count % 100;
    return last === 1 ? 'vodeni primer' : last === 2 ? 'vodena primera' : last === 3 || last === 4 ? 'vodeni primeri' : 'vodenih primerov';
};

const sectionsSl = (count: number) => (count % 100 === 1 ? 'razdelek' : count % 100 === 2 ? 'razdelka' : [3, 4].includes(count % 100) ? 'razdelki' : 'razdelkov');

test('the Learn count line is derived from content with Slovenian chapter plurals', () => {
    expect([1, 2, 3, 4, 5, 11, 101].map(count => chapterCount(count, 'sl')))
        .toEqual(['1 poglavje', '2 poglavji', '3 poglavja', '4 poglavja', '5 poglavij', '11 poglavij', '101 poglavje']);
    expect([1, 2].map(count => chapterCount(count, 'en'))).toEqual(['1 chapter', '2 chapters']);
    const {container, unmount} = render(<MemoryRouter><LearningPage/></MemoryRouter>);
    const rows = [...container.querySelectorAll<HTMLElement>('.learning-family')];
    const sectionTotal = container.querySelectorAll('.learning-outline li').length;
    const exampleTotal = rows.reduce((total, row) => total + Number(/(\d+) vodeni|(\d+) vodena|(\d+) vodenih/.exec(row.querySelector('.learning-outline-meta')!.textContent!)!.slice(1).find(Boolean)), 0);
    expect(rows).toHaveLength(learningChapters.length);
    expect(container.querySelector('.learning-counts')).toHaveTextContent(`${chapterCount(learningChapters.length, 'sl')} · ${sectionTotal} ${sectionsSl(sectionTotal)} · ${exampleTotal} ${examplesSl(exampleTotal)}`);
    unmount();
    act(() => setLanguage('en'));
    const english = render(<MemoryRouter><LearningPage/></MemoryRouter>);
    expect(english.container.querySelector('.learning-counts')).toHaveTextContent(`${learningChapters.length} chapters · ${sectionTotal} sections · ${exampleTotal} guided examples`);
});

test('All topics and chapter anchors stay within the active level browse collection', () => {
    setLearningLevel('secondary');
    const expectedIds = learningLevelBrowseChapterIds.secondary;
    const {container, unmount} = render(<MemoryRouter initialEntries={['/bezeg-2.0/learn?topics=all']}><LearningPage/></MemoryRouter>);
    const rows = [...container.querySelectorAll<HTMLElement>('.learning-family')];
    expect(rows.map(row => row.id).sort()).toEqual([...expectedIds].sort());
    expect(rows).toHaveLength(expectedIds.length);
    expect(rows.map(row => row.id)).not.toContain('foundations');
    expect(rows.map(row => row.id)).not.toContain('complex-maps');
    expect(container.querySelector('.learning-counts')).toHaveTextContent(`${expectedIds.length} poglavij`);
    expect(within(container.querySelector('#functions-and-calculus')!).getByRole('link', {name: 'Preberi poglavje'}))
        .toHaveAttribute('href', '/bezeg-2.0/learn/functions-and-calculus');
    unmount();

    const excludedAnchor = render(<MemoryRouter initialEntries={['/bezeg-2.0/learn#complex-maps']}><LearningPage/></MemoryRouter>);
    const scopedRows = [...excludedAnchor.container.querySelectorAll<HTMLElement>('.learning-family')];
    expect(scopedRows.map(row => row.id)).toHaveLength(expectedIds.length);
    expect(scopedRows.map(row => row.id)).not.toContain('complex-maps');
    expect(excludedAnchor.container.querySelector('.learning-counts')).toHaveTextContent(`${expectedIds.length} poglavij`);
    setLearningLevel('university');
});

test('chapter reading navigates between topics and translates without a graph mount', async () => {
    const first = familyChapters.find(chapter => chapter.id === 'foundations')!;
    const {container} = render(<MemoryRouter initialEntries={[`/bezeg-2.0/learn/${first.id}`]}>
        <Routes><Route path="/bezeg-2.0/learn/:chapterId" element={<FamilyChapterPage/>}/><Route path="/bezeg-2.0/learn" element={<LearningPage/>}/></Routes>
    </MemoryRouter>);
    expect(screen.getByRole('heading', {level: 1})).toHaveTextContent(first.title.sl);
    expect(container.querySelectorAll('.chapter-section')).toHaveLength(first.sections.length);
    await act(async () => { setLanguage('en'); });
    expect(screen.getByRole('heading', {level: 1})).toHaveTextContent(first.title.en);
    expect(container.querySelector('#jgbox')).toBeNull();
    fireEvent.click(screen.getByRole('link', {name: /All learning content/}));
    await waitFor(() => expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('All learning topics'));
    const next = familyChapters.find(chapter => chapter.id === 'rational-curves')!;
    fireEvent.click(within(container.querySelector(`#${next.id}`)!).getByRole('link', {name: 'Read the chapter'}));
    await waitFor(() => expect(screen.getByRole('heading', {level: 1})).toHaveTextContent(next.title.en));
    expect(container.querySelectorAll('.chapter-section')).toHaveLength(next.sections.length);
});

test.each(learningChapters.map((chapter, index) => [chapter.id, chapter, learningChapters[index - 1], learningChapters[index + 1]] as const))(
    '%s exposes explicitly labeled neighbors in Learn order', (id, chapter, previous, next) => {
        const route = id === 'bezier-curves'
            ? <ChapterPage/>
            : <Routes><Route path="/bezeg-2.0/learn/:chapterId" element={<FamilyChapterPage/>}/></Routes>;
        const {container} = render(<MemoryRouter initialEntries={[`/bezeg-2.0/learn/${id}`]}>{route}</MemoryRouter>);
        const nav = screen.getByRole('navigation', {name: 'Poglavja po vrsti'});
        const links = within(nav).getAllByRole('link');
        expect(links.map(link => link.textContent)).toEqual([
            ...(previous ? [`Prejšnje poglavje: ${previous.title.sl}`] : []),
            ...(next ? [`Naslednje poglavje: ${next.title.sl}`] : []),
        ]);
        const sidebar = within(screen.getByRole('navigation', {name: 'Sosednji poglavji'})).getAllByRole('link');
        expect(sidebar.map(link => link.getAttribute('href'))).toEqual(links.map(link => link.getAttribute('href')));
        expect(screen.getByRole('link', {name: /Vsa učna vsebina/})).toHaveAttribute('href', `/bezeg-2.0/learn#${id}`);
        expect(container.querySelector('.chapter-trail-position')).toHaveTextContent(`Poglavje ${learningChapters.indexOf(chapter) + 1} od ${learningChapters.length}`);
        expect(container.querySelector('#jgbox')).toBeNull();
    },
);

test('family contents follows scrolling without changing the hash and closes with heading focus after selection', async () => {
    const chapter = familyChapters.find(entry => entry.id === 'foundations')!;
    const {container} = render(<MemoryRouter initialEntries={[`/bezeg-2.0/learn/${chapter.id}`]}>
        <RouterLocationProbe/>
        <Routes><Route path="/bezeg-2.0/learn/:chapterId" element={<FamilyChapterPage/>}/></Routes>
    </MemoryRouter>);
    const initialLocation = container.querySelector('[data-testid="router-location"]')!;
    const initialHash = initialLocation.getAttribute('data-hash');
    const initialKey = initialLocation.getAttribute('data-key');
    const [, second] = chapter.sections;
    chapter.sections.forEach((section, index) => {
        document.getElementById(section.id)!.getBoundingClientRect = () => ({top: index === 0 ? -40 : index === 1 ? 100 : 5000} as DOMRect);
    });
    fireEvent.scroll(window);
    await waitFor(() => expect(container.querySelector('.chapter-sidebar [aria-current="location"]')).toHaveAttribute('href', `#${second.id}`));
    expect(container.querySelector('[data-testid="router-location"]')).toHaveAttribute('data-hash', initialHash);
    expect(container.querySelector('[data-testid="router-location"]')).toHaveAttribute('data-key', initialKey);

    const disclosure = container.querySelector('.learning-mobile-contents') as HTMLDetailsElement;
    fireEvent.click(within(disclosure).getByText('Vsebina poglavja'));
    const destination = within(disclosure).getByRole('link', {name: second.title.sl});
    fireEvent.click(destination);
    expect(disclosure.open).toBe(false);
    expect(document.getElementById(`${second.id}-heading`)).toHaveFocus();
});

test.each(familyChapters.map(chapter => [chapter.id, chapter] as const))('%s has readable sections, stable anchors and valid graph targets', async (id, chapter) => {
    const {container} = render(<MemoryRouter initialEntries={[`/bezeg-2.0/learn/${id}#${chapter.sections[0].id}`]}>
        <Routes><Route path="/bezeg-2.0/learn/:chapterId" element={<FamilyChapterPage/>}/></Routes>
    </MemoryRouter>);
    for (const section of chapter.sections) {
        expect(container.querySelector(`[id="${section.id}"]`)).toBeTruthy();
        expect(screen.getAllByRole('link', {name: section.title.sl})[0]).toHaveAttribute('href', `#${section.id}`);
    }
    const graphLinks = [...container.querySelectorAll('.chapter-guided-lessons a')];
    const expected = chapter.sections.flatMap(section => {
        const examples = getChapterGuidedExamples(id, section.id);
        const byId = new Map(examples.map(example => [example.id, example]));
        return (section.orderedContent ?? [])
            .filter((block): block is Extract<NonNullable<typeof section.orderedContent>[number], {kind: 'example'}> => block.kind === 'example')
            .map(block => {
                const example = byId.get(block.exampleId);
                expect(example, `${id}#${section.id} has a published reference for ${block.exampleId}`).toBeDefined();
                return example?.path ?? '';
            });
    });
    expect(graphLinks).toHaveLength(expected.length);
    expect(graphLinks.map(link => link.getAttribute('href'))).toEqual(expected);
    expect(graphLinks.every(link => link.textContent?.includes('Vodeni primer'))).toBe(true);
    expect(container.querySelectorAll('.learning-lessons, .chapter-activity-list')).toHaveLength(0);
    await waitFor(() => expect(document.getElementById(`${chapter.sections[0].id}-heading`)).toHaveFocus());
});

test('every chapter example link resolves to its precise owner in the unified guided model', () => {
    const sections = [
        ...familyChapters.map(chapter => ({id: chapter.id, sections: chapter.sections.map(section => section.id)})),
        {id: 'bezier-curves', sections: bezierChapter.sl.sections.map(section => section.id)},
    ];
    let total = 0;
    let multiFrameOwner: {chapterId: string; sectionId: string} | undefined;
    for (const chapter of sections) for (const sectionId of chapter.sections) {
        const entries = getChapterGuidedExamples(chapter.id, sectionId);
        const paths = entries.map(entry => entry.path);
        expect(new Set(paths).size, `${chapter.id}#${sectionId} has duplicate example destinations`).toBe(paths.length);
        for (const entry of entries) {
            const search = entry.path.slice(entry.path.indexOf('?'));
            const resolved = resolveGuidedExample(search, entry.demonstrationId);
            expect(resolved, entry.path).toBeDefined();
            expect(resolved?.owner).toEqual({chapterId: chapter.id, sectionId});
            expect(resolved?.lesson.demonstrationId).toBe(entry.demonstrationId);
            expect(resolved?.lesson.steps.length).toBeGreaterThan(0);
            if (resolved && resolved.lesson.steps.length > 1) multiFrameOwner = {chapterId: chapter.id, sectionId};
            total += 1;
        }
    }
    expect(total).toBeGreaterThan(0);

    const shortPath = getChapterGuidedExamples('bezier-curves', 'parameter').find(entry => entry.demonstrationId === 'decasteljau')!.path;
    const short = resolveGuidedExample(`?${shortPath.split('?')[1]}`, 'decasteljau');
    expect(short?.lesson.steps).toHaveLength(1);
    expect(multiFrameOwner).toBeDefined();
});

test('Foundations renders bilingual unified example labels without standalone figures', async () => {
    const {container} = render(<MemoryRouter initialEntries={['/bezeg-2.0/learn/foundations']}>
        <Routes><Route path="/bezeg-2.0/learn/:chapterId" element={<FamilyChapterPage/>}/></Routes>
    </MemoryRouter>);
    expect(container.querySelectorAll('.chapter-section-body > .chapter-activity-figure')).toHaveLength(0);
    expect(container.textContent).toContain('Prikazani primer ima kubične uteži');
    expect(container.textContent).toContain('kvadratne uteži');
    expect(container.textContent).toContain('ker je');
    const cards = [...container.querySelectorAll('.chapter-exploration--guided-example')];
    const guidedLinks = [...container.querySelectorAll('.chapter-guided-lessons a')];
    const foundation = familyChapters.find(chapter => chapter.id === 'foundations')!;
    const expectedFoundations = foundation.sections.flatMap(section => getChapterGuidedExamples('foundations', section.id));
    expect(cards).toHaveLength(3);
    expect(cards.every(card => card.querySelector('.chapter-activity-figure img'))).toBe(true);
    expect(guidedLinks).toHaveLength(cards.length);
    expect(guidedLinks.map(link => link.getAttribute('href'))).toEqual(expectedFoundations.map(example => example.path));
    expect(cards.every(card => card.getAttribute('aria-label')?.startsWith('Vodeni primer: '))).toBe(true);

    setLanguage('en');
    await waitFor(() => {
        expect(container.querySelector('.chapter-exploration--guided-example')?.getAttribute('aria-label')).toMatch(/^Guided example: /);
        expect(container.textContent).toContain('four cubic weights');
        expect(container.textContent).toContain('quadratic weights');
        expect([...container.querySelectorAll('.chapter-exploration--guided-example')].every(card => card.getAttribute('aria-label')?.startsWith('Guided example: '))).toBe(true);
        expect(guidedLinks.every(link => link.textContent?.includes('Guided example'))).toBe(true);
    });
});
