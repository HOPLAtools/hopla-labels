import { describe, it, expect } from 'vitest';
import { wrapLabelNote, layoutLabelNote } from '../index';

// Fixed-width measure: every character is 5 pt, so a 50 pt line holds 10 characters.
const mono = (s: string) => s.length * 5;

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

  it('wraps on words over up to three lines', () => {
    expect(wrapLabelNote('Charger in the box', mono, 50)).toEqual(['Charger in', 'the box']);
    expect(wrapLabelNote('Charger in the box lot A', mono, 50)).toEqual(['Charger in', 'the box', 'lot A']);
  });

  it('cuts a note longer than three lines with "…" on line 3, within the width', () => {
    const lines = wrapLabelNote('one two three four five six seven eight nine ten eleven', mono, 50);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe('one two');
    expect(lines[2].endsWith('…')).toBe(true);
    for (const l of lines) expect(mono(l)).toBeLessThanOrEqual(50);
  });

  it('breaks a word wider than a line by characters', () => {
    expect(wrapLabelNote('ABCDEFGHIJKLMNO', mono, 50)).toEqual(['ABCDEFGHIJ', 'KLMNO']);
  });

  it('a very long single word is cut with "…" and never exceeds the width', () => {
    const lines = wrapLabelNote('X'.repeat(60), mono, 50);
    expect(lines).toHaveLength(3);
    expect(lines[2].endsWith('…')).toBe(true);
    for (const l of lines) expect(mono(l)).toBeLessThanOrEqual(50);
  });

  it('exactly three full lines need no "…"', () => {
    expect(wrapLabelNote('abcd efghi jklm nopqr stuvw', mono, 50)).toEqual(['abcd efghi', 'jklm nopqr', 'stuvw']);
  });
});

describe('layoutLabelNote — which size prints (10 pt → 8 pt → 7 pt)', () => {
  // 0.5 pt per character per point of font size: 130 pt line = 26 chars at 10 pt, 32 at 8 pt, 37 at 7 pt.
  const m = (t: string, size: number) => t.length * size * 0.5;
  const W = 130;

  it('empty → null', () => {
    expect(layoutLabelNote('  ', m, W)).toBeNull();
    expect(layoutLabelNote(null, m, W)).toBeNull();
  });
  it('short → 10 pt, Robert\'s baselines 14 / 27', () => {
    expect(layoutLabelNote('Box 12', m, W)).toEqual({ size: 10, lines: ['Box 12'], offsets: [14], truncated: false });
    const two = layoutLabelNote('Charger in the box, lot A and more', m, W)!;
    expect(two.size).toBe(10);
    expect(two.offsets).toEqual([14, 27]);
  });
  it('medium → 8 pt over 2 lines', () => {
    const l = layoutLabelNote(['a', 'b', 'c'].map((c) => c.repeat(14)).join(' '), m, W)!;
    expect(l.size).toBe(8);
    expect(l.lines).toHaveLength(2);
    expect(l.truncated).toBe(false);
  });
  it('long → 7 pt over 3 lines', () => {
    const l = layoutLabelNote('w'.repeat(30) + ' ' + 'x'.repeat(30) + ' ' + 'y'.repeat(30), m, W)!;
    expect(l.size).toBe(7);
    expect(l.lines).toHaveLength(3);
    expect(l.truncated).toBe(false);
  });
  it('overflow at 7 pt → "…" on the last line, truncated', () => {
    const l = layoutLabelNote('word '.repeat(60), m, W)!;
    expect(l.size).toBe(7);
    expect(l.truncated).toBe(true);
    expect(l.lines[2].endsWith('…')).toBe(true);
    for (const t of l.lines) expect(m(t, 7)).toBeLessThanOrEqual(W);
  });
});
