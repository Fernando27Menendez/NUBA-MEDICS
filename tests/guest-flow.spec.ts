import { expect, test } from '@playwright/test';

test('guest goes from directory to a private booking link without login', async ({ page }) => {
  // Isolated browser fixtures, never inserted in Supabase.
  const businessId = 'a1000000-0000-4000-8000-000000000001';
  const resourceId = 'a3000000-0000-4000-8000-000000000001';
  const bookingId = 'f4000000-0000-4000-8000-000000000001';
  await page.route('**/api/v1/businesses', (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: businessId,
            name: 'Negocio de prueba aislada',
            branches: [{ address: 'Dirección de prueba' }],
            resources: [{ id: resourceId }],
          },
        ],
      },
    }),
  );
  await page.route('**/api/v1/catalog?**', (route) =>
    route.fulfill({
      json: {
        data: {
          business: { id: businessId, name: 'Negocio de prueba aislada' },
          resources: [
            {
              id: resourceId,
              name: 'Cancha única',
              format: 'Vóley y fútbol 5',
              description: '',
              hourly_price_cents: 3000,
              deposit_fixed_cents: 1000,
              deposit_per_hour_cents: null,
              booking_increment_minutes: 60,
              modalities: ['volleyball', 'football_5'],
            },
          ],
        },
      },
    }),
  );
  await page.route('**/api/v1/availability?**', (route) => {
    const date = new URL(route.request().url()).searchParams.get('date');
    return route.fulfill({
      json: {
        data: {
          timezone: 'America/Lima',
          server_now: new Date().toISOString(),
          slots: [
            {
              hour: 10,
              starts_at: `${date}T10:00:00-05:00`,
              ends_at: `${date}T11:00:00-05:00`,
              state: 'free',
            },
          ],
        },
      },
    });
  });
  let token = '';
  await page.route('**/api/v1/guest-bookings', async (route) => {
    const input = route.request().postDataJSON();
    if (route.request().method() === 'POST') {
      expect(input.resourceId).toBe(resourceId);
      expect(input.token).toMatch(/^[a-f0-9]{64}$/);
      token = input.token;
      return route.fulfill({ status: 201, json: { data: { id: bookingId } } });
    }
    expect(input.token).toBe(token);
    return route.fulfill({
      json: {
        data: {
          id: bookingId,
          business: 'Negocio de prueba aislada',
          resource: 'Cancha única',
          status: 'pending_deposit',
          starts_at: '2027-01-04T15:00:00Z',
          ends_at: '2027-01-04T16:00:00Z',
          server_now: '2027-01-04T14:00:00Z',
          expires_at: '2027-01-04T14:15:00Z',
          total_cents: 3000,
          deposit_due_cents: 1000,
        },
      },
    });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '¿Dónde quieres jugar?' })).toBeVisible();
  await page.getByRole('link', { name: 'Ver horarios' }).click();
  await expect(page).toHaveURL(new RegExp(`/negocios/${businessId}$`));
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
  await expect(page).toHaveURL(/\/mi-reserva#id=/);
  await expect(page.getByText('Pendiente de adelanto', { exact: true })).toBeVisible();
  await expect(page.getByRole('timer')).toContainText(/1[45]:/);
  expect(new URL(page.url()).search).toBe('');
  await expect(page.getByRole('button', { name: 'Copiar enlace privado' })).toBeVisible();
});
