import { useState } from 'react';
import { BASS_STRINGS, degreeName, LabKey, MAJOR_INTERVALS, MINOR_INTERVALS, naturalMidi, normalizePc, pitchClassName } from '../../theory';
import { useAppStore } from '../../store/AppContext';
import type { Play } from './LabInstruments';

const scales = ['自然大调','自然小调','大调五声','小调五声'];
const labels = ['音名','首调级数','C-Do 双标'];
const frets = Array.from({length:13},(_,i)=>i);
const standardStrings = [...BASS_STRINGS].reverse();
const flippedStrings = [...BASS_STRINGS];
const white = (m:number)=>!pitchClassName(m).includes('#');
const fixed = ['Do','Re','Mi','Fa','Sol','La','Si'];
type Props = {tonic:LabKey; play:Play; practice?:boolean; degree?:number};

export function FretboardMap(props:Props) {
  const [mode,setMode] = useState(0);
  const [label,setLabel] = useState(0);
  const [highlight,setHighlight] = useState(false);
  return <>
    <div className="lab-row">{scales.map((s,i)=><button key={s} aria-pressed={mode===i} onClick={()=>setMode(i)}>{s}</button>)}</div>
    <div className="lab-row">{labels.map((s,i)=><button key={s} aria-pressed={label===i} onClick={()=>setLabel(i)}>{s}</button>)}</div>
    <button aria-pressed={highlight} onClick={()=>setHighlight(!highlight)}>高亮和弦内音 · 1 3 5 7</button>
    <MapRound key={props.tonic+mode} {...props} mode={mode} label={label} highlight={highlight}/>
  </>;
}

function MapRound({tonic,play,practice,degree=3,mode,label,highlight}:Props & {mode:number;label:number;highlight:boolean}) {
  const { progress } = useAppStore();
  const strings = progress?.settings?.bassFlipView ? flippedStrings : standardStrings;
  const minor = mode%2===1;
  const root = 60+naturalMidi(tonic);
  const notes = (minor?MINOR_INTERVALS:MAJOR_INTERVALS).map((offset,i)=>({
    midi:root+offset, name:degreeName(tonic,i+1,root+offset), degree:i+1,
  }));
  const scale = notes.filter(n=>mode<2 || (minor?[1,3,4,5,7]:[1,2,3,5,6]).includes(n.degree));
  const chord = notes.filter(n=>n.degree%2);
  const [target,setTarget] = useState(practice?degree:0);
  const [found,setFound] = useState<string[]>([]);
  const [hint,setHint] = useState('');
  const goal = notes[target-1];
  const matches = (m:number)=>goal && normalizePc(m-goal.midi)===0;
  const total = strings.reduce((sum,s)=>sum+frets.filter(f=>matches(s.openMidi+f)).length,0);
  const done = !!goal && found.length===total;
  const hidden = goal && !done;
  function start(d:number) {
    setTarget(d);
    setFound([]);
    setHint('');
  }
  function tone(m:number) {
    const note = notes.find(n=>normalizePc(m-n.midi)===0);
    if (!note) return;
    if (note.degree===1) return 'root';
    if (highlight && chord.includes(note)) return 'change';
    if (scale.includes(note)) return 'picked';
  }
  function text(m:number) {
    const n = notes.find(n=>normalizePc(m-n.midi)===0);
    if (!n || !tone(m)) return '';
    if (label===1) return String(n.degree);
    if (label===0) return n.name;
    return <>{n.name}<br/>{n.name.slice(1)+fixed['CDEFGAB'.indexOf(n.name[0])]}</>;
  }
  const startMidi = root-Number(!white(root));
  const whites = Array.from({length:13+2*(root-startMidi)},(_,i)=>startMidi+i).filter(white);
  const piano = (m:number)=><button className={white(m)?'lab-white':'lab-black'} data-tone={tone(m)}
    aria-label={'琴键 '+(notes.find(n=>normalizePc(m-n.midi)===0)?.name ?? pitchClassName(m))} onClick={()=>play(m)}>{text(m)}</button>;
  return <>
    <p><strong>{tonic} {scales[mode]}</strong> · {scale.map(n=>n.name).join('  ')}<br/>
      玫红为主音，绿色为其余音阶音。{highlight && '金色为三、五、七级，五声模式也补齐同主音七和弦。'}</p>
    <div className="lab-row">
      <button onClick={()=>play(...scale.map(n=>n.midi),root+12)}>试听音阶</button>
      <button onClick={()=>play(...chord.map(n=>n.midi),root+12)}>试听琶音</button>
    </div>
    <div className="overflow-x-auto"><div className="lab-piano min-w-80" aria-label="钢琴键盘">
      {whites.map((m,i)=><div key={m}>{piano(m)}{i<whites.length-1 && !white(m+1) && piano(m+1)}</div>)}
    </div></div>
    <div className="lab-row">
      <button onClick={()=>start(goal?scale[(scale.indexOf(goal)+1)%scale.length].degree:degree)}>
        {goal?'换一个目标':'指板找音巩固挑战'}</button>
      {goal && <button onClick={()=>start(0)}>返回全景</button>}
    </div>
    {goal && <div role="status" className="lab-card">
      <strong>找出 {tonic} {scales[mode]}的所有 {target} 音（{goal.name}） · {found.length}/{total}</strong>
      <p>{done?'全部找到！向细弦跨两根并加 2 品是高八度，同弦加 12 品也一样。向细弦跨一根加 2 品是上方纯五度，同弦加 7 品也行。':hint || '每个位置只计一次，别漏掉空弦和第 12 品。'}</p>
    </div>}
    <small>左右滑动查看 0–12 品 · 0 为空弦</small>
    <div className="map-scroll">
      <div>{['弦',...frets].map(f=><strong key={f}>{f}{f===12?' ••':[3,5,7,9].includes(Number(f))?' •':''}</strong>)}</div>
      {strings.map(s=><div key={s.name}><strong>{s.name}</strong>{frets.map(f=>{
        const midi=s.openMidi+f;
        const id=s.name+' 弦 '+f+' 品';
        const hit=found.includes(id);
        return <button key={f} aria-label={id} data-tone={hit?'hit':hidden?undefined:tone(midi)}
          onClick={()=>{
            play(midi);
            if (!hidden || hit) return;
            if (matches(midi)) {
              setFound([...found,id]);
              setHint(id+' · 找到了！');
            } else setHint(id+' · 再试试，沿同弦每品相差半音。');
          }}>{hit?'✓':hidden?'':text(midi)}</button>;
      })}</div>)}
    </div>
  </>;
}
