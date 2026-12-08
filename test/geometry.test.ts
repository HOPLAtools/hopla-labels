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

describe.skipIf(!hasTestFont)('notes on the label', () => {
  it('a short note prints one line at 7 pt, baseline 128', async () => {
    const note = texts(await page({ notes: 'Box 12' })).filter((t) => t.text === 'Box 12');
    expect(note).toEqual([{ op: 'text', text: 'Box 12', x: 7, y: 128, size: 7 }]);
  });

  it('a long note prints three lines (128, 119.5, 111), the third cut with "…"', async () => {
    const plain = texts(await page({}));
    const withNote = texts(await page({ notes: LONG_NOTE }));
    const added = withNote.filter((t) => !plain.some((p) => p.text === t.text && p.y === t.y));
    expect(added.map((t) => t.y)).toEqual([128, 119.5, 111]);
    expect(added[2].text.endsWith('…')).toBe(true);
    for (const t of added) {
      expect(t.y).toBeGreaterThanOrEqual(105);
      expect(t.y + t.size * 0.75).toBeLessThanOrEqual(136); // cap height stays under Warranty's line
    }
  });

  it('a 90-character note fits in three lines without "…"', async () => {
    expect(NINETY_NOTE).toHaveLength(90);
    const plain = texts(await page({}));
    const added = texts(await page({ notes: NINETY_NOTE })).filter(
      (t) => !plain.some((p) => p.text === t.text && p.y === t.y),
    );
    expect(added.length).toBeLessThanOrEqual(3);
    expect(added.some((t) => t.text.endsWith('…'))).toBe(false);
  });

  it('adding a note moves nothing else', async () => {
    const plain = await page({});
    const withNote = await page({ notes: LONG_NOTE });
    const others = withNote.filter((d) => !(d.op === 'text' && (d.y === 128 || d.y === 119.5 || d.y === 111)));
    expect(others).toEqual(plain);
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
