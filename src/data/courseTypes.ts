import { GrooveStyle, KeyId } from '../theory';

export type CourseWidgetType =
  | 'note-mapping-table'
  | 'piano-half-whole'
  | 'rhythm-visualizer'
  | 'bass-neck-guide'
  | 'staff-cheat-sheet'
  | 'key-builder-lab'
  | 'circle-of-fifths-lab'
  | 'chord-voicing-lab'
  | 'minor-modes-lab' | 'fretboard-map-lab'
  | 'interval-trainer-lab'
  | 'key-scale-table'
  | 'chord-formula-lab'
  | 'jpop-progression-bank'
  | 'piano-bass-voicing-demo';

export interface CourseTable {
  headers: string[];
  rows: string[][];
}

export interface CourseAudioExample {
  label: string;
  description?: string;
  type: 'notes' | 'chord' | 'progression';
  instrument?: 'piano' | 'bass';
  midis?: number[];
  bars?: string[];
  keyId?: KeyId;
  style?: GrooveStyle;
  bpm?: number;
}

export interface CourseSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: CourseTable;
  callout?: { title: string; text: string };
  widget?: CourseWidgetType;
  audioExamples?: CourseAudioExample[];
}

export interface CourseQuiz {
  id: string;
  question: string;
  options: Array<{ id: string; label: string }>;
  correctId: string;
  explanation: string;
}

export interface LabPreset {
  type: Extract<CourseWidgetType, 'key-builder-lab' | 'circle-of-fifths-lab' | 'interval-trainer-lab' | 'chord-voicing-lab' | 'minor-modes-lab' | 'fretboard-map-lab'>;
  tonic?: string;
  mode?: import('../theory').Mode;
  degree?: number;
  seventh?: boolean;
  inversion?: number;
  initialKey?: KeyId;
  practice?: boolean;
  quizIntervals?: number[];
}

export interface PracticePrompt extends LabPreset {
  label: string;
  hint: string;
}

export interface CourseArticle {
  practicePrompts?: PracticePrompt[];
  codexIds?: string[];
  id: string;
  number: number;
  level: '绝对零基础' | '乐器与识谱' | '和声与日系套路' | '编配与扒谱实战';
  title: string;
  subtitle: string;
  readMinutes: number;
  silentFriendly: boolean;
  linkedLessonId?: string;
  sections: CourseSection[];
  quizzes: CourseQuiz[];
}
