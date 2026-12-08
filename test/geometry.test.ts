import { describe, it, expect } from 'vitest';
import { recordDraws, hasTestFont, FULL_LABEL, type Draw } from './recordDraws';
import type { ProductLabelData } from '../src/types';

// 🔴 A PHYSICAL label: the new optional note must stay inside its own space and never
// move anything else. Geometry from Julio's plan `regrade-and-label-notes` (Task L1): the note
// lives between Warranty (baseline 139) and the battery top separator (102) — no note text
// below y = 105 or above y = 136. Format (Julio, 2026-12-08): up to 3 lines at 7 pt.

const texts = (page: Draw[]) => page.filter((d): d is Extract<Draw, { op: 'text' }> => d.op === 'text');
const LONG_NOTE =
  'Charger and original box included, small mark on the back glass, ask lot A before shipping out, ' +
  'second box in the warehouse, customer wants the cable too, check again on Monday';
// 90 characters — the desktop's limit: must fit in the three lines WITHOUT being cut.
const NINETY_NOTE = 'Replaced screen, original box missing, no charger, no cable, small dent on corner abc 1234';

async function page(label: Partial<ProductLabelData>): Promise<Draw[]> {
  const [p] = await recordDraws([{ ...FULL_LABEL, ...label } as ProductLabelData]);
  return p;
}

const MEDIUM_NOTE = 'Screen replaced, charger and original box included, lot A'; // 56 chars
const added = (plain: Draw[], withNote: Draw[]) =>
  texts(withNote).filter((t) => !texts(plain).some((p) => p.text === t.text && p.y === t.y));

describe.skipIf(!hasTestFont)('notes on the label — auto-size (10 pt → 8 pt → 7 pt)', () => {
  it('a short note prints at 10 pt, baseline 125 — Robert\'s original layout', async () => {
    const note = texts(await page({ notes: 'Box 12' })).filter((t) => t.text === 'Box 12');
    expect(note).toEqual([{ op: 'text', text: 'Box 12', x: 7, y: 125, size: 10 }]);
  });

  it('a note that fits 2 lines at 10 pt keeps both lines at 125 and 112', async () => {
    const out = added(await page({}), await page({ notes: 'Charger in the original box, lot A' }));
    expect(out.map((t) => [t.y, t.size])).toEqual([[125, 10], [112, 10]]);
  });

  it('a medium note (~56 chars) prints 2 lines at 8 pt', async () => {
    expect(MEDIUM_NOTE.length).toBeGreaterThan(50);
    const out = added(await page({}), await page({ notes: MEDIUM_NOTE }));
    expect(out.map((t) => [t.y, t.size])).toEqual([[128, 8], [118, 8]]);
    expect(out.some((t) => t.text.endsWith('…'))).toBe(false);
  });

  it('a 90-character note prints 3 lines at 7 pt, uncut', async () => {
    expect(NINETY_NOTE).toHaveLength(90);
    const out = added(await page({}), await page({ notes: NINETY_NOTE }));
    expect(out.map((t) => [t.y, t.size])).toEqual([[128, 7], [119.5, 7], [111, 7]]);
    expect(out.some((t) => t.text.endsWith('…'))).toBe(false);
  });

  it('a note too long even for 3 lines at 7 pt ends with "…"', async () => {
    const out = added(await page({}), await page({ notes: LONG_NOTE }));
    expect(out).toHaveLength(3);
    expect(out[2].text.endsWith('…')).toBe(true);
  });

  it('every tier stays inside the band (105 ≤ baseline, cap height under Warranty)', async () => {
    for (const notes of ['Box 12', 'Charger in the original box, lot A', MEDIUM_NOTE, NINETY_NOTE, LONG_NOTE]) {
      for (const t of added(await page({}), await page({ notes }))) {
        expect(t.y).toBeGreaterThanOrEqual(105);
        expect(t.y + t.size * 0.75).toBeLessThanOrEqual(136);
      }
    }
  });

  it('adding a note moves nothing else', async () => {
    const plain = await page({});
    for (const notes of ['Box 12', MEDIUM_NOTE, NINETY_NOTE, LONG_NOTE]) {
      const withNote = await page({ notes });
      const extra = added(plain, withNote);
      const others = withNote.filter((d) => !extra.includes(d as never));
      expect(others).toEqual(plain);
    }
  });
});

describe.skipIf(!hasTestFont)('a regraded device prints the normal label — never a "regraded" mark', () => {
  // Robert, 2026-12-07: "I dont want nor need the label to say it was regraded." The new grade
  // is the only difference. Rejected: a REGRADED tag on the condition row (first draft of #2).
  it('a stray `regraded` flag from a caller changes nothing on the label', async () => {
    const plain = await page({ gradeName: 'C' });
    const flagged = await page({ gradeName: 'C', regraded: true } as Partial<ProductLabelData>);
    expect(flagged).toEqual(plain);
    expect(texts(flagged).some((t) => /regrad/i.test(t.text))).toBe(false);
  });
});
