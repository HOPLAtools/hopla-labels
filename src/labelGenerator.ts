/**
 * Product label PDF generator — 50.8mm × 101.6mm (144pt × 288pt) labels, one
 * per page. Pure + Cloudflare-Workers-safe: builds the document with pdf-lib
 * only (no fs, no Buffer, no node builtins, no DOM). Returns a Uint8Array PDF.
 *
 * BRING-YOUR-OWN-FONT: the SF Pro Text font is NOT bundled (it is Apple-
 * licensed, so redistributing it standalone is restricted). The caller passes
 * the TrueType font bytes via `opts.fontBytes`; the logo + status icons (own
 * art) are embedded. The grade↔deductions separator is " | " (avoids the
 * "B- - dust" double-dash on grades that end in "-").
 */

import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFImage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { ProductLabelData } from "./types";
import { getPhonetestLogoBytes as getLogoBytes } from "./phonetest-logo";
import { drawBarcode } from "./barcode";
import {
    ICON_RED_IMEI,
    ICON_BATTERY,
    ICON_REAR_CAMERA,
    ICON_FRONT_CAMERA,
    ICON_TOUCH_ID,
    ICON_FACE_ID,
    ICON_OTHER_PROBLEM,
    ICON_APPLE_CARE,
    ICON_CHARGE_CYCLES,
    getIconBytes,
} from "./icons";

// ============================================
// Constants (all in pt — no mm at draw time)
// ============================================

const PAGE_WIDTH = 144;
const PAGE_HEIGHT = 288;
const MARGIN = 7;

// Spacing (legacy 6mm ≈ 17pt, 3mm ≈ 8.5pt, 5mm ≈ 14pt)
const LINE_STEP = 17; // space between text lines (6mm)
const SMALL_GAP = 8; // small gap before separators (3mm)
const MED_GAP = 14; // medium gap after separators (5mm)

// Font sizes
const FONT_DEFAULT = 10;
const FONT_MODEL_NUM = 8;
const FONT_IMEI = 9.4;
const FONT_FOOTER = 8;

// Icons: replaced icons slightly larger (9pt) for readability, others 7.6pt
const ICON_SZ = 7.6;
const ICON_SZ_REPLACED = 9; // larger for replaced row — more detail visible
const ICON_GAP = 2.5;

// Logo: legacy 37/3.5 × 42/3.5 mm = 10.57mm × 12mm ≈ 30pt × 34pt
const LOGO_W = 30;
const LOGO_H = 34;

const BLACK = rgb(0, 0, 0);

// Note band (1.2.0): the free band between Warranty (baseline 139) and the battery top separator
// (102). The note AUTO-SIZES (Julio, 2026-12-08, "option 1"): it prints at the largest of these
// that holds it without cutting — Robert's original 2 lines at 10 pt (baselines 125 and 112), else
// 2 lines at 8 pt, else 3 lines at 7 pt; if even that overflows the last line ends with "…".
// Offsets are baselines UNDER the Warranty line; every tier keeps its cap height under Warranty
// and its last descender above the separator.
export interface NoteTier {
    size: number;
    offsets: number[];
}
export const NOTE_TIERS: readonly NoteTier[] = [
    { size: 10, offsets: [14, 27] },
    { size: 8, offsets: [11, 21] },
    { size: 7, offsets: [11, 19.5, 28] },
];
const ELLIPSIS = "…";

// Bottom section: fixed positions in pt FROM PAGE BOTTOM
// Calculated for even visual spacing:
//   FONT_FOOTER=8pt (cap≈6pt), FONT_IMEI=9.4pt (cap≈7pt)
//   Target: ~7pt visual gap between each element
const FOOTER_TEXT_Y = 7; // "Phones.Trade" baseline
const FOOTER_SEP_Y = FOOTER_TEXT_Y + 10; // sep closer to footer text
const IMEI_TEXT_Y = FOOTER_SEP_Y + 5; // IMEI baseline just above sep
const BARCODE_BOT_Y = IMEI_TEXT_Y + 12; // barcode bottom above IMEI ascenders
const BARCODE_H = 24; // barcode bar height in pt (~8.5mm) — better scannability

// ============================================
// Helpers
// ============================================

function drawSep(page: PDFPage, y: number): void {
    page.drawLine({
        start: { x: MARGIN, y },
        end: { x: PAGE_WIDTH - MARGIN, y },
        thickness: 0.5,
        color: BLACK,
    });
}

