import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const { database } = vi.hoisted(() => ({ database: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ serverDatabase: database }));
import { GET } from './route';
beforeEach(() => { database.mockReset(); });
afterEach(() => { vi.unstubAllEnvs(); });
it('fails closed before contacting database if configuration is missing', async () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
  const response = await GET();
  expect(response.status).toBe(503);
  expect((await response.json()).error.code).toBe('NOT_CONFIGURED');
  expect(database).not.toHaveBeenCalled();
});
it('does not leak errors or substitute fake data on connection failure', async () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://invalid.example');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'test');
  vi.stubEnv('RESERVANIA_BUSINESS_ID', 'test');
  database.mockImplementation(() => { throw new Error('private internal connection details'); });
  const response = await GET();
  expect(response.status).toBe(503);
  const body = await response.json();
  expect(body.data).toBeUndefined();
  expect(body.error.code).toBe('DATABASE_UNAVAILABLE');
  expect(JSON.stringify(body)).not.toContain('private internal');
});
