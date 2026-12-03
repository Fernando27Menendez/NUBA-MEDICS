-- Enlace de Google Maps para las sedes de DEMOSTRACIÓN.
-- Todas las sedes demo apuntan al mismo lugar. Ejecutar en Supabase → SQL Editor.
-- Repetible. Solo toca sedes sin enlace y la sede del centro de prueba; no cambia sedes reales que ya tengan su propio mapa.
begin;
update public.sedes
set url_mapa = 'https://maps.app.goo.gl/UBV3ehPCFVQZqgzBA'
where url_mapa is null
   or centro_id = 'c0000000-0000-4000-8000-000000000001';
commit;

-- Comprobación: cada sede con su enlace.
select c.nombre as centro, s.nombre as sede, s.url_mapa
from public.sedes s join public.centros c on c.id = s.centro_id
order by c.nombre, s.nombre;
