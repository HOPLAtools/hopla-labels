import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import { recordDraws, hasTestFont, FULL_LABEL, SPARSE_LABEL } from './recordDraws';

// 🔴 1.2.0 adds two OPTIONAL fields (`notes`, `regraded`). A caller that sends
// neither must get exactly the 1.1.0 label: same texts, same places, same order.
// The fixture was recorded from the 1.1.0 generator (commit c273be4) before any
// 1.2.0 change. Regenerate it ONLY from 1.1.0 code: UPDATE_BASELINE=1 on c273be4.
const FIXTURE = new URL('./fixtures/labels-1.1.0.draws.json', import.meta.url);

describe.skipIf(!hasTestFont)('labels without notes or regraded print exactly as 1.1.0', () => {
  it('matches the 1.1.0 draw calls for a full and a sparse label', async () => {
    const draws = await recordDraws([FULL_LABEL, SPARSE_LABEL]);
    if (process.env.UPDATE_BASELINE === '1') {
      fs.writeFileSync(FIXTURE, JSON.stringify(draws, null, 1) + '\n');
    }
    const baseline = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    expect(draws).toEqual(baseline);
  });

  it('treats empty notes and regraded=false like absent fields', async () => {
    const plain = await recordDraws([FULL_LABEL]);
    const explicit = await recordDraws([{ ...FULL_LABEL, notes: '   ', regraded: false } as typeof FULL_LABEL]);
    expect(explicit).toEqual(plain);
    const nulled = await recordDraws([{ ...FULL_LABEL, notes: null } as typeof FULL_LABEL]);
    expect(nulled).toEqual(plain);
  });
});
