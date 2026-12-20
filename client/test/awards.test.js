import { describe, expect, it } from 'vitest';
import { parseAwards } from '../src/awards.js';
import { fromClubCentral } from '../src/roster.js';
import { awardsFrom, matchMember, matchName, withAwards } from '../src/achievements.js';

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

describe('the achievements report', () => {
  const rows = [['Report'], ['Club', 'Award', 'Date', 'Member'], ['00000011', 'PM2', '09/28/2026', 'Ann B. Lee, DTM'], ['11', 'DTM', '09/28/2026', 'Ann Lee'], ['99', 'PM1', '09/28/2026', 'Ann Lee']];
  it('keeps path awards of the one club and puts them on the matching person', () => {
    const list = awardsFrom(rows, '11');
    expect(list).toEqual([{ name: 'Ann B. Lee, DTM', path: 'Presentation Mastery', level: 2, date: '2026-09-28' }]);
    const to = matchName(list[0].name, ['Ann Lee', 'Bo Dube']);
    expect(withAwards([{ name: to }], list.map((a) => ({ ...a, to })))[0].awards).toEqual([{ path: 'Presentation Mastery', level: 2, date: '2026-09-28' }]);
    expect([matchName('Anne Lee', ['Ann Lee']), matchName('Cy Moyo', ['Ann Lee'])]).toEqual(['Ann Lee', '']);
  });
});

describe('a row with no name', () => {
  it('is matched by the member number', () => {
    const list = awardsFrom([['Award', 'Date', 'Member'], ['PI1', '09/02/2026', '01234567 - Name unavailable']]);
    expect(matchMember(list[0], [{ name: 'Ann Lee', member_no: '1234567' }])).toBe('Ann Lee');
  });
});
