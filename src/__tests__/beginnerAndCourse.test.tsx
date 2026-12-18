import { describe, it, expect } from 'vitest';
import { formatNoteLabel, parseDegreeChord } from '../theory';
import { createDefaultProgress, loadProgress } from '../store/progressStore';
import { CHAPTERS, LESSONS } from '../data/lessons';
import { CODEX_ENTRIES } from '../data/codex';
import { COURSE_ARTICLES } from '../data/courses';

describe('Zero-baseline C/Do mode, 28-lesson Quest, and 10-course Theory Reader', () => {
  it('supports C/Do dual label mode ("both") and sets it as default for beginners', () => {
    expect(formatNoteLabel(60, 'both', 'C')).toBe('C/Do');
    expect(formatNoteLabel(64, 'both', 'C')).toBe('E/Mi');
    expect(formatNoteLabel(67, 'both', 'G')).toBe('G/Sol');
    expect(formatNoteLabel(61, 'both', 'C')).toBe('C#');
    expect(formatNoteLabel(63, 'both', 'Bb')).toBe('Eb');

    const def = createDefaultProgress();
    expect(def.settings.noteLabelMode).toBe('both');
    expect(def.readCourseIds).toEqual([]);

    const sanitized = loadProgress({
      getItem: () =>
        JSON.stringify({
          ...def,
          readCourseIds: ['c01-cde-doremi', 123, null],
        }),
    });
    expect(sanitized.readCourseIds).toEqual(['c01-cde-doremi']);
  });

  it('expands Quest curriculum to 7 chapters (Ch 0..6) and 28 lessons (0-1..6-4)', () => {
    expect(CHAPTERS).toHaveLength(7);
    expect(CHAPTERS[0].id).toBe(0);
    expect(CHAPTERS[6].id).toBe(6);
    expect(LESSONS).toHaveLength(28);
    expect(LESSONS[0].id).toBe('0-1');
    expect(LESSONS[27].id).toBe('6-4');
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(28);

    const codexSet = new Set(CODEX_ENTRIES.map((c) => c.id));
    for (const lesson of LESSONS) {
      expect(lesson.cards.length).toBeGreaterThanOrEqual(4);
      for (const cid of lesson.codexIds) {
        expect(codexSet.has(cid)).toBe(true);
      }
      for (const card of lesson.cards) {
        if (card.loop) {
          for (const bar of card.loop.bars) {
            expect(() => parseDegreeChord(bar, card.loop!.keyId)).not.toThrow();
          }
        }
      }
    }
  });

  it('provides 10 comprehensive readable + interactive Theory & Practice courses', () => {
    expect(COURSE_ARTICLES).toHaveLength(10);
    const ids = new Set(COURSE_ARTICLES.map((c) => c.id));
    expect(ids.size).toBe(10);

    for (const course of COURSE_ARTICLES) {
      expect(course.title.length).toBeGreaterThan(4);
      expect(course.sections.length).toBeGreaterThanOrEqual(3);
      expect(course.quizzes.length).toBeGreaterThanOrEqual(2);
      for (const q of course.quizzes) {
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.options.some((o) => o.id === q.correctId)).toBe(true);
        expect(q.explanation.length).toBeGreaterThan(5);
      }
    }
  });
});
