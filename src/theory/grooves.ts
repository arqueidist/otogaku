import { parseDegreeChord, ResolvedChord } from './chords';
import { KeyId } from './notes';

export type GrooveStyle =
  | 'idol-octave'
  | 'jrock-eighth'
  | 'sakamichi-ballad'
  | 'marunouchi-groove'
  | 'royal-drive';

export interface NoteEvent {
  /** Beat offset inside the 4/4 bar (0 .. 3.75) */
  beat: number;
  durationBeats: number;
  midi: number;
  velocity: number;
}

export interface ChordEvent {
  beat: number;
  durationBeats: number;
  midis: number[];
  velocity: number;
}

export interface DrumEvent {
  beat: number;
  piece: 'kick' | 'snare' | 'hat';
  velocity: number;
}

export interface ScheduledBarEvents {
  barIndex: number;
  chord: ResolvedChord;
  pianoEvents: ChordEvent[];
  bassEvents: NoteEvent[];
  drumEvents: DrumEvent[];
}

export const GROOVE_STYLE_META: Record<GrooveStyle, { label: string; desc: string; defaultBpm: number }> = {
  'idol-octave': {
    label: '日偶元气八度',
    desc: 'Love Live! / 指原系经典八度跳动贝斯 + 爽朗四拍钢琴',
    defaultBpm: 152,
  },
  'jrock-eighth': {
    label: 'J-Rock 八分驱动',
    desc: '紧实八分根音推进 + 强力二四拍军鼓',
    defaultBpm: 148,
  },
  'sakamichi-ballad': {
    label: '坂道抒情钢琴',
    desc: '温柔分解钢琴伴奏 + 长音低音托底',
    defaultBpm: 92,
  },
  'marunouchi-groove': {
    label: '丸之内都市律动',
    desc: '切分弹跳电钢 + 酷感半音/八度贝斯切分',
    defaultBpm: 112,
  },
  'royal-drive': {
    label: '王道副歌疾走',
    desc: 'J-Pop 高潮副歌标准推力节奏',
    defaultBpm: 136,
  },
};

