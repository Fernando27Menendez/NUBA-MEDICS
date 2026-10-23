-- Agenda real: reservas manuales del encargado, sin simular pagos.
-- Requiere todas las migraciones anteriores. Ejecutar una vez.
begin;
create extension if not exists btree_gist with schema extensions;
set local search_path = public, extensions;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  branch_id uuid not null,
  resource_id uuid not null,
  created_by uuid not null references auth.users(id),
  request_id uuid not null,
  customer_name text not null check (length(trim(customer_name)) between 2 and 120),
  customer_phone text not null check (length(trim(customer_phone)) between 6 and 30),
  modality text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'pending_deposit' check (status in ('pending_deposit', 'confirmed', 'cancelled')),
  total_cents integer not null check (total_cents > 0),
  deposit_due_cents integer not null check (deposit_due_cents > 0 and deposit_due_cents <= total_cents),
  currency text not null default 'PEN' check (currency = 'PEN'),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users(id),
  foreign key (resource_id, business_id, branch_id) references public.resources(id, business_id, branch_id),
  unique (business_id, created_by, request_id),
  constraint bookings_no_overlap exclude using gist
    (resource_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
    where (status in ('pending_deposit', 'confirmed'))
);
create index bookings_business_start on public.bookings(business_id, starts_at);
alter table public.bookings enable row level security;
revoke all on public.bookings from anon, authenticated;
grant select on public.bookings to authenticated;
create policy member_read_bookings on public.bookings for select to authenticated using (
  exists (select 1 from public.business_memberships m
    where m.business_id = bookings.business_id and m.user_id = (select auth.uid()))
);

-- Public invalidation signal only; never publish names, phones or booking rows.
create table public.availability_versions (
  resource_id uuid primary key references public.resources(id),
  version bigint not null default 0
);
alter table public.availability_versions enable row level security;
revoke all on public.availability_versions from anon, authenticated;
grant select on public.availability_versions to anon, authenticated;
create policy published_availability_version on public.availability_versions for select to anon, authenticated using (
  exists (select 1 from public.resources r join public.businesses b on b.id = r.business_id
    where r.id = availability_versions.resource_id and r.active and b.published)
);
create function public.notify_booking_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.availability_versions(resource_id, version) values (new.resource_id, 1)
  on conflict (resource_id) do update set version = public.availability_versions.version + 1;
  return new;
end $$;
revoke all on function public.notify_booking_change() from public, anon, authenticated;
create trigger booking_changed after insert or update on public.bookings
  for each row execute function public.notify_booking_change();
alter publication supabase_realtime add table public.availability_versions;

