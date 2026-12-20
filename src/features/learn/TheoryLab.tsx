import type { LabPreset } from '../../data/courseTypes';
import { useState } from 'react';
import { audioEngine } from '../../audio/engine';
import { Instruments, Play } from './LabInstruments';
import { ChordLab, ModeLab } from './HarmonyLabs';
import { StaffDisplay } from '../../components/instruments/StaffDisplay';
import { useAppStore } from '../../store/AppContext';
import {
  analyzeKey, bassRoot, calculateInterval, circleOfFifths, intervals,
  KeyId, LabKey, MAJOR_KEYS, pitchClassName,
} from '../../theory';
import { FretboardMap } from './FretboardMap';
import './labs.css';

type Analysis = ReturnType<typeof analyzeKey>;

type Session = { data: Analysis; play: Play };
const reference = analyzeKey('C');
const roles = { T: '主', S: '下属', D: '属' };

function Signature({ data }: { data: Analysis }) {
  const { count, kind, accidentals, mnemonic } = data.signature;
  return <div className="lab-card">
    <strong>{data.key} 大调 · {count || ''}{kind} {accidentals.join(' · ')}</strong>
    <p>{mnemonic}</p>
  </div>;
}

function Family({ data, play }: Session) {
  const [selected,setSelected] = useState(0);
  const [seven,setSeven] = useState(false);
  const family = seven ? 'sevenths' : 'triads';
  return <>
    <h4>同级对照 · C → {data.key}</h4>
    <p>从每一级出发，隔一个音取一个。取三次是三和弦，再叠一个三度就是七和弦。常见功能中，主像落脚点，下属推动出发，属催你回家。</p>
    <div className="lab-row">{['三和弦','七和弦'].map((s,i) =>
      <button key={s} aria-pressed={seven === !!i} onClick={() => setSeven(!!i)}>{s}</button>)}
      <button onClick={() => play(...data[family].map(c => c.pianoMidis))}>试听全部</button></div>
    <div className="lab-card" aria-live="polite">
      {reference[family][selected].notes.join(' + ')} → {data[family][selected].notes.join(' + ')}
      <p>{[
        'I 是调性的中心。先唱根音，再听三度怎样定下大调色彩。',
        'ii 与 IV 共享两个三和弦音，常放在 V 前面做准备。',
        'iii 与 I 共享第 3、5 级。试试把 I 换成 iii，听稳定感如何变柔。',
        'IV 从主和弦向外展开。试弹 IV → V，再回 I。',
        'V 的三音是第 7 级，向上半音回主音。加七音后，它又能向下解决到第 3 级。',
        'vi 是关系小调的主和弦。V 后改接 vi，会有落点被推迟的感觉。',
        'vii° 叠了两个小三度，根音与五音形成三全音。加小七度成为半减七和弦。'
      ][selected]}</p>
    </div>
    {data[family].map((c,i) => {
      const ref = reference[family][i];
      return <div className="lab-chord" key={c.degree}>
        <span>{c.degree}<small>{roles[c.function]} {c.function}</small></span>
        <button onClick={() => { setSelected(i); play(ref.pianoMidis); }}>C 调<br/>{ref.name}</button>
        <button aria-pressed={selected===i} onClick={() => { setSelected(i); play(c.pianoMidis); }}>{c.name}<small>{c.notes.join(' · ')}</small></button>
      </div>;
    })}
  </>;
}

