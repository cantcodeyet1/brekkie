import { describe, expect, it } from 'vitest';
import { parseAwards } from '../src/awards.js';
import { fromClubCentral } from '../src/roster.js';

describe('pasted awards', () => {
  it('reads name, code, level and a month/day/year date, and flags what it cannot read', () => {
    expect(parseAwards('Ann Lee, PM1, 09/28/2026\n\nBo\tip5\t7/3/2026\nnonsense')).toEqual([
      { line: 'Ann Lee, PM1, 09/28/2026', ok: true, name: 'Ann Lee', path: 'Presentation Mastery', level: 1, date: '2026-09-28' },
      { line: 'Bo\tip5\t7/3/2026', ok: true, name: 'Bo', path: 'Innovative Planning', level: 5, date: '2026-07-03' },
      { line: 'nonsense', ok: false },
    ]);
  });
});

describe('roster rows that are not paid up', () => {
  it('are left unticked', () => {
    const rows = fromClubCentral('Name,Paid Until,status (*)\nA,3/31/2999,PAID\nB,3/31/2000,PAID\nC,3/31/2999,UNPAID\nD,,');
    expect(rows.map((r) => r.on)).toEqual([true, false, false, true]);
  });
});
