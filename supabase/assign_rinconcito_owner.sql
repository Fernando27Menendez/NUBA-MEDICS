-- Asignación administrativa solicitada por el propietario.
-- Ejecutar desde Supabase SQL Editor. No necesita contraseñas ni claves.
begin;
do $$
begin
  if not exists (
    select 1 from auth.users
    where id = 'df82e733-8698-4eb2-ac72-9cb0ddbd8b03'
  ) then
    raise exception 'La cuenta no existe en Authentication de este proyecto.';
  end if;
  if not exists (
    select 1 from public.businesses
    where id = 'a1000000-0000-4000-8000-000000000001'
      and name = 'RINCONCITO UNVIERSITARIO'
  ) then
    raise exception 'No se encontró el negocio esperado. Revisa el proyecto seleccionado.';
  end if;
end $$;

insert into public.business_memberships (business_id, user_id, role)
values (
  'a1000000-0000-4000-8000-000000000001',
  'df82e733-8698-4eb2-ac72-9cb0ddbd8b03',
  'owner'
)
on conflict (business_id, user_id) do update set role = excluded.role;
commit;

select b.name as business, m.user_id, m.role
from public.business_memberships m
join public.businesses b on b.id = m.business_id
where m.business_id = 'a1000000-0000-4000-8000-000000000001'
  and m.user_id = 'df82e733-8698-4eb2-ac72-9cb0ddbd8b03';
