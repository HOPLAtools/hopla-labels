import type { PDFPage } from "pdf-lib";
import { rgb } from "pdf-lib";

/**
 * CODE128B bar patterns.
 * Each entry is 6 alternating widths: [bar, space, bar, space, bar, space].
 * Every symbol totals 11 modules, except STOP which is 13.
 */
const PATTERNS: number[][] = [
    [2, 1, 2, 2, 2, 2], // 0
    [2, 2, 2, 1, 2, 2], // 1
    [2, 2, 2, 2, 2, 1], // 2
    [1, 2, 1, 2, 2, 3], // 3
    [1, 2, 1, 3, 2, 2], // 4
    [1, 3, 1, 2, 2, 2], // 5
    [1, 2, 2, 2, 1, 3], // 6
    [1, 2, 2, 3, 1, 2], // 7
    [1, 3, 2, 2, 1, 2], // 8
    [2, 2, 1, 2, 1, 3], // 9
    [2, 2, 1, 3, 1, 2], // 10
    [2, 3, 1, 2, 1, 2], // 11
    [1, 1, 2, 2, 3, 2], // 12
    [1, 2, 2, 1, 3, 2], // 13
    [1, 2, 2, 2, 3, 1], // 14
    [1, 1, 3, 2, 2, 2], // 15
    [1, 2, 3, 1, 2, 2], // 16
    [1, 2, 3, 2, 2, 1], // 17
    [2, 2, 3, 2, 1, 1], // 18
    [2, 2, 1, 1, 3, 2], // 19
    [2, 2, 1, 2, 3, 1], // 20
    [2, 1, 3, 2, 1, 2], // 21
    [2, 2, 3, 1, 1, 2], // 22
    [3, 1, 2, 1, 3, 1], // 23
    [3, 1, 1, 2, 2, 2], // 24
    [3, 2, 1, 1, 2, 2], // 25
    [3, 2, 1, 2, 2, 1], // 26
    [3, 1, 2, 2, 1, 2], // 27
    [3, 2, 2, 1, 1, 2], // 28
    [3, 2, 2, 2, 1, 1], // 29
    [2, 1, 2, 1, 2, 3], // 30
    [2, 1, 2, 3, 2, 1], // 31
    [2, 3, 2, 1, 2, 1], // 32
    [1, 1, 1, 3, 2, 3], // 33
    [1, 3, 1, 1, 2, 3], // 34
    [1, 3, 1, 3, 2, 1], // 35
    [1, 1, 2, 3, 1, 3], // 36
    [1, 3, 2, 1, 1, 3], // 37
    [1, 3, 2, 3, 1, 1], // 38
    [2, 1, 1, 3, 1, 3], // 39
    [2, 3, 1, 1, 1, 3], // 40
    [2, 3, 1, 3, 1, 1], // 41
    [1, 1, 2, 1, 3, 3], // 42
    [1, 1, 2, 3, 3, 1], // 43
    [1, 3, 2, 1, 3, 1], // 44
    [1, 1, 3, 1, 2, 3], // 45
    [1, 1, 3, 3, 2, 1], // 46
    [1, 3, 3, 1, 2, 1], // 47
    [3, 1, 3, 1, 2, 1], // 48
    [2, 1, 1, 3, 3, 1], // 49
    [2, 3, 1, 1, 3, 1], // 50
    [2, 1, 3, 1, 1, 3], // 51
    [2, 1, 3, 3, 1, 1], // 52
    [2, 1, 3, 1, 3, 1], // 53
    [3, 1, 1, 1, 2, 3], // 54
    [3, 1, 1, 3, 2, 1], // 55
    [3, 3, 1, 1, 2, 1], // 56
    [3, 1, 2, 1, 1, 3], // 57
    [3, 1, 2, 3, 1, 1], // 58
    [3, 3, 2, 1, 1, 1], // 59
    [3, 1, 4, 1, 1, 1], // 60
    [2, 2, 1, 4, 1, 1], // 61
    [4, 3, 1, 1, 1, 1], // 62
    [1, 1, 1, 2, 2, 4], // 63
    [1, 1, 1, 4, 2, 2], // 64
    [1, 2, 1, 1, 2, 4], // 65
    [1, 2, 1, 4, 2, 1], // 66
    [1, 4, 1, 1, 2, 2], // 67
    [1, 4, 1, 2, 2, 1], // 68
    [1, 1, 2, 2, 1, 4], // 69
    [1, 1, 2, 4, 1, 2], // 70
    [1, 2, 2, 1, 1, 4], // 71
    [1, 2, 2, 4, 1, 1], // 72
    [1, 4, 2, 1, 1, 2], // 73
    [1, 4, 2, 2, 1, 1], // 74
    [2, 4, 1, 2, 1, 1], // 75
    [2, 2, 1, 1, 1, 4], // 76
    [4, 1, 3, 1, 1, 1], // 77
    [2, 4, 1, 1, 1, 2], // 78
    [1, 3, 4, 1, 1, 1], // 79
    [1, 1, 1, 2, 4, 2], // 80
    [1, 2, 1, 1, 4, 2], // 81
    [1, 2, 1, 2, 4, 1], // 82
    [1, 1, 4, 2, 1, 2], // 83
    [1, 2, 4, 1, 1, 2], // 84
    [1, 2, 4, 2, 1, 1], // 85
    [4, 1, 1, 2, 1, 2], // 86
    [4, 2, 1, 1, 1, 2], // 87
    [4, 2, 1, 2, 1, 1], // 88
    [2, 1, 2, 1, 4, 1], // 89
    [2, 1, 4, 1, 2, 1], // 90
    [4, 1, 2, 1, 2, 1], // 91
    [1, 1, 1, 1, 4, 3], // 92
    [1, 1, 1, 3, 4, 1], // 93
    [1, 3, 1, 1, 4, 1], // 94
    [1, 1, 4, 1, 1, 3], // 95
    [1, 1, 4, 3, 1, 1], // 96
    [4, 1, 1, 1, 1, 3], // 97
    [4, 1, 1, 3, 1, 1], // 98
    [1, 1, 3, 1, 4, 1], // 99
    [1, 1, 4, 1, 3, 1], // 100
    [3, 1, 1, 1, 4, 1], // 101
    [4, 1, 1, 1, 3, 1], // 102
    [2, 1, 1, 4, 1, 2], // 103 (START_A)
    [2, 1, 1, 2, 1, 4], // 104 (START_B)
    [2, 1, 1, 2, 3, 2], // 105 (START_C)
];

