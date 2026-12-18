import { describe, it, expect } from 'vitest';
import {
  JAM_PRESETS,
  buildTrackId,
  addScratchBar,
  removeScratchBar,
  updateScratchBar,
  formatSeconds,
} from '../presets';
import { CODEX_ENTRIES } from '../../../data/codex';
import { parseDegreeChord } from '../../../theory';

describe('Studio presets and transcriber helpers', () => {
  it('defines >= 5 valid J-Pop/Idol/J-Rock jam presets linked to valid Codex entries', () => {
    expect(JAM_PRESETS.length).toBeGreaterThanOrEqual(5);
    const codexSet = new Set(CODEX_ENTRIES.map((c) => c.id));
    for (const preset of JAM_PRESETS) {
      expect([4, 8]).toContain(preset.bars.length);
      expect(preset.bpm).toBeGreaterThanOrEqual(60);
      expect(preset.bpm).toBeLessThanOrEqual(180);
      expect(codexSet.has(preset.codexId)).toBe(true);
      for (const token of preset.bars) {
        expect(() => parseDegreeChord(token, preset.defaultKey)).not.toThrow();
      }
    }
  });

  it('builds deterministic track fingerprint IDs and supports bar scratchpad CRUD', () => {
    expect(buildTrackId('StartDash.mp3', 4820192)).toBe('StartDash.mp3:4820192');

    let bars = addScratchBar([], 'IV', 'F');
    bars = addScratchBar(bars, 'V', 'G');
    expect(bars).toHaveLength(2);
    expect(bars[0].bass).toBe('IV');

    bars = updateScratchBar(bars, bars[0].id, { chord: 'Fmaj7', note: '副歌开头' });
    expect(bars[0].chord).toBe('Fmaj7');
    expect(bars[0].note).toBe('副歌开头');

    bars = removeScratchBar(bars, bars[0].id);
    expect(bars).toHaveLength(1);
    expect(bars[0].bass).toBe('V');
  });

  it('formats audio seconds cleanly', () => {
    expect(formatSeconds(0)).toBe('0:00');
    expect(formatSeconds(65.4)).toBe('1:05');
    expect(formatSeconds(-3)).toBe('0:00');
  });
});
