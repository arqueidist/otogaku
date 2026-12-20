import { MAJOR_INTERVALS, normalizePc } from './notes';
import { MINOR_INTERVALS } from './scales';
import { bassRoot, spell } from './keyAnalysis';

const letters = 'CDEFGAB';
export function naturalMidi(name: string) {
  const index = letters.indexOf(name[0]);
  if (index < 0 || !/^[A-G](#*|b*)$/.test(name)) throw new Error('Invalid pitch: ' + name);
  return MAJOR_INTERVALS[index] + (name.length - 1) * (name.includes('b') ? -1 : 1);
}

export function degreeName(root: string, degree: number, midi: number) {
  return spell(letters[(letters.indexOf(root[0]) + degree - 1) % 7], midi);
}

const offsets = {R:0, '2':2, b3:3, '3':4, '4':5, b5:6, '5':7, '#5':8, bb7:9, b7:10, '7':11, '9':14};
function shape(zh:string, color:string, ...roles:(keyof typeof offsets)[]) {
  return {zh, color, roles, formula:roles.map(r => offsets[r])};
}

export const voicings = {
  maj:shape('大三','明亮 · 大三度撑开稳定的五度','R','3','5'),
  min:shape('小三','内敛 · 三音降低半音，情绪转暗','R','b3','5'),
  aug:shape('增三','漂浮 · 升五音再向上半音试试','R','3','#5'),
  dim:shape('减三','紧张 · 根音与减五音形成三全音','R','b3','b5'),
  sus2:shape('挂二','空灵 · 二音代替三音，大小调未定','R','2','5'),
  sus4:shape('挂四','悬念 · 四音下行到三音就能释放','R','4','5'),
  add9:shape('加九','通透 · 保留三音，再添高八度的二音','R','3','5','9'),
  maj7:shape('大七','温柔 · 七音离高主音只有半音','R','3','5','7'),
  '7':shape('属七','推动 · 三音与小七音构成三全音','R','3','5','b7'),
  m7:shape('小七','柔和 · 小三和弦上叠小七度','R','b3','5','b7'),
  m7b5:shape('半减七','微苦 · 减三和弦上叠小七度','R','b3','b5','b7'),
  dim7:shape('减七','不安 · 连叠小三度，减七音与大六音同键','R','b3','b5','bb7'),
};
export type Quality = keyof typeof voicings;
export const qualities = Object.keys(voicings) as Quality[];

export function voiceChord(root:string, quality:Quality, inversion=0) {
  const spec = voicings[quality];
  if (!Number.isInteger(inversion) || !spec.roles[inversion]) throw new RangeError('无此转位');
  const base = 55 + normalizePc(naturalMidi(root)-55);
  const tones = spec.roles.map((role,i) => {
    const midi = base + spec.formula[i];
    return {role, midi, name:degreeName(root,role==='R'?1:Number(role.slice(-1)),midi)};
  });
  // Keep the ninth open in root position. In inversions, fit the other voices
  // within an octave above the chosen bass, including the compound ninth.
  const low = tones[inversion].midi;
  const ordered = inversion === 0 ? tones : tones.map(t=>({
    ...t, midi:low + normalizePc(t.midi-low),
  })).sort((a,b)=>a.midi-b.midi);
  if (ordered.at(-1)!.midi > 82) ordered.forEach(t => t.midi -= 12);
  const suffix = quality==='maj'?'':quality==='min'?'m':quality;
  return {...spec, symbol:root+suffix+(inversion?'/'+ordered[0].name:''),
    tones:ordered, pianoMidis:ordered.map(t=>t.midi), rootMidi:bassRoot(base), bassMidi:bassRoot(ordered[0].midi)};
}

function mode(label:string, minor:boolean, steps:readonly number[], color:string, usage:string) {
  return {label, minor, steps, color, usage};
}
export const modes = {
  ionian:mode('自然大调 Ionian',false,MAJOR_INTERVALS,'Imaj7 · 明朗','日系副歌用 IV–V–iii–vi 延迟回家。'),
  aeolian:mode('自然小调 Aeolian',true,MINOR_INTERVALS,'i7 · 忧郁','摇滚主歌循环 i–♭VI–♭VII，保留自然七级。'),
  harmonic:mode('和声小调 Harmonic Minor',true,[0,2,3,5,7,8,11],'V7 → i · 导音','动漫片尾让七级上行半音回主音。'),
  melodic:mode('旋律小调上行 Melodic Minor',true,[0,2,3,5,7,9,11],'i(maj7) · 都市感','City Pop 过门升高六、七级，平滑地唱回主音。'),
  dorian:mode('Dorian 多利亚',true,[0,2,3,5,7,9,10],'i7 → IV · 大六度','放克摇滚用大四级点亮小调主歌。'),
  mixolydian:mode('Mixolydian 混合利底亚',false,[0,2,4,5,7,9,10],'I7 · 小七度','乐队副歌用 ♭VII–IV–I 做开阔收尾。'),
  lydian:mode('Lydian 利底亚',false,[0,2,4,6,7,9,11],'Imaj7(#11) · 增四度','动画配乐让升四级悬在主和弦上方。'),
};
export type Mode = keyof typeof modes;
export function exploreMode(root:string, id:Mode) {
  const spec = modes[id];
  const reference = spec.minor ? MINOR_INTERVALS : MAJOR_INTERVALS;
  const tonic = 60 + normalizePc(naturalMidi(root));
  const notes = spec.steps.map((step,i) => {
    const midi = tonic + step;
    const delta = step-reference[i];
    return {midi, name:degreeName(root,i+1,midi), before:degreeName(root,i+1,tonic+reference[i]),
      change:delta ? (delta>0?'#':'b')+(i+1) : ''};
  });
  return {...spec, notes, changes:notes.filter(n=>n.change)};
}
