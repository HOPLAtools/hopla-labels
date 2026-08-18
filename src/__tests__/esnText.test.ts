import { describe, it, expect } from 'vitest';
import { getEsnText } from '../index';
import type { ProductLabelData } from '../types';

// getEsnText decides the one token printed on a PHYSICAL label handed to a counterparty, and
// nothing covered it until 2026-08-18 — which is how three defects shipped in 1.0.0. The values
// below are the real ones its producer emits: SheetCompare's product-labels.ts passes
// `sickw.blacklist_status` ('clean' | 'blacklisted' | 'unknown'), `sickw.financed_status`
// ('financed' | 'clean' | null, and the carrier's own verdict since the iFreeiCloud integration)
// and `network_status` ('locked' | 'unlocked' | 'icloud').
const label = (over: Partial<ProductLabelData>): ProductLabelData =>
  ({ blacklistStatus: null, financed: null, networkStatus: '', ...over }) as ProductLabelData;

describe('getEsnText — the three defects fixed in 1.0.1', () => {
  it("🔴 'unknown' is UNK, not BLK — an ambiguous answer is not a theft accusation", () => {
    // Was: isBlacked = bl && !/clean/i.test(bl), so ANY non-clean value printed BLK.
    // parseBlacklist really does return 'unknown', and such rows have reached production.
    expect(getEsnText(label({ blacklistStatus: 'unknown' }))).toBe('UNK');
  });

  it("🔴 'financed' prints FIN — the branch tested fin === 'true' and never once fired", () => {
    expect(getEsnText(label({ blacklistStatus: 'clean', financed: 'financed' }))).toBe('FIN');
  });

  it('🔴 a financed handset that is network-unlocked still prints FIN, not CLN', () => {
    // The unlocked-and-clean shortcut sat ABOVE the debt check and hid it.
    expect(
      getEsnText(label({ blacklistStatus: 'clean', financed: 'financed', networkStatus: 'unlocked' })),
    ).toBe('FIN');
  });
});

describe('getEsnText — precedence is worst-first', () => {
  it.each([
    // [blacklistStatus, financed, networkStatus, expected]
    ['blacklisted', null, 'locked', 'BLK'],
    ['Lost or Stolen', null, 'locked', 'STO'], // theft outranks blacklist
    ['clean', 'Lost or Stolen', 'locked', 'STO'], // …from either axis
    ['blacklisted', 'financed', 'locked', 'BLK'], // blacklist outranks debt
    ['clean', 'financed', 'locked', 'FIN'],
    ['clean', 'unknown', 'locked', 'UNK'], // unknown debt is not clean
    ['clean', 'clean', 'locked', 'CLN'],
    ['clean', null, 'unlocked', 'CLN'],
    ['clean', null, 'locked', 'CLN'],
  ])('bl=%s fin=%s net=%s -> %s', (bl, fin, net, expected) => {
    expect(getEsnText(label({ blacklistStatus: bl, financed: fin, networkStatus: net }))).toBe(expected);
  });
});

describe('getEsnText — absence and legacy shapes', () => {
  it('prints UNK when nothing is known — silence is not a clean bill of health', () => {
    expect(getEsnText(label({}))).toBe('UNK');
  });

  it("still accepts the legacy 'true' any older caller may pass", () => {
    expect(getEsnText(label({ blacklistStatus: 'clean', financed: 'true' }))).toBe('FIN');
  });

  it('is case-insensitive — vendors are not consistent about casing', () => {
    expect(getEsnText(label({ blacklistStatus: 'CLEAN' }))).toBe('CLN');
    expect(getEsnText(label({ blacklistStatus: 'BLACKLISTED' }))).toBe('BLK');
    expect(getEsnText(label({ blacklistStatus: 'clean', financed: 'FINANCED' }))).toBe('FIN');
  });
});

describe('getEsnText — 1.1.0: a blacklist word disqualifies from either axis', () => {
  it('🔴 blacklistStatus clean + financed Blacklisted is BLK, not CLN', () => {
    // The live device that exposed this: SheetCompare IMEI 353137101408311 reads
    // blacklist_status='clean', financed_status='Blacklisted', esn_status='Lost or Stolen'.
    // isStolen already tested both fields; isBlacked tested only the first, so the theft word
    // was discarded and the sticker said CLEAN.
    expect(getEsnText(label({ blacklistStatus: 'clean', financed: 'Blacklisted', networkStatus: 'locked' }))).toBe(
      'BLK',
    );
  });

  it('a blocked verdict on the finance axis also disqualifies', () => {
    expect(getEsnText(label({ blacklistStatus: 'clean', financed: 'Blocked' }))).toBe('BLK');
  });

  it('does not disturb the ordinary cases', () => {
    expect(getEsnText(label({ blacklistStatus: 'clean', financed: 'financed' }))).toBe('FIN');
    expect(getEsnText(label({ blacklistStatus: 'clean', financed: 'clean' }))).toBe('CLN');
  });
});
