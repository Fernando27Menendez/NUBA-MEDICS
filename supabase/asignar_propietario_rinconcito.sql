-- Para el modelo en español, después de la migración 202610230001.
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
    select 1 from public.negocios
    where id = 'a1000000-0000-4000-8000-000000000001'
      and nombre = 'RINCONCITO UNVIERSITARIO'
  ) then
    raise exception 'No se encontró el negocio esperado. Revisa el proyecto seleccionado.';
  end if;
end $$;

insert into public.miembros_negocio (negocio_id, usuario_id, rol)
values (
  'a1000000-0000-4000-8000-000000000001',
  'df82e733-8698-4eb2-ac72-9cb0ddbd8b03',
  'propietario'
)
on conflict (negocio_id, usuario_id) do update set rol = excluded.rol;
commit;

select b.nombre as negocio, m.usuario_id, m.rol
from public.miembros_negocio m
join public.negocios b on b.id = m.negocio_id
where m.negocio_id = 'a1000000-0000-4000-8000-000000000001'
  and m.usuario_id = 'df82e733-8698-4eb2-ac72-9cb0ddbd8b03';
