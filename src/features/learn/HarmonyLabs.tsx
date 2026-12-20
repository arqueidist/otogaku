import { useState } from 'react';
import { StaffDisplay } from '../../components/instruments/StaffDisplay';
import { LabPreset } from '../../data/courseTypes';
import {
  analyzeKey, bassRoot, degreeName, exploreMode, KeyId, MAJOR_KEYS, Mode, modes,
  naturalMidi, normalizePc, qualities, Quality, voiceChord, voicings,
} from '../../theory';
import { Instruments, Play } from './LabInstruments';

type Props = Omit<LabPreset,'type'> & {play:Play};
const roots = [...new Set([...MAJOR_KEYS.map(k=>String(k.id)), 'F#','G#','C#','D#','A#'])];
const inversions = ['原位','第一转位','第二转位','第三转位'];
const families: Quality[][] = [
  ['maj','min','min','maj','maj','min','dim'],
  ['maj7','m7','m7','maj7','7','m7','m7b5'],
];
const contextFor = (root:string) => analyzeKey(MAJOR_KEYS.find(k=>k.rootPc===normalizePc(naturalMidi(root)))!.id);
const labels = (tones:{midi:number;name:string}[]) =>
  Object.fromEntries(tones.map(t=>[normalizePc(t.midi),t.name]));

function Root({value,change}:{value:string;change:(root:string)=>void}) {
  return <div className="lab-keys">{roots.map(r=>
    <button key={r} aria-pressed={r===value} onClick={()=>change(r)}>{r}</button>)}</div>;
}

export function ChordLab({initialKey='C', practice=false, degree=1, seventh=false, inversion=0, play}:Props) {
  const [quiz,setQuiz] = useState(practice);
  const [root,setRoot] = useState<string>(initialKey);
  const [quality,setQuality] = useState<Quality>('maj');
  const [key,setKey] = useState(initialKey);
  const [index,setIndex] = useState(degree-1);
  const [seven,setSeven] = useState(seventh);
  const [inv,setInv] = useState(inversion);
  const [picked,setPicked] = useState<number[]>([]);
  const data = analyzeKey(key);
  const r = quiz ? data.notes[index].name : root;
  const q = quiz ? families[Number(seven)][index] : quality;
  const position = Math.min(inv,voicings[q].roles.length-1);
  const chord = voiceChord(r,q,position);
  const {tones,pianoMidis,bassMidi} = chord;
  const missing = tones.filter(t=>!picked.includes(t.midi));
  const extra = picked.filter(m=>!pianoMidis.includes(m));
  const solved = !missing.length && !extra.length;
  const reveal = !quiz || solved;
  function reset() { setPicked([]); setInv(0); }
  function next(randomKey:boolean) {
    reset();
    if (randomKey) setKey(MAJOR_KEYS[Math.floor(Math.random()*MAJOR_KEYS.length)].id);
    setIndex((index+1+Math.floor(Math.random()*6))%7);
    const seventh = Math.random()<0.5;
    setSeven(seventh);
    setInv(Math.floor(Math.random()*(seventh?4:3)));
  }
  function describe(m:number) {
    const distance = normalizePc(m-naturalMidi(r));
    const same = tones.find(t=>normalizePc(t.midi)===normalizePc(m));
    return same ? same.role+'（八度不对）' : ['R','b2','2','b3','3','4','b5','5','#5','6','b7','7'][distance];
  }
  return <>
    <h4>和弦构筑与转位</h4>
    <div className="lab-row">{['拆解','拼和弦'].map((label,i)=>
      <button key={label} aria-pressed={quiz===!!i} onClick={()=>{reset();setQuiz(!!i);}}>{label}</button>)}</div>
    {quiz ? <>
      <div className="lab-row">
        <select aria-label="指定大调" value={key} onChange={e=>{reset();setKey(e.target.value as KeyId);}}>
          {MAJOR_KEYS.map(k=><option key={k.id} value={k.id}>{k.id} 大调</option>)}
        </select>
        <button onClick={()=>next(false)}>本调下一题</button>
        <button onClick={()=>next(true)}>随机调出题</button>
      </div>
      <div className="lab-row">{['三和弦','七和弦'].map((s,i)=>
        <button key={s} aria-pressed={seven===!!i} onClick={()=>{reset();setSeven(!!i);}}>{s}</button>)}</div>
      <div className="lab-row">{(seven?data.sevenths:data.triads).map((c,i)=>
        <button key={c.degree} aria-pressed={i===index} onClick={()=>{reset();setIndex(i);}}>{c.degree} {c.name}</button>)}</div>
    </> : <>
      <Root value={root} change={setRoot}/>
      <div className="lab-row">{qualities.map(k=>
        <button key={k} aria-pressed={quality===k} onClick={()=>{reset();setQuality(k);}}>{k} {voicings[k].zh}</button>)}</div>
    </>}
    <div className="lab-row">{inversions.slice(0,tones.length).map((s,i)=>
      <button key={s} aria-pressed={position===i} onClick={()=>{setPicked([]);setInv(i);}}>{s}</button>)}</div>
    <div className="lab-card">
      <strong>{quiz ? key+' 大调 · ' : ''}{chord.symbol} · {chord.zh} · {inversions[position]}</strong>
      {reveal ? <>
        <p>从低到高 · {tones.map(t=>t.name+' ('+t.role+')').join(' → ')}</p>
        <p>原位半音 · {chord.formula.join(' / ')}　{chord.color}</p>
      </> : <p>选出 {tones.length} 个键，最低音为 {tones[0].name}。再点一次可取消。</p>}
    </div>
    <Instruments data={quiz?data:contextFor(r)} play={play} names={labels(tones)}
      range={[pianoMidis[0]-2,pianoMidis.at(-1)!+2]}
      piano={reveal?pianoMidis:picked} bass={pianoMidis.map(m=>bassMidi+m-pianoMidis[0])}
      onPick={quiz&&!solved ? m=>setPicked(picked.includes(m)?picked.filter(n=>n!==m):[...picked,m]) : undefined}/>
    {quiz && <div role="status">{solved ? '答对了！' : picked.length>0 && [
      extra.length ? '多了 '+extra.map(describe).join('、') : '',
      missing.length ? '少了 '+missing.map(t=>t.role).join('、') : '',
    ].filter(Boolean).join(' · ')} <button onClick={()=>setPicked([])}>清空重拼</button></div>}
    {reveal && <>
      <StaffDisplay clef="treble" midis={pianoMidis} highlightMidis={[pianoMidis[0]]}
        spellings={Object.fromEntries(tones.map(t=>[t.midi,t.name]))}/>
      <div className="lab-row">
        <button onClick={()=>play(pianoMidis)}>柱式试听</button>
        <button onClick={()=>play(...pianoMidis)}>分解琶音</button>
        <button onClick={()=>play(bassMidi)}>听低音 {tones[0].name}</button>
      </div>
    </>}
  </>;
}

