-- Horario semanal confirmado. Ejecutar una vez después del alta real.
begin;
create table public.branch_weekly_hours (
  business_id uuid not null,
  branch_id uuid not null,
  iso_weekday smallint not null check (iso_weekday between 1 and 7),
  opens_at time not null,
  closes_at time not null,
  primary key (branch_id, iso_weekday),
  foreign key (branch_id, business_id) references public.branches(id, business_id),
  check (opens_at < closes_at)
);
-- 1 = lunes, 7 = domingo. Una fila por día de atención.
-- La tabla branches aplica sus políticas de visibilidad al subquery.
alter table public.branch_weekly_hours enable row level security;
revoke all on public.branch_weekly_hours from anon, authenticated;
grant select on public.branch_weekly_hours to anon, authenticated;
create policy visible_weekly_hours on public.branch_weekly_hours
  for select to anon, authenticated
  using (exists (
    select 1 from public.branches b
    where b.id = branch_weekly_hours.branch_id
      and b.business_id = branch_weekly_hours.business_id
  ));

insert into public.branch_weekly_hours
  (business_id, branch_id, iso_weekday, opens_at, closes_at)
select 'a1000000-0000-4000-8000-000000000001'::uuid,
       'a2000000-0000-4000-8000-000000000001'::uuid,
       day_number, '07:00'::time, '23:00'::time
from generate_series(1, 7) as days(day_number);
commit;

select iso_weekday, opens_at, closes_at
from public.branch_weekly_hours
where branch_id = 'a2000000-0000-4000-8000-000000000001'
order by iso_weekday;
