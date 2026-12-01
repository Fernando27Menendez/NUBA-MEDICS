import { afterEach, expect, it, vi } from 'vitest';
import { isSameOrigin } from './same-origin';
afterEach(() => vi.unstubAllEnvs());
function request(origin?: string, host = '127.0.0.1:3000') {
  return new Request('http://localhost:3000/api/v1/reservas', {
    headers: { host, ...(origin ? { origin } : {}) },
  });
}
it('accepts the actual browser host despite Next.js internal localhost URL', () => {
  vi.stubEnv('APP_ORIGIN', '');
  expect(isSameOrigin(request('http://127.0.0.1:3000'))).toBe(true);
  expect(isSameOrigin(request('http://localhost:3000', 'localhost:3000'))).toBe(true);
});
it('rejects missing origins, other sites, ports, schemes and aliases', () => {
  vi.stubEnv('APP_ORIGIN', '');
  for (const origin of [
    undefined,
    'null',
    'https://evil.example',
    'http://127.0.0.1:3001',
    'https://127.0.0.1:3000',
    'http://localhost:3000',
  ]) {
    expect(isSameOrigin(request(origin))).toBe(false);
  }
});
it('uses only the configured canonical origin behind a proxy', () => {
  vi.stubEnv('APP_ORIGIN', 'https://reservania.example');
  expect(isSameOrigin(request('https://reservania.example'))).toBe(true);
  expect(isSameOrigin(request('http://127.0.0.1:3000'))).toBe(false);
});
