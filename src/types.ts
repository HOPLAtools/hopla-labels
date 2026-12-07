//
// PhoneTest does not have all the data Phones.Trade carries (e.g. `bestBuyers`),
// so PhoneTest passes `null` for those fields. The interface stays identical so
// the v2 promotion to @hopla/labels is a one-line move.

export interface ProductLabelData {
    imei: string;
    modelName: string;
    storageName: string;
    gradeName: string;
    networkStatus: string;
    networkAbbr: string;
    carrier: string;
    colorName: string;
    deductionAbbrevs: string;
    // From DEVICE_DB sickw table (all nullable)
    blacklistStatus: string | null;
    esnStatus: string | null;
    fmiStatus: string | null;
    icloudStatus: string | null;
    serialNumber: string | null;
    warrantyStatus: string | null;
    replacedDevice: string | null;
    batteryCycles: string | null;
    batteryCapacity: string | null;
    modelNumber: string | null;
    batteryReplaced: boolean;
    rearCamera: boolean;
    frontCamera: boolean;
    touchId: boolean;
    faceId: boolean;
    otherProblem: boolean;
    financed: string | null;
    appleCare: boolean;
    bestBuyers: string | null;
    // ── 1.2.0 — both OPTIONAL: a caller that sends neither gets the 1.1.0 label ──
    /**
     * Short free-text note printed in the band between Warranty and Battery: two lines at
     * 10 pt, wrapped by measured width, cut with "…" when longer. Empty/whitespace = nothing.
     * The caller is responsible for keeping personal or contact data out (it is printed).
     */
    notes?: string | null;
    /**
     * The device was REGRADED: the grade/deductions on this label differ from what the supplier
     * declared (supplier vs buyer — not the printer's own grading history; Robert, 2026-12-04).
     * Prints a "REGRADED" tag on the condition row.
     */
    regraded?: boolean;
}
