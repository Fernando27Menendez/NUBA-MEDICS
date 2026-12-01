import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  logout: vi.fn(),
  signUp: vi.fn(),
  member: vi.fn(),
}));
vi.mock('@/lib/supabase/auth-server', () => ({
  baseAutenticada: async () => ({
    auth: { signInWithPassword: mocks.login, signOut: mocks.logout, signUp: mocks.signUp },
  }),
}));
vi.mock('@/lib/sesion', async (original) => ({
  ...(await original<typeof import('@/lib/sesion')>()),
  membresiaCentro: mocks.member,
}));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));
import { iniciarSesionCentro, iniciarSesionPaciente, registrarPaciente } from './acciones';
beforeEach(() => {
  vi.clearAllMocks();
  mocks.login.mockResolvedValue({ data: { user: { id: 'test-user' } }, error: null });
  mocks.logout.mockResolvedValue({ error: null });
});
function formulario(extra: Record<string, string> = {}) {
  const form = new FormData();
  form.set('email', 'persona@example.com');
  form.set('password', 'test-password');
  for (const [k, v] of Object.entries(extra)) form.set(k, v);
  return form;
}
it('rechaza una cuenta sin centro y cierra la sesión creada', async () => {
  mocks.member.mockResolvedValue(null);
  const result = await iniciarSesionCentro({ message: '' }, formulario());
  expect(result.message).toContain('no tiene acceso');
  expect(mocks.logout).toHaveBeenCalledWith({ scope: 'local' });
});
it('cierra la sesión si no se puede verificar la membresía', async () => {
  mocks.member.mockRejectedValue(new Error('detalle privado'));
  const result = await iniciarSesionCentro({ message: '' }, formulario());
  expect(result.message).toContain('No se pudo verificar');
  expect(mocks.logout).toHaveBeenCalled();
});
it('lleva al panel a un miembro del centro', async () => {
  mocks.member.mockResolvedValue({ centro_id: 'c', rol: 'administrador', centro: 'X' });
  await expect(iniciarSesionCentro({ message: '' }, formulario())).rejects.toThrow(
    'REDIRECT:/panel',
  );
});
it('no consulta membresía con credenciales inválidas ni expone detalles', async () => {
  mocks.login.mockResolvedValue({
    data: { user: null },
    error: { name: 'AuthRetryableFetchError', status: 0, message: 'secret internal value' },
  });
  const result = await iniciarSesionCentro({ message: '' }, formulario());
  expect(result.message).toContain('AUTH_CONNECTION');
  expect(result.message).not.toContain('secret');
  expect(mocks.member).not.toHaveBeenCalled();
});
it('el paciente vuelve a la página interna indicada, nunca a un dominio externo', async () => {
  await expect(
    iniciarSesionPaciente({ message: '' }, formulario({ siguiente: '/servicios/abc' })),
  ).rejects.toThrow('REDIRECT:/servicios/abc');
  await expect(
    iniciarSesionPaciente({ message: '' }, formulario({ siguiente: '//evil.example' })),
  ).rejects.toThrow('REDIRECT:/mis-citas');
});
it('el registro exige aceptar términos y avisa si falta confirmar el correo', async () => {
  expect((await registrarPaciente({ message: '' }, formulario())).message).toContain('términos');
  mocks.signUp.mockResolvedValue({ data: { session: null, user: { id: 'u' } }, error: null });
  expect(
    (await registrarPaciente({ message: '' }, formulario({ terminos: 'si' }))).message,
  ).toContain('confirmar');
});
