# OtoGaku（音学工坊）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Note: per workspace rules, do NOT run `git commit` automatically unless the user explicitly asks.

**Goal:** Build a mobile-first, offline-capable static PWA web app for learning practical piano & bass music theory, J-Pop/J-Rock/Japanese Idol ear-training & song transcription (扒谱), staff sight-reading (五线谱), plain-language theory codex (乐理图鉴), and client-side local audio slow-down/A-B looping.

**Architecture:** Pure client-side Vite + React + TypeScript + Tailwind CSS SPA/PWA structured in decoupled layers: zero-UI music theory engine (`src/theory/`), Tone.js + Web Audio hybrid playback & local-file DSP controller (`src/audio/`), versioned `localStorage` + backup-code state store (`src/store/`), reusable touch-first instrument & VexFlow staff widgets (`src/components/instruments/`), and 4 top-level feature tabs (`Quest`, `Arcade`, `Staff`, `Studio[Jam + Transcriber]`) plus a global `CodexDrawer`.

**Tech Stack:** Vite, React 19 (or 18), TypeScript, Tailwind CSS, Tone.js, VexFlow, Lucide React, Vitest + Testing Library, Web Audio API, PWA (`manifest.webmanifest` + Service Worker via `vite-plugin-pwa`).

**Spec:** `C:\Users\wangx\.gemini\antigravity\scratch\otogaku\docs\superpowers\specs\2026-12-17-otogaku-design.md`

## Global Constraints
- Project root directory: `C:\Users\wangx\.gemini\antigravity\scratch\otogaku`.
- Mobile-first portrait primary viewport (`360px–430px`) plus responsive desktop layout (`1280px+`); zero horizontal overflow on all tabs.
- Touch interaction: all piano keys and bass frets trigger on `pointerdown`/`pointerup` with `touch-action: none` and `user-select: none`; mobile piano keys `>= 38px` wide (1 octave + `◀ 八度 ▶` shift); mobile bass shows 5 frets + open nut (`0品`) with position jump pills (`0-5` / `5-10` / `7-12`).
- Zero external CDN runtime dependency: warm multi-layered Tone.js synth engine works offline out-of-the-box (with optional local sample overlay under `public/samples/`).
- Bass notation convention: 4-string bass sounds `E1–A1–D2–G2` and is written `8vb` (`E2–A2–D3–G3`) on Bass Clef; default fretboard orientation is standard TAB (`G` top, `E` bottom, octave mnemonic `右二上二`) with an optional `E`-on-top flip toggle.
- Tonality & labels: 12 Major keys displayed with relative minor (`C 大调 / Am`), relative-major degree numbering (`4-5-3-6`, `6-4-5-1`, `IVmaj7-III7-vi7-I7`), Fixed-Do for `Do Re Mi` (`C = Do`), movable degrees for `1 2 3`.
- Local audio privacy: audio files stay in browser memory (`URL.createObjectURL`), never stored in `localStorage`; only metadata + scratchpad chord notes persist by `${file.name}:${file.size}`.
- Git rule: do NOT run `git commit` / `git checkout` / `git reset` automatically without explicit user instruction.

## Review Focus
1. **Suspended AudioContext & rapid mobile touch**: Tapping an instrument before audio unlock or double-tapping rapidly must gracefully unlock without uncaught promise errors or browser zoom/scroll. (Pinned in Task 2 & Task 3)
2. **Enharmonic spelling & VexFlow key/octave validity**: Flat keys (`F`, `Bb`, `Eb`) and sharp keys (`G`, `D`) plus bass `8vb` conversion (`E1` → `E2` written) must emit valid VexFlow keys with exact accidentals (`Eb`, never `D#`, in `Bb` major). (Pinned in Task 1 & Task 3)
3. **Bass same-pitch equivalence & Staff range guard**: Frets producing the same sounding MIDI (e.g. E-string fret 5 = open A string) must both grade correct; Staff Trainer must restrict Bass fretboard input to Bass Clef playable range (`E2–G4` written). (Pinned in Task 1 & Task 6)
4. **Corrupted `localStorage` or malformed backup code**: Invalid JSON, bad base64, or unknown schema version must return a safe error result without crashing app boot or overwriting existing user progress. (Pinned in Task 2)
5. **Local audio decode failure & invalid A/B loop bounds**: When `decodeAudioData` fails or user sets `B <= A`, the transcriber must normalize/guard loop bounds cleanly and keep playback + speed + Bass Focus working with a fallback scrubber. (Pinned in Task 2 & Task 7)

