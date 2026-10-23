-- Foundation only. No payment, booking or evidence endpoint is enabled here.
-- Apply in a new Supabase development project using SQL Editor.
begin;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 120),
  business_type text not null default 'sports_courts',
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  name text not null,
  address text not null,
  timezone text not null default 'America/Lima' check (timezone = 'America/Lima'),
  opening_hour smallint not null default 8 check (opening_hour between 0 and 23),
  closing_hour smallint not null default 23 check (closing_hour between 1 and 24),
  check (opening_hour < closing_hour),
  unique (id, business_id)
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  branch_id uuid not null,
  name text not null,
  kind text not null default 'court' check (kind = 'court'),
  format text not null,
  description text not null default '',
  hourly_price_cents integer not null check (hourly_price_cents > 0),
  deposit_per_hour_cents integer not null check (deposit_per_hour_cents > 0 and deposit_per_hour_cents <= hourly_price_cents),
  currency text not null default 'PEN' check (currency = 'PEN'),
  active boolean not null default true,
  foreign key (branch_id, business_id) references public.branches(id, business_id),
  unique (id, business_id, branch_id)
);
create index resources_by_branch on public.resources(business_id, branch_id);

create table public.business_memberships (
  business_id uuid not null references public.businesses(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  primary key (business_id, user_id)
);

alter table public.businesses enable row level security;
alter table public.branches enable row level security;
alter table public.resources enable row level security;
alter table public.business_memberships enable row level security;

revoke all on public.businesses, public.branches, public.resources, public.business_memberships from anon, authenticated;
grant select on public.businesses, public.branches, public.resources to anon, authenticated;
grant select on public.business_memberships to anon, authenticated;

create policy own_membership on public.business_memberships for select to authenticated
  using (user_id = (select auth.uid()));
create policy visible_business on public.businesses for select to anon, authenticated
  using (published or exists (select 1 from public.business_memberships m where m.business_id = businesses.id and m.user_id = (select auth.uid())));
create policy visible_branch on public.branches for select to anon, authenticated
  using (exists (select 1 from public.businesses b where b.id = branches.business_id and b.published)
    or exists (select 1 from public.business_memberships m where m.business_id = branches.business_id and m.user_id = (select auth.uid())));
create policy visible_resource on public.resources for select to anon, authenticated
  using ((active and exists (select 1 from public.businesses b where b.id = resources.business_id and b.published))
    or exists (select 1 from public.business_memberships m where m.business_id = resources.business_id and m.user_id = (select auth.uid())));

-- Browser roles cannot create businesses, promote themselves or change tariffs.
-- First configuration is deliberately performed by the project owner in SQL Editor.
commit;
