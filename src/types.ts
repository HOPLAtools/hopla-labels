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
}