---

### Task 1: Project Scaffold & Pure Music Theory Engine (`src/theory/`)

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/index.css`
- Create: `src/theory/notes.ts`, `src/theory/scales.ts`, `src/theory/chords.ts`, `src/theory/fretboard.ts`, `src/theory/grooves.ts`, `src/theory/index.ts`
- Test: `src/theory/__tests__/theory.test.ts`

**Interfaces:**
- Produces (`src/theory/index.ts`):
  - `KeyId = 'C' | 'G' | 'D' | 'A' | 'E' | 'B' | 'F' | 'Bb' | 'Eb' | 'Ab' | 'Db' | 'Gb'`
  - `NoteLabelMode = 'cde' | 'doremi' | 'degree' | 'off'`
  - `midiToNoteName(midi: number, preferFlats?: boolean): string`
  - `noteNameToMidi(name: string): number`
  - `midiToVexKey(midi: number, keyId?: KeyId): { key: string; accidental: '#' | 'b' | 'n' | null }`
  - `soundingBassToWrittenMidi(midi: number): number` / `writtenBassToSoundingMidi(midi: number): number`
  - `formatNoteLabel(midi: number, mode: NoteLabelMode, keyId?: KeyId): string`
  - `MAJOR_KEYS: readonly KeyInfo[]` (12 keys with `id`, `label` e.g. `'C 大调 / Am'`, `rootPc`, `preferFlats`, `vexKeySig`, `relativeMinor`)
  - `getMajorScaleMidis(keyId: KeyId, startOctave?: number): number[]`
  - `getScaleDegree(midi: number, keyId: KeyId): number | null` (1–7 or `null` if chromatic)
  - `ChordSymbol` & `ChordQuality = 'maj' | 'min' | 'dom7' | 'maj7' | 'min7' | 'sus4'`
  - `buildChord(rootPc: number, quality: ChordQuality, octave?: number, inversion?: 0 | 1 | 2, bassPc?: number): { pianoMidis: number[]; bassMidi: number; symbol: string }`
  - `parseDegreeChord(degreeToken: string, keyId: KeyId): ResolvedChord` (supports `I`, `ii`, `iii`, `IV`, `V`, `vi`, `IVm`, `III7`, `IVmaj7`, `vi7`, `I7`, `bVI`, `bVII`, `V/VII`, `I/III`, `V7sus4`)
  - `BASS_STRINGS` (`E1=28, A1=33, D2=38, G2=43`), `getBassMidi(stringIndex: 0 | 1 | 2 | 3, fret: number): number`, `findBassPositions(midi: number, maxFret?: number): Array<{ stringIndex: 0 | 1 | 2 | 3; fret: number }>`, `isSameSoundingPitch(a: number, b: number): boolean`
  - `GrooveStyle = 'idol-octave' | 'jrock-eighth' | 'sakamichi-ballad' | 'marunouchi-groove' | 'royal-drive'`
  - `compileProgressionEvents(bars: string[], keyId: KeyId, style: GrooveStyle): ScheduledBarEvents[]`

- [ ] **Step 1: Scaffold Vite + React + TypeScript + Tailwind + Vitest project in `C:\Users\wangx\.gemini\antigravity\scratch\otogaku`**
  - Initialize `package.json` with `react`, `react-dom`, `tone`, `vexflow`, `lucide-react`, and devDependencies `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `vite-plugin-pwa`. Run `npm install`.
  - Configure `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html` (Chinese title `OtoGaku 音学工坊`, mobile viewport meta), and `src/index.css` (Studio Paper theme custom properties + touch utilities).

