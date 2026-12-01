import { expect, test } from '@playwright/test';

test('removes legacy local data and exposes no simulated operations', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nuba-demo-v1', JSON.stringify({ legacy: true }));
    localStorage.setItem('unrelated-setting', 'preserve');
  });
  await page.goto('/negocios/a1000000-0000-4000-8000-000000000001');
  await expect(
    page.getByRole('heading', { name: 'Disponibilidad.' }),
  ).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('nuba-demo-v1'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('unrelated-setting'))).toBe('preserve');
  await expect(page.getByRole('button', { name: /Nueva reserva|Simular|Restablecer/ })).toHaveCount(
    0,
  );
  for (const path of ['/canchas', '/reservas', '/pagos', '/configuracion', '/reservar']) {
    await page.goto(path);
    await expect(page.getByText(/La Canchita|Diego|Valeria|Marco|Modo demostración/)).toHaveCount(
      0,
    );
    await expect(
      page.getByRole('button', { name: /Simular|Separar horario|Registrar evidencia/ }),
    ).toHaveCount(0);
  }
});

test('unconfigured database does not return a fake catalog', async ({ page, request }) => {
  test.skip(!!process.env.NEXT_PUBLIC_SUPABASE_URL, 'Requires an unconfigured environment');
  const response = await request.get('/api/v1/catalogo');
  expect(response.status()).toBe(503);
  expect((await response.json()).error.code).toBe('SIN_CONFIGURAR');
  await page.goto('/negocios/a1000000-0000-4000-8000-000000000001');
  await expect(page.getByRole('heading', { name: 'Catálogo no disponible' }).first()).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