function Builder({ data, play, practice: initial = false }: Session & Pick<LabPreset,'practice'>) {
  const [practice,setPractice] = useState(initial);
  const [count,setCount] = useState(0);
  const [error,setError] = useState('');
  const [index,setIndex] = useState(0);
  const { notes, steps } = data;
  const current = steps[index];
  const complete = count === 7;
  function reset(active: boolean) {
    setPractice(active); setCount(0); setError(''); setIndex(0);
  }
  function pick(midi: number) {
    if (complete) return;
    const expected = notes[count];
    const delta = expected.midi - midi;
    if (!delta) { setCount(count+1); setError(''); return; }
    const prev = notes[count-1];
    const distance = prev ? '，从 ' + prev.name + ' 走了 ' + (midi-prev.midi) + ' 个半音，需要向上走' + steps[count-1].zh : '';
    setError('你点了 ' + pitchClassName(midi, data.signature.kind === '降号') + distance +
      '。向' + (delta > 0 ? '右' : '左') + '移 ' + Math.abs(delta) + ' 个半音到 ' + expected.name + '。');
  }
  return <>
    <div className="lab-row">
      <button aria-pressed={!practice} onClick={() => reset(false)}>拆解模式</button>
      <button aria-pressed={practice} onClick={() => reset(true)}>动手拼调</button>
    </div>
    <p>全 W = 2 个半音，半 H = 1 个半音。黑白键都算，相邻两键就差半音。</p>
    {practice ? <>
      <div className="lab-card" role="status">
        <strong>{count}/7 · {complete ? '🎉 拼调成功！再上半音就回到高八度。' :
          count ? '从 ' + notes[count-1].name + ' 向右走' + steps[count-1].zh : '先点主音 ' + data.key}</strong>
        <p>{notes.slice(0,count).map(n => n.name).join(' → ')}</p>{error}
      </div>
      <Instruments data={data} play={play} piano={notes.slice(0,count).map(n=>n.midi)} bass={[]} onPick={pick}/>
      <button onClick={() => reset(true)}>重新拼调</button>
    </> : <>
      <Signature data={data}/>
      <p>七个字母各用一次。点一步听起点和落点，粉色为起点，绿色为落点。最后一步回到高八度。</p>
      <div className="lab-steps">{steps.map((s,i) =>
        <button key={i} aria-pressed={i===index} onClick={() => { setIndex(i); play(s.from.midi,s.to.midi); }}>
          {s.zh[0]} {s.span}<small>{s.from.name}→{s.to.name}</small>
        </button>)}</div>
      <div className="lab-card" aria-live="polite">
        <strong>{current.from.name}（{current.from.black ? '黑键' : '白键'}） → {current.to.name} · {current.semitones} 个半音 · {current.to.black ? '黑键' : '白键'}</strong>
        <p>{current.to.explanation}</p>
      </div>
      <Instruments data={data} play={play} piano={[current.from.midi,current.to.midi]}
        bass={[current.from,current.to].map(n => bassRoot(notes[0].midi)+n.midi-notes[0].midi)}/>
      <StaffDisplay keyId={data.key} clef="treble" compact midis={[current.to.midi]}/>
    </>}
    {(!practice || complete) && <>
      <button onClick={() => play(...notes.map(n=>n.midi),notes[0].midi+12)}>试听 {notes.map(n=>n.name).join(' · ')} ↗</button>
      <Family data={data} play={play}/>
      <h4>关系小调 · {data.relativeMinor}</h4>
      <p>从大调第六级起步，共用调号。和声小调把自然小调第七级升半音（#7），让它离主音只差半音。听最后两音的吸引力，## 表示重升。</p>
      {([data.naturalMinor,data.harmonicMinor]).map((scale,i) =>
        <button key={i} onClick={() => play(...scale.map(n=>n.midi),scale[0].midi+12)}>
          {i ? '和声 · #7' : '自然'}　{scale.map(n=>n.name).join(' ')}</button>)}
    </>}
  </>;
}

export function TheoryLab({ type, initialKey = 'C', practice, quizIntervals, ...preset }: LabPreset) {
  const [key,setKey] = useState<LabKey>(initialKey);
  const silent = useAppStore().progress.settings.silentMode;
  const play: Play = (...items) => {
    if (!silent) audioEngine.playSequence(items.map((midi,i) => ({
      midi, delayMs:i*520, duration:0.48,
      ...(type==='chord-voicing-lab' && typeof midi==='number' && midi<40 ? {instrument:'bass' as const} : {}),
    })));
  };
  if (type === 'fretboard-map-lab') return <div className="theory-lab">
    <h4>全指板与琴键 12 调透视</h4>
    {silent && <p>静音模式 · 看键位和音名练习</p>}
    <div className="lab-keys">{MAJOR_KEYS.map(k=><button key={k.id} aria-pressed={key===k.id}
      onClick={()=>setKey(k.id)}>{k.id}</button>)}</div>
    <FretboardMap tonic={key} play={play} practice={practice} degree={preset.degree}/>
  </div>;
  if (type === 'chord-voicing-lab' || type === 'minor-modes-lab') {
    const props = { ...preset, initialKey, practice, play };
    return <div className="theory-lab">
      {silent && <p>静音模式 · 看键位和音名练习</p>}
      {type === 'chord-voicing-lab' ? <ChordLab {...props}/> : <ModeLab {...props}/>}
    </div>;
  }
  const circle = type === 'circle-of-fifths-lab';
  const interval = type === 'interval-trainer-lab';
  const data = analyzeKey(key);
  return <div className="theory-lab">
    <h4>{circle ? '五度圈探索仪' : interval ? '音程透视 · 选根音' : '12 调构成实验室'}</h4>
    {silent && <p>静音模式 · 看键位和音名练习</p>}
    {circle ? <Circle data={data} play={play} select={setKey}/> : <>
      <div className="lab-keys">{MAJOR_KEYS.map(k =>
        <button key={k.id} aria-pressed={key===k.id} onClick={() => setKey(k.id)}>{k.id}</button>)}</div>
      {!interval && <button aria-pressed={key==='F#'} onClick={() => setKey('F#')}>F# 大调 · 与 Gb 同键</button>}
      {interval ? <Trainer quizIntervals={quizIntervals} data={data} play={play}/> : <Builder practice={practice} key={key} data={data} play={play}/>}
    </>}
  </div>;
}

function Circle({ data, play, select }: Session & { select: (id: KeyId) => void }) {
  const [expanded,setExpanded] = useState(false);
  const node = circleOfFifths.find(n=>n.key===data.id)!;
  const { halfUp, wholeUp, parallelMinor } = node.modulations;
  return <>
    <p>外圈大调，内圈是共用调号的关系小调。点任意一对，顺时针走纯五度到属，逆时针到下属。</p>
    <svg viewBox="-160 -160 320 320" aria-label="五度圈">
      {circleOfFifths.map(({key,relativeMinor},i) => {
        const color = key === node.key ? '#be185d' : key === node.clockwise ? '#1d4ed8'
          : key === node.counterclockwise ? '#047857' : '';
        const activate = () => select(key);
        const angle = i*30;
        return <g key={key} transform={'rotate('+angle+')'} role="button" tabIndex={0}
          aria-label={key+' / '+relativeMinor} aria-pressed={key===node.key} onClick={activate}
          onKeyDown={e => { if (e.key==='Enter'||e.key===' ') {e.preventDefault(); activate();} }}>
          <path d="M -40 -151 A 156 156 0 0 1 40 -151 L 18 -68 A 70 70 0 0 0 -18 -68 Z"
            fill={color || '#e1e8f4'} stroke="white" strokeWidth="2"/>
          {[key,relativeMinor].map((s,j) => {
            const y = j ? -93 : -132;
            return <text key={s} transform={'rotate('+(-angle)+' 0 '+y+')'} y={y} dy=".35em"
              textAnchor="middle" fontWeight="700" fontSize={j ? 14 : 19} fill={color ? 'white' : '#233553'}>{s}</text>;
          })}
        </g>;
      })}
      <text textAnchor="middle" fontWeight="800" fontSize="23">{node.key} / {node.relativeMinor}</text>
      <text y="23" textAnchor="middle" fontSize="13">主 · T</text>
    </svg>
    <p>下属 {node.counterclockwise} ← 主 {node.key} → 属 {node.clockwise}<br/>
      近关系调 · {node.nearby.join('、')}。跨过 B 与 Gb 时用了等音换写，Gb 与 F# 同键。</p>
    <Signature data={data}/>
    <p>终止式 · {[0,3,4,0].map(i=>data.triads[i].name).join(' → ')}</p>
    <button onClick={() => play(...[0,3,4,0].map(i=>data.triads[i].pianoMidis))}>试听 I–IV–V–I · 出发再回家</button>
    <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? '收起' : '拆解'} {node.key} 大调</button>
    {expanded ? <Builder key={node.key} data={data} play={play}/> : <Family data={data} play={play}/>}
    <h4>日系尾副歌 · 试着换调</h4>
    <p>整段上移半音有突然提亮的感觉，上移全音跨度更大。同主音小调 {parallelMinor} 则保留主音，降低大调的 3、6、7 级，适合做间奏对比。</p>
    <div className="lab-row">
      <button onClick={() => select(halfUp)}>升半音 → {halfUp}</button>
      <button onClick={() => select(wholeUp)}>升全音 → {wholeUp}</button>
      <button onClick={() => { const [r,t,f] = data.triads[0].pianoMidis; play([r,t,f],[r,t-1,f]); }}>听 {node.key} → {parallelMinor}</button>
    </div>
  </>;
}

