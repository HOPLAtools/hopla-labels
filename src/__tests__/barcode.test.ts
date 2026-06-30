import { describe, it, expect, vi } from 'vitest';
import type { PDFPage } from 'pdf-lib';
import { encode, totalModules, moduleWidths, drawBarcode, BAR_WIDTH_REDUCTION } from '../barcode';

// CODE128 code values used by the encoder.
const START_B = 104;
const START_C = 105;
const CODE_B = 100;

// Independent reference checksum: (start + Σ position×value) % 103, recomputed
// here from scratch so a bug in barcode.ts's own checksum can't hide one.
function refChecksum(codes: number[]): number {
    let sum = codes[0];
    for (let i = 1; i < codes.length; i++) sum += i * codes[i];
    return sum % 103;
}

describe('encode() — CODE128 subset selection', () => {
    it('encodes an even-length numeric payload with CODE128C (START_C + pairs)', () => {
        const codes = encode('490154203237'); // 12 digits → 6 pairs
        expect(codes[0]).toBe(START_C);
        // 49 01 54 20 32 37
        expect(codes.slice(1, 7)).toEqual([49, 1, 54, 20, 32, 37]);
        expect(codes).not.toContain(CODE_B); // no subset switch for even length
        // 8 symbols (START_C + 6 pairs + checksum) × 11 + STOP 13 = 101
        expect(totalModules(codes)).toBe(8 * 11 + 13);
    });

    it('encodes an odd-length numeric payload as START_C + pairs + CODE_B + last digit', () => {
        const codes = encode('490154203237518'); // 15 digits
        expect(codes[0]).toBe(START_C);
        // first 14 digits as 7 pairs
        expect(codes.slice(1, 8)).toEqual([49, 1, 54, 20, 32, 37, 51]);
        // then switch to Code B for the trailing '8' (value '8'.charCode - 32 = 24)
        expect(codes[8]).toBe(CODE_B);
        expect(codes[9]).toBe('8'.charCodeAt(0) - 32);
        // density win: 11 symbols × 11 + 13 = 134, well under the old all-B 200
        expect(totalModules(codes)).toBe(134);
        expect(totalModules(codes)).toBeLessThan(200);
    });

    it('falls back to CODE128B for any non-numeric payload', () => {
        const codes = encode('35XYZ12345678');
        expect(codes[0]).toBe(START_B);
        // 'X'.charCode(88) - 32 = 56 appears; no Code-C pair packing
        expect(codes[1]).toBe('3'.charCodeAt(0) - 32);
        // all-B module count: (1 start + 13 chars + 1 checksum) × 11 + 13 = 178
        expect(totalModules(codes)).toBe((1 + 13 + 1) * 11 + 13);
    });

    it('throws on an empty payload', () => {
        expect(() => encode('')).toThrow(/empty/i);
    });

    it('throws on a character outside the CODE128B range', () => {
        expect(() => encode('AB\x00CD')).toThrow(/outside CODE128B range/);
    });

    it("computes a checksum matching an independent recomputation", () => {
        for (const sample of ['490154203237', '490154203237518', '35XYZ12345678']) {
            const codes = encode(sample);
            const body = codes.slice(0, -1);
            expect(codes[codes.length - 1]).toBe(refChecksum(body));
        }
    });
});

// ── GOLDEN VECTORS ─────────────────────────────────────────────────────────
// Source: bwip-js@4 `bwipjs.raw('code128', <input>)[0].sbs` — an independent,
// widely-used Code128 implementation. Generated once in a throwaway scratchpad
// script (bwip-js is NOT a project dependency). These pin the full module-width
// sequence so START_C (PATTERNS[105]), the high pair values 95-99, and the
// CODE_B subset switch — none exercised by the production Code-B path — are
// proven byte-identical to a compliant encoder. A green match here means a
// standards-compliant scanner can decode the symbol; only the physical print
// density still needs the on-printer check.
describe('encode() — golden vectors vs bwip-js reference', () => {
    it('matches the reference for an even-length payload hitting pair values 95-99', () => {
        // '049596979899' → pairs 04 95 96 97 98 99 (exercises PATTERNS[95..99])
        const GOLDEN_EVEN = [
            2, 1, 1, 2, 3, 2, 1, 2, 1, 3, 2, 2, 1, 1, 4, 1, 1, 3, 1, 1, 4, 3, 1, 1,
            4, 1, 1, 1, 1, 3, 4, 1, 1, 3, 1, 1, 1, 1, 3, 1, 4, 1, 4, 1, 1, 1, 3, 1,
            2, 3, 3, 1, 1, 1, 2,
        ];
        expect(moduleWidths(encode('049596979899'))).toEqual(GOLDEN_EVEN);
    });

    it('matches the reference for an odd-length 15-digit IMEI', () => {
        // '490154203237518' → START_C + 7 pairs + CODE_B + '8' + checksum
        const GOLDEN_ODD = [
            2, 1, 1, 2, 3, 2, 2, 1, 1, 3, 3, 1, 2, 2, 2, 1, 2, 2, 3, 1, 1, 1, 2, 3,
            2, 2, 1, 2, 3, 1, 2, 3, 2, 1, 2, 1, 1, 3, 2, 1, 1, 3, 2, 1, 3, 1, 1, 3,
            1, 1, 4, 1, 3, 1, 3, 1, 1, 2, 2, 2, 1, 1, 1, 3, 4, 1, 2, 3, 3, 1, 1, 1,
            2,
        ];
        expect(moduleWidths(encode('490154203237518'))).toEqual(GOLDEN_ODD);
    });
});

describe('drawBarcode() — Bar Width Reduction', () => {
    const BWR = BAR_WIDTH_REDUCTION;

    it('draws one rectangle per bar, each narrowed by BWR, all within bounds', () => {
        const rects: Array<{ x: number; y: number; width: number; height: number }> = [];
        const page = {
            drawRectangle: vi.fn((opts) => rects.push(opts)),
        } as unknown as PDFPage;

        const TEXT = '490154203237518';
        const WIDTH = 130;
        const HEIGHT = 24;
        drawBarcode(page, TEXT, 0, 0, WIDTH, HEIGHT);

        const widths = moduleWidths(encode(TEXT));
        const totalMods = widths.reduce((a, b) => a + b, 0);
        const moduleWidth = WIDTH / totalMods;
        const barUnits = widths.filter((_, i) => i % 2 === 0); // bars at even indices

        // One rectangle per bar element.
        expect(rects).toHaveLength(barUnits.length);

        // Each rectangle is BWR narrower than its module footprint (centered),
        // height untouched, and contained within [0, WIDTH].
        rects.forEach((r, i) => {
            const expectedFull = barUnits[i] * moduleWidth;
            const expectedW = Math.max(expectedFull - BWR, 0.05);
            expect(r.width).toBeCloseTo(expectedW, 6);
            expect(r.height).toBe(HEIGHT);
            expect(r.x).toBeGreaterThanOrEqual(0);
            expect(r.x + r.width).toBeLessThanOrEqual(WIDTH + 1e-6);
        });

        // BWR genuinely shrinks ink: total drawn width < total bar footprint.
        const drawnInk = rects.reduce((a, r) => a + r.width, 0);
        const fullInk = barUnits.reduce((a, u) => a + u * moduleWidth, 0);
        expect(drawnInk).toBeLessThan(fullInk);
    });
});
