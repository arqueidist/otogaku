import { BassFretboard } from '../../components/instruments/BassFretboard';
import { useAppStore } from '../../store/AppContext';
import { analyzeKey, BASS_STRINGS, findBassPositions, formatNoteLabel, midiToNoteName, normalizePc, pitchClassName } from '../../theory';

export type Play = (...notes: (number | number[])[]) => void;
type Session = {data: ReturnType<typeof analyzeKey>; play: Play};

// A single tonic-to-octave window keeps the last key reachable on narrow phones.
export function Instruments({ data, play, piano, bass, onPick, target, range, names, changes }: Session & {
  range?: [number,number]; names?: Record<number,string>; changes?: number[];
  piano: number[]; bass: number[]; onPick?: (midi: number) => void; target?: string;
}) {
  const { settings } = useAppStore().progress;
  const mode = settings.noteLabelMode;
  const root = range?.[0] ?? data.notes[0].midi;
  const name = (m: number) => names?.[normalizePc(m)] ?? data.notes.find(n => normalizePc(n.midi) === normalizePc(m))?.name
    ?? pitchClassName(m, data.signature.kind === '降号');
  function label(m: number) {
    const fixed = formatNoteLabel(m, mode, data.id);
    if (mode !== 'both' && mode !== 'cde') return fixed;
    const spelled = target && normalizePc(m) === normalizePc(piano[1]) ? target : name(m);
    return mode === 'both' && fixed.includes('/') ? spelled + '/' + fixed.split('/')[1] : spelled;
  }
  // Keep every note reachable, including an open add9 spanning 14 semitones.
  const high = Math.max(...bass);
  const fretWindow = high <= 48 ? '0-5' : high <= 52 && Math.min(...bass)>=33 ? '5-9' : 'all';
  const positions = bass.map(m => {
    const pos = findBassPositions(m).find(p => fretWindow === 'all' ||
      (fretWindow === '0-5' ? p.fret <= 5 : p.fret >= 5 && p.fret <= 9));
    return pos && BASS_STRINGS[pos.stringIndex].name + ' 弦 ' + pos.fret + ' 品';
  });
  const black = (m: number) => pitchClassName(m).includes('#');
  const start = root - Number(black(root));
  const whites = Array.from({length: range ? range[1]+Number(black(range[1]))-start+1 : 13 + 2*Number(black(root))}, (_,i) => start+i).filter(m => !black(m));
  const keyButton = (m: number) => <button type="button" aria-label={midiToNoteName(m, data.signature.kind === '降号')}
    className={black(m) ? 'lab-black' : 'lab-white'}
    data-tone={changes?.includes(m) ? 'change' : m === piano[0] ? 'root' : piano.includes(m) ? 'picked' : undefined}
    onClick={() => { play(m); onPick?.(m); }}>
    {label(m).split('/').map((part,i) => <span key={i}>{part}</span>)}
  </button>;
  return <>
    <div className="lab-piano" aria-label="钢琴键盘">{whites.map((m,i) =>
      <div key={m}>{keyButton(m)}{i < whites.length-1 && black(m+1) && keyButton(m+1)}</div>)}</div>
    {!onPick && <p>贝斯示例 · {positions.join(' → ')}（0 品为空弦）</p>}
    {!onPick && <BassFretboard key={fretWindow} initialWindow={fretWindow} keyId={data.id} labelMode={mode} playSound={!settings.silentMode}
      noteLabels={Object.fromEntries(Array.from({length:12},(_,pc) => [pc,label(pc)]))}
      activeMidis={bass.slice(0,1)} targetMidis={bass.slice(1)} />}
  </>;
}