/** STOP pattern — 7 elements, 13 modules total */
const STOP_PATTERN = [2, 3, 3, 1, 1, 1, 2];

const START_B = 104;
const START_C = 105;
const CODE_B = 100; // switch to Code Set B (used from within Code Set C)

/**
 * Bar Width Reduction in pt — how much each printed black bar is narrowed
 * (centered) to compensate thermal-printer ink spread. Tuned against the
 * workshop's 203 dpi thermal label printer; [provisional] — expect to adjust
 * after real-scan feedback. 0 disables BWR.
 */
export const BAR_WIDTH_REDUCTION = 0.18;

/**
 * Encode a string into CODE128 code values: [start, ...data, checksum].
 *
 * Numeric payloads (the IMEI case) use CODE128**C**, packing two digits per
 * symbol. This roughly halves the symbol count versus Code B, which ~doubles
 * the module width at a fixed barcode width — the key fix for thermal-printer
 * scannability (dense Code B modules fuse under thermal ink spread). Any
 * non-numeric payload falls back to CODE128**B** (IMEI_PATTERN in
 * src/lib/buildLabelData.ts permits letters).
 *
 * The Code C segmentation (START_C + pairs, with a trailing CODE_B switch for
 * an odd final digit) is byte-identical to the bwip-js reference encoder, so
 * the output is verified-decodable by an independent implementation — see the
 * golden-vector tests in __tests__/barcode.test.ts.
 */
