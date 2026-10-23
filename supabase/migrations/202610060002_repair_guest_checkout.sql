-- Reparación repetible: completa dependencias de invitados sin borrar reservas.
-- Requiere las migraciones base hasta 202610050004_manual_deposit.sql.
begin;
alter table public.bookings alter column created_by drop not null;
alter table public.bookings add column if not exists source text not null default 'manual' check(source in ('manual','guest'));
alter table public.bookings add column if not exists expires_at timestamptz;
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check check(status in ('pending_deposit','confirmed','cancelled','expired'));
create table if not exists public.guest_booking_access (
  booking_id uuid primary key references public.bookings(id),
  token_hash bytea not null unique
);
alter table public.guest_booking_access enable row level security;
revoke all on public.guest_booking_access from public, anon, authenticated;

create or replace function public.expire_guest_bookings(p_resource_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.bookings where resource_id = p_resource_id and status = 'pending_deposit' and expires_at <= now()) then
    perform 1 from public.resources where id = p_resource_id for update;
    update public.bookings set status = 'expired' where resource_id = p_resource_id
      and status = 'pending_deposit' and expires_at <= now();
  end if;
end $$;
revoke all on function public.expire_guest_bookings(uuid) from public, anon, authenticated;

create or replace function public.guard_booking_expiry() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform 1 from public.resources where id = new.resource_id for update;
    perform public.expire_guest_bookings(new.resource_id);
  elsif new.status = 'confirmed' and old.status = 'pending_deposit' and old.expires_at <= now() then
    raise exception 'GUEST_HOLD_EXPIRED';
  end if;
  return new;
end $$;
revoke all on function public.guard_booking_expiry() from public, anon, authenticated;
drop trigger if exists booking_expiry_guard on public.bookings;
create trigger booking_expiry_guard before insert or update on public.bookings for each row execute function public.guard_booking_expiry();

create or replace function public.create_guest_booking(p_resource_id uuid, p_date date, p_start_hour integer, p_hours integer,
  p_modality text, p_customer_name text, p_customer_phone text, p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.resources%rowtype; h public.branch_weekly_hours%rowtype; b public.bookings%rowtype;
  tz text; start_time timestamptz; end_time timestamptz; result uuid; v_token_hash bytea; deposit integer;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'INVALID_REQUEST'; end if;
  v_token_hash := pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8'));
  select * into r from public.resources where id = p_resource_id for update;
  if not found or not r.active or not exists(select 1 from public.businesses where id = r.business_id and published)
    or r.booking_increment_minutes is distinct from 60 then raise exception 'RESOURCE_UNAVAILABLE'; end if;
  if p_date is null or p_start_hour is null or p_start_hour not between 0 and 23 or p_hours is null or p_hours not between 1 and 16
    or p_modality is null or r.modalities is null or not (p_modality = any(r.modalities))
    or p_customer_name is null or length(trim(p_customer_name)) not between 2 and 120
    or p_customer_phone is null or p_customer_phone !~ '^[0-9+ ()-]{6,30}$'
    then raise exception 'INVALID_REQUEST'; end if;
  select timezone into tz from public.branches where id = r.branch_id;
  start_time := (p_date + pg_catalog.make_time(p_start_hour,0,0)) at time zone tz;
  end_time := start_time + pg_catalog.make_interval(hours => p_hours);
  perform public.expire_guest_bookings(r.id);
  select booking.* into b from public.bookings booking join public.guest_booking_access a on a.booking_id = booking.id where a.token_hash = v_token_hash;
  if found then
    if b.resource_id <> r.id or b.starts_at <> start_time or b.ends_at <> end_time or b.modality <> p_modality
      or b.customer_name <> trim(p_customer_name) or b.customer_phone <> trim(p_customer_phone)
      then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
    return jsonb_build_object('id',b.id);
  end if;
  if start_time <= now() or p_date > (now() at time zone tz)::date + 90 then raise exception 'INVALID_DATE'; end if;
  select * into h from public.branch_weekly_hours where branch_id = r.branch_id and iso_weekday = extract(isodow from p_date)::integer;
  if not found or (start_time at time zone tz)::time < h.opens_at or (end_time at time zone tz)::date <> p_date
    or (end_time at time zone tz)::time > h.closes_at then raise exception 'OUTSIDE_HOURS'; end if;
  -- Basic per-phone limits for this pilot; phone ownership is not verified.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(pg_catalog.regexp_replace(p_customer_phone,'[^0-9]','','g'),0));
  if (select count(*) from public.bookings where source = 'guest'
    and pg_catalog.regexp_replace(customer_phone,'[^0-9]','','g') = pg_catalog.regexp_replace(p_customer_phone,'[^0-9]','','g')
    and created_at > now() - interval '1 hour') >= 3 then raise exception 'GUEST_LIMIT'; end if;
  deposit := coalesce(r.deposit_fixed_cents,r.deposit_per_hour_cents*p_hours);
  if deposit is null or r.hourly_price_cents is null then raise exception 'RESOURCE_UNAVAILABLE'; end if;
  insert into public.bookings(business_id,branch_id,resource_id,request_id,customer_name,customer_phone,modality,
    starts_at,ends_at,total_cents,deposit_due_cents,source,expires_at)
    values(r.business_id,r.branch_id,r.id,gen_random_uuid(),trim(p_customer_name),trim(p_customer_phone),p_modality,
      start_time,end_time,r.hourly_price_cents*p_hours,deposit,'guest',now()+interval '15 minutes') returning id into result;
  insert into public.guest_booking_access values(result,v_token_hash);
  return jsonb_build_object('id',result);
end $$;
revoke all on function public.create_guest_booking(uuid,date,integer,integer,text,text,text,text) from public, anon, authenticated;
grant execute on function public.create_guest_booking(uuid,date,integer,integer,text,text,text,text) to anon, authenticated;

create or replace function public.get_guest_booking(p_id uuid, p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; business_name text; resource_name text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'ACCESS_DENIED'; end if;
  select booking.* into b from public.bookings booking join public.guest_booking_access a on a.booking_id = booking.id
    where booking.id = p_id and a.token_hash = pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8'));
  if not found then raise exception 'ACCESS_DENIED'; end if;
  perform public.expire_guest_bookings(b.resource_id);
  select * into b from public.bookings where id = p_id;
  select name into business_name from public.businesses where id = b.business_id;
  select name into resource_name from public.resources where id = b.resource_id;
  return jsonb_build_object('id',b.id,'business',business_name,'resource',resource_name,'status',b.status,
    'starts_at',b.starts_at,'ends_at',b.ends_at,'expires_at',b.expires_at,'server_now',clock_timestamp(),'total_cents',b.total_cents,'deposit_due_cents',b.deposit_due_cents);
end $$;
revoke all on function public.get_guest_booking(uuid,text) from public, anon, authenticated;
grant execute on function public.get_guest_booking(uuid,text) to anon, authenticated;

-- Wrap the already-tested occupancy query. Expire by server clock before reading.
do $$ begin
  if to_regprocedure('public.get_availability_snapshot(uuid,date)') is null then
    alter function public.get_availability(uuid,date) rename to get_availability_snapshot;
  end if;
end $$;
revoke all on function public.get_availability_snapshot(uuid,date) from public, anon, authenticated;
create or replace function public.get_availability(p_resource_id uuid,p_date date) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.expire_guest_bookings(p_resource_id);
  return public.get_availability_snapshot(p_resource_id,p_date);
end $$;
revoke all on function public.get_availability(uuid,date) from public, anon, authenticated;
grant execute on function public.get_availability(uuid,date) to anon, authenticated;
notify pgrst,'reload schema';
commit;
