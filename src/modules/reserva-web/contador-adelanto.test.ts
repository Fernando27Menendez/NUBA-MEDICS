import { expect, it } from 'vitest';
import { segundosRestantes } from './contador-adelanto';
it('counts from server time, resumes with the remaining duration and never goes negative', () => {
  const expires = '2026-10-06T20:15:00Z';
  expect(segundosRestantes(expires, '2026-10-06T20:00:00Z', 0)).toBe(900);
  expect(segundosRestantes(expires, '2026-10-06T20:00:00Z', 61000)).toBe(839);
  expect(segundosRestantes(expires, '2026-10-06T20:10:00Z', 0)).toBe(300);
  expect(segundosRestantes(expires, '2026-10-06T20:15:00Z', 1000)).toBe(0);
});
