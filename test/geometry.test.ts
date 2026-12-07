import { describe, it, expect } from 'vitest';
import { recordDraws, hasTestFont, FULL_LABEL, type Draw } from './recordDraws';
import type { ProductLabelData } from '../src/types';

// 🔴 A PHYSICAL label: the new optional note must stay inside its own space and never
// move anything else. Geometry from Julio's plan `regrade-and-label-notes` (Task L1): the note
// lives between Warranty (baseline 139) and the battery top separator (102) — no note text
// below y = 105 or above y = 136.

const texts = (page: Draw[]) => page.filter((d): d is Extract<Draw, { op: 'text' }> => d.op === 'text');
const LONG_NOTE =
  'Charger and original box included, small mark on the back glass, ask lot A before shipping out';

async function page(label: Partial<ProductLabelData>): Promise<Draw[]> {
  const [p] = await recordDraws([{ ...FULL_LABEL, ...label } as ProductLabelData]);
  return p;
}

describe.skipIf(!hasTestFont)('notes on the label', () => {
  it('a short note prints one line at 10 pt, baseline 125', async () => {
    const note = texts(await page({ notes: 'Box 12' })).filter((t) => t.text === 'Box 12');
    expect(note).toEqual([{ op: 'text', text: 'Box 12', x: 7, y: 125, size: 10 }]);
  });

  it('a long note prints two lines (125 and 112), the second cut with "…"', async () => {
    const plain = texts(await page({}));
    const withNote = texts(await page({ notes: LONG_NOTE }));
    const added = withNote.filter((t) => !plain.some((p) => p.text === t.text && p.y === t.y));
    expect(added.map((t) => t.y)).toEqual([125, 112]);
    expect(added[1].text.endsWith('…')).toBe(true);
    for (const t of added) {
      expect(t.y).toBeGreaterThanOrEqual(105);
      expect(t.y + t.size * 0.75).toBeLessThanOrEqual(136); // cap height stays under Warranty's line
    }
  });

  it('adding a note moves nothing else', async () => {
    const plain = await page({});
    const withNote = await page({ notes: LONG_NOTE });
    const others = withNote.filter((d) => !(d.op === 'text' && (d.y === 125 || d.y === 112)));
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
