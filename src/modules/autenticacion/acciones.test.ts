import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ login: vi.fn(), logout: vi.fn(), member: vi.fn() }));
vi.mock('@/lib/supabase/auth-server', () => ({
  baseAutenticada: async () => ({ auth: { signInWithPassword: mocks.login, signOut: mocks.logout } }),
}));
vi.mock('./membresia', () => ({ membresiaNegocio: mocks.member }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));
import { iniciarSesionNegocio } from './acciones';
beforeEach(() => {
  vi.clearAllMocks();
  mocks.login.mockResolvedValue({ data: { user: { id: 'test-user' } }, error: null });
  mocks.logout.mockResolvedValue({ error: null });
});
function credentials() {
  const form = new FormData();
  form.set('email', 'owner@example.com');
  form.set('password', 'test-password');
  return form;
}
it('rejects a valid account without negocio membership and clears its session', async () => {
  mocks.member.mockResolvedValue(null);
  const result = await iniciarSesionNegocio({ message: '' }, credentials());
  expect(result.message).toContain('no tiene acceso');
  expect(mocks.logout).toHaveBeenCalledWith({ scope: 'local' });
});
it('clears the new session when checking membership fails', async () => {
  mocks.member.mockRejectedValue(new Error('private details'));
  const result = await iniciarSesionNegocio({ message: '' }, credentials());
  expect(result.message).toContain('No se pudo verificar');
  expect(mocks.logout).toHaveBeenCalled();
});
it('allows a verificado member to enter the panel', async () => {
  mocks.member.mockResolvedValue({ rol: 'propietario' });
  await expect(iniciarSesionNegocio({ message: '' }, credentials())).rejects.toThrow('REDIRECT:/negocio');
});
it('does not check membership for invalid credentials', async () => {
  mocks.login.mockResolvedValue({
    data: { user: null },
    error: { code: 'invalid_credentials', message: 'private' },
  });
  expect((await iniciarSesionNegocio({ message: '' }, credentials())).message).toContain(
    'invalid_credentials',
  );
  expect(mocks.member).not.toHaveBeenCalled();
});
it('reports transport failures without blaming credentials or exposing raw details', async () => {
  mocks.login.mockResolvedValue({
    data: { user: null },
    error: { name: 'AuthRetryableFetchError', status: 0, message: 'secret internal value' },
  });
  const result = await iniciarSesionNegocio({ message: '' }, credentials());
  expect(result.message).toContain('AUTH_CONNECTION');
  expect(result.message).not.toContain('secret');
  expect(mocks.member).not.toHaveBeenCalled();
});
it('distinguishes an unconfirmed email from invalid credentials', async () => {
  mocks.login.mockResolvedValue({ data: { user: null }, error: { code: 'email_not_confirmed' } });
  expect((await iniciarSesionNegocio({ message: '' }, credentials())).message).toContain(
    'email_not_confirmed',
  );
});
