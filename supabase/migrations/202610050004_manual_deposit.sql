-- Validación manual del adelanto exacto acordado; no procesa cobros externos.
begin;
alter table public.bookings add constraint bookings_id_business_unique unique(id, business_id);
create table public.booking_payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique,
  business_id uuid not null,
  request_id uuid not null,
  amount_cents integer not null check(amount_cents > 0),
  currency text not null default 'PEN' check(currency = 'PEN'),
  method text not null check(method in ('cash', 'yape', 'card', 'transfer')),
  reference text not null check(length(reference) <= 120),
  verified_by uuid not null references auth.users(id),
  verified_at timestamptz not null default now(),
  foreign key(booking_id, business_id) references public.bookings(id, business_id),
  unique(business_id, request_id),
  check(method = 'cash' or length(trim(reference)) > 0)
);
alter table public.booking_payments enable row level security;
revoke all on public.booking_payments from anon, authenticated;
grant select on public.booking_payments to authenticated;
create policy member_read_payments on public.booking_payments for select to authenticated using (
  exists(select 1 from public.business_memberships m where m.business_id = booking_payments.business_id and m.user_id = (select auth.uid()))
);
create function public.verify_manual_deposit(p_booking_id uuid, p_method text, p_reference text, p_request_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; prior public.booking_payments%rowtype; result uuid;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or auth.uid() is null or not exists(select 1 from public.business_memberships m
    where m.business_id = b.business_id and m.user_id = auth.uid() and m.role in ('owner','staff'))
    then raise exception 'ACCESS_DENIED' using errcode = '42501'; end if;
  if p_request_id is null or p_method is null or p_method not in ('cash','yape','card','transfer')
    or p_reference is null or length(p_reference) > 120
    or (p_method <> 'cash' and length(trim(p_reference)) = 0)
    then raise exception 'INVALID_PAYMENT'; end if;
  select * into prior from public.booking_payments where booking_id = b.id;
  if found then
    if prior.request_id = p_request_id and prior.method = p_method and prior.reference = trim(p_reference)
      then return prior.id; end if;
    raise exception 'DEPOSIT_ALREADY_VERIFIED';
  end if;
  if b.status <> 'pending_deposit' then raise exception 'BOOKING_NOT_PENDING'; end if;
  insert into public.booking_payments(booking_id,business_id,request_id,amount_cents,method,reference,verified_by)
    values(b.id,b.business_id,p_request_id,b.deposit_due_cents,p_method,trim(p_reference),auth.uid()) returning id into result;
  update public.bookings set status = 'confirmed' where id = b.id;
  return result;
end $$;
revoke all on function public.verify_manual_deposit(uuid,text,text,uuid) from public, anon, authenticated;
grant execute on function public.verify_manual_deposit(uuid,text,text,uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
