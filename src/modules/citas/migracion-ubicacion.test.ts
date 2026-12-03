// La migración de ubicación se aplica sobre el esquema instalado, es repetible y valida coordenadas.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { expect, it } from 'vitest';

it('guarda enlace y coordenadas de la sede demo, y rechaza coordenadas a medias', async () => {
  const db = new PGlite({ extensions: { btree_gist } });
  await db.exec(`
    create schema auth; create schema extensions;
    create role anon; create role authenticated; create role service_role;
    create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as 'select null::uuid';
    grant usage on schema auth, public to anon, authenticated, service_role;
    create publication supabase_realtime;`);
  await db.exec(await readFile('supabase/nuba_esquema_completo.sql', 'utf8'));
  await db.exec(await readFile('supabase/datos_prueba.sql', 'utf8'));
  const migracion = await readFile('supabase/migracion_ubicacion_sedes.sql', 'utf8');
  await db.exec(migracion);
  await db.exec(migracion); // repetible
  const { rows } = await db.query<{ url_mapa: string; latitud: number; longitud: number }>(
    `select url_mapa, latitud, longitud from public.sedes where id = 'c1000000-0000-4000-8000-000000000001'`,
  );
  expect(rows[0]).toEqual({
    url_mapa: 'https://maps.app.goo.gl/UBV3ehPCFVQZqgzBA',
    latitud: -15.8421518,
    longitud: -70.0217781,
  });
  await expect(
    db.exec(
      `update public.sedes set longitud = null where id = 'c1000000-0000-4000-8000-000000000001'`,
    ),
  ).rejects.toThrow(/sedes_coordenadas_validas/);
}, 60000);
