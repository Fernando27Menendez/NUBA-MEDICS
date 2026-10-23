-- Ejecutar una vez después de las dos migraciones anteriores.
begin;
alter table public.branches add column maps_url text;
alter table public.resources
  add column deposit_fixed_cents integer check (deposit_fixed_cents > 0),
  add column booking_increment_minutes smallint check (booking_increment_minutes > 0),
  add column modalities text[];
-- Conserva tarifas anteriores sin reinterpretar adelantos por hora como fijos.
alter table public.resources add constraint resource_deposit_mode
  check (deposit_fixed_cents is null or deposit_per_hour_cents is null);
alter table public.resources drop constraint active_resource_requires_configuration;
alter table public.resources add constraint active_resource_requires_configuration
  check (not active or (format is not null and length(trim(format)) > 0
    and hourly_price_cents is not null
    and (deposit_fixed_cents is not null or deposit_per_hour_cents is not null)));
commit;