export function compileProgressionEvents(
  bars: string[],
  keyId: KeyId,
  style: GrooveStyle
): ScheduledBarEvents[] {
  return bars.map((token, barIndex) => {
    const chord = parseDegreeChord(token, keyId);
    const root = chord.bassMidi;
    const octaveUp = root + 12;
    const piano = chord.pianoMidis;

    const pianoEvents: ChordEvent[] = [];
    const bassEvents: NoteEvent[] = [];
    const drumEvents: DrumEvent[] = [];

    if (style === 'idol-octave') {
      // Classic Love Live! / =LOVE upbeat disco-pop octave bass
      for (let step = 0; step < 8; step += 1) {
        bassEvents.push({
          beat: step * 0.5,
          durationBeats: 0.42,
          midi: step % 2 === 0 ? root : octaveUp,
          velocity: step % 2 === 0 ? 0.88 : 0.72,
        });
      }
      pianoEvents.push(
        { beat: 0, durationBeats: 0.9, midis: piano, velocity: 0.72 },
        { beat: 1, durationBeats: 0.9, midis: piano, velocity: 0.62 },
        { beat: 2, durationBeats: 0.9, midis: piano, velocity: 0.72 },
        { beat: 3, durationBeats: 0.45, midis: piano, velocity: 0.65 },
        { beat: 3.5, durationBeats: 0.45, midis: piano, velocity: 0.7 }
      );
      for (let b = 0; b < 4; b += 1) {
        drumEvents.push({ beat: b, piece: 'kick', velocity: 0.85 });
        drumEvents.push({ beat: b + 0.5, piece: 'hat', velocity: 0.55 });
      }
      drumEvents.push(
        { beat: 1, piece: 'snare', velocity: 0.78 },
        { beat: 3, piece: 'snare', velocity: 0.82 }
      );
    } else if (style === 'jrock-eighth') {
      // Driving 8th-note J-Rock bass
      for (let step = 0; step < 8; step += 1) {
        bassEvents.push({
          beat: step * 0.5,
          durationBeats: 0.44,
          midi: root,
          velocity: step % 2 === 0 ? 0.9 : 0.7,
        });
      }
      pianoEvents.push(
        { beat: 0, durationBeats: 1.5, midis: piano, velocity: 0.75 },
        { beat: 1.5, durationBeats: 1.0, midis: piano, velocity: 0.68 },
        { beat: 2.5, durationBeats: 1.5, midis: piano, velocity: 0.72 }
      );
      drumEvents.push(
        { beat: 0, piece: 'kick', velocity: 0.9 },
        { beat: 1, piece: 'snare', velocity: 0.85 },
        { beat: 2, piece: 'kick', velocity: 0.85 },
        { beat: 2.5, piece: 'kick', velocity: 0.78 },
        { beat: 3, piece: 'snare', velocity: 0.88 }
      );
      for (let step = 0; step < 8; step += 1) {
        drumEvents.push({ beat: step * 0.5, piece: 'hat', velocity: step % 2 === 0 ? 0.55 : 0.35 });
      }
    } else if (style === 'sakamichi-ballad') {
      // Gentle broken-chord piano & warm sustained bass
      bassEvents.push(
        { beat: 0, durationBeats: 2.8, midi: root, velocity: 0.8 },
        { beat: 3, durationBeats: 0.95, midi: root, velocity: 0.62 }
      );
      pianoEvents.push(
        { beat: 0, durationBeats: 1.8, midis: piano, velocity: 0.65 },
        { beat: 1, durationBeats: 0.8, midis: [piano[0]], velocity: 0.5 },
        { beat: 1.5, durationBeats: 0.8, midis: [piano[1] ?? piano[0]], velocity: 0.52 },
        { beat: 2, durationBeats: 1.8, midis: piano, velocity: 0.62 },
        { beat: 3, durationBeats: 0.8, midis: [piano[piano.length - 1]], velocity: 0.55 }
      );
      drumEvents.push(
        { beat: 0, piece: 'kick', velocity: 0.65 },
        { beat: 2, piece: 'snare', velocity: 0.5 },
        { beat: 2.5, piece: 'kick', velocity: 0.55 }
      );
      for (let b = 0; b < 4; b += 1) {
        drumEvents.push({ beat: b, piece: 'hat', velocity: 0.3 });
      }
    } else if (style === 'marunouchi-groove') {
      // Syncopated stylish urban J-Pop groove
      bassEvents.push(
        { beat: 0, durationBeats: 0.65, midi: root, velocity: 0.88 },
        { beat: 0.75, durationBeats: 0.4, midi: octaveUp, velocity: 0.7 },
        { beat: 1.5, durationBeats: 0.65, midi: root, velocity: 0.82 },
        { beat: 2.5, durationBeats: 0.65, midi: root, velocity: 0.85 },
        { beat: 3.5, durationBeats: 0.4, midi: octaveUp, velocity: 0.72 }
      );
      pianoEvents.push(
        { beat: 0, durationBeats: 0.7, midis: piano, velocity: 0.72 },
        { beat: 1.5, durationBeats: 0.7, midis: piano, velocity: 0.76 },
        { beat: 2.75, durationBeats: 0.9, midis: piano, velocity: 0.68 }
      );
      drumEvents.push(
        { beat: 0, piece: 'kick', velocity: 0.85 },
        { beat: 1, piece: 'snare', velocity: 0.78 },
        { beat: 1.75, piece: 'kick', velocity: 0.7 },
        { beat: 2.5, piece: 'kick', velocity: 0.8 },
        { beat: 3, piece: 'snare', velocity: 0.82 }
      );
      for (let step = 0; step < 8; step += 1) {
        drumEvents.push({ beat: step * 0.5, piece: 'hat', velocity: step % 2 === 0 ? 0.5 : 0.32 });
      }
    } else {
      // royal-drive: classic bright J-Pop chorus propulsion
      bassEvents.push(
        { beat: 0, durationBeats: 0.9, midi: root, velocity: 0.88 },
        { beat: 1, durationBeats: 0.45, midi: root, velocity: 0.72 },
        { beat: 1.5, durationBeats: 0.45, midi: octaveUp, velocity: 0.72 },
        { beat: 2, durationBeats: 0.9, midi: root, velocity: 0.86 },
        { beat: 3, durationBeats: 0.45, midi: root, velocity: 0.74 },
        { beat: 3.5, durationBeats: 0.45, midi: octaveUp, velocity: 0.76 }
      );
      pianoEvents.push(
        { beat: 0, durationBeats: 1.0, midis: piano, velocity: 0.74 },
        { beat: 1, durationBeats: 0.9, midis: piano, velocity: 0.65 },
        { beat: 2, durationBeats: 1.0, midis: piano, velocity: 0.74 },
        { beat: 3, durationBeats: 0.9, midis: piano, velocity: 0.7 }
      );
      drumEvents.push(
        { beat: 0, piece: 'kick', velocity: 0.88 },
        { beat: 1, piece: 'snare', velocity: 0.8 },
        { beat: 2, piece: 'kick', velocity: 0.84 },
        { beat: 2.5, piece: 'kick', velocity: 0.72 },
        { beat: 3, piece: 'snare', velocity: 0.84 }
      );
      for (let step = 0; step < 8; step += 1) {
        drumEvents.push({ beat: step * 0.5, piece: 'hat', velocity: 0.45 });
      }
    }

    return {
      barIndex,
      chord,
      pianoEvents,
      bassEvents,
      drumEvents,
    };
  });
}
