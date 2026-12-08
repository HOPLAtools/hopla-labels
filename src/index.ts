// @hopla/labels — shared label-PDF core for PhoneTest + SheetCompare.
// Pure + Cloudflare-Workers-safe (pdf-lib + @pdf-lib/fontkit are peerDeps).
// BRING-YOUR-OWN-FONT: generateLabelsPdf takes the body font bytes (the package
// ships no SF Pro font — it is Apple-licensed). Logo + icons are bundled.

export {
  encode,
  drawBarcode,
  totalModules,
  moduleWidths,
  BAR_WIDTH_REDUCTION,
} from './barcode';
// wrapLabelNote: the note exactly as the label wraps it — a caller can preview the limit live.
export { generateLabelsPdf, getEsnText, wrapLabelNote, layoutLabelNote, NOTE_TIERS } from './labelGenerator';
export type { MeasureText, NoteLayout, NoteTier } from './labelGenerator';
export type { ProductLabelData } from './types';
