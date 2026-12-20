import { KeyId } from './notes';
import { analyzeKey, bassRoot } from './keyAnalysis';

const descriptions = [
  ['纯一度','P1','完全协和','两个声部融合，像一个音变厚。','副歌人声与合成器同音齐奏。'],
  ['小二度','m2','不协和','相邻两键紧贴，特别想挪开。','主歌末尾导音向上贴回主音，如 B → C。'],
  ['大二度','M2','不协和','旋律走得顺，两音叠起来却有摩擦。','副歌用 1 → 2 → 3 逐级抬高。'],
  ['小三度','m3','不完全协和','紧凑柔和，常带一点暗色。','听 Am 的 A 与 C，感受抒情段落的小调色彩。'],
  ['大三度','M3','不完全协和','打开一点，决定大三和弦的亮色。','偶像曲副歌用 C 与 E 做双声部。'],
  ['纯四度','P4','视低音而定','有号召感，压在低音上常需要解决。','吉他 Csus4 的 F 落回 E，悬念解除。'],
  ['三全音（增四 / 减五）','TT','不协和','把八度对半切开，两端都不安稳。','G7 中 B 和 F 分别走向 C 和 E。'],
  ['纯五度','P5','完全协和','空旷有力，单听分不出大小调。','日摇失真吉他用 C5 的 C 和 G 推进。'],
  ['小六度','m6','不完全协和','大跳里带着暗色和拉力。','小调副歌从属音跳到上方小三度音，如 E → C。'],
  ['大六度','M6','不完全协和','宽阔温暖，像突然展开。','抒情副歌从 1 跳到 6，再逐步回落。'],
  ['小七度','m7','不协和','有张力，向下走一步很自然。','属七和弦 G7 的 G 与 F，听 F 如何回到 E。'],
  ['大七度','M7','不协和','离八度只差一格，明亮中有悬念。','城市流行的 Cmaj7 让 C 和 B 同时延响。'],
  ['纯八度','P8','完全协和','名字相同，音高翻倍，轮廓很清晰。','舞曲贝斯在低根音和高八度间交替。'],
] as const;

export const intervals = descriptions.map(([name, code, consonance, feel, example], semitones) => {
  const strings = Math.min(2, Math.round(semitones/5));
  const shift = semitones - strings*5;
  return { name, code, consonance, feel, example, semitones,
    piano: semitones ? '黑白键都算，从根音向右走 ' + semitones + ' 格，起点算 0。' : '原键重复，不移动。',
    bass: '同弦加 ' + semitones + ' 品。' + (strings ?
      '也可向细弦跨 ' + strings + ' 根，' + (shift ? (shift > 0 ? '再加 ' : '再退 ') + Math.abs(shift) + ' 品。' : '品位不变。') : '') };
});

export function calculateInterval(key: KeyId, semitones: number) {
  const info = intervals[semitones];
  if (!info) throw new RangeError('音程须为 0–12 个半音');
  const scale = analyzeKey(key).notes;
  const root = scale[0].midi;
  const bass = bassRoot(root);
  const degree = [0,1,1,2,2,3,3,4,5,5,6,6,0][semitones];
  const base = scale[degree];
  const delta = root + semitones - base.midi - (semitones === 12 ? 12 : 0);
  const target = delta === 0 ? base.name : delta > 0
    ? (base.name.endsWith('b') ? base.name[0] : base.name + '#')
    : (base.name.endsWith('#') ? base.name[0] : base.name + 'b');
  return { info, root, target, pianoMidis: [root, root + semitones], bassMidis: [bass, bass + semitones] };
}
