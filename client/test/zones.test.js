import { describe, expect, it } from 'vitest';
import { moved, shiftBetween } from '../src/zones.js';

describe('reading the agenda in another zone', () => {
  it('shifts Shanghai times to Johannesburg and follows summer time', () => {
    expect(moved('1930', shiftBetween('Asia/Shanghai', 'Africa/Johannesburg', '2027-01-09'))).toBe('1330');
    expect(shiftBetween('Asia/Shanghai', 'Europe/London', '2027-07-10')).toBe(-420);
    expect(moved('0030', -360)).toBe('1830');
  });
});