/**
 * The one-token ESN verdict printed on the label.
 *
 * 🔴 This ends up on a PHYSICAL label handed to a counterparty, so the failure modes are not
 * symmetric: printing CLN on a bad device loses money once, printing BLK on an ambiguous one is a
 * theft accusation about someone else's handset. Precedence is worst-first, and every token must
 * be earned by a POSITIVE match — never by "it did not say clean".
 *
 * Exported for tests: it is the whole decision, and until 2026-08-18 nothing covered it, which is
 * how the three defects below survived a release.
 */
export function getEsnText(label: ProductLabelData): string {
    const bl = String(label.blacklistStatus ?? "");
    const fin = String(label.financed ?? "");
    const net = String(label.networkStatus ?? "");

    const isStolen = /stolen|lost/i.test(bl) || /stolen|lost/i.test(fin);

    // 🔴 POSITIVE match. This was `bl && !/clean/i.test(bl)` — i.e. anything that is not the word
    // "clean" — so the perfectly ordinary value 'unknown' printed BLK. `parseBlacklist` in
    // SheetCompare genuinely returns 'unknown' for a vendor value it cannot classify, and those
    // rows have reached production, so an ambiguous answer was being printed as an accusation.
    //
    // 🔴 BOTH AXES, like `isStolen` above. Reading only `bl` was an asymmetry with a real victim:
    // a handset carrying blacklistStatus 'clean' + financed 'Blacklisted' printed CLN — a CLEAN
    // sticker on a device the vendor reports stolen. The two fields are the caller's two SOURCES,
    // not two different questions; a theft or blacklist word is disqualifying wherever it arrives.
    const isBlacked = /blacklist|block/i.test(bl) || /blacklist|block/i.test(fin);

    // 🔴 The producer emits 'financed' (SheetCompare's product-labels.ts passes
    // `sickw.financed_status` straight through), never the string "true", so this branch had never
    // once rendered. `true` stays accepted for any caller still passing the old shape.
    const isFin = /financed/i.test(fin) || fin === "true";

    // 'unknown' from EITHER axis is an unknown, not a blacklist and not a clean.
    const isUnk = /unk/i.test(bl) || /unk/i.test(fin);
    const isClean = /clean/i.test(bl);
    const isUnlocked = /unlock/i.test(net);

    if (isStolen) return "STO";
    if (isBlacked) return "BLK";
    // 🔴 The debt check now runs BEFORE the unlocked-and-clean shortcut. That shortcut sat above
    // `isFin`, so a financed handset that happened to be network-unlocked printed CLN — the label
    // said "fine" about a device carrying carrier debt. The shortcut is kept (an unlocked, clean
    // device is genuinely CLN) but can no longer hide a flag.
    if (isFin) return "FIN";
    if (isUnlocked && isClean) return "CLN";
    if (isUnk) return "UNK";
    if (isClean) return "CLN";
    return "UNK";
}

function getNetwork(label: ProductLabelData): string {
    const n = label.networkStatus || label.networkAbbr || "";
    if (/us consumer/i.test(n)) return "US Consumer Cellular";
    const word = n.split(" ")[0] || "";
    // Trust pre-prettified casing when the value already has any uppercase
    // letter (e.g. "iCloud", "MDM", "GSM"). Otherwise capitalize the first
    // letter (legacy behavior for raw IDs like "unlocked" → "Unlocked"
    // when the source skips prettifyStatus for some reason).
    if (/[A-Z]/.test(word)) return word;
    return word.charAt(0).toUpperCase() + word.slice(1);
}

/** Width of a string in pt at the size the caller has in mind. */
export type MeasureText = (text: string) => number;

/**
 * The note as it prints: at most `maxLines` lines, each no wider than `maxWidth` by `measure`.
 * Whitespace and control characters collapse to single spaces; empty → []. Words fill a line
 * left to right; a word wider than a whole line is broken by characters. Text that does not
 * fit ends the last line with "…". Pure — exported for tests.
 */
