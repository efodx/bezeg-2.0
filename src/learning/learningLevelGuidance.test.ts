import {describe, expect, it} from 'vitest';
import {getDemonstrationCatalog} from '../demonstrations';
import {learningChapters} from './learningChapters';
import {getLevelDemonstrationCatalog, learningLevelBrowseChapterIds, learningLevelChapterIds} from './learningLevelGuidance';

describe('learning level browse collections', () => {
    it('keeps starter selections separate and covers every chapter in a browse level', () => {
        expect(learningLevelChapterIds.foundations).toEqual(['triangle-geometry', 'analytic-lines', 'circle-geometry']);
        expect(learningLevelChapterIds.secondary).toContain('school-function-graphs');

        const visibleChapterIds = new Set(Object.values(learningLevelBrowseChapterIds).flat());
        expect(learningChapters.map(chapter => chapter.id).filter(id => !visibleChapterIds.has(id))).toEqual([]);
    });

    it('keeps the null catalog canonical and covers every demonstration in at least one level', () => {
        const globalCatalog = getDemonstrationCatalog();
        expect(getLevelDemonstrationCatalog(null)).toEqual(globalCatalog);

        const visibleIds = new Set([
            ...getLevelDemonstrationCatalog('foundations').demonstrations,
            ...getLevelDemonstrationCatalog('secondary').demonstrations,
            ...getLevelDemonstrationCatalog('university').demonstrations,
        ].map(demonstration => demonstration.id));
        expect(globalCatalog.demonstrations.map(demonstration => demonstration.id).filter(id => !visibleIds.has(id))).toEqual([]);
    });

    it('filters secondary demonstrations in canonical order and removes empty families', () => {
        const globalCatalog = getDemonstrationCatalog();
        const secondary = getLevelDemonstrationCatalog('secondary');
        const ids = secondary.demonstrations.map(demonstration => demonstration.id);
        const globalIds = globalCatalog.demonstrations.map(demonstration => demonstration.id);

        expect(ids).toEqual(globalIds.filter(id => ids.includes(id)));
        expect(ids).not.toContain('bernstein');
        expect(ids).not.toContain('complex-multiplication');
        expect(secondary.families.every(family => family.demonstrations.length > 0)).toBe(true);
        for (const family of secondary.families) {
            const familyIds = family.demonstrations.map(demonstration => demonstration.id);
            expect(familyIds).toEqual(globalCatalog.families.find(entry => entry.id === family.id)!
                .demonstrations.filter(demonstration => ids.includes(demonstration.id)).map(demonstration => demonstration.id));
        }
    });
});
