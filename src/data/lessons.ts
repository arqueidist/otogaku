import { ChapterDef, LessonDef } from './lessonTypes';
import { LESSONS_CH0, LESSONS_CH6 } from './lessonsCh0AndCh6';
import { LESSONS_CH1_TO_3 } from './lessonsCh1to3';
import { LESSONS_CH4_TO_5 } from './lessonsCh4to5';

import { LESSONS_CH7 } from './lessonsCh7';

export * from './lessonTypes';

export const CHAPTERS: readonly ChapterDef[] = [
  {
    id: 0,
    title: '第 0 章 · 绝对零基础启蒙',
    subtitle: '从 C=Do 音名密码、黑键半音全音、4/4 拍到钢琴与贝斯乐队分工',
    accent: 'emerald',
  },
  {
    id: 1,
    title: '第 1 章 · 找到歌里的“家”',
    subtitle: '认琴键路标、4弦贝斯空弦与听出主音定调',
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
  {
    id: 6,
    title: '第 6 章 · 进阶实战与编配工坊',
    subtitle: '贝斯半音趋近加花、钢琴就近转位、调号 3 秒速读与 F 调大师拆解',
    accent: 'bass',
  },
  {
    id: 7,
    title: '第 7 章 · 12 调融会贯通与进阶和声',
    subtitle: '升降号调、小调导音与王道、丸之内移调实战',
    accent: 'piano',
  },
] as const;

const ORDERED_CH1_TO_5: LessonDef[] = [...LESSONS_CH1_TO_3, ...LESSONS_CH4_TO_5].map((l, idx) => ({
  ...l,
  order: idx + 5,
}));

export const LESSONS: readonly LessonDef[] = [
  ...LESSONS_CH0,
  ...ORDERED_CH1_TO_5,
  ...LESSONS_CH6,
  ...LESSONS_CH7,
];

export function getLessonById(id: string): LessonDef | undefined {
  return LESSONS.find((l) => l.id === id);
}