function wrapNoteCore(
    raw: string | null | undefined,
    measure: MeasureText,
    maxWidth: number,
    maxLines: number,
): { lines: string[]; truncated: boolean } {
    // eslint-disable-next-line no-control-regex
    const text = String(raw ?? "").replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
    if (!text || maxLines < 1) return { lines: [], truncated: false };

    const lines: string[] = [];
    let line = "";
    let overflow = false;
    const words = text.split(" ");

    outer: for (let w = 0; w < words.length; w++) {
        let word = words[w];
        while (word) {
            const candidate = line ? `${line} ${word}` : word;
            if (measure(candidate) <= maxWidth) {
                line = candidate;
                word = "";
                break;
            }
            if (line) {
                // The word starts the next line.
                lines.push(line);
                line = "";
                if (lines.length === maxLines) {
                    overflow = true;
                    break outer;
                }
                continue;
            }
            // A single word wider than a line: take as many characters as fit.
            let n = word.length - 1;
            while (n > 1 && measure(word.slice(0, n)) > maxWidth) n--;
            lines.push(word.slice(0, n));
            word = word.slice(n);
            if (lines.length === maxLines) {
                overflow = word.length > 0 || w < words.length - 1;
                break outer;
            }
        }
    }
    if (!overflow && line) lines.push(line);
    if (overflow && lines.length > 0) {
        // Cut the last line so "…" fits after it.
        let last = lines[lines.length - 1];
        while (last && measure(`${last}${ELLIPSIS}`) > maxWidth) last = last.slice(0, -1);
        lines[lines.length - 1] = `${last.trimEnd()}${ELLIPSIS}`;
    }
    return { lines, truncated: overflow && lines.length > 0 };
}

/** The note wrapped at one size's line budget (3 lines by default, the roomiest tier). */
export function wrapLabelNote(
    raw: string | null | undefined,
    measure: MeasureText,
    maxWidth: number,
    maxLines: number = NOTE_TIERS[NOTE_TIERS.length - 1].offsets.length,
): string[] {
    return wrapNoteCore(raw, measure, maxWidth, maxLines).lines;
}

export interface NoteLayout {
    /** Font size the note prints at. */
    size: number;
    /** The lines, in order; the last ends with "…" when `truncated`. */
    lines: string[];
    /** Baseline of each line, in pt UNDER the Warranty line. */
    offsets: number[];
    /** True when even the smallest size could not hold the note. */
    truncated: boolean;
}

/**
 * Exactly what the label prints for a note: the first tier (10 pt × 2, then 8 pt × 2, then
 * 7 pt × 3) that holds it whole; the last tier otherwise, cut with "…". `measure(text, size)` is
 * the font's width of `text` at `size`. Empty note → null. Exported so a caller's live preview
 * can show the size and lines before printing.
 */
export function layoutLabelNote(
    raw: string | null | undefined,
    measure: (text: string, size: number) => number,
    maxWidth: number,
): NoteLayout | null {
    let last: NoteLayout | null = null;
    for (const tier of NOTE_TIERS) {
        const { lines, truncated } = wrapNoteCore(
            raw,
            (t) => measure(t, tier.size),
            maxWidth,
            tier.offsets.length,
        );
        if (lines.length === 0) return null;
        last = { size: tier.size, lines, offsets: tier.offsets.slice(0, lines.length), truncated };
        if (!truncated) return last;
    }
    return last;
}

// ============================================
// Main generator
// ============================================

