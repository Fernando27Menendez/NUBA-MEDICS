import { expect, test } from '@playwright/test';

test('guest goes from directory to a private reserva link without login', async ({ page }) => {
  // El servidor de desarrollo compila las rutas al visitarlas por primera vez.
  test.setTimeout(60000);
  // Isolated browser fixtures, never inserted in Supabase.
  const negocioId = 'a1000000-0000-4000-8000-000000000001';
  const recursoId = 'a3000000-0000-4000-8000-000000000001';
  const bookingId = 'f4000000-0000-4000-8000-000000000001';
  await page.route('**/api/v1/negocios', (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: negocioId,
            nombre: 'Negocio de prueba aislada',
            sedes: [{ direccion: 'Dirección de prueba' }],
            recursos: [{ id: recursoId }],
          },
        ],
      },
    }),
  );
  await page.route('**/api/v1/catalogo?**', (route) =>
    route.fulfill({
      json: {
        data: {
          negocio: { id: negocioId, nombre: 'Negocio de prueba aislada' },
          recursos: [
            {
              id: recursoId,
              nombre: 'Cancha única',
              formato: 'Vóley y fútbol 5',
              descripcion: '',
              precio_hora_centimos: 3000,
              adelanto_fijo_centimos: 1000,
              adelanto_hora_centimos: null,
              incremento_reserva_minutos: 60,
              modalidades: ['voley', 'futbol_5'],
            },
          ],
        },
      },
    }),
  );
  await page.route('**/api/v1/disponibilidad?**', (route) => {
    const fecha = new URL(route.request().url()).searchParams.get('fecha');
    return route.fulfill({
      json: {
        data: {
          zona_horaria: 'America/Lima',
          hora_servidor: new Date().toISOString(),
          franjas: [
            {
              hora: 10,
              inicio: `${fecha}T10:00:00-05:00`,
              fin: `${fecha}T11:00:00-05:00`,
              estado: 'libre',
            },
          ],
        },
      },
    });
  });
  let token = '';
  await page.route('**/api/v1/reservas-invitado', async (route) => {
    const input = route.request().postDataJSON();
    if (route.request().method() === 'POST') {
      expect(input.recursoId).toBe(recursoId);
      expect(input.token).toMatch(/^[a-f0-9]{64}$/);
      token = input.token;
      return route.fulfill({ status: 201, json: { data: { id: bookingId } } });
    }
    expect(input.token).toBe(token);
    return route.fulfill({
      json: {
        data: {
          id: bookingId,
          negocio: 'Negocio de prueba aislada',
          recurso: 'Cancha única',
          estado: 'pendiente_adelanto',
          inicio: '2027-01-04T15:00:00Z',
          fin: '2027-01-04T16:00:00Z',
          hora_servidor: '2027-01-04T14:00:00Z',
          vence_en: '2027-01-04T14:15:00Z',
          total_centimos: 3000,
          adelanto_requerido_centimos: 1000,
        },
      },
    });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '¿Dónde quieres jugar?' })).toBeVisible();
  await page.getByRole('link', { name: 'Ver horarios' }).click();
  await expect(page).toHaveURL(new RegExp(`/negocios/${negocioId}$`), { timeout: 20000 });
  await page.getByLabel('Fecha de la agenda').fill('2027-01-04');
  await page.getByRole('button', { name: /lunes, 4 de enero, 10:00 a 11:00, Libre/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Reservar sin cuenta');
  await page.getByLabel('Nombre del cliente').fill('Cliente de prueba');
  await page.getByLabel('Teléfono de contacto').fill('999111222');
  expect(token).toBe('');
  await expect(page.getByLabel('Duración')).not.toBeVisible();
  await page.getByRole('button', { name: 'Continuar al horario', exact: true }).click();
  await expect(page.getByLabel('Duración')).toBeVisible();
  expect(token).toBe('');
  await page.getByRole('button', { name: 'Continuar al pago', exact: true }).click();
  await expect(page).toHaveURL(/\/mi-reserva#id=/, { timeout: 20000 });
  await expect(page.getByText('Pendiente de adelanto', { exact: true })).toBeVisible();
  await expect(page.getByRole('timer')).toContainText(/1[45]:/);
  expect(new URL(page.url()).search).toBe('');
  await expect(page.getByRole('button', { name: 'Copiar enlace privado' })).toBeVisible();
});
