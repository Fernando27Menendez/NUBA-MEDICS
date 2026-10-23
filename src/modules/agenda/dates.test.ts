import { expect, it } from 'vitest';
import { mondayOf, weekDays, addDays } from './dates';
it('keeps a Monday-to-Sunday week across month and year boundaries', () => {
  expect(mondayOf('2027-01-03')).toBe('2026-12-28');
  expect(weekDays('2027-01-03')).toEqual(['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
});
