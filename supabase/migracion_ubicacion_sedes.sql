-- Ubicación de las sedes: enlace de Google Maps (url_mapa) + coordenadas para «Buscar cercanos».
-- Ejecutar UNA vez en Supabase → SQL Editor, sobre el esquema v2 ya instalado. Repetible.
begin;
alter table public.sedes add column if not exists latitud double precision;
alter table public.sedes add column if not exists longitud double precision;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'sedes_coordenadas_validas') then
    alter table public.sedes add constraint sedes_coordenadas_validas check (
      (latitud is null and longitud is null)
      or (latitud is not null and longitud is not null
        and latitud between -90 and 90 and longitud between -180 and 180));
  end if;
end $$;

-- Sede DEMO: el enlace de Maps y las coordenadas del lugar al que apunta
-- (Hospital Regional Manuel Núñez Butrón, Puno: -15.8421518, -70.0217781).
update public.sedes
set url_mapa = 'https://maps.app.goo.gl/UBV3ehPCFVQZqgzBA',
    latitud = -15.8421518,
    longitud = -70.0217781
where id = 'c1000000-0000-4000-8000-000000000001';

notify pgrst, 'reload schema';
commit;

-- Comprobación: cada sede con su enlace y coordenadas.
select c.nombre as centro, s.nombre as sede, s.url_mapa, s.latitud, s.longitud
from public.sedes s join public.centros c on c.id = s.centro_id
order by c.nombre, s.nombre;