export function encode(text: string): number[] {
    if (text.length === 0) {
        throw new Error("Cannot encode an empty string as CODE128");
    }

    let codes: number[];

    if (/^[0-9]+$/.test(text)) {
        // CODE128C — two digits per symbol.
        codes = [START_C];
        const pairCount = Math.floor(text.length / 2);
        for (let i = 0; i < pairCount; i++) {
            codes.push(parseInt(text.slice(i * 2, i * 2 + 2), 10));
        }
        // Odd length: the trailing single digit switches to Code B.
        if (text.length % 2 === 1) {
            codes.push(CODE_B);
            codes.push(text.charCodeAt(text.length - 1) - 32);
        }
    } else {
        // CODE128B — full ASCII (32-127).
        codes = [START_B];
        for (let i = 0; i < text.length; i++) {
            const charCode = text.charCodeAt(i);
            if (charCode < 32 || charCode > 127) {
                throw new Error(`Character '${text[i]}' (code ${charCode}) is outside CODE128B range (32-127)`);
            }
            codes.push(charCode - 32);
        }
    }

    // Checksum: (startValue + sum(position * value)) % 103, position 1-based
    // over the data codes (start code is position 0). Subset-independent.
    let checksum = codes[0];
    for (let i = 1; i < codes.length; i++) {
        checksum += i * codes[i];
    }
    checksum = checksum % 103;
    codes.push(checksum);

    return codes;
}

/**
 * Calculate the total number of modules for the full barcode.
 * Each symbol pattern has 11 modules, STOP has 13.
 */
export function totalModules(codes: number[]): number {
    let total = 0;
    for (const code of codes) {
        const pattern = PATTERNS[code];
        for (const w of pattern) {
            total += w;
        }
    }
    // Add STOP pattern
    for (const w of STOP_PATTERN) {
        total += w;
    }
    return total;
}

/**
 * Expand encoded code values into the full alternating module-width sequence
 * (bar at even indices, space at odd), STOP appended — i.e. the exact geometry
 * drawBarcode renders. Exposed so tests can byte-compare against an independent
 * Code128 reference encoder (golden vectors in __tests__/barcode.test.ts).
 */
export function moduleWidths(codes: number[]): number[] {
    const widths: number[] = [];
    for (const code of codes) {
        widths.push(...PATTERNS[code]);
    }
    widths.push(...STOP_PATTERN);
    return widths;
}

/**
 * Draw a CODE128 barcode on a pdf-lib page.
 * Uses only drawRectangle — no external dependencies, no DOM, Workers-safe.
 *
 * @param page    - The pdf-lib PDFPage to draw on
 * @param text    - Payload to encode. All-digit strings use CODE128C; any other
 *                  ASCII (32-127) falls back to CODE128B (see encode()).
 * @param x       - X coordinate of the barcode's left edge
 * @param y       - Y coordinate of the barcode's bottom edge
 * @param width   - Total width of the barcode
 * @param height  - Height of the bars
 */
export function drawBarcode(page: PDFPage, text: string, x: number, y: number, width: number, height: number): void {
    const codes = encode(text);
    const modules = totalModules(codes);
    const moduleWidth = width / modules;
    const black = rgb(0, 0, 0);

    let currentX = x;

    // Bar Width Reduction (BWR): shrink each printed bar symmetrically to
    // compensate thermal ink spread (bars grow / white gaps shrink under heat).
    // The layout cursor still advances by the full module width, so module
    // boundaries stay exact — only the drawn rectangle is narrower, which
    // widens the adjacent white gaps and stops bars from fusing. [provisional]
    const drawBar = (bx: number, bw: number): void => {
        const w = Math.max(bw - BAR_WIDTH_REDUCTION, 0.05); // never fully erase a bar
        page.drawRectangle({
            x: bx + (bw - w) / 2,
            y,
            width: w,
            height,
            color: black,
        });
    };

    const drawPattern = (pattern: number[]): void => {
        for (let i = 0; i < pattern.length; i++) {
            const barWidth = moduleWidth * pattern[i];
            if (i % 2 === 0) {
                // Even index = bar (black)
                drawBar(currentX, barWidth);
            }
            currentX += barWidth;
        }
    };

    // Draw symbol patterns, then the STOP pattern
    for (const code of codes) {
        drawPattern(PATTERNS[code]);
    }
    drawPattern(STOP_PATTERN);
}
