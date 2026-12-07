// Records every drawing call `generateLabelsPdf` makes, per page, by spying on
// pdf-lib's PDFPage methods. Lets tests pin the label's geometry (what is drawn,
// where) without a PDF text extractor.
//
// Needs a real TrueType font: the package ships none (bring-your-own-font), so
// these tests use macOS's Arial and are skipped where it is missing. The font
// changes text widths, so the baseline fixture is only valid with that file.
import fs from 'node:fs';
import { vi } from 'vitest';
import { PDFPage } from 'pdf-lib';
import { generateLabelsPdf } from '../src/index';
import type { ProductLabelData } from '../src/types';

export const TEST_FONT = '/System/Library/Fonts/Supplemental/Arial.ttf';
export const hasTestFont = fs.existsSync(TEST_FONT);

export type Draw =
  | { op: 'text'; text: string; x: number; y: number; size: number }
  | { op: 'line'; x1: number; y1: number; x2: number; y2: number }
  | { op: 'image'; x: number; y: number; w: number; h: number }
  | { op: 'rect'; x: number; y: number; w: number; h: number };

const r = (n: number | undefined) => Math.round((n ?? 0) * 1000) / 1000;

export async function recordDraws(labels: ProductLabelData[]): Promise<Draw[][]> {
  const pages = new Map<PDFPage, Draw[]>();
  const push = (page: PDFPage, d: Draw) => {
    if (!pages.has(page)) pages.set(page, []);
    pages.get(page)!.push(d);
  };
  const spies = [
    vi.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (this: PDFPage, text, o: any = {}) {
      push(this, { op: 'text', text, x: r(o.x), y: r(o.y), size: r(o.size) });
    }),
    vi.spyOn(PDFPage.prototype, 'drawLine').mockImplementation(function (this: PDFPage, o: any) {
      push(this, { op: 'line', x1: r(o.start.x), y1: r(o.start.y), x2: r(o.end.x), y2: r(o.end.y) });
    }),
    vi.spyOn(PDFPage.prototype, 'drawImage').mockImplementation(function (this: PDFPage, _img, o: any = {}) {
      push(this, { op: 'image', x: r(o.x), y: r(o.y), w: r(o.width), h: r(o.height) });
    }),
    vi.spyOn(PDFPage.prototype, 'drawRectangle').mockImplementation(function (this: PDFPage, o: any = {}) {
      push(this, { op: 'rect', x: r(o.x), y: r(o.y), w: r(o.width), h: r(o.height) });
    }),
  ];
  try {
    await generateLabelsPdf(labels, { fontBytes: new Uint8Array(fs.readFileSync(TEST_FONT)) });
  } finally {
    for (const s of spies) s.mockRestore();
  }
  return [...pages.values()];
}

/** A fully filled label with made-up values (no real device). */
export const FULL_LABEL: ProductLabelData = {
  imei: '000000000000017',
  modelName: 'iPhone 13 Pro',
  storageName: '128GB',
  gradeName: 'B',
  networkStatus: 'Unlocked',
  networkAbbr: 'UNL',
  carrier: 'Unlocked',
  colorName: 'Graphite',
  deductionAbbrevs: 'SCR - BAT',
  blacklistStatus: 'Clean',
  esnStatus: 'Clean',
  fmiStatus: 'OFF',
  icloudStatus: 'Clean',
  serialNumber: 'TESTSERIAL01',
  warrantyStatus: 'Expired',
  replacedDevice: 'No',
  batteryCycles: '412',
  batteryCapacity: '86%',
  modelNumber: 'MLTP3LL/A',
  batteryReplaced: true,
  rearCamera: false,
  frontCamera: true,
  touchId: false,
  faceId: false,
  otherProblem: false,
  financed: null,
  appleCare: true,
  bestBuyers: 'Buyer A',
};

/** A sparse label: most optional values empty. */
export const SPARSE_LABEL: ProductLabelData = {
  ...FULL_LABEL,
  gradeName: 'A',
  deductionAbbrevs: '',
  warrantyStatus: null,
  batteryCycles: null,
  batteryCapacity: null,
  modelNumber: null,
  batteryReplaced: false,
  frontCamera: false,
  appleCare: false,
  bestBuyers: null,
};
