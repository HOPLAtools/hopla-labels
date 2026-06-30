import { describe, it, expect } from 'vitest';
import { generateLabelsPdf, BAR_WIDTH_REDUCTION } from '../index';

// The substantive coverage is barcode.test.ts (golden vectors). This is a thin
// smoke over the public surface. A full render test is intentionally omitted:
// generateLabelsPdf embeds the injected TrueType font via fontkit up-front, so
// it cannot run without a real font fixture — and the package deliberately ships
// no font (bring-your-own). Each consumer's adoption (Phases 2/3) is where the
// real render is smoked, with that app's own SF Pro bytes.
describe('@hopla/labels public API', () => {
  it('exports generateLabelsPdf as a function', () => {
    expect(typeof generateLabelsPdf).toBe('function');
  });

  it('generateLabelsPdf takes (labels, opts) — the injected-font contract', () => {
    expect(generateLabelsPdf.length).toBe(2);
  });

  it('re-exports the barcode BWR constant', () => {
    expect(typeof BAR_WIDTH_REDUCTION).toBe('number');
  });
});
