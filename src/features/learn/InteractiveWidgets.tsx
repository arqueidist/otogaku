import { TheoryLab } from './TheoryLab';
import React, { useEffect, useMemo, useState } from 'react';
import { Play, Square, Volume2 } from 'lucide-react';
import { CourseWidgetType } from '../../data/courseTypes';
import {
  buildChord,
  CHORD_QUALITY_LABELS,
  ChordQuality,
  formatNoteLabel,
  getMajorScaleMidis,
  GrooveStyle,
  KeyId,
  MAJOR_KEYS,
  parseDegreeChord,
  pitchClassName,
  SHARP_NAMES,
} from '../../theory';
import { audioEngine } from '../../audio/engine';
import { PianoKeyboard } from '../../components/instruments/PianoKeyboard';
import { BassFretboard } from '../../components/instruments/BassFretboard';
import { StaffDisplay } from '../../components/instruments/StaffDisplay';

export interface CourseWidgetProps {
  type: CourseWidgetType;
}

const NOTE_CARDS = [
  { letter: 'C', solfege: 'Do', num: '1', midi: 60, cue: '2黑键左' },
  { letter: 'D', solfege: 'Re', num: '2', midi: 62, cue: '2黑键中' },
  { letter: 'E', solfege: 'Mi', num: '3', midi: 64, cue: '2黑键右' },
  { letter: 'F', solfege: 'Fa', num: '4', midi: 65, cue: '3黑键左' },
  { letter: 'G', solfege: 'Sol', num: '5', midi: 67, cue: 'F右一格' },
  { letter: 'A', solfege: 'La', num: '6', midi: 69, cue: '押韵La' },
  { letter: 'B', solfege: 'Si', num: '7', midi: 71, cue: '3黑键右' },
] as const;

const RHYTHM_PATTERNS = [
  { id: '4th', label: '四分音符 (1拍1下)', activeSteps: new Set([0, 4, 8, 12]), desc: '稳健走路感 · 偶像四拍钢琴' },
  { id: '8th', label: '八分音符 (1拍2下)', activeSteps: new Set([0, 2, 4, 6, 8, 10, 12, 14]), desc: 'J-Rock 八分根音推进 / 八度跳动' },
  { id: '16th', label: '十六分音符 (1拍4下)', activeSteps: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]), desc: '高速快歌与过门加花' },
  { id: 'sync', label: '日偶反拍切分', activeSteps: new Set([0, 3, 6, 8, 11, 14]), desc: '踩在反拍上，丸之内/舞曲律动感！' },
] as const;

const JPOP_BANK: Array<{
  id: string;
  name: string;
  bars: string[];
  style: GrooveStyle;
  bpm: number;
  vibe: string;
}> = [
  { id: 'royal', name: '王道进行 (4-5-3-6)', bars: ['IV', 'V', 'iii', 'vi'], style: 'royal-drive', bpm: 138, vibe: 'Love Live! / 乃木坂 / =LOVE 黄金副歌' },
  { id: 'komuro', name: '小室进行 (6-4-5-1)', bars: ['vi', 'IV', 'V', 'I'], style: 'jrock-eighth', bpm: 146, vibe: 'J-Rock / 指原系疾走逆转燃曲' },
  { id: 'canon', name: '卡农下行 (1-7-6-5)', bars: ['I', 'V/VII', 'vi', 'iii/V'], style: 'sakamichi-ballad', bpm: 94, vibe: '坂道毕业抒情单曲 · 下楼梯贝斯' },
  { id: 'ivm', name: '坂道泪腺 (1-4-4m-1)', bars: ['I', 'IV', 'IVm', 'I'], style: 'sakamichi-ballad', bpm: 90, vibe: '大四变小四 · 催泪怀旧暴击' },
  { id: 'sec', name: '副属王道 (4-5-III7-6)', bars: ['IV', 'V', 'III7', 'vi'], style: 'royal-drive', bpm: 136, vibe: '心头一紧的高戏剧张力拉扯' },
  { id: 'maru', name: '丸之内进行 (IVmaj7-III7-vi7-I7)', bars: ['IVmaj7', 'III7', 'vi7', 'I7'], style: 'marunouchi-groove', bpm: 112, vibe: '都会微醺爵士感 · 现代 J-Pop' },
  { id: 'mario', name: '热血终止 (IV-bVI-bVII-I)', bars: ['IV', 'bVI', 'bVII', 'I'], style: 'idol-octave', bpm: 150, vibe: '动漫 OP / 演唱会大合唱通关烟花' },
];

