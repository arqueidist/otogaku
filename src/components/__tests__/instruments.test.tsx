import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { PianoKeyboard } from '../instruments/PianoKeyboard';
import { BassFretboard } from '../instruments/BassFretboard';
import { CODEX_ENTRIES } from '../../data/codex';

describe('instruments and theory codex', () => {
  it('provides at least 18 unique plain-Chinese codex entries with playable demos', () => {
    expect(CODEX_ENTRIES.length).toBeGreaterThanOrEqual(18);
    const ids = new Set(CODEX_ENTRIES.map((e) => e.id));
    expect(ids.size).toBe(CODEX_ENTRIES.length);
    for (const entry of CODEX_ENTRIES) {
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.oneLiner.length).toBeGreaterThan(5);
      expect(entry.jpopVibe.length).toBeGreaterThan(5);
      expect(entry.cheatSheet.length).toBeGreaterThan(5);
      expect(entry.demo).toBeDefined();
    }
  });

  it('renders BassFretboard with G string on top by default and flips to E on top when flipStrings=true', () => {
    const onNoteDown = vi.fn();
    const { rerender, container } = render(
      <BassFretboard onNoteDown={onNoteDown} flipStrings={false} />
    );
    const rowsDefault = container.querySelectorAll('[data-bass-string]');
    expect(rowsDefault[0]?.getAttribute('data-bass-string')).toBe('G');
    expect(rowsDefault[3]?.getAttribute('data-bass-string')).toBe('E');

    // Click open A string (MIDI 33)
    const openA = screen.getByTestId('bass-fret-1-0');
    fireEvent.pointerDown(openA);
    expect(onNoteDown).toHaveBeenCalledWith(33);

    rerender(<BassFretboard onNoteDown={onNoteDown} flipStrings={true} />);
    const rowsFlipped = container.querySelectorAll('[data-bass-string]');
    expect(rowsFlipped[0]?.getAttribute('data-bass-string')).toBe('E');
    expect(rowsFlipped[3]?.getAttribute('data-bass-string')).toBe('G');
  });

  it('renders PianoKeyboard with touch-safe surface and triggers pointerDown with MIDI', () => {
    const onNoteDown = vi.fn();
    render(<PianoKeyboard startOctave={4} octaves={1} onNoteDown={onNoteDown} />);
    const c4Key = screen.getByTestId('piano-key-60');
    fireEvent.pointerDown(c4Key);
    expect(onNoteDown).toHaveBeenCalledWith(60);
  });
});