- [ ] **Step 2: Write failing unit tests in `src/theory/__tests__/theory.test.ts`**
  ```ts
  import { describe, it, expect } from 'vitest';
  import {
    midiToNoteName, noteNameToMidi, midiToVexKey,
    soundingBassToWrittenMidi, formatNoteLabel,
    MAJOR_KEYS, parseDegreeChord, findBassPositions,
    getBassMidi, compileProgressionEvents,
  } from '../index';

  describe('theory core', () => {
    it('handles MIDI <-> note names and flat/sharp VexFlow spelling per key', () => {
      expect(noteNameToMidi('C4')).toBe(60);
      expect(midiToNoteName(60)).toBe('C4');
      expect(midiToVexKey(63, 'Bb')).toEqual({ key: 'eb/4', accidental: 'b' });
      expect(midiToVexKey(66, 'D')).toEqual({ key: 'f#/4', accidental: '#' });
      expect(soundingBassToWrittenMidi(28)).toBe(40); // E1 -> E2 written
    });

    it('separates Fixed-Do DoReMi from Movable Degree labels', () => {
      expect(formatNoteLabel(62, 'doremi', 'G')).toBe('Re'); // Fixed-Do D=Re
      expect(formatNoteLabel(67, 'degree', 'G')).toBe('1');  // G is tonic 1 in G major
      expect(formatNoteLabel(62, 'degree', 'G')).toBe('5');  // D is degree 5 in G major
    });

    it('resolves J-Pop/Idol progressions including slash chords and borrowed IVm', () => {
      expect(MAJOR_KEYS).toHaveLength(12);
      const ivm = parseDegreeChord('IVm', 'C');
      expect(ivm.symbol).toBe('Fm');
      const slash = parseDegreeChord('V/VII', 'C');
      expect(slash.bassMidi % 12).toBe(11); // B bass under G chord
      const bvi = parseDegreeChord('bVI', 'C');
      expect(bvi.symbol).toBe('Ab');
    });

    it('maps 4-string bass fretboard positions and equivalent frets', () => {
      expect(getBassMidi(0, 5)).toBe(getBassMidi(1, 0)); // E-string fret 5 == open A (33)
      const positions = findBassPositions(33, 12);
      expect(positions).toEqual(expect.arrayContaining([
        { stringIndex: 0, fret: 5 },
        { stringIndex: 1, fret: 0 },
      ]));
    });

    it('compiles J-Pop/Idol multi-track groove events for all 5 styles', () => {
      const bars = compileProgressionEvents(['IV', 'V', 'iii', 'vi'], 'C', 'idol-octave');
      expect(bars).toHaveLength(4);
      expect(bars[0].bassEvents.some((e) => e.midi === bars[0].bassEvents[0].midi + 12)).toBe(true);
      expect(bars[0].pianoEvents.length).toBeGreaterThan(0);
      expect(bars[0].drumEvents.length).toBeGreaterThan(0);
    });
  });
  ```

- [ ] **Step 3: Run test to verify it fails**
  - Run: `npx vitest run src/theory/__tests__/theory.test.ts`
  - Expected: FAIL (modules not found).

- [ ] **Step 4: Implement `src/theory/{notes,scales,chords,fretboard,grooves,index}.ts`**
  - Implement all exported types and pure functions matching the Interfaces block above. Ensure `compileProgressionEvents` produces distinct, musical rhythmic patterns for all 5 `GrooveStyle`s (`idol-octave` with root+octave 8th bounces, `jrock-eighth` with driving 8th roots + snare on 2&4, `sakamichi-ballad` with broken piano arpeggios & sustained bass, `marunouchi-groove` with syncopated 16th-feel piano comping & funky bass, `royal-drive` with energetic J-Pop chorus strums).

- [ ] **Step 5: Run tests to verify pass**
  - Run: `npx vitest run src/theory/__tests__/theory.test.ts`
  - Expected: PASS (all assertions green).

---

