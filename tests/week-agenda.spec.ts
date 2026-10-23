import { expect, test } from '@playwright/test';

test('weekly timetable selects dates and confines mobile scrolling to the table', async ({ page }) => {
  // Browser-only fixtures; no records are created in Supabase.
  const id = 'a3000000-0000-4000-8000-000000000001';
  await page.route('**/api/v1/catalog?**', route => route.fulfill({ json: { data: {
    business: { id: 'test', name: 'Cancha de prueba aislada' }, resources: [{ id, name: 'Cancha única', format: 'Vóley y fútbol 5', description: '', hourly_price_cents: 3000, deposit_fixed_cents: 1000, deposit_per_hour_cents: null, booking_increment_minutes: 60, modalities: ['volleyball','football_5'] }],
  } } }));
  await page.route('**/api/v1/availability?**', route => {
    const date = new URL(route.request().url()).searchParams.get('date');
    return route.fulfill({ json: { data: { timezone: 'America/Lima', server_now: '2026-10-05T12:00:00Z', slots: Array.from({length:16},(_,i)=>({ hour:i+7, starts_at:`${date}T${String(i+7).padStart(2,'0')}:00:00-05:00`, ends_at:`${date}T${String(i+8).padStart(2,'0')}:00:00-05:00`, state:i===8?'pending':i===10?'occupied':'free' })) } } });
  });
  await page.goto('/negocios/a1000000-0000-4000-8000-000000000001');
  await page.getByLabel('Fecha de la agenda').fill('2027-01-03');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(17);
  await expect(page.getByRole('button', { name: 'Ver lunes, 28 de diciembre' })).toBeVisible();
  await page.getByRole('button', { name: 'Ver lunes, 28 de diciembre' }).click();
  await expect(page.getByLabel('Fecha de la agenda')).toHaveValue('2026-12-28');
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await expect(page.getByLabel('Fecha de la agenda')).toHaveValue('2027-01-04');
  await page.setViewportSize({ width:390, height:844 });
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const table = page.getByRole('region', {name:/Horario semanal/});
  expect(await table.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
});
