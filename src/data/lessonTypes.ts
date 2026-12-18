import { GrooveStyle, KeyId } from '../theory';

export interface LoopConfig {
  bars: string[];
  keyId: KeyId;
  style: GrooveStyle;
  bpm: number;
}

export interface AhaExplain {
  title?: string;
  summary: string;
  jpopTip?: string;
  codexId?: string;
}

export interface ListenDiscoverCard {
  id: string;
  type: 'listen-discover';
  title: string;
  body: string;
  instrument: 'piano' | 'bass' | 'both';
  keyId: KeyId;
  demoNotes?: number[];
  loop?: LoopConfig;
  highlightMidis?: number[];
  aha?: AhaExplain;
}

export interface PlayAlongCard {
  id: string;
  type: 'play-along';
  title: string;
  prompt: string;
  instrument: 'piano' | 'bass';
  keyId: KeyId;
  targetMidis: number[];
  /** If true, user must tap targets in order; otherwise any order / single tap */
  ordered?: boolean;
  acceptPitchClass?: boolean;
  loop?: LoopConfig;
  aha: AhaExplain;
}

export interface EarQuizCard {
  id: string;
  type: 'ear-quiz';
  title: string;
  prompt: string;
  instrument: 'piano' | 'bass' | 'both';
  keyId: KeyId;
  /** Audio prompt: either note sequence, chord, or progression loop */
  playNotes?: number[];
  playChord?: number[];
  loop?: LoopConfig;
  /** Either tap on instrument OR pick option buttons */
  inputKind: 'options' | 'piano' | 'bass';
  options?: Array<{ id: string; label: string; sub?: string }>;
  correctOptionId?: string;
  correctMidi?: number;
  acceptPitchClass?: boolean;
  aha: AhaExplain;
}

export interface TranscribeMiniCardDef {
  id: string;
  type: 'transcribe-mini';
  title: string;
  prompt: string;
  keyId: KeyId;
  loop?: LoopConfig;
  mode: 'bars' | 'melody-slots';
  /** For mode === 'bars': expected token per bar (e.g. ['IV', 'V', 'iii', 'vi']) */
  barsAnswer: string[];
  /** Allowed choice chips for bars mode */
  choices?: string[];
  /** For mode === 'melody-slots': ordered MIDI targets & playback melody */
  melodyMidis?: number[];
  aha: AhaExplain;
}

export type LessonCard =
  | ListenDiscoverCard
  | PlayAlongCard
  | EarQuizCard
  | TranscribeMiniCardDef;

export interface ChapterDef {
  id: number;
  title: string;
  subtitle: string;
  accent: 'idol' | 'bass' | 'piano' | 'emerald';
}

export interface LessonDef {
  id: string;
  chapterId: number;
  order: number;
  title: string;
  subtitle: string;
  isBoss?: boolean;
  durationMin: number;
  codexIds: string[];
  cards: LessonCard[];
}
