import { ChapterDef, LessonDef } from './lessonTypes';
import { LESSONS_CH1_TO_3 } from './lessonsCh1to3';
import { LESSONS_CH4_TO_5 } from './lessonsCh4to5';

export * from './lessonTypes';

export const CHAPTERS: readonly ChapterDef[] = [
  {
    id: 1,
    title: '第 1 章 · 找到歌里的“家”',
    subtitle: '零基础认琴键、4弦贝斯空弦与听出主音定调',
    accent: 'idol',
  },
  {
    id: 2,
    title: '第 2 章 · 贝斯手的骨架',
    subtitle: 'J-Rock 八分驱动、日偶八度跳动与核心音程手感',
    accent: 'bass',
  },
  {
    id: 3,
    title: '第 3 章 · 和弦色彩与王道进行',
    subtitle: '大/小三和弦、级数思维与日系黄金 4-5-3-6',
    accent: 'piano',
  },
  {
    id: 4,
    title: '第 4 章 · J-Pop / 坂道 / 偶像套路库',
    subtitle: '小室、卡农下行、泪腺 IVm、副属 III7、丸之内与热血终止',
    accent: 'idol',
  },
  {
    id: 5,
    title: '第 5 章 · 独立扒谱实战',
    subtitle: '四步 SOP、旋律钩子抓取、终副歌升调与 8 小节终极 Boss',
    accent: 'emerald',
  },
] as const;

export const LESSONS: readonly LessonDef[] = [...LESSONS_CH1_TO_3, ...LESSONS_CH4_TO_5];

export function getLessonById(id: string): LessonDef | undefined {
  return LESSONS.find((l) => l.id === id);
}
