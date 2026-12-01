import { expect, test } from '@playwright/test';

test('weekly timetable selects dates and confines mobile scrolling to the table', async ({ page }) => {
  // Browser-only fixtures; no records are created in Supabase.
  const id = 'a3000000-0000-4000-8000-000000000001';
  await page.route('**/api/v1/catalogo?**', route => route.fulfill({ json: { data: {
    negocio: { id: 'test', nombre: 'Cancha de prueba aislada' }, recursos: [{ id, nombre: 'Cancha única', formato: 'Vóley y fútbol 5', descripcion: '', precio_hora_centimos: 3000, adelanto_fijo_centimos: 1000, adelanto_hora_centimos: null, incremento_reserva_minutos: 60, modalidades: ['voley','futbol_5'] }],
  } } }));
  await page.route('**/api/v1/disponibilidad?**', route => {
    const fecha = new URL(route.request().url()).searchParams.get('fecha');
    return route.fulfill({ json: { data: { zona_horaria: 'America/Lima', hora_servidor: '2026-10-05T12:00:00Z', franjas: Array.from({length:16},(_,i)=>({ hora:i+7, inicio:`${fecha}T${String(i+7).padStart(2,'0')}:00:00-05:00`, fin:`${fecha}T${String(i+8).padStart(2,'0')}:00:00-05:00`, estado:i===8?'pendiente':i===10?'ocupada':'libre' })) } } });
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
