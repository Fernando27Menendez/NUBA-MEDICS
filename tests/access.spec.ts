import { expect, test } from '@playwright/test';

test('client and negocio navigation does not grant a session', async ({ page, request }) => {
  expect((await request.get('/api/v1/reservas?fecha=2099-01-01')).status()).toBe(401);
  expect(
    (
      await request.post('/api/v1/reservas', {
        headers: { origin: 'https://untrusted.example' },
        data: {},
      })
    ).status(),
  ).toBe(403);
  await page.goto('/');
  await page.getByRole('link', { name: 'Registrarse', exact: true }).click();
  await expect(page).toHaveURL(/\/registrarse$/);
  await expect(page.getByLabel('Nombre completo')).toBeVisible();
  await page.getByRole('switch', { name: 'Modo negocio' }).click();
  await expect(page).toHaveURL(/\/negocio\/login$/);
  await expect(page.getByRole('switch')).toBeChecked();
  await expect(page.getByLabel('Nombre completo')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Regístrate|Registrarse/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Explorar diseño del panel' })).toHaveCount(0);
  for (const route of ['/negocio', '/canchas', '/reservas', '/pagos', '/configuracion']) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/negocio\/login/);
  }
  await page.getByRole('switch').click();
  await expect(page).toHaveURL(/\/$/);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/reservar', '/registrarse', '/negocio/login']) {
    await page.goto(route);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
