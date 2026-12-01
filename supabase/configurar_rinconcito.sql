-- Para el modelo en español, después de la migración 202610230001.
-- Datos reales facilitados por el propietario el 05/10/2026.
-- Aplicar después de 202610050001_fixed_deposit.sql y del seed.
-- Actualiza y publica SOLO el catálogo del negocio indicado. No crea reservas/pagos.
begin;
do $$
begin
  if not exists (select 1 from public.negocios where id = 'a1000000-0000-4000-8000-000000000001')
    or not exists (select 1 from public.sedes where id = 'a2000000-0000-4000-8000-000000000001' and negocio_id = 'a1000000-0000-4000-8000-000000000001')
    or (select count(*) from public.recursos where negocio_id = 'a1000000-0000-4000-8000-000000000001') <> 1
    or not exists (select 1 from public.recursos where id = 'a3000000-0000-4000-8000-000000000001' and negocio_id = 'a1000000-0000-4000-8000-000000000001' and sede_id = 'a2000000-0000-4000-8000-000000000001')
  then raise exception 'Alta inesperada: revisa el seed y que exista exactamente una cancha del negocio.';
  end if;
end $$;
update public.sedes
set direccion = 'jr. jorge basadre n° 347',
    url_mapa = 'https://maps.app.goo.gl/FSP7ai8WcGA5n5xj7',
    hora_apertura = 7, hora_cierre = 23
where id = 'a2000000-0000-4000-8000-000000000001';
update public.recursos
set formato = 'Vóley y fútbol 5 contra 5',
    modalidades = array['voley', 'futbol_5'],
    precio_hora_centimos = 3000,
    adelanto_hora_centimos = null,
    adelanto_fijo_centimos = 1000,
    incremento_reserva_minutos = 60,
    activo = true
where id = 'a3000000-0000-4000-8000-000000000001';
update public.negocios set publicado = true
where id = 'a1000000-0000-4000-8000-000000000001';
commit;

select b.nombre, b.publicado, br.direccion, br.hora_apertura, br.hora_cierre,
       r.formato, r.precio_hora_centimos, r.adelanto_fijo_centimos,
       r.incremento_reserva_minutos, r.activo
from public.negocios b
join public.sedes br on br.negocio_id = b.id
join public.recursos r on r.sede_id = br.id and r.negocio_id = b.id
where b.id = 'a1000000-0000-4000-8000-000000000001';
