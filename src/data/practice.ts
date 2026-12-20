import type { PracticePrompt } from './courseTypes';
import type { KeyId } from '../theory';

export function build(initialKey: KeyId): PracticePrompt {
  return { type:'key-builder-lab', initialKey, practice:true, label:'去拼一个 ' + initialKey + ' 大调音阶',
    hint:'从主音开始，自己走完全全半全全全半。拼完后听一遍七和弦。' };
}

export function circle(initialKey: KeyId): PracticePrompt {
  return { type:'circle-of-fifths-lab', initialKey, label:'去五度圈看 ' + initialKey + ' 大调近关系调',
    hint:'先猜左右两邻，再找内圈三个小调。听一次 I–IV–V–I，试着唱出最后的主音。' };
}

export const thirds: PracticePrompt = {
  type:'interval-trainer-lab', quizIntervals:[3,4,7], label:'来一轮三度／五度音程自测',
  hint:'只考小三度、大三度和纯五度。先猜，再数 3、4 或 7 个半音。'
};

export function mapChallenge(initialKey:KeyId, degree:number):PracticePrompt {
  return {type:'fretboard-map-lab',initialKey,degree,practice:true,
    label:'指板找音 · '+initialKey+' 大调第 '+degree+' 级',hint:'从空弦到 12 品，找全四根弦上的目标音。'};
}

export const freeLabs: PracticePrompt[] = [
  {type:'fretboard-map-lab',label:'全指板与琴键 12 调透视',hint:'对照琴键和四根弦，再关掉提示找音。'},
  {type:'key-builder-lab',label:'12 调构成与拼调实验室',hint:'从 C 大调拆解开始，试着换一个调。'},
  {type:'circle-of-fifths-lab',label:'五度圈探索仪',hint:'点外圈大调或内圈关系小调，找出它的邻居。'},
  {type:'interval-trainer-lab',label:'音程透视实验室',hint:'选根音和音程，在钢琴与贝斯上找同一段距离。'},
  {type:'chord-voicing-lab',label:'和弦构筑与转位实验室',hint:'换低音听转位，再试着拼出指定和弦。'},
  {type:'minor-modes-lab',label:'小调家族与调式对比实验室',hint:'对照基准音阶，听变化音怎样改变色彩。'},
  {...build('B'),label:'挑战 B 大调拼调'},
];