export async function generateLabelsPdf(
    labels: ProductLabelData[],
    opts: { fontBytes: Uint8Array },
): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);

    // Body font — injected by the caller (typically SF Pro Text Regular, which
    // the package does NOT bundle; see the file header).
    const font = await doc.embedFont(opts.fontBytes);
    // Helvetica Bold for last-4 IMEI (same as legacy)
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const logo = await doc.embedPng(getLogoBytes());

    // Embed all icons upfront (re-encoded PNGs, pdf-lib compatible)
    const icons: Record<string, PDFImage> = {};
    const iconEntries: [string, string][] = [
        ["red_imei", ICON_RED_IMEI],
        ["battery", ICON_BATTERY],
        ["rear_camera", ICON_REAR_CAMERA],
        ["front_camera", ICON_FRONT_CAMERA],
        ["touch_id", ICON_TOUCH_ID],
        ["face_id", ICON_FACE_ID],
        ["other_problem", ICON_OTHER_PROBLEM],
        ["apple_care", ICON_APPLE_CARE],
        ["charge_cycles", ICON_CHARGE_CYCLES],
    ];
    for (const [key, b64v] of iconEntries) {
        icons[key] = await doc.embedPng(getIconBytes(b64v));
    }
    const ico = (k: string): PDFImage | undefined => icons[k];

    // Value column: labels left, values at this X position
    const valX = PAGE_WIDTH / 2 - MARGIN - 3;

    for (const label of labels) {
        const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

        // y tracks current position, starts at top, decrements
        let y = PAGE_HEIGHT - MARGIN;

        // ── Logo (right-aligned, top) ────────────────────────────
        const logoX = PAGE_WIDTH - MARGIN - LOGO_W;
        const logoTopY = y;
        page.drawImage(logo, {
            x: logoX,
            y: logoTopY - LOGO_H, // drawImage y = bottom edge
            width: LOGO_W,
            height: LOGO_H,
        });

        // ── Model name ───────────────────────────────────────────
        y -= 10; // small offset from top
        page.drawText(label.modelName || "", { x: MARGIN, y, size: FONT_DEFAULT, font, color: BLACK });

        // ── Storage + Network ────────────────────────────────────
        y -= LINE_STEP;
        page.drawText([label.storageName || "", getNetwork(label)].filter(Boolean).join(" "), {
            x: MARGIN,
            y,
            size: FONT_DEFAULT,
            font,
            color: BLACK,
        });

        // ── Color + Last 4 IMEI ──────────────────────────────────
        y -= LINE_STEP;
        page.drawText(label.colorName || "", { x: MARGIN, y, size: FONT_DEFAULT, font, color: BLACK });

        // Last 4 centered under logo
        const l4 = label.imei.slice(-4);
        const l4w = bold.widthOfTextAtSize(l4, FONT_DEFAULT);
        page.drawText(l4, { x: logoX + LOGO_W / 2 - l4w / 2, y, size: FONT_DEFAULT, font: bold, color: BLACK });

        // ── Separator ────────────────────────────────────────────
        y -= SMALL_GAP;
        drawSep(page, y);

        // ── Grade / Condition ────────────────────────────────────
        // " | " separator avoids the "B- - dust" double-dash artifact when
        // the grade ends in "-" (B-, C-) and the deduction joiner is " - ".
        y -= MED_GAP;
        let cond = label.gradeName || "";
        if (label.deductionAbbrevs) cond += cond ? ` | ${label.deductionAbbrevs}` : label.deductionAbbrevs;
        // 🔴 NO "regraded" mark on the label. A regraded device gets the normal label with its new
        // grade; "regraded" is shown only in the app's UI. Robert, 2026-12-07: "i have NEVER asked
        // for a REGRADED tag on the label, just in the UI, so the new label can be printed. I dont
        // want nor need the label to say it was regraded." Rejected: a black REGRADED tag on this
        // row (built in the first draft of hopla-labels#2, removed before review).
        page.drawText(cond, { x: MARGIN, y, size: FONT_DEFAULT, font, color: BLACK });

        // ── Separator ────────────────────────────────────────────
        y -= SMALL_GAP;
        drawSep(page, y);

        // ── ESN ──────────────────────────────────────────────────
        y -= LINE_STEP;
        page.drawText("ESN:", { x: MARGIN, y, size: FONT_DEFAULT, font, color: BLACK });
        page.drawText(getEsnText(label), { x: valX, y, size: FONT_DEFAULT, font, color: BLACK });

        // ── FMI ──────────────────────────────────────────────────
        y -= LINE_STEP;
        page.drawText("FMI:", { x: MARGIN, y, size: FONT_DEFAULT, font, color: BLACK });
        page.drawText(label.fmiStatus || "", { x: valX, y, size: FONT_DEFAULT, font, color: BLACK });

        // ── Replaced ─────────────────────────────────────────────
        y -= LINE_STEP;
        page.drawText("Replaced:", { x: MARGIN, y, size: FONT_DEFAULT, font, color: BLACK });
        {
            let ix = valX;
            const iy = y - 2; // icon bottom aligns near text baseline
            const di = (k: string) => {
                const img = ico(k);
                if (img) {
                    page.drawImage(img, { x: ix, y: iy, width: ICON_SZ_REPLACED, height: ICON_SZ_REPLACED });
                    ix += ICON_SZ_REPLACED + ICON_GAP;
                }
            };
            if (label.replacedDevice && !/no/i.test(label.replacedDevice)) di("red_imei");
            if (label.batteryReplaced) di("battery");
            if (label.rearCamera) di("rear_camera");
            if (label.frontCamera) di("front_camera");
            if (label.touchId) di("touch_id");
            if (label.faceId) di("face_id");
            if (label.otherProblem) di("other_problem");
        }

        // ── Warranty ─────────────────────────────────────────────
        y -= LINE_STEP;
        page.drawText("Warranty:", { x: MARGIN, y, size: FONT_DEFAULT, font, color: BLACK });
        const wt = label.warrantyStatus || "";
        page.drawText(wt, { x: valX, y, size: FONT_DEFAULT, font, color: BLACK });
        if (label.appleCare) {
            const acI = ico("apple_care");
            if (acI) {
                const wtW = font.widthOfTextAtSize(wt, FONT_DEFAULT);
                page.drawImage(acI, { x: valX + wtW + 3, y: y - 1, width: ICON_SZ, height: ICON_SZ });
            }
        }

        // ── Note (1.2.0, optional) ───────────────────────────────
        // Auto-sized note in the free band under Warranty; nothing else on the label moves.
        {
            const note = layoutLabelNote(
                label.notes,
                (t, size) => font.widthOfTextAtSize(t, size),
                PAGE_WIDTH - 2 * MARGIN,
            );
            note?.lines.forEach((text, i) => {
                page.drawText(text, { x: MARGIN, y: y - note.offsets[i], size: note.size, font, color: BLACK });
            });
        }

        // ══════════════════════════════════════════════════════════
        // Battery + Model Number — anchored above barcode
        // Positioned upward from BARCODE top
        // ══════════════════════════════════════════════════════════
        const bcTop = BARCODE_BOT_Y + BARCODE_H; // top of barcode in pt from bottom

        // Model number just above barcode. Always reserve the line (even when
        // empty) so the technician can hand-write it on the printed label and
        // the battery section below keeps a stable position.
        const mn = label.modelNumber || "";
        const bb = label.bestBuyers || "";
        const mnText = `${mn}${mn && bb ? " - " : ""}${bb}`;
        let mnY = bcTop + 4; // small gap above barcode
        if (mnText) {
            page.drawText(mnText, { x: MARGIN, y: mnY, size: FONT_MODEL_NUM, font, color: BLACK });
        }
        mnY += 4; // reserve space above the model-number line unconditionally

        // Battery section — ALWAYS rendered (label + separators) so a missing
        // capacity / cycle value leaves a blank slot the technician can fill in
        // by hand on the printed label.
        const battBotSepY = mnY + SMALL_GAP;
        drawSep(page, battBotSepY);

        const battY = battBotSepY + 11;
        page.drawText("Battery:", { x: MARGIN, y: battY, size: FONT_DEFAULT, font, color: BLACK });
        page.drawText(label.batteryCapacity || "", { x: valX, y: battY, size: FONT_DEFAULT, font, color: BLACK });
        // Cycle count (when known) drawn left of the charge-cycles icon. The
        // icon is drawn unconditionally to mark where cycles go for hand-entry.
        if (label.batteryCycles) {
            const cw = font.widthOfTextAtSize(label.batteryCycles, FONT_DEFAULT);
            page.drawText(label.batteryCycles, {
                x: PAGE_WIDTH - MARGIN - 16 - cw,
                y: battY,
                size: FONT_DEFAULT,
                font,
                color: BLACK,
            });
        }
        {
            const ci = ico("charge_cycles");
            if (ci) {
                page.drawImage(ci, { x: PAGE_WIDTH - MARGIN - 11, y: battY - 1, width: ICON_SZ, height: ICON_SZ });
            }
        }

        const battTopSepY = battY + 17;
        drawSep(page, battTopSepY);

        // ══════════════════════════════════════════════════════════
        // Bottom section — fixed positions from page bottom (pt)
        // All use raw pdf-lib Y coordinates
        // ══════════════════════════════════════════════════════════

        // Footer "PhoneTest.App"
        {
            const ft = "PhoneTest.App";
            const fw = font.widthOfTextAtSize(ft, FONT_FOOTER);
            page.drawText(ft, { x: PAGE_WIDTH / 2 - fw / 2, y: FOOTER_TEXT_Y, size: FONT_FOOTER, font, color: BLACK });
        }

        // Footer separator
        drawSep(page, FOOTER_SEP_Y);

        // IMEI text
        if (label.imei) {
            const iw = font.widthOfTextAtSize(label.imei, FONT_IMEI);
            page.drawText(label.imei, {
                x: PAGE_WIDTH / 2 - iw / 2,
                y: IMEI_TEXT_Y,
                size: FONT_IMEI,
                font,
                color: BLACK,
            });
        }

        // Barcode
        if (label.imei) {
            drawBarcode(page, label.imei, MARGIN, BARCODE_BOT_Y, PAGE_WIDTH - 2 * MARGIN, BARCODE_H);
        }
    }

    return new Uint8Array(await doc.save());
}