const CHORD_QUALITIES_LAB: ChordQuality[] = ['maj', 'min', 'dom7', 'maj7', 'min7', 'sus4'];
const QUALITY_FORMULAS: Record<ChordQuality, string> = {
  maj: '0 · +4 · +7 半音',
  min: '0 · +3 · +7 半音',
  dom7: '0 · +4 · +7 · +10 半音',
  maj7: '0 · +4 · +7 · +11 半音',
  min7: '0 · +3 · +7 · +10 半音',
  sus4: '0 · +5 · +7 半音',
  dim: '0 · +3 · +6 半音',
};

export const CourseWidget: React.FC<CourseWidgetProps> = ({ type }) => {
  const [activeNote, setActiveNote] = useState<number | null>(null);

  // Rhythm widget state
  const [rhythmId, setRhythmId] = useState<(typeof RHYTHM_PATTERNS)[number]['id']>('8th');
  const [rhythmPlaying, setRhythmPlaying] = useState(false);
  const [rhythmStep, setRhythmStep] = useState(-1);

  // Staff widget state
  const [staffTab, setStaffTab] = useState<'treble' | 'bass'>('treble');
  const [staffMidi, setStaffMidi] = useState(60);

  // Key scale widget state
  const [selectedKey, setSelectedKey] = useState<KeyId>('G');

  // Chord lab state
  const [labRootPc, setLabRootPc] = useState(0);
  const [labQuality, setLabQuality] = useState<ChordQuality>('maj');

  // J-Pop progression bank state
  const [bankKey, setBankKey] = useState<KeyId>('C');
  const [playingProgId, setPlayingProgId] = useState<string | null>(null);

  useEffect(() => {
    if (!rhythmPlaying) {
      setRhythmStep(-1);
      return;
    }
    const pattern = RHYTHM_PATTERNS.find((p) => p.id === rhythmId) ?? RHYTHM_PATTERNS[1];
    let step = 0;
    setRhythmStep(0);
    const id = window.setInterval(() => {
      const curr = step % 16;
      setRhythmStep(curr);
      if (pattern.activeSteps.has(curr)) {
        if (curr % 4 === 0) {
          audioEngine.playBass(36, 0.14, 0.75);
        } else {
          audioEngine.playPiano(curr % 2 === 0 ? 72 : 67, 0.1, 0.42);
        }
      }
      step += 1;
    }, 145);
    return () => window.clearInterval(id);
  }, [rhythmPlaying, rhythmId]);

  useEffect(() => {
    return () => {
      audioEngine.stopLoop();
    };
  }, []);

  const scaleMidis = useMemo(() => getMajorScaleMidis(selectedKey, 4), [selectedKey]);
  if (type === 'note-mapping-table') {
    return (
      <div className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3.5">
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#141923]">
          <span>🎹 交互式对照表（点击任意卡片听音高 · 静音也能看懂）</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {NOTE_CARDS.map((n) => (
            <button
              key={n.letter}
              type="button"
              onClick={() => {
                setActiveNote(n.midi);
                audioEngine.playPiano(n.midi, 0.5);
              }}
              className={`flex flex-col items-center rounded-xl border py-2.5 text-center transition active:scale-95 ${
                activeNote === n.midi
                  ? 'border-[#E63973] bg-[#FDF2F6]'
                  : 'border-[#E3E7F0] bg-white hover:border-[#CBD3E1]'
              }`}
            >
              <span className="text-base font-extrabold text-[#141923]">{n.letter}</span>
              <span className="text-xs font-bold text-[#E63973]">{n.solfege}</span>
              <span className="mt-0.5 rounded bg-[#F5F6FA] px-1.5 text-[10px] font-bold text-[#5A6475]">
                {n.num}
              </span>
              <span className="mt-1 hidden text-[9px] text-[#8E96A4] sm:inline">{n.cue}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'piano-half-whole') {
    return (
      <div className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3.5">
        <div className="mb-2 text-xs font-bold text-[#141923]">
          🎹 动手对比：绿色高亮了天生没有黑键的 E-F（Mi-Fa）与 B-C（Si-Do）半音！
        </div>
        <PianoKeyboard
          startOctave={4}
          octaves={1}
          allowOctaveShift={false}
          labelMode="both"
          targetMidis={[64, 65, 71, 72]}
        />
      </div>
    );
  }

  if (type === 'rhythm-visualizer') {
    const activePattern = RHYTHM_PATTERNS.find((p) => p.id === rhythmId) ?? RHYTHM_PATTERNS[1];
    return (
      <div className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-[#141923]">🥁 互动 4/4 拍节拍器（亮灯可视化，静音也能看懂！）</div>
          <button
            type="button"
            onClick={() => setRhythmPlaying((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white ${
              rhythmPlaying ? 'bg-[#141923]' : 'bg-[#E63973]'
            }`}
          >
            {rhythmPlaying ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
            {rhythmPlaying ? '停止走拍' : '启动走拍'}
          </button>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5">
          {RHYTHM_PATTERNS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setRhythmId(p.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                rhythmId === p.id
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-[#E3E7F0] bg-white text-[#5A6475]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-8 gap-1 sm:grid-cols-16">
          {Array.from({ length: 16 }).map((_, idx) => {
            const isBeatStart = idx % 4 === 0;
            const isHit = activePattern.activeSteps.has(idx);
            const isNow = rhythmStep === idx;
            return (
              <div
                key={idx}
                className={`flex h-9 flex-col items-center justify-center rounded-lg border text-[10px] font-bold transition ${
                  isNow
                    ? 'scale-105 border-[#E63973] bg-[#E63973] text-white'
                    : isHit
                      ? isBeatStart
                        ? 'border-[#141923] bg-[#141923] text-white'
                        : 'border-[#BFDBFE] bg-[#EFF4FF] text-[#2563EB]'
                      : 'border-[#E3E7F0] bg-white text-[#CBD5E1]'
                }`}
              >
                <span>{isBeatStart ? idx / 4 + 1 : '·'}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-[#5A6475]">{activePattern.desc}</p>
      </div>
    );
  }

  if (type === 'bass-neck-guide') {
    return (
      <div className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3.5">
        <div className="mb-2 text-xs font-bold text-[#141923]">
          🎸 黄金几何演示：绿点分别是根音 C(A3品)、纯五度 G(D5品 · 右二上一) 与高八度 C(G5品 · 右二上二)
        </div>
        <BassFretboard
          labelMode="both"
          targetMidis={[36, 43, 48]}
        />
      </div>
    );
  }

  if (type === 'staff-cheat-sheet') {
    const landmarkButtons =
      staffTab === 'treble'
        ? [
            { label: '中央 C4 (下加一线)', midi: 60 },
            { label: '第二线 G4 (高音地标)', midi: 67 },
            { label: '高音 C5 (第三间)', midi: 72 },
          ]
        : [
            { label: '低音 C3 (第二间)', midi: 48 },
            { label: '第四线 F3 (低音地标)', midi: 53 },
            { label: '中央 C4 (上加一线)', midi: 60 },
          ];
    return (
      <div className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                setStaffTab('treble');
                setStaffMidi(67);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                staffTab === 'treble' ? 'bg-[#141923] text-white' : 'bg-white text-[#5A6475] ring-1 ring-[#E3E7F0]'
              }`}
            >
              高音谱表地标
            </button>
            <button
              type="button"
              onClick={() => {
                setStaffTab('bass');
                setStaffMidi(53);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                staffTab === 'bass' ? 'bg-[#141923] text-white' : 'bg-white text-[#5A6475] ring-1 ring-[#E3E7F0]'
              }`}
            >
              低音谱表地标
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {landmarkButtons.map((b) => (
              <button
                key={b.midi}
                type="button"
                onClick={() => {
                  setStaffMidi(b.midi);
                  audioEngine.playPiano(b.midi, 0.55);
                }}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                  staffMidi === b.midi ? 'bg-[#E63973] text-white' : 'bg-white text-[#141923] ring-1 ring-[#E3E7F0]'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
        <StaffDisplay clef={staffTab} midis={[staffMidi]} highlightMidis={[staffMidi]} compact={true} />
      </div>
    );
  }

  if (type === 'key-builder-lab' || type === 'circle-of-fifths-lab' || type === 'interval-trainer-lab' || type === 'chord-voicing-lab' || type === 'minor-modes-lab' || type === 'fretboard-map-lab') {
    return <TheoryLab type={type} />;
  }

  if (type === 'key-scale-table') {
    return (
      <div className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#141923]">🎼 12 大调与关系小调速查台</span>
          <select
            aria-label="选择调性速查"
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value as KeyId)}
            className="rounded-xl border border-[#CBD3E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#141923]"
          >
            {MAJOR_KEYS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {scaleMidis.map((midi, i) => (
            <button
              key={midi}
              type="button"
              onClick={() => audioEngine.playPiano(midi, 0.45)}
              className={`flex flex-col items-center rounded-xl border py-2 text-center ${
                i === 0
                  ? 'border-[#E63973] bg-[#FDF2F6]'
                  : i === 5
                    ? 'border-[#2563EB] bg-[#EFF4FF]'
                    : 'border-[#E3E7F0] bg-white'
              }`}
            >
              <span className="text-[10px] font-bold text-[#8E96A4]">{i + 1}级</span>
              <span className="text-sm font-extrabold text-[#141923]">
                {formatNoteLabel(midi, 'cde', selectedKey)}
              </span>
              {i === 0 && <span className="text-[9px] font-bold text-[#E63973]">主音</span>}
              {i === 5 && <span className="text-[9px] font-bold text-[#2563EB]">关系小</span>}
            </button>
          ))}
        </div>

        <PianoKeyboard
          startOctave={4}
          octaves={1}
          allowOctaveShift={false}
          keyId={selectedKey}
          labelMode="both"
          scaleMidis={scaleMidis}
        />
      </div>
    );
  }

  if (type === 'chord-formula-lab') {
    const preferFlats = [1, 3, 5, 8, 10].includes(labRootPc) && labQuality !== 'maj';
    const built = buildChord(labRootPc, labQuality, 4, 0, undefined, preferFlats);
    const noteList = built.pianoMidis.map((m) => pitchClassName(m, preferFlats));

    return (
      <div className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-[#141923]">
              🧮 实时和弦公式计算器：{built.symbol}（{CHORD_QUALITY_LABELS[labQuality].zh}）
            </div>
            <div className="text-[11px] text-[#5A6475]">
              公式：{QUALITY_FORMULAS[labQuality]} · 组成音：<strong>{noteList.join(' - ')}</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => audioEngine.playPiano(built.pianoMidis, 1.0)}
            className="inline-flex items-center gap-1 rounded-xl bg-[#E63973] px-3 py-1.5 text-xs font-bold text-white"
          >
            <Volume2 className="h-3.5 w-3.5" />
            听这个和弦
          </button>
        </div>

        <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
          {SHARP_NAMES.map((name, pc) => (
            <button
              key={name}
              type="button"
              onClick={() => setLabRootPc(pc)}
              className={`rounded-lg py-1.5 text-xs font-bold ${
                labRootPc === pc
                  ? 'bg-[#141923] text-white'
                  : 'border border-[#E3E7F0] bg-white text-[#141923]'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CHORD_QUALITIES_LAB.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setLabQuality(q)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                labQuality === q
                  ? 'bg-[#D98A16] text-white'
                  : 'border border-[#E3E7F0] bg-white text-[#5A6475]'
              }`}
            >
              {CHORD_QUALITY_LABELS[q].zh}
            </button>
          ))}
        </div>

        <StaffDisplay clef="treble" midis={built.pianoMidis} highlightMidis={built.pianoMidis} compact={true} />
        <PianoKeyboard
          startOctave={4}
          octaves={1}
          allowOctaveShift={false}
          labelMode="both"
          chordMidis={built.pianoMidis}
          targetMidis={built.pianoMidis}
        />
      </div>
    );
  }

  if (type === 'jpop-progression-bank') {
    return (
      <div className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#141923]">🎵 日系 7 大招牌套路实时换调表</span>
          <select
            aria-label="选择套路演示调性"
            value={bankKey}
            onChange={(e) => {
              audioEngine.stopLoop();
              setPlayingProgId(null);
              setBankKey(e.target.value as KeyId);
            }}
            className="rounded-xl border border-[#CBD3E1] bg-white px-2.5 py-1 text-xs font-bold text-[#141923]"
          >
            {MAJOR_KEYS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          {JPOP_BANK.map((item) => {
            const chords = item.bars.map((b) => parseDegreeChord(b, bankKey).symbol).join(' → ');
            const isPlaying = playingProgId === item.id;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E3E7F0] bg-white p-2.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#141923]">{item.name}</div>
                  <div className="mt-0.5 text-xs font-bold text-[#D98A16]">{chords}</div>
                  <div className="text-[11px] text-[#5A6475]">{item.vibe}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying) {
                      audioEngine.stopLoop();
                      setPlayingProgId(null);
                      return;
                    }
                    setPlayingProgId(item.id);
                    void audioEngine.startLoop({
                      bars: item.bars,
                      keyId: bankKey,
                      style: item.style,
                      bpm: item.bpm,
                      loop: false,
                      onComplete: () => setPlayingProgId(null),
                    });
                  }}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    isPlaying ? 'bg-[#141923] text-white' : 'bg-[#FDF2F6] text-[#E63973]'
                  }`}
                >
                  {isPlaying ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
                  {isPlaying ? '停止' : '试听'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // piano-bass-voicing-demo
  return (
    <div className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3.5 space-y-2.5">
      <div className="text-xs font-extrabold text-[#141923]">🎹 对比试听：僵硬大跳 vs 丝滑就近转位 & 贝斯半音趋近</div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            audioEngine.playSequence([
              { midi: [60, 64, 67], delayMs: 0, duration: 0.7 },
              { midi: [65, 69, 72], delayMs: 750, duration: 0.7 },
              { midi: [67, 71, 74], delayMs: 1500, duration: 0.7 },
            ])
          }
          className="rounded-xl border border-[#E3E7F0] bg-white px-3 py-2 text-xs font-bold text-[#5A6475]"
        >
          ▶ 听原位大跳 (C → 高F → 高G)
        </button>
        <button
          type="button"
          onClick={() =>
            audioEngine.playSequence([
              { midi: [60, 64, 67], delayMs: 0, duration: 0.7 },
              { midi: [60, 65, 69], delayMs: 750, duration: 0.7 },
              { midi: [59, 62, 67], delayMs: 1500, duration: 0.7 },
            ])
          }
          className="rounded-xl bg-[#E63973] px-3 py-2 text-xs font-bold text-white"
        >
          ▶ 听丝滑就近转位 (C → C-F-A → B-D-G)
        </button>
        <button
          type="button"
          onClick={() =>
            audioEngine.playSequence([
              { midi: 29, delayMs: 0, duration: 0.35, instrument: 'bass' },
              { midi: 29, delayMs: 360, duration: 0.35, instrument: 'bass' },
              { midi: 30, delayMs: 720, duration: 0.3, instrument: 'bass' },
              { midi: 31, delayMs: 1050, duration: 0.6, instrument: 'bass' },
            ])
          }
          className="rounded-xl bg-[#2563EB] px-3 py-2 text-xs font-bold text-white"
        >
          ▶ 听贝斯半音趋近 (F → F → F# → G)
        </button>
      </div>
    </div>
  );
};
