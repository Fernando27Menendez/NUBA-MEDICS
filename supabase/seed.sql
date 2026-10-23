-- Alta solicitada: RINCONCITO UNVIERSITARIO, una sola cancha.
-- Ejecutar DESPUÉS de ambas migraciones. No incluye clientes ni reservas.
-- UUID nuevos: no reutiliza ni modifica registros del antiguo ejemplo.
-- Repetible: no sobrescribe datos que ya hayas completado.
begin;
insert into public.businesses (id, name, business_type, published)
values ('a1000000-0000-4000-8000-000000000001', 'RINCONCITO UNVIERSITARIO', 'sports_courts', false)
on conflict (id) do nothing;
insert into public.branches (id, business_id, name, address, opening_hour, closing_hour)
values ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Local principal', null, null, null)
on conflict (id) do nothing;
insert into public.resources (id, business_id, branch_id, name, format, hourly_price_cents, deposit_per_hour_cents, active)
values ('a3000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'Cancha única', null, null, null, false)
on conflict (id) do nothing;
commit;