function Trainer({ data, play, quizIntervals }: Session & Pick<LabPreset,'quizIntervals'>) {
  const pool = quizIntervals?.length ? quizIntervals : intervals.map(item => item.semitones);
  const [distance,setDistance] = useState(() => quizIntervals ? pool[Math.floor(Math.random()*pool.length)] : 7);
  const [quiz,setQuiz] = useState(!!quizIntervals?.length);
  const [guess,setGuess] = useState<number>();
  const next = () => {
    const offset = Math.floor(Math.random() * Math.max(1,pool.length-1));
    setDistance(pool[(pool.indexOf(distance)+1+offset)%pool.length]);
    setGuess(undefined);
  };
  const { info, pianoMidis, bassMidis, target } = calculateInterval(data.id,distance);
  const reveal = !quiz || guess === distance;
  return <>
    <button aria-pressed={quiz} onClick={() => { if (!quiz) next(); setQuiz(!quiz); }}>快速自测{quiz ? ' · 退出' : ''}</button>
    <p>{quiz ? '数出两键间的半音，选出音程。只有一个粉色键表示两音重合。' : '点选音程，比较两音分开与同时响起的感觉。'}</p>
    <div className="lab-keys">{intervals.map((item,i) =>
      <button key={item.code} aria-pressed={quiz ? guess===i : distance===i}
        onClick={() => quiz ? setGuess(i) : setDistance(i)}>{item.code}</button>)}</div>
    <Instruments data={data} play={play} piano={pianoMidis} bass={bassMidis} target={target}/>
    <button onClick={() => play(...pianoMidis,pianoMidis)}>先单音后合奏</button>
    {quiz && <div role="status">{reveal ? '答对了！' : guess === undefined ? '请选择音程' :
      '再试一次，你选的音程' + (guess > distance ? '偏大' : '偏小') + '。'}
      <button onClick={next}>下一题</button></div>}
    {reveal && <div className="lab-card">
      <strong>{data.key} → {target} · {info.name} {info.code} · {distance} 半音</strong>
      <p>{info.consonance} · {info.feel}</p><p>{info.example}</p>
      <p>钢琴 · {info.piano}</p><p>贝斯 · 标准 E A D G 调弦，相邻弦相差 5 半音。{info.bass}换弦前先检查弦数和品位是否够用。</p>
    </div>}
  </>;
}
