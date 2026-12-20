import { analyzeKey, LabKey } from '../../theory/keyAnalysis';
import { calculateInterval, intervals } from '../../theory/intervals';
import { pitchClassName } from '../../theory/notes';
import type { ArcadeQuestion, Difficulty } from './generators';

export type TheoryMode = 'scale-builder' | 'interval-sprint' | 'diatonic-transpose';
const keys: Record<Difficulty, LabKey[]> = {
  easy: ['C', 'G', 'F', 'D', 'Bb'],
  normal: ['A', 'E', 'Eb', 'Ab'],
  'jpop-hell': ['B', 'Db', 'Gb', 'F#'],
};
const patterns = [
  { title: '王道', steps: [4, 5, 3, 6] },
  { title: '小室', steps: [6, 4, 5, 1] },
  { title: '万能四和弦', steps: [1, 5, 6, 4] },
  { title: '循环', steps: [1, 6, 4, 5] },
];

const signatures = Object.values(keys).flat().map(key => analyzeKey(key).signature);
type Signature = typeof signatures[number];
const countLabel = (s: Signature) => s.count ? s.count + ' 个' + s.kind : '无升降号';
const marksLabel = (s: Signature) => s.accidentals.join(' ') || '无';

export function theoryRound(mode: TheoryMode, difficulty: Difficulty, count: number,
  shuffle: <T>(items: readonly T[]) => T[]): ArcadeQuestion[] {
  const pool = keys[difficulty].filter(k => mode !== 'interval-sprint' || k !== 'F#');
  const order = shuffle(pool);
  const pick = <T,>(items: readonly T[]) => shuffle(items)[0];
  const progressionOrder = shuffle(patterns);
  const variants = shuffle([0, 1, 2, 3]);
  return Array.from({ length: count }, (_, i) => {
    // With four keys, rotate on the second pass so each gets both question types.
    const offset = mode !== 'scale-builder' && order.length === 4 ? Math.floor(i / 4) : 0;
    const key = order[(i + offset) % order.length];
    const { id, notes, signature, triads } = analyzeKey(key);
    const variant = variants[(i + Math.floor(i / 4)) % 4];
    const degree = Math.floor(Math.random() * 7);
    function quiz(prompt: string, answer: string, alternatives: string[], summary: string,
      jpopTip: string, codexId: string, preview?: number[][]): ArcadeQuestion {
      const labels = [...new Set([answer, ...alternatives])].slice(0, 4);
      return {
        id: mode + '-' + i, mode, difficulty, keyId: id, silentFriendly: true,
        prompt, correctId: answer, correctLabel: answer, preview,
        options: shuffle(labels).map(label => ({ id: label, label })),
        aha: { summary, jpopTip, codexId },
      };
    }

    if (mode === 'scale-builder') {
      const names = notes.map(n => n.name);
      const scale = names.join(' - ');
      const summary = key + ' 大调按全全半全全全半排列为 ' + scale +
        '。调号：' + countLabel(signature) + (signature.count ? '（' + marksLabel(signature) + '）' : '') + '。';
      if (variant === 0) {
        const note = notes[degree];
        return quiz(key + ' 大调第 ' + (degree + 1) + ' 级音是？请按音阶拼写。', note.name,
          [pitchClassName(note.midi, note.name.includes('#')), note.name[0], ...shuffle(names)],
          summary + note.explanation, signature.mnemonic, 'seven-letters');
      }
      if (variant === 1) {
        return quiz('这组从主音开始的音阶属于哪个大调？' + scale, key, shuffle(pool),
          summary, signature.mnemonic, 'fifths-circle');
      }
      const label = variant === 2 ? countLabel : marksLabel;
      return quiz(key + ' 大调的调号' + (variant === 2 ? '有几个升号或降号？' : '包含哪些变音？'),
        label(signature), shuffle(signatures.map(label)), summary, signature.mnemonic, 'sharp-order');
    }

    if (mode === 'interval-sprint') {
      const distances = difficulty === 'easy' ? [3, 4, 5, 7]
        : difficulty === 'normal' ? [1, 2, 3, 4, 5, 7, 8, 9] : intervals.slice(1).map(x => x.semitones);
      const { info, target, pianoMidis } = calculateInterval(id, pick(distances));
      const forward = i % 2 === 0;
      const name = info.semitones === 6 ? '增四度' : info.name;
      return quiz(forward ? '从 ' + key + ' 向上' + name + ' 是哪个音？按度数拼写。'
        : key + ' → ' + target + (info.semitones === 12 ? '（高八度）' : '') + '，上行音程是？',
        forward ? target : info.name,
        shuffle(distances).map(n => forward ? calculateInterval(id, n).target : intervals[n].name),
        key + ' 到 ' + target + ' 是' + name + '，相距 ' + info.semitones + ' 个半音。钢琴：' +
          info.piano + ' 贝斯：' + info.bass, info.feel + info.example,
        info.semitones === 6 ? 'tritone' : info.semitones === 7 ? 'perfect-fifth' : 'core-intervals',
        pianoMidis.map(m => [m]));
    }

    const tip = '顺阶三和弦从根音隔级叠两次，依次为大、小、小、大、大、小、减。';
    if (i % 2 === 0) {
      const chord = triads[degree];
      const quality = degree === 6 ? '减' : chord.name.endsWith('m') ? '小' : '大';
      return quiz(key + ' 大调的 ' + chord.degree + ' 级' + quality + '三和弦是？', chord.name,
        shuffle(triads.map(t => t.name)), chord.degree + ' 从 ' + chord.notes[0] + ' 起叠出 ' +
        chord.notes.join(' - ') + '，即 ' + chord.name + '。', tip, 'major-minor-triads', [chord.pianoMidis]);
    }
    const pattern = progressionOrder[Math.floor(i / 2) % patterns.length];
    const chords = pattern.steps.map(n => triads[n - 1]);
    const answer = chords.map(c => c.name).join(' - ');
    return quiz(key + ' 大调' + pattern.title + '进行 ' + pattern.steps.join('-') + ' 对应哪组和弦？',
      answer, patterns.map(p => p.steps.map(n => triads[n - 1].name).join(' - ')),
      chords.map(c => c.degree + ' = ' + c.name).join('，') + '。移调时保留级数和大小性质。',
      tip, 'degree-thinking', chords.map(c => c.pianoMidis));
  });
}
