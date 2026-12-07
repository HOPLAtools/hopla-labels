import { describe, it, expect } from 'vitest';
import { recordDraws, hasTestFont, FULL_LABEL, type Draw } from './recordDraws';
import type { ProductLabelData } from '../src/types';

// 🔴 A PHYSICAL label: the two new optional fields must stay inside their own space and never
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

describe.skipIf(!hasTestFont)('the REGRADED tag', () => {
  it('draws a black tag with white "REGRADED" at the right edge of the condition row', async () => {
    const p = await page({ regraded: true });
    const tagText = texts(p).find((t) => t.text === 'REGRADED');
    expect(tagText).toBeDefined();
    expect(tagText!.size).toBe(6);
    const rects = p.filter((d): d is Extract<Draw, { op: 'rect' }> => d.op === 'rect');
    const tag = rects.find((r) => r.y === 213 && r.h === 9);
    expect(tag).toBeDefined();
    expect(tag!.x + tag!.w).toBeCloseTo(137, 3); // right margin
    // Between the two separators around the condition row (229 and 207).
    expect(tag!.y).toBeGreaterThan(207);
    expect(tag!.y + tag!.h).toBeLessThan(229);
  });

  it('keeps the condition text at 10 pt when it fits beside the tag', async () => {
    const cond = texts(await page({ regraded: true })).find((t) => t.y === 215 && t.text.startsWith('B'));
    expect(cond).toEqual({ op: 'text', text: 'B | SCR - BAT', x: 7, y: 215, size: 10 });
  });

  it('shrinks a long condition text so it never runs under the tag', async () => {
    const p = await page({ regraded: true, deductionAbbrevs: 'SCR - BAT - CAM - FID - BCK - LCD' });
    const tag = p.find((d): d is Extract<Draw, { op: 'rect' }> => d.op === 'rect' && d.y === 213)!;
    const cond = texts(p).find((t) => t.y === 215 && t.text.startsWith('B'))!;
    expect(cond.size).toBeLessThan(10);
    expect(cond.size).toBeGreaterThanOrEqual(7);
    expect(tag.x).toBeGreaterThan(cond.x); // tag is to the right of the text start
  });

  it('adding the tag changes only the condition row', async () => {
    const plain = await page({});
    const tagged = await page({ regraded: true });
    const strip = (ds: Draw[]) =>
      ds.filter((d) => !((d.op === 'text' && d.y >= 213 && d.y <= 222) || (d.op === 'rect' && d.y === 213)));
    expect(strip(tagged)).toEqual(strip(plain));
  });
});