create function public.create_manual_booking(
  p_resource_id uuid, p_date date, p_start_hour integer, p_hours integer,
  p_modality text, p_customer_name text, p_customer_phone text, p_request_id uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  r public.resources%rowtype;
  h public.branch_weekly_hours%rowtype;
  prior public.bookings%rowtype;
  tz text;
  start_time timestamptz;
  end_time timestamptz;
  result uuid;
  total integer;
  deposit integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into r from public.resources where id = p_resource_id for update;
  if not found then raise exception 'RESOURCE_UNAVAILABLE'; end if;
  if not exists (select 1 from public.business_memberships m
    where m.business_id = r.business_id and m.user_id = auth.uid() and m.role in ('owner', 'staff'))
    then raise exception 'ACCESS_DENIED' using errcode = '42501'; end if;
  if p_date is null or p_start_hour is null or p_hours is null or p_request_id is null
    or p_start_hour not between 0 and 23 or p_hours not between 1 and 16
    or p_customer_name is null or length(trim(p_customer_name)) not between 2 and 120
    or p_customer_phone is null or length(trim(p_customer_phone)) not between 6 and 30
    then raise exception 'INVALID_BOOKING'; end if;
  select timezone into tz from public.branches where id = r.branch_id;
  start_time := (p_date + pg_catalog.make_time(p_start_hour, 0, 0)) at time zone tz;
  end_time := start_time + pg_catalog.make_interval(hours => p_hours);
  select * into prior from public.bookings where business_id = r.business_id
    and created_by = auth.uid() and request_id = p_request_id;
  if found then
    if prior.resource_id <> p_resource_id or prior.starts_at <> start_time or prior.ends_at <> end_time
      or prior.modality is distinct from p_modality or prior.customer_name <> trim(p_customer_name)
      or prior.customer_phone <> trim(p_customer_phone) then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
    return prior.id;
  end if;
  if not r.active or r.booking_increment_minutes is distinct from 60
    or r.hourly_price_cents is null or p_modality is null
    or r.modalities is null or not (p_modality = any(r.modalities))
    then raise exception 'RESOURCE_UNAVAILABLE'; end if;
  if start_time <= now() then raise exception 'PAST_BOOKING'; end if;
  select * into h from public.branch_weekly_hours where branch_id = r.branch_id
    and iso_weekday = extract(isodow from p_date)::integer;
  if not found or (start_time at time zone tz)::time < h.opens_at
    or (end_time at time zone tz)::date <> p_date
    or (end_time at time zone tz)::time > h.closes_at
    then raise exception 'OUTSIDE_HOURS'; end if;
  total := r.hourly_price_cents * p_hours;
  deposit := coalesce(r.deposit_fixed_cents, r.deposit_per_hour_cents * p_hours);
  if deposit is null or deposit > total then raise exception 'RESOURCE_UNAVAILABLE'; end if;
  insert into public.bookings (business_id, branch_id, resource_id, created_by, request_id,
    customer_name, customer_phone, modality, starts_at, ends_at, total_cents, deposit_due_cents)
  values (r.business_id, r.branch_id, r.id, auth.uid(), p_request_id,
    trim(p_customer_name), trim(p_customer_phone), p_modality, start_time, end_time, total, deposit)
  returning id into result;
  return result;
end $$;
revoke all on function public.create_manual_booking(uuid,date,integer,integer,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.create_manual_booking(uuid,date,integer,integer,text,text,text,uuid) to authenticated;

create function public.cancel_manual_booking(p_booking_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or auth.uid() is null or not exists (select 1 from public.business_memberships m
    where m.business_id = b.business_id and m.user_id = auth.uid() and m.role in ('owner','staff'))
    then raise exception 'ACCESS_DENIED' using errcode = '42501'; end if;
  if b.status = 'cancelled' then return b.id; end if;
  if b.status <> 'pending_deposit' then raise exception 'CANCELLATION_REQUIRES_PAYMENT_REVIEW'; end if;
  update public.bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid() where id = b.id;
  return b.id;
end $$;
revoke all on function public.cancel_manual_booking(uuid) from public, anon, authenticated;
grant execute on function public.cancel_manual_booking(uuid) to authenticated;

-- Returns occupancy only. The same contract can serve web and future mobile clients.
create function public.get_availability(p_resource_id uuid, p_date date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.resources%rowtype; h public.branch_weekly_hours%rowtype; tz text; slots jsonb;
begin
  select res.* into r from public.resources res join public.businesses b on b.id = res.business_id
    where res.id = p_resource_id and res.active and b.published;
  if not found or r.booking_increment_minutes is distinct from 60 or p_date is null
    then raise exception 'RESOURCE_UNAVAILABLE'; end if;
  select timezone into tz from public.branches where id = r.branch_id;
  select * into h from public.branch_weekly_hours where branch_id = r.branch_id
    and iso_weekday = extract(isodow from p_date)::integer;
  if not found then return jsonb_build_object('slots','[]'::jsonb,'timezone',tz,'server_now',now()); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'starts_at', t, 'ends_at', t + interval '1 hour',
    'hour', extract(hour from t at time zone tz)::integer,
    'state', case when t <= now() then 'past'
      when exists(select 1 from public.bookings b where b.resource_id = r.id and b.status = 'confirmed'
        and b.starts_at < t + interval '1 hour' and b.ends_at > t) then 'occupied'
      when exists(select 1 from public.bookings b where b.resource_id = r.id and b.status = 'pending_deposit'
        and b.starts_at < t + interval '1 hour' and b.ends_at > t) then 'pending' else 'free' end
  ) order by t), '[]'::jsonb) into slots
  from pg_catalog.generate_series((p_date + h.opens_at) at time zone tz,
    ((p_date + h.closes_at) at time zone tz) - interval '1 hour', interval '1 hour') as times(t);
  return jsonb_build_object('slots',slots,'timezone',tz,'server_now',now());
end $$;
revoke all on function public.get_availability(uuid,date) from public, anon, authenticated;
grant execute on function public.get_availability(uuid,date) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