### Task 2: Hybrid Tone.js Audio Engine, Local Audio DSP Helpers & Persistence Store

**Files:**
- Create: `src/audio/engine.ts`, `src/audio/localAudio.ts`
- Create: `src/store/progressStore.ts`, `src/store/AppContext.tsx`
- Test: `src/store/__tests__/progressStore.test.ts`, `src/audio/__tests__/localAudioHelpers.test.ts`

**Interfaces:**
- Consumes: `src/theory/index.ts` (`compileProgressionEvents`, `GrooveStyle`, `KeyId`, `NoteLabelMode`, `midiToNoteName`)
- Produces:
  - `audioEngine` (`src/audio/engine.ts`):
    - `unlock(): Promise<boolean>`
    - `isReady(): boolean`
    - `subscribeReady(cb: (ready: boolean) => void): () => void`
    - `playPiano(midi: number | number[], duration?: number, velocity?: number): void`
    - `playBass(midi: number, duration?: number, velocity?: number): void`
    - `startLoop(opts: { bars: string[]; keyId: KeyId; style: GrooveStyle; bpm: number; rate?: number; stems?: StemState; onBarChange?: (barIndex: number, chord: ResolvedChord, activePiano: number[], activeBass: number) => void }): Promise<void>`
    - `updateLoopOptions(opts: Partial<{ bpm: number; rate: number; stems: StemState }>): void`
    - `stopLoop(): void`
  - `localAudio` (`src/audio/localAudio.ts`):
    - `normalizeLoopBounds(a: number | null, b: number | null, duration: number): { a: number | null; b: number | null; active: boolean }`
    - `computeTapTempo(timestampsMs: number[]): number | null`
    - `downsamplePeaks(channelData: Float32Array, buckets?: number): number[]`
    - `createLocalAudioController(): LocalAudioController` (wraps `HTMLAudioElement` with `preservesPitch = true`, `BiquadFilterNode` 220Hz lowpass "贝斯透视" toggle, safe waveform decoding with graceful fallback)
  - `progressStore` (`src/store/progressStore.ts`):
    - `ProgressState` (version `1`, `xp`, `streakDays`, `lastActiveDate`, `completedLessons: Record<string, { stars: 1|2|3; bestScore: number }>`, `unlockedCodexIds: string[]`, `arcadeHighScores: Record<string, number>`, `staffStats: Record<string, { attempts: number; correct: number; bestSprint: number }>`, `transcriberNotes: Record<string, TrackScratchpad>`, `settings: { noteLabelMode: NoteLabelMode; freeUnlock: boolean; bassFlipView: boolean }`)
    - `loadProgress(storage?: Pick<Storage, 'getItem'>): ProgressState`
    - `saveProgress(state: ProgressState, storage?: Pick<Storage, 'setItem'>): void`
    - `recordActivity(state: ProgressState, todayIso: string, xpGain: number): ProgressState`
    - `exportBackupCode(state: ProgressState): string`
    - `importBackupCode(code: string): { ok: true; state: ProgressState } | { ok: false; error: string }`
    - `getRankTitle(xp: number): { level: number; title: string; nextXp: number }`

