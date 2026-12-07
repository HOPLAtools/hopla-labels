import { describe, it, expect } from 'vitest';
import { wrapLabelNote, fitTextToWidth } from '../index';

// Fixed-width measure: every character is 5 pt, so a 50 pt line holds 10 characters.
const mono = (s: string) => s.length * 5;
const monoAt = (s: string, size: number) => s.length * size * 0.5;

describe('wrapLabelNote — the note as the label prints it', () => {
  it('empty, whitespace or missing → nothing printed', () => {
    expect(wrapLabelNote(null, mono, 50)).toEqual([]);
    expect(wrapLabelNote(undefined, mono, 50)).toEqual([]);
    expect(wrapLabelNote('  \n\t ', mono, 50)).toEqual([]);
  });

  it('a short note is one line', () => {
    expect(wrapLabelNote('Box 12', mono, 50)).toEqual(['Box 12']);
  });

  it('collapses newlines, tabs and control characters to single spaces', () => {
    expect(wrapLabelNote('  Box\n12\u0007\tA ', mono, 50)).toEqual(['Box 12 A']);
  });

  it('wraps on words over two lines', () => {
    expect(wrapLabelNote('Charger in the box', mono, 50)).toEqual(['Charger in', 'the box']);
    expect(wrapLabelNote('Charger in the box lot A', mono, 50)).toEqual(['Charger in', 'the box…']);
  });

  it('cuts a note longer than two lines with "…" on line 2, within the width', () => {
    const lines = wrapLabelNote('one two three four five six seven eight', mono, 50);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe('one two');
    expect(lines[1].endsWith('…')).toBe(true);
    for (const l of lines) expect(mono(l)).toBeLessThanOrEqual(50);
  });

  it('breaks a word wider than a line by characters', () => {
    expect(wrapLabelNote('ABCDEFGHIJKLMNO', mono, 50)).toEqual(['ABCDEFGHIJ', 'KLMNO']);
  });

  it('a very long single word is cut with "…" and never exceeds the width', () => {
    const lines = wrapLabelNote('X'.repeat(40), mono, 50);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);
    for (const l of lines) expect(mono(l)).toBeLessThanOrEqual(50);
  });

  it('exactly two full lines need no "…"', () => {
    expect(wrapLabelNote('abcd efghi jklm nopqr', mono, 50)).toEqual(['abcd efghi', 'jklm nopqr']);
  });
});

describe('fitTextToWidth — the condition text beside the REGRADED tag', () => {
  it('keeps the full size when it fits', () => {
    expect(fitTextToWidth('B | SCR', monoAt, 100, 10, 7)).toEqual({ text: 'B | SCR', size: 10 });
  });

  it('shrinks in 0.5 pt steps until it fits', () => {
    // 20 chars: 10pt → 100, 9pt → 90, 8.5pt → 85.
    expect(fitTextToWidth('X'.repeat(20), monoAt, 86, 10, 7)).toEqual({ text: 'X'.repeat(20), size: 8.5 });
  });

  it('at the minimum size it cuts with "…"', () => {
    const r = fitTextToWidth('X'.repeat(40), monoAt, 70, 10, 7);
    expect(r.size).toBe(7);
    expect(r.text.endsWith('…')).toBe(true);
    expect(monoAt(r.text, 7)).toBeLessThanOrEqual(70);
  });
});
