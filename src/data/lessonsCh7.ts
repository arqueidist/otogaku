import type { EarQuizCard, LessonDef } from './lessonTypes';
import { analyzeKey } from '../theory/keyAnalysis';
import type { KeyId } from '../theory/notes';

function question(keyId: KeyId, title: string, prompt: string, choices: string[], correctOptionId: string,
  summary: string, codexId: string, playNotes?: number[]): Omit<EarQuizCard, 'id'> {
  return {
    type: 'ear-quiz', instrument: 'piano', keyId, title, prompt, inputKind: 'options',
    options: choices.map(label => ({ id: label, label })), correctOptionId,
    aha: { summary, codexId }, playNotes,
  };
}

function lesson(n: number, title: string, subtitle: string, cards: Omit<EarQuizCard, 'id'>[]): LessonDef {
  const id = '7-' + n;
  return {
    id, chapterId: 7, order: 28 + n, title, subtitle, durationMin: 4, isBoss: n === 4,
    codexIds: [...new Set(cards.map(c => c.aha.codexId!))],
    cards: cards.map((card, i) => ({ ...card, id: id + '-' + 'abcd'[i] })),
  };
}

const scale = (key: KeyId) => analyzeKey(key).notes.map(n => n.midi);

function transpose(key: KeyId, marunouchi: boolean, choices: string[]) {
  const { triads, sevenths, notes } = analyzeKey(key);
  const tokens = marunouchi ? 'IVmaj7 - III7 - vi7 - I7' : 'IV - V - iii - vi';
  const symbols = marunouchi
    ? [sevenths[3].name, notes[2].name + '7', sevenths[5].name, key + '7']
    : [3, 4, 2, 5].map(i => triads[i].name);
  const answer = symbols.join(' - ');
  return question(key, key + ' 调' + (marunouchi ? '丸之内' : '王道'),
    key + ' 大调的 ' + tokens + ' 如何落到具体和弦？', choices, answer,
    tokens + ' 对应 ' + answer + '。' + (marunouchi
      ? symbols[1] + ' 是指向 ' + symbols[2] + ' 的副属七，最后用 ' + symbols[3] + ' 把重心引回 IV。'
      : '前两个大三和弦抬起情绪，后两个小三和弦落回相对小调。'),
    marunouchi ? 'marunouchi-groove' : 'royal-road-4536',
    (marunouchi ? [3, 2, 5, 0] : [3, 4, 2, 5]).map(i => notes[i].midi));
}

export const LESSONS_CH7: LessonDef[] = [
  lesson(1, '升号调与 B 大调拆解实战', '沿五度圈加升号，再用三度检查拼写', [
    question('B', '补齐五度链', 'C → G → D → A → ？ → B，每步上行纯五度。', ['F', 'E', 'Eb'], 'E',
      'A 向上七个半音到 E，再走七个半音到 B。每走一步多一个升号。', 'fifths-circle'),
    question('B', '写调号', 'B 大调按加入顺序写出的五个升音是？',
      ['F# C# G# D# E#', 'F# C# G# A# D#', 'F# C# G# D# A#'], 'F# C# G# D# A#',
      '记住 F C G D A，最后的 A# 上行半音正好回到 B。', 'sharp-order'),
    question('B', '补齐音阶', 'B C# ？ E F# G# A# 中缺哪个音？', ['D#', 'Eb', 'D'], 'D#',
      '从 B 上行大三度走四个半音，字母要数 B、C、D。Eb 会和 E 重复字母。', 'third-pair', scale('B')),
    question('B', '隔级叠音', 'B 大调 vi 级三和弦由哪些音组成？', ['G B D', 'G# B D#', 'G# B# D#'], 'G# B D#',
      '从第六级开始取 6、1、3，得到 G#m，前小三度、后大三度。', 'seven-letters', [68, 71, 75]),
  ]),
  lesson(2, '降号调与五度圈速读实战', '从一个降号走到六个降号', [
    question('F', '逆时针读圈', 'F → Bb → Eb → ？ → Db → Gb，缺了哪个大调？', ['Ab', 'A', 'Gb'], 'Ab',
      '逆时针每步下行纯五度，多一个降号。Ab 大调有四个降号。', 'fifths-circle'),
    question('Eb', '反查主音', '调号依次是 Bb、Eb、Ab，主音是？', ['Ab', 'Bb', 'Eb'], 'Eb',
      '两个以上降号看倒数第二个，这里是 Eb。一个降号的 F 大调要单记。', 'sharp-order'),
    question('Gb', '找白键', 'Gb Ab Bb ？ Db Eb F 中的第四级按调内拼写应写作？', ['B', 'Cb', 'C'], 'Cb',
      'C 降半音落在 B 白键。第三级已有 Bb，第四级必须用字母 C。', 'enharmonic-keys', scale('Gb')),
    question('Gb', '辨认等音调', '同一组琴键改记为 F# 大调，原来的 Cb 改写为什么？', ['B', 'B#', 'A#'], 'B',
      'F# G# A# B C# D# E# 的第四级是 B，与 Gb 调的 Cb 同键。', 'seven-letters'),
  ]),
  lesson(3, '小调体系与和声小调导音实战', '听第七级离主音还有多远', [
    question('C', '自然小调', 'A 自然小调第七级到主音是？', ['G# → A', 'G → A', 'Gb → A'], 'G → A',
      'A 自然小调与 C 大调共用白键，G 到 A 相距一个全音。', 'natural-minor', [67, 69]),
    question('C', '升高七级', 'A 和声小调的 #7 导音怎么写？', ['Ab', 'G', 'G#'], 'G#',
      '把 G 升高半音成 G#，只差半音就能解决到 A。', 'harmonic-minor', [68, 69]),
    question('C', '属七张力', 'A 和声小调的 V7 是？', ['E7', 'Em7', 'G7'], 'E7',
      'E G# B D 中的 G# 上行到 A，D 下行到 C，三全音解决到 Am 的小三度。', 'harmonic-minor', [64, 68, 71, 74, 72, 69]),
    question('G', '换到 E 小调', 'E 和声小调的 V7 → i 是？', ['Bm7 → Em', 'B7 → Em', 'D7 → Em'], 'B7 → Em',
      'D 升到 D# 后，B D# F# A 构成 B7，D# 向上半音回 E。', 'harmonic-minor', [63, 64]),
  ]),
  lesson(4, '任意调王道与丸之内移调大师试炼', '试听根音，辨认三和弦与副属七', [
    transpose('B', false, ['E - F# - D#m - G#m', 'E - F - Dm - Gm', 'E - F# - D# - G#m']),
    transpose('D', false, ['G - A - Fm - Bm', 'G - A - F#m - Bm', 'G - A - F# - B']),
    transpose('Eb', true, ['Abmaj7 - Gm7 - Cm7 - Eb7', 'Abmaj7 - G7 - Cm7 - Ebmaj7', 'Abmaj7 - G7 - Cm7 - Eb7']),
    transpose('B', true, ['Emaj7 - D#m7 - G#m7 - B7', 'Emaj7 - D#7 - G#m7 - B7', 'Emaj7 - D#7 - G#m7 - Bmaj7']),
  ]),
];