- [ ] **Step 1: Write failing tests in `src/store/__tests__/progressStore.test.ts` and `src/audio/__tests__/localAudioHelpers.test.ts`**
  - Test `progressStore`: default state on empty/corrupted `localStorage`, streak increment on consecutive days vs reset after gap, same-day idempotent streak, round-trip `exportBackupCode`/`importBackupCode`, and graceful `{ ok: false }` on malformed base64/JSON/wrong version without throwing.
  - Test `localAudioHelpers`: `normalizeLoopBounds` fixes or rejects `b <= a` and clamps to `[0, duration]`, `computeTapTempo` computes accurate BPM (clamped 40–220) and ignores pauses > 2.5s, `downsamplePeaks` produces normalized `[0..1]` array of exact length.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `npx vitest run src/store/__tests__/progressStore.test.ts src/audio/__tests__/localAudioHelpers.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `src/store/progressStore.ts`, `src/store/AppContext.tsx`, `src/audio/localAudio.ts`, and `src/audio/engine.ts`**
  - In `engine.ts`, build a warm acoustic/electric-piano blend (`PolySynth` with triangle+sine harmonics, mellow lowpass, soft reverb), a punchy J-Rock/Idol electric bass (`MonoSynth` triangle+sawtooth through envelope-modulated lowpass + light compressor), and crisp kick/snare/hi-hat synths via Tone.js. Catch and swallow rejected unlock promises safely so rapid mobile taps never throw unhandled rejections.
  - In `localAudio.ts`, wire `HTMLAudioElement` (`preservesPitch = true` + `webkitPreservesPitch = true`) into `AudioContext.createMediaElementSource` → bypass/lowpass `BiquadFilterNode` (`220Hz`, Q `1.1`) + low-shelf boost → destination, ensuring clean teardown and fallback if Web Audio routing or `decodeAudioData` fails.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/store/__tests__/progressStore.test.ts src/audio/__tests__/localAudioHelpers.test.ts`
  - Expected: PASS.

---

### Task 3: Shared Interactive Instruments, Global Shell & Theory Codex

**Files:**
- Create: `src/components/instruments/PianoKeyboard.tsx`, `src/components/instruments/BassFretboard.tsx`, `src/components/instruments/StaffDisplay.tsx`
- Create: `src/data/codex.ts`
- Create: `src/components/CodexDrawer.tsx`, `src/components/AhaCard.tsx`, `src/components/SettingsModal.tsx`, `src/components/AppShell.tsx`
- Test: `src/components/__tests__/instruments.test.tsx`

**Interfaces:**
- Consumes: `src/theory/index.ts`, `src/audio/engine.ts`, `src/store/AppContext.tsx`
- Produces:
  - `<PianoKeyboard startOctave? octaves? activeMidis? scaleMidis? chordMidis? targetMidis? labelMode? keyId? onNoteDown? onNoteUp? compactMobile? />`
  - `<BassFretboard activeMidis? scaleMidis? chordMidis? targetMidis? labelMode? keyId? flipStrings? onNoteDown? />`
  - `<StaffDisplay clef: 'treble' | 'bass' | 'grand'; midis: number[]; keyId?: KeyId; bass8vb?: boolean; highlightMidis?: number[]; compact?: boolean />`
  - `CODEX_ENTRIES: readonly CodexEntry[]` (20 entries with `id`, `title`, `category`, `oneLiner`, `jpopVibe`, `cheatSheet`, `demo: { type: 'notes' | 'chord' | 'progression'; ... }`)
  - `<CodexDrawer open onClose focusEntryId? />`
  - `<AhaCard title summary jpopTip? codexId? onOpenCodex? />`
  - `<AppShell activeTab onTabChange onOpenCodex children />`

- [ ] **Step 1: Write failing tests in `src/components/__tests__/instruments.test.tsx`**
  - Verify `CODEX_ENTRIES` has `>= 18` unique entries with non-empty `oneLiner`, `jpopVibe`, `cheatSheet`, and valid demo specs.
  - Verify `BassFretboard` renders `G` string first (top) and `E` string last (bottom) by default, and flips to `E` top when `flipStrings={true}`; clicking a fret invokes `onNoteDown` with exact sounding MIDI.
  - Verify `PianoKeyboard` renders accessible keys with `touch-action: none`, supports octave shift buttons, and fires `onNoteDown` on `pointerDown`.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `npx vitest run src/components/__tests__/instruments.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `PianoKeyboard`, `BassFretboard`, `StaffDisplay`, `src/data/codex.ts`, `CodexDrawer`, `AhaCard`, `SettingsModal`, and `AppShell`**
  - `PianoKeyboard`: responsive 1-octave (`>=38px` white keys) on `< md` screens with `◀ 八度 ▶` shift, 2 octaves on `md+` with QWERTY shortcuts (`A W S E D F T G Y H U J K`).
  - `BassFretboard`: rosewood gradient board with fret markers (`3, 5, 7, 9, 12`), open-string nut buttons on left, mobile 5-fret window with `0-5 / 5-10 / 7-12` jump pills, desktop full `0-12`, and optional flip toggle.
  - `StaffDisplay`: VexFlow SVG renderer wrapped in a safe resize/render effect using `midiToVexKey` and `soundingBassToWrittenMidi` when `bass8vb` is true; handles empty state gracefully (renders clean empty staff with clef & key signature).
  - `AppShell`: Studio Paper light palette, top bar with Streak, XP/Rank, `📖 乐理图鉴`, Audio unlock badge, Settings modal (label mode, free unlock toggle, bass flip toggle, backup copy/import), and mobile bottom 4-tab bar / desktop sidebar.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/__tests__/instruments.test.tsx`
  - Expected: PASS.

