import { CourseArticle } from './courseTypes';
import { COURSES_PART_3 } from './coursesPart3';
import { COURSES_PART_1 } from './coursesPart1';
import { COURSES_PART_2 } from './coursesPart2';

export * from './courseTypes';

export const COURSE_ARTICLES: readonly CourseArticle[] = [
  ...COURSES_PART_1,
  ...COURSES_PART_2,
  ...COURSES_PART_3,
];

export function getCourseById(id: string): CourseArticle | undefined {
  return COURSE_ARTICLES.find((c) => c.id === id);
}
