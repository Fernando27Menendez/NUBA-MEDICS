-- Alta manual sin inventar dirección, horarios, modalidad ni precios.
begin;
alter table public.branches alter column address drop not null;
alter table public.branches alter column opening_hour drop not null;
alter table public.branches alter column opening_hour drop default;
alter table public.branches alter column closing_hour drop not null;
alter table public.branches alter column closing_hour drop default;
alter table public.resources alter column format drop not null;
alter table public.resources alter column hourly_price_cents drop not null;
alter table public.resources alter column deposit_per_hour_cents drop not null;
alter table public.resources alter column active set default false;
alter table public.resources add constraint active_resource_requires_configuration
  check (not active or (format is not null and length(trim(format)) > 0
    and hourly_price_cents is not null and deposit_per_hour_cents is not null));
commit;
