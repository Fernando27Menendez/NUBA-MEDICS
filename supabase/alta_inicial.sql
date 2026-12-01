-- Para el modelo en español, después de la migración 202610230001.
-- Alta solicitada: RINCONCITO UNVIERSITARIO, una sola cancha.
-- Ejecutar DESPUÉS de ambas migraciones. No incluye clientes ni reservas.
-- UUID nuevos: no reutiliza ni modifica registros del antiguo ejemplo.
-- Repetible: no sobrescribe datos que ya hayas completado.
begin;
insert into public.negocios (id, nombre, tipo_negocio, publicado)
values ('a1000000-0000-4000-8000-000000000001', 'RINCONCITO UNVIERSITARIO', 'canchas_deportivas', false)
on conflict (id) do nothing;
insert into public.sedes (id, negocio_id, nombre, direccion, hora_apertura, hora_cierre)
values ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Local principal', null, null, null)
on conflict (id) do nothing;
insert into public.recursos (id, negocio_id, sede_id, nombre, formato, precio_hora_centimos, adelanto_hora_centimos, activo)
values ('a3000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'Cancha única', null, null, null, false)
on conflict (id) do nothing;
commit;