---

### Task 4: Quest Skill Tree & Interactive Lesson Engine (5 Chapters, 20 Lessons)

**Files:**
- Create: `src/data/lessons.ts`
- Create: `src/features/quest/QuestMap.tsx`, `src/features/quest/LessonRunner.tsx`, `src/features/quest/TranscribeMiniCard.tsx`
- Test: `src/data/__tests__/lessons.test.ts`

**Interfaces:**
- Consumes: `src/theory/index.ts`, `src/audio/engine.ts`, `src/store/AppContext.tsx`, `src/components/instruments/*`, `src/components/AhaCard.tsx`, `src/data/codex.ts`
- Produces:
  - `CHAPTERS: readonly ChapterDef[]` (5 chapters) & `LESSONS: readonly LessonDef[]` (20 lessons `1-1`..`5-4`)
  - `<QuestMap onSelectLesson={(lessonId: string) => void} />`
  - `<LessonRunner lessonId onExit onComplete onOpenCodex />`

- [ ] **Step 1: Write failing tests in `src/data/__tests__/lessons.test.ts`**
  - Assert exactly 5 chapters and 20 lessons (`1-1` through `5-4`).
  - Assert every lesson has 4–6 cards, every `codexIds` reference exists in `CODEX_ENTRIES`, every `ear-quiz`/`play-along`/`transcribe-mini` card has non-empty `aha` explanation, every chord token parses cleanly via `parseDegreeChord`, and `5-2`/`5-4` melody hook cards have valid sequential target MIDI arrays.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `npx vitest run src/data/__tests__/lessons.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `src/data/lessons.ts`, `TranscribeMiniCard.tsx`, `LessonRunner.tsx`, and `QuestMap.tsx`**
  - Author all 20 rich, J-Pop/J-Rock/Love Live!/指原系/坂道系-flavored lessons matching §5.2 of the spec, including Chapter Bosses (`1-4`, `2-4`, `3-4`, `4-4`) and the 8-bar Final Boss (`5-4`) covering key detection → bass line → chord progression → sequential pitch-slot melody hook.
  - `LessonRunner` displays collapsible live `StaffDisplay`, stem mute/solo + `0.75x` slow controls on loop cards, instant `AhaCard` after each interactive step, and completion screen unlocking associated Codex entries & awarding 1–3 stars + XP.
  - `QuestMap` renders a playful vertical skill tree with chapter headers, star ratings, "自由探索解锁" toggle, and next-lesson resume button.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/data/__tests__/lessons.test.ts`
  - Expected: PASS.

---

### Task 5: Arcade Ear-Training Mini-Games (4 Modes)

**Files:**
- Create: `src/features/arcade/generators.ts`, `src/features/arcade/ArcadeHub.tsx`, `src/features/arcade/ArcadeGameSession.tsx`
- Test: `src/features/arcade/__tests__/generators.test.ts`