export function ModeLab({tonic,initialKey='A',mode='aeolian',play}:Props) {
  const [root,setRoot] = useState(tonic??String(initialKey));
  const [id,setId] = useState<Mode>(mode);
  const [relative,setRelative] = useState(false);
  const scale = exploreMode(root,id);
  const other = scale.minor ? degreeName(root,3,naturalMidi(root)+3) : degreeName(root,6,naturalMidi(root)+9);
  const compareRoot = relative ? other : root;
  const compare = exploreMode(compareRoot,scale.minor?'ionian':'aeolian');
  const midis = scale.notes.map(n=>n.midi);
  const listen = (notes:typeof scale.notes) => play(...notes.map(n=>n.midi),notes[0].midi+12);
  return <>
    <h4>小调家族与调式对比</h4>
    <Root value={root} change={setRoot}/>
    <div className="lab-row">{(Object.keys(modes) as Mode[]).map(k=>
      <button key={k} aria-pressed={id===k} onClick={()=>setId(k)}>{modes[k].label}</button>)}</div>
    <div className="lab-card">
      <strong>{root} {scale.label}</strong>
      <p>{scale.notes.map((n,i)=>n.change?<mark key={i}> {n.name} ({n.change}) </mark>:<span key={i}> {n.name} </span>)}</p>
      <p>相对 {root} 自然{scale.minor?'小':'大'}调 · {scale.changes.map(n=>n.change+' '+n.before+' → '+n.name).join('、')||'无变化'}</p>
      <p>{scale.color} · {scale.usage}</p>
    </div>
    <Instruments data={contextFor(root)} play={play} names={labels(scale.notes)} piano={midis}
      changes={scale.changes.map(n=>n.midi)} bass={midis.map(m=>bassRoot(midis[0])+m-midis[0])}/>
    <button onClick={()=>listen(scale.notes)}>试听当前音阶</button>
    <div className="lab-row">{['同主音对比','关系大小调对比'].map((label,i)=>
      <button key={label} aria-pressed={relative===!!i} onClick={()=>setRelative(!!i)}>{label}</button>)}</div>
    <div className="lab-card">
      <p>{root} 自然{scale.minor?'小':'大'}调 · {scale.notes.map(n=>n.before).join(' ')}</p>
      <p>{compareRoot} {compare.label} · {compare.notes.map(n=>n.name).join(' ')}</p>
      <div className="lab-row">
        <button onClick={()=>listen(exploreMode(root,scale.minor?'aeolian':'ionian').notes)}>试听基准</button>
        <button onClick={()=>listen(compare.notes)}>试听对照</button>
      </div>
    </div>
  </>;
}
