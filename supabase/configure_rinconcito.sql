-- Datos reales facilitados por el propietario el 05/10/2026.
-- Aplicar después de 202610050001_fixed_deposit.sql y del seed.
-- Actualiza y publica SOLO el catálogo del negocio indicado. No crea reservas/pagos.
begin;
do $$
begin
  if not exists (select 1 from public.businesses where id = 'a1000000-0000-4000-8000-000000000001')
    or not exists (select 1 from public.branches where id = 'a2000000-0000-4000-8000-000000000001' and business_id = 'a1000000-0000-4000-8000-000000000001')
    or (select count(*) from public.resources where business_id = 'a1000000-0000-4000-8000-000000000001') <> 1
    or not exists (select 1 from public.resources where id = 'a3000000-0000-4000-8000-000000000001' and business_id = 'a1000000-0000-4000-8000-000000000001' and branch_id = 'a2000000-0000-4000-8000-000000000001')
  then raise exception 'Alta inesperada: revisa el seed y que exista exactamente una cancha del negocio.';
  end if;
end $$;
update public.branches
set address = 'jr. jorge basadre n° 347',
    maps_url = 'https://maps.app.goo.gl/FSP7ai8WcGA5n5xj7',
    opening_hour = 7, closing_hour = 23
where id = 'a2000000-0000-4000-8000-000000000001';
update public.resources
set format = 'Vóley y fútbol 5 contra 5',
    modalities = array['volleyball', 'football_5'],
    hourly_price_cents = 3000,
    deposit_per_hour_cents = null,
    deposit_fixed_cents = 1000,
    booking_increment_minutes = 60,
    active = true
where id = 'a3000000-0000-4000-8000-000000000001';
update public.businesses set published = true
where id = 'a1000000-0000-4000-8000-000000000001';
commit;

select b.name, b.published, br.address, br.opening_hour, br.closing_hour,
       r.format, r.hourly_price_cents, r.deposit_fixed_cents,
       r.booking_increment_minutes, r.active
from public.businesses b
join public.branches br on br.business_id = b.id
join public.resources r on r.branch_id = br.id and r.business_id = b.id
where b.id = 'a1000000-0000-4000-8000-000000000001';