**Interfaces:**
- Consumes: `src/theory/index.ts`, `src/audio/engine.ts`, `src/store/AppContext.tsx`, `src/components/instruments/*`, `src/components/AhaCard.tsx`
- Produces:
  - `ArcadeModeId = 'bass-root' | 'progression' | 'chord-color' | 'interval-motif'`
  - `Difficulty = 'easy' | 'normal' | 'jpop-hell'`
  - `generateArcadeRound(mode: ArcadeModeId, difficulty: Difficulty, count?: number): ArcadeQuestion[]`
  - `gradeArcadeAnswer(q: ArcadeQuestion, userAnswer: unknown): boolean`
  - `<ArcadeHub onOpenCodex={(codexId: string) => void} />`

- [ ] **Step 1: Write failing tests in `src/features/arcade/__tests__/generators.test.ts`**
  - Generate rounds for all 4 modes × 3 difficulties; verify question counts, valid chords/MIDIs, tonic reference presence on `progression` & `interval-motif`, `easy` `chord-color` only using `maj/min/dom7/sus4` while `normal`/`jpop-hell` include `maj7/min7`, and `bass-root` accepting equivalent pitch-class/same-pitch bass positions.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `npx vitest run src/features/arcade/__tests__/generators.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `generators.ts`, `ArcadeGameSession.tsx`, and `ArcadeHub.tsx`**
  - Include combo multiplier, score, high-score persistence, "独奏贝斯" hint on `bass-root`, instant `AhaCard` + Codex link after each answer, and end-of-round wrong-answer replay list.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/features/arcade/__tests__/generators.test.ts`
  - Expected: PASS.

---

### Task 6: Staff Sight-Reading Side-Quest (`src/features/staff/`)

**Files:**
- Create: `src/features/staff/staffQuiz.ts`, `src/features/staff/StaffTrainer.tsx`
- Test: `src/features/staff/__tests__/staffQuiz.test.ts`

**Interfaces:**
- Consumes: `src/theory/index.ts`, `src/audio/engine.ts`, `src/store/AppContext.tsx`, `src/components/instruments/*`
- Produces:
  - `StaffClefMode = 'treble' | 'bass' | 'grand'`
  - `StaffTier = 1 | 2 | 3 | 4`
  - `StaffInputMode = 'piano' | 'bass' | 'buttons'`
  - `isBassInputAllowed(clef: StaffClefMode, tier: StaffTier): boolean` (true ONLY when `clef === 'bass'` and `tier <= 3`)
  - `generateStaffQuestion(clef: StaffClefMode, tier: StaffTier): StaffQuestion`
  - `gradeStaffAnswer(q: StaffQuestion, inputMode: StaffInputMode, answer: number | string | { chordLabel: string; inversion: 'root' | 'inv' }): boolean`
  - `<StaffTrainer onOpenCodex={(codexId: string) => void} />`

- [ ] **Step 1: Write failing tests in `src/features/staff/__tests__/staffQuiz.test.ts`**
  - Verify `isBassInputAllowed` returns `true` for `('bass', 1..3)` and `false` for `'treble'`, `'grand'`, or tier `4`.
  - Verify all generated Bass Clef tier 1–3 questions fall inside written `E2–G4` (`MIDI 40..67`, corresponding to sounding `E1–G3`, playable on 4-string bass 0–12 frets).
  - Verify Tier 1–2 Piano grades pitch-class, Tier 3 Piano grades exact octave, Bass grades exact sounding pitch (accepting E-string fret 5 == open A), and Tier 4 grades chord+inversion buttons and sequential 3-note piano voicings.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `npx vitest run src/features/staff/__tests__/staffQuiz.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `staffQuiz.ts` and `StaffTrainer.tsx`**
  - Support `无压力练习` (shows mnemonic hint + highlights correct key/fret on miss + plays pitch) and `2 分钟识谱冲刺` (120s countdown timer, streak, accuracy, sprint high score).
  - Display clear 1-line `8vb` bass-clef explanation pill when Bass input is active.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/features/staff/__tests__/staffQuiz.test.ts`
  - Expected: PASS.

---

### Task 7: Studio — Free Progression Jam Lab & Local Audio Transcriber

**Files:**
- Create: `src/features/studio/presets.ts`, `src/features/studio/JamSandbox.tsx`, `src/features/studio/LocalTranscriber.tsx`, `src/features/studio/StudioView.tsx`
- Test: `src/features/studio/__tests__/studioHelpers.test.ts`

**Interfaces:**
- Consumes: `src/theory/index.ts`, `src/audio/engine.ts`, `src/audio/localAudio.ts`, `src/store/AppContext.tsx`, `src/components/instruments/*`
- Produces:
  - `JAM_PRESETS: readonly JamPreset[]` (5+ J-Pop/Idol/J-Rock presets linked to `codexId`)
  - `<StudioView onOpenCodex={(codexId: string) => void} />`

- [ ] **Step 1: Write failing tests in `src/features/studio/__tests__/studioHelpers.test.ts`**
  - Verify all `JAM_PRESETS` have valid chord degree arrays (4 or 8 bars), valid `GrooveStyle`, valid `codexId` in `CODEX_ENTRIES`, and valid BPM range `60–180`.
  - Verify track fingerprint key builder (`buildTrackId(name, size)`) and scratchpad bar CRUD helpers preserve order and serialize cleanly.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `npx vitest run src/features/studio/__tests__/studioHelpers.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `presets.ts`, `JamSandbox.tsx`, `LocalTranscriber.tsx`, and `StudioView.tsx`**
  - `JamSandbox`: real-time synced Piano + Bass + collapsible VexFlow Staff, preset picker with "💡 这是啥？" Codex chip, editable 4/8-bar chord pills, 12-key selector (`C 大调 / Am`), BPM 60–180 slider, Piano/Bass/Drums stem mute toggles, live gold chord-tone + blue scale-tone highlights.
  - `LocalTranscriber`: local file input + drag-and-drop, Canvas waveform scrubber (with fallback progress bar if decode fails), `设A / 设B / 清除AB / -2s / +2s`, `0.5x / 0.65x / 0.75x / 0.85x / 1.0x` pitch-preserved speed pills, **贝斯透视 (220Hz lowpass)** toggle, Tap Tempo BPM estimator, docked Piano/Bass switcher with guess-key scale overlay, and persistent per-song bar scratchpad.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/features/studio/__tests__/studioHelpers.test.ts`
  - Expected: PASS.

---

### Task 8: App Wiring, PWA Manifest/Offline Config & Full Verification

**Files:**
- Modify: `src/App.tsx`, `src/main.tsx`, `vite.config.ts`
- Create: `public/icons/icon.svg`, `public/manifest.webmanifest`

**Interfaces:**
- Consumes: `AppProvider`, `AppShell`, `CodexDrawer`, `QuestMap`, `LessonRunner`, `ArcadeHub`, `StaffTrainer`, `StudioView`
- Produces: Complete runnable & buildable static PWA app.

- [ ] **Step 1: Wire root `src/App.tsx`, `src/main.tsx`, PWA icon & `vite-plugin-pwa` config**
  - Connect all 4 bottom tabs (`闯关`, `练耳`, `五线谱`, `工坊`), global `CodexDrawer` deep-linking from any `AhaCard` / preset / top bar button, and clean `audioEngine.stopLoop()` on tab/lesson navigation so background loops never leak across pages.
  - Add clean SVG app icon and PWA manifest (`name: "OtoGaku 音学工坊"`, `display: "standalone"`, `theme_color: "#FAF7F2"`).

- [ ] **Step 2: Run full typecheck, unit test suite, and production build**
  - Run: `npx tsc --noEmit` → Expected: 0 errors.
  - Run: `npx vitest run` → Expected: all test suites PASS.
  - Run: `npm run build` → Expected: clean `dist/` bundle + generated PWA manifest/service worker, 0 errors.

- [ ] **Step 3: Live browser verification on Mobile (375×812) and Desktop (1280×800)**
  - Start local preview server, inspect all 4 tabs + Codex drawer + Lesson Runner + Local Transcriber in mobile & desktop viewports, verify zero console errors, zero horizontal overflow, clean VexFlow SVG rendering, and responsive touch surfaces.
