-- Traducción del modelo propio al español. Conserva datos e identificadores.

-- Detener escrituras de la aplicación, respaldar y probar en una copia antes de aplicar.

-- Requiere la reparación 202610060002. No modifica auth ni storage.

-- Una sola aplicación: si ya fue traducido, aborta sin modificar datos.

begin;

set local lock_timeout = '10s';

set local search_path = public, extensions;

do $$ begin

  if to_regclass('public.businesses') is null or to_regclass('public.negocios') is not null then raise exception 'ESQUEMA_INESPERADO: businesses / negocios'; end if;

  if to_regclass('public.branches') is null or to_regclass('public.sedes') is not null then raise exception 'ESQUEMA_INESPERADO: branches / sedes'; end if;

  if to_regclass('public.resources') is null or to_regclass('public.recursos') is not null then raise exception 'ESQUEMA_INESPERADO: resources / recursos'; end if;

  if to_regclass('public.business_memberships') is null or to_regclass('public.miembros_negocio') is not null then raise exception 'ESQUEMA_INESPERADO: business_memberships / miembros_negocio'; end if;

  if to_regclass('public.branch_weekly_hours') is null or to_regclass('public.horarios_semanales_sede') is not null then raise exception 'ESQUEMA_INESPERADO: branch_weekly_hours / horarios_semanales_sede'; end if;

  if to_regclass('public.bookings') is null or to_regclass('public.reservas') is not null then raise exception 'ESQUEMA_INESPERADO: bookings / reservas'; end if;

  if to_regclass('public.booking_payments') is null or to_regclass('public.adelantos_verificados') is not null then raise exception 'ESQUEMA_INESPERADO: booking_payments / adelantos_verificados'; end if;

  if to_regclass('public.availability_versions') is null or to_regclass('public.versiones_disponibilidad') is not null then raise exception 'ESQUEMA_INESPERADO: availability_versions / versiones_disponibilidad'; end if;

  if to_regclass('public.guest_booking_access') is null or to_regclass('public.accesos_reserva_invitado') is not null then raise exception 'ESQUEMA_INESPERADO: guest_booking_access / accesos_reserva_invitado'; end if;

end $$;

lock table public.businesses, public.branches, public.resources, public.business_memberships, public.branch_weekly_hours, public.bookings, public.booking_payments, public.availability_versions, public.guest_booking_access in access exclusive mode;

drop trigger booking_changed on public.bookings;

drop trigger booking_expiry_guard on public.bookings;

alter table public.resources drop constraint resources_kind_check;

alter table public.business_memberships drop constraint business_memberships_role_check;

alter table public.bookings drop constraint bookings_status_check;

alter table public.bookings drop constraint bookings_source_check;

alter table public.bookings drop constraint bookings_no_overlap;

alter table public.booking_payments drop constraint booking_payments_method_check;

alter table public.businesses rename to negocios;

alter table public.negocios rename column name to nombre;

alter table public.negocios rename column business_type to tipo_negocio;

alter table public.negocios rename column published to publicado;

alter table public.negocios rename column created_at to creado_en;

alter table public.branches rename to sedes;

alter table public.sedes rename column business_id to negocio_id;

alter table public.sedes rename column name to nombre;

alter table public.sedes rename column address to direccion;

alter table public.sedes rename column timezone to zona_horaria;

alter table public.sedes rename column opening_hour to hora_apertura;

alter table public.sedes rename column closing_hour to hora_cierre;

alter table public.sedes rename column maps_url to url_mapa;

alter table public.resources rename to recursos;

alter table public.recursos rename column business_id to negocio_id;

alter table public.recursos rename column branch_id to sede_id;

alter table public.recursos rename column name to nombre;

alter table public.recursos rename column kind to tipo_recurso;

alter table public.recursos rename column format to formato;

alter table public.recursos rename column description to descripcion;

alter table public.recursos rename column hourly_price_cents to precio_hora_centimos;

alter table public.recursos rename column deposit_per_hour_cents to adelanto_hora_centimos;

alter table public.recursos rename column currency to moneda;

alter table public.recursos rename column active to activo;

alter table public.recursos rename column deposit_fixed_cents to adelanto_fijo_centimos;

alter table public.recursos rename column booking_increment_minutes to incremento_reserva_minutos;

alter table public.recursos rename column modalities to modalidades;

alter table public.business_memberships rename to miembros_negocio;

alter table public.miembros_negocio rename column business_id to negocio_id;

alter table public.miembros_negocio rename column user_id to usuario_id;

alter table public.miembros_negocio rename column role to rol;

alter table public.branch_weekly_hours rename to horarios_semanales_sede;

alter table public.horarios_semanales_sede rename column business_id to negocio_id;

alter table public.horarios_semanales_sede rename column branch_id to sede_id;

alter table public.horarios_semanales_sede rename column iso_weekday to dia_semana_iso;

alter table public.horarios_semanales_sede rename column opens_at to abre_a;

alter table public.horarios_semanales_sede rename column closes_at to cierra_a;

alter table public.bookings rename to reservas;

alter table public.reservas rename column business_id to negocio_id;

alter table public.reservas rename column branch_id to sede_id;

alter table public.reservas rename column resource_id to recurso_id;

alter table public.reservas rename column created_by to creado_por;

alter table public.reservas rename column request_id to solicitud_id;

alter table public.reservas rename column customer_name to nombre_cliente;

alter table public.reservas rename column customer_phone to telefono_cliente;

alter table public.reservas rename column modality to modalidad;

alter table public.reservas rename column starts_at to inicio;

alter table public.reservas rename column ends_at to fin;

alter table public.reservas rename column status to estado;

alter table public.reservas rename column total_cents to total_centimos;

alter table public.reservas rename column deposit_due_cents to adelanto_requerido_centimos;

alter table public.reservas rename column currency to moneda;

alter table public.reservas rename column created_at to creado_en;

alter table public.reservas rename column cancelled_at to cancelado_en;

alter table public.reservas rename column cancelled_by to cancelado_por;

alter table public.reservas rename column source to origen;

alter table public.reservas rename column expires_at to vence_en;

alter table public.booking_payments rename to adelantos_verificados;

alter table public.adelantos_verificados rename column booking_id to reserva_id;

alter table public.adelantos_verificados rename column business_id to negocio_id;

alter table public.adelantos_verificados rename column request_id to solicitud_id;

alter table public.adelantos_verificados rename column amount_cents to importe_centimos;

alter table public.adelantos_verificados rename column currency to moneda;

alter table public.adelantos_verificados rename column method to medio;

alter table public.adelantos_verificados rename column reference to referencia;

alter table public.adelantos_verificados rename column verified_by to verificado_por;

alter table public.adelantos_verificados rename column verified_at to verificado_en;

alter table public.availability_versions rename to versiones_disponibilidad;

alter table public.versiones_disponibilidad rename column resource_id to recurso_id;

alter table public.guest_booking_access rename to accesos_reserva_invitado;

alter table public.accesos_reserva_invitado rename column booking_id to reserva_id;

alter table public.accesos_reserva_invitado rename column token_hash to hash_token;

alter table public.adelantos_verificados drop constraint booking_payments_check;

update public.negocios set tipo_negocio = case tipo_negocio when 'sports_courts' then 'canchas_deportivas' else tipo_negocio end;

update public.recursos set tipo_recurso = case tipo_recurso when 'court' then 'cancha' else tipo_recurso end;

update public.miembros_negocio set rol = case rol when 'owner' then 'propietario' when 'staff' then 'encargado' else rol end;

update public.reservas set estado = case estado when 'pending_deposit' then 'pendiente_adelanto' when 'confirmed' then 'confirmada' when 'cancelled' then 'cancelada' when 'expired' then 'vencida' else estado end;

update public.reservas set origen = case origen when 'guest' then 'invitado' else origen end;

update public.adelantos_verificados set medio = case medio when 'cash' then 'efectivo' when 'card' then 'tarjeta' when 'transfer' then 'transferencia' else medio end;

update public.recursos set modalidades = array(select case valor when 'volleyball' then 'voley' when 'football_5' then 'futbol_5' else valor end from unnest(modalidades) with ordinality as m(valor,orden) order by orden) where modalidades is not null;

update public.reservas set modalidad = case modalidad when 'volleyball' then 'voley' when 'football_5' then 'futbol_5' else modalidad end;

alter table public.negocios alter column tipo_negocio set default 'canchas_deportivas';

alter table public.recursos alter column tipo_recurso set default 'cancha';

alter table public.reservas alter column estado set default 'pendiente_adelanto';

alter table public.recursos add constraint recursos_tipo_recurso_valido check(tipo_recurso = 'cancha');

alter table public.miembros_negocio add constraint miembros_negocio_rol_valido check(rol in ('propietario','encargado'));

alter table public.reservas add constraint reservas_estado_valido check(estado in ('pendiente_adelanto','confirmada','cancelada','vencida'));

alter table public.reservas add constraint reservas_origen_valido check(origen in ('manual','invitado'));

alter table public.adelantos_verificados add constraint adelantos_medio_valido check(medio in ('efectivo','yape','tarjeta','transferencia'));

alter table public.reservas add constraint reservas_sin_solapamientos exclude using gist (recurso_id with =, tstzrange(inicio,fin,'[)') with &&) where (estado in ('pendiente_adelanto','confirmada'));

alter table public.adelantos_verificados add constraint adelantos_referencia_requerida check(medio = 'efectivo' or length(trim(referencia)) > 0);

create function public.notificar_cambio_reserva() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.versiones_disponibilidad(recurso_id, version) values (new.recurso_id, 1)
  on conflict (recurso_id) do update set version = public.versiones_disponibilidad.version + 1;
  return new;
end $$;

revoke all on function public.notificar_cambio_reserva() from public, anon, authenticated;

create function public.crear_reserva_manual(
  p_recurso_id uuid, p_fecha date, p_hora_inicio integer, p_horas integer,
  p_modalidad text, p_nombre_cliente text, p_telefono_cliente text, p_solicitud_id uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  r public.recursos%rowtype;
  h public.horarios_semanales_sede%rowtype;
  prior public.reservas%rowtype;
  tz text;
  start_time timestamptz;
  end_time timestamptz;
  result uuid;
  total integer;
  deposit integer;
begin
  if auth.uid() is null then raise exception 'SESION_REQUERIDA' using errcode = '42501'; end if;
  select * into r from public.recursos where id = p_recurso_id for update;
  if not found then raise exception 'RECURSO_NO_DISPONIBLE'; end if;
  if not exists (select 1 from public.miembros_negocio m
    where m.negocio_id = r.negocio_id and m.usuario_id = auth.uid() and m.rol in ('propietario', 'encargado'))
    then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  if p_fecha is null or p_hora_inicio is null or p_horas is null or p_solicitud_id is null
    or p_hora_inicio not between 0 and 23 or p_horas not between 1 and 16
    or p_nombre_cliente is null or length(trim(p_nombre_cliente)) not between 2 and 120
    or p_telefono_cliente is null or length(trim(p_telefono_cliente)) not between 6 and 30
    then raise exception 'RESERVA_INVALIDA'; end if;
  select zona_horaria into tz from public.sedes where id = r.sede_id;
  start_time := (p_fecha + pg_catalog.make_time(p_hora_inicio, 0, 0)) at time zone tz;
  end_time := start_time + pg_catalog.make_interval(hours => p_horas);
  select * into prior from public.reservas where negocio_id = r.negocio_id
    and creado_por = auth.uid() and solicitud_id = p_solicitud_id;
  if found then
    if prior.recurso_id <> p_recurso_id or prior.inicio <> start_time or prior.fin <> end_time
      or prior.modalidad is distinct from p_modalidad or prior.nombre_cliente <> trim(p_nombre_cliente)
      or prior.telefono_cliente <> trim(p_telefono_cliente) then raise exception 'SOLICITUD_CON_DATOS_DISTINTOS'; end if;
    return prior.id;
  end if;
  if not r.activo or r.incremento_reserva_minutos is distinct from 60
    or r.precio_hora_centimos is null or p_modalidad is null
    or r.modalidades is null or not (p_modalidad = any(r.modalidades))
    then raise exception 'RECURSO_NO_DISPONIBLE'; end if;
  if start_time <= now() then raise exception 'HORA_INICIADA'; end if;
  select * into h from public.horarios_semanales_sede where sede_id = r.sede_id
    and dia_semana_iso = extract(isodow from p_fecha)::integer;
  if not found or (start_time at time zone tz)::time < h.abre_a
    or (end_time at time zone tz)::date <> p_fecha
    or (end_time at time zone tz)::time > h.cierra_a
    then raise exception 'FUERA_DE_HORARIO'; end if;
  total := r.precio_hora_centimos * p_horas;
  deposit := coalesce(r.adelanto_fijo_centimos, r.adelanto_hora_centimos * p_horas);
  if deposit is null or deposit > total then raise exception 'RECURSO_NO_DISPONIBLE'; end if;
  insert into public.reservas (negocio_id, sede_id, recurso_id, creado_por, solicitud_id,
    nombre_cliente, telefono_cliente, modalidad, inicio, fin, total_centimos, adelanto_requerido_centimos)
  values (r.negocio_id, r.sede_id, r.id, auth.uid(), p_solicitud_id,
    trim(p_nombre_cliente), trim(p_telefono_cliente), p_modalidad, start_time, end_time, total, deposit)
  returning id into result;
  return result;
end $$;

revoke all on function public.crear_reserva_manual(uuid,date,integer,integer,text,text,text,uuid) from public, anon, authenticated;

grant execute on function public.crear_reserva_manual(uuid,date,integer,integer,text,text,text,uuid) to authenticated;

create function public.cancelar_reserva_manual(p_reserva_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare b public.reservas%rowtype;
begin
  select * into b from public.reservas where id = p_reserva_id for update;
  if not found or auth.uid() is null or not exists (select 1 from public.miembros_negocio m
    where m.negocio_id = b.negocio_id and m.usuario_id = auth.uid() and m.rol in ('propietario','encargado'))
    then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  if b.estado = 'cancelada' then return b.id; end if;
  if b.estado <> 'pendiente_adelanto' then raise exception 'CANCELACION_REQUIERE_REVISION_PAGO'; end if;
  update public.reservas set estado = 'cancelada', cancelado_en = now(), cancelado_por = auth.uid() where id = b.id;
  return b.id;
end $$;

revoke all on function public.cancelar_reserva_manual(uuid) from public, anon, authenticated;

grant execute on function public.cancelar_reserva_manual(uuid) to authenticated;

create function public.calcular_disponibilidad(p_recurso_id uuid, p_fecha date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.recursos%rowtype; h public.horarios_semanales_sede%rowtype; tz text; franjas jsonb;
begin
  select res.* into r from public.recursos res join public.negocios b on b.id = res.negocio_id
    where res.id = p_recurso_id and res.activo and b.publicado;
  if not found or r.incremento_reserva_minutos is distinct from 60 or p_fecha is null
    then raise exception 'RECURSO_NO_DISPONIBLE'; end if;
  select zona_horaria into tz from public.sedes where id = r.sede_id;
  select * into h from public.horarios_semanales_sede where sede_id = r.sede_id
    and dia_semana_iso = extract(isodow from p_fecha)::integer;
  if not found then return jsonb_build_object('franjas','[]'::jsonb,'zona_horaria',tz,'hora_servidor',now()); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'inicio', t, 'fin', t + interval '1 hour',
    'hora', extract(hour from t at time zone tz)::integer,
    'estado', case when t <= now() then 'pasada'
      when exists(select 1 from public.reservas b where b.recurso_id = r.id and b.estado = 'confirmada'
        and b.inicio < t + interval '1 hour' and b.fin > t) then 'ocupada'
      when exists(select 1 from public.reservas b where b.recurso_id = r.id and b.estado = 'pendiente_adelanto'
        and b.inicio < t + interval '1 hour' and b.fin > t) then 'pendiente' else 'libre' end
  ) order by t), '[]'::jsonb) into franjas
  from pg_catalog.generate_series((p_fecha + h.abre_a) at time zone tz,
    ((p_fecha + h.cierra_a) at time zone tz) - interval '1 hour', interval '1 hour') as times(t);
  return jsonb_build_object('franjas',franjas,'zona_horaria',tz,'hora_servidor',now());
end $$;

revoke all on function public.calcular_disponibilidad(uuid,date) from public, anon, authenticated;

create or replace function public.consultar_disponibilidad(p_recurso_id uuid,p_fecha date) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.vencer_reservas_invitado(p_recurso_id);
  return public.calcular_disponibilidad(p_recurso_id,p_fecha);
end $$;

revoke all on function public.consultar_disponibilidad(uuid,date) from public, anon, authenticated;

grant execute on function public.consultar_disponibilidad(uuid,date) to anon, authenticated;

create function public.validar_adelanto_manual(p_reserva_id uuid, p_medio text, p_referencia text, p_solicitud_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare b public.reservas%rowtype; prior public.adelantos_verificados%rowtype; result uuid;
begin
  select * into b from public.reservas where id = p_reserva_id for update;
  if not found or auth.uid() is null or not exists(select 1 from public.miembros_negocio m
    where m.negocio_id = b.negocio_id and m.usuario_id = auth.uid() and m.rol in ('propietario','encargado'))
    then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  if p_solicitud_id is null or p_medio is null or p_medio not in ('efectivo','yape','tarjeta','transferencia')
    or p_referencia is null or length(p_referencia) > 120
    or (p_medio <> 'efectivo' and length(trim(p_referencia)) = 0)
    then raise exception 'PAGO_INVALIDO'; end if;
  select * into prior from public.adelantos_verificados where reserva_id = b.id;
  if found then
    if prior.solicitud_id = p_solicitud_id and prior.medio = p_medio and prior.referencia = trim(p_referencia)
      then return prior.id; end if;
    raise exception 'ADELANTO_YA_VALIDADO';
  end if;
  if b.estado <> 'pendiente_adelanto' then raise exception 'RESERVA_NO_PENDIENTE'; end if;
  insert into public.adelantos_verificados(reserva_id,negocio_id,solicitud_id,importe_centimos,medio,referencia,verificado_por)
    values(b.id,b.negocio_id,p_solicitud_id,b.adelanto_requerido_centimos,p_medio,trim(p_referencia),auth.uid()) returning id into result;
  update public.reservas set estado = 'confirmada' where id = b.id;
  return result;
end $$;

revoke all on function public.validar_adelanto_manual(uuid,text,text,uuid) from public, anon, authenticated;

grant execute on function public.validar_adelanto_manual(uuid,text,text,uuid) to authenticated;

create or replace function public.vencer_reservas_invitado(p_recurso_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.reservas where recurso_id = p_recurso_id and estado = 'pendiente_adelanto' and vence_en <= now()) then
    perform 1 from public.recursos where id = p_recurso_id for update;
    update public.reservas set estado = 'vencida' where recurso_id = p_recurso_id
      and estado = 'pendiente_adelanto' and vence_en <= now();
  end if;
end $$;

revoke all on function public.vencer_reservas_invitado(uuid) from public, anon, authenticated;

create or replace function public.proteger_vencimiento_reserva() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform 1 from public.recursos where id = new.recurso_id for update;
    perform public.vencer_reservas_invitado(new.recurso_id);
  elsif new.estado = 'confirmada' and old.estado = 'pendiente_adelanto' and old.vence_en <= now() then
    raise exception 'PLAZO_INVITADO_VENCIDO';
  end if;
  return new;
end $$;

revoke all on function public.proteger_vencimiento_reserva() from public, anon, authenticated;

create or replace function public.crear_reserva_invitado(p_recurso_id uuid, p_fecha date, p_hora_inicio integer, p_horas integer,
  p_modalidad text, p_nombre_cliente text, p_telefono_cliente text, p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.recursos%rowtype; h public.horarios_semanales_sede%rowtype; b public.reservas%rowtype;
  tz text; start_time timestamptz; end_time timestamptz; result uuid; v_token_hash bytea; deposit integer;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'SOLICITUD_INVALIDA'; end if;
  v_token_hash := pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8'));
  select * into r from public.recursos where id = p_recurso_id for update;
  if not found or not r.activo or not exists(select 1 from public.negocios where id = r.negocio_id and publicado)
    or r.incremento_reserva_minutos is distinct from 60 then raise exception 'RECURSO_NO_DISPONIBLE'; end if;
  if p_fecha is null or p_hora_inicio is null or p_hora_inicio not between 0 and 23 or p_horas is null or p_horas not between 1 and 16
    or p_modalidad is null or r.modalidades is null or not (p_modalidad = any(r.modalidades))
    or p_nombre_cliente is null or length(trim(p_nombre_cliente)) not between 2 and 120
    or p_telefono_cliente is null or p_telefono_cliente !~ '^[0-9+ ()-]{6,30}$'
    then raise exception 'SOLICITUD_INVALIDA'; end if;
  select zona_horaria into tz from public.sedes where id = r.sede_id;
  start_time := (p_fecha + pg_catalog.make_time(p_hora_inicio,0,0)) at time zone tz;
  end_time := start_time + pg_catalog.make_interval(hours => p_horas);
  perform public.vencer_reservas_invitado(r.id);
  select booking.* into b from public.reservas booking join public.accesos_reserva_invitado a on a.reserva_id = booking.id where a.hash_token = v_token_hash;
  if found then
    if b.recurso_id <> r.id or b.inicio <> start_time or b.fin <> end_time or b.modalidad <> p_modalidad
      or b.nombre_cliente <> trim(p_nombre_cliente) or b.telefono_cliente <> trim(p_telefono_cliente)
      then raise exception 'SOLICITUD_CON_DATOS_DISTINTOS'; end if;
    return jsonb_build_object('id',b.id);
  end if;
  if start_time <= now() or p_fecha > (now() at time zone tz)::date + 90 then raise exception 'FECHA_INVALIDA'; end if;
  select * into h from public.horarios_semanales_sede where sede_id = r.sede_id and dia_semana_iso = extract(isodow from p_fecha)::integer;
  if not found or (start_time at time zone tz)::time < h.abre_a or (end_time at time zone tz)::date <> p_fecha
    or (end_time at time zone tz)::time > h.cierra_a then raise exception 'FUERA_DE_HORARIO'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(pg_catalog.regexp_replace(p_telefono_cliente,'[^0-9]','','g'),0));
  if (select count(*) from public.reservas where origen = 'invitado'
    and pg_catalog.regexp_replace(telefono_cliente,'[^0-9]','','g') = pg_catalog.regexp_replace(p_telefono_cliente,'[^0-9]','','g')
    and creado_en > now() - interval '1 hour') >= 3 then raise exception 'LIMITE_INVITADO'; end if;
  deposit := coalesce(r.adelanto_fijo_centimos,r.adelanto_hora_centimos*p_horas);
  if deposit is null or r.precio_hora_centimos is null then raise exception 'RECURSO_NO_DISPONIBLE'; end if;
  insert into public.reservas(negocio_id,sede_id,recurso_id,solicitud_id,nombre_cliente,telefono_cliente,modalidad,
    inicio,fin,total_centimos,adelanto_requerido_centimos,origen,vence_en)
    values(r.negocio_id,r.sede_id,r.id,gen_random_uuid(),trim(p_nombre_cliente),trim(p_telefono_cliente),p_modalidad,
      start_time,end_time,r.precio_hora_centimos*p_horas,deposit,'invitado',now()+interval '15 minutes') returning id into result;
  insert into public.accesos_reserva_invitado values(result,v_token_hash);
  return jsonb_build_object('id',result);
end $$;

revoke all on function public.crear_reserva_invitado(uuid,date,integer,integer,text,text,text,text) from public, anon, authenticated;

grant execute on function public.crear_reserva_invitado(uuid,date,integer,integer,text,text,text,text) to anon, authenticated;

create or replace function public.consultar_reserva_invitado(p_id uuid, p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.reservas%rowtype; business_name text; resource_name text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'ACCESO_DENEGADO'; end if;
  select booking.* into b from public.reservas booking join public.accesos_reserva_invitado a on a.reserva_id = booking.id
    where booking.id = p_id and a.hash_token = pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8'));
  if not found then raise exception 'ACCESO_DENEGADO'; end if;
  perform public.vencer_reservas_invitado(b.recurso_id);
  select * into b from public.reservas where id = p_id;
  select nombre into business_name from public.negocios where id = b.negocio_id;
  select nombre into resource_name from public.recursos where id = b.recurso_id;
  return jsonb_build_object('id',b.id,'negocio',business_name,'recurso',resource_name,'estado',b.estado,
    'inicio',b.inicio,'fin',b.fin,'vence_en',b.vence_en,'hora_servidor',clock_timestamp(),'total_centimos',b.total_centimos,'adelanto_requerido_centimos',b.adelanto_requerido_centimos);
end $$;

revoke all on function public.consultar_reserva_invitado(uuid,text) from public, anon, authenticated;

grant execute on function public.consultar_reserva_invitado(uuid,text) to anon, authenticated;

create trigger reserva_cambiada after insert or update on public.reservas for each row execute function public.notificar_cambio_reserva();

create trigger proteger_vencimiento before insert or update on public.reservas for each row execute function public.proteger_vencimiento_reserva();

drop function public.notify_booking_change();

drop function public.create_manual_booking(uuid,date,integer,integer,text,text,text,uuid);

drop function public.cancel_manual_booking(uuid);

drop function public.get_availability_snapshot(uuid,date);

drop function public.get_availability(uuid,date);

drop function public.verify_manual_deposit(uuid,text,text,uuid);

drop function public.expire_guest_bookings(uuid);

drop function public.guard_booking_expiry();

drop function public.create_guest_booking(uuid,date,integer,integer,text,text,text,text);

drop function public.get_guest_booking(uuid,text);

alter policy own_membership on public.miembros_negocio rename to membresia_propia;

alter policy visible_business on public.negocios rename to negocio_visible;

alter policy visible_branch on public.sedes rename to sede_visible;

alter policy visible_resource on public.recursos rename to recurso_visible;

alter policy visible_weekly_hours on public.horarios_semanales_sede rename to horarios_visibles;

alter policy member_read_bookings on public.reservas rename to miembros_leen_reservas;

alter policy published_availability_version on public.versiones_disponibilidad rename to version_disponibilidad_publicada;

alter policy member_read_payments on public.adelantos_verificados rename to miembros_leen_adelantos;

do $$ declare fila record; nombre_nuevo text; begin
  for fila in select c.conname, c.conrelid::regclass as tabla from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace where n.nspname='public' and t.relname in ('negocios','sedes','recursos','miembros_negocio','horarios_semanales_sede','reservas','adelantos_verificados','versiones_disponibilidad','accesos_reserva_invitado') loop
    nombre_nuevo := fila.conname;
    nombre_nuevo := replace(nombre_nuevo, 'booking_increment_minutes', 'incremento_reserva_minutos');
    nombre_nuevo := replace(nombre_nuevo, 'deposit_per_hour_cents', 'adelanto_hora_centimos');
    nombre_nuevo := replace(nombre_nuevo, 'availability_versions', 'versiones_disponibilidad');
    nombre_nuevo := replace(nombre_nuevo, 'business_memberships', 'miembros_negocio');
    nombre_nuevo := replace(nombre_nuevo, 'guest_booking_access', 'accesos_reserva_invitado');
    nombre_nuevo := replace(nombre_nuevo, 'branch_weekly_hours', 'horarios_semanales_sede');
    nombre_nuevo := replace(nombre_nuevo, 'deposit_fixed_cents', 'adelanto_fijo_centimos');
    nombre_nuevo := replace(nombre_nuevo, 'hourly_price_cents', 'precio_hora_centimos');
    nombre_nuevo := replace(nombre_nuevo, 'deposit_due_cents', 'adelanto_requerido_centimos');
    nombre_nuevo := replace(nombre_nuevo, 'booking_payments', 'adelantos_verificados');
    nombre_nuevo := replace(nombre_nuevo, 'customer_phone', 'telefono_cliente');
    nombre_nuevo := replace(nombre_nuevo, 'business_type', 'tipo_negocio');
    nombre_nuevo := replace(nombre_nuevo, 'customer_name', 'nombre_cliente');
    nombre_nuevo := replace(nombre_nuevo, 'configuration', 'configuracion');
    nombre_nuevo := replace(nombre_nuevo, 'opening_hour', 'hora_apertura');
    nombre_nuevo := replace(nombre_nuevo, 'closing_hour', 'hora_cierre');
    nombre_nuevo := replace(nombre_nuevo, 'cancelled_at', 'cancelado_en');
    nombre_nuevo := replace(nombre_nuevo, 'cancelled_by', 'cancelado_por');
    nombre_nuevo := replace(nombre_nuevo, 'amount_cents', 'importe_centimos');
    nombre_nuevo := replace(nombre_nuevo, 'business_id', 'negocio_id');
    nombre_nuevo := replace(nombre_nuevo, 'resource_id', 'recurso_id');
    nombre_nuevo := replace(nombre_nuevo, 'description', 'descripcion');
    nombre_nuevo := replace(nombre_nuevo, 'iso_weekday', 'dia_semana_iso');
    nombre_nuevo := replace(nombre_nuevo, 'total_cents', 'total_centimos');
    nombre_nuevo := replace(nombre_nuevo, 'verified_by', 'verificado_por');
    nombre_nuevo := replace(nombre_nuevo, 'verified_at', 'verificado_en');
    nombre_nuevo := replace(nombre_nuevo, 'businesses', 'negocios');
    nombre_nuevo := replace(nombre_nuevo, 'created_at', 'creado_en');
    nombre_nuevo := replace(nombre_nuevo, 'modalities', 'modalidades');
    nombre_nuevo := replace(nombre_nuevo, 'created_by', 'creado_por');
    nombre_nuevo := replace(nombre_nuevo, 'request_id', 'solicitud_id');
    nombre_nuevo := replace(nombre_nuevo, 'expires_at', 'vence_en');
    nombre_nuevo := replace(nombre_nuevo, 'booking_id', 'reserva_id');
    nombre_nuevo := replace(nombre_nuevo, 'token_hash', 'hash_token');
    nombre_nuevo := replace(nombre_nuevo, 'resources', 'recursos');
    nombre_nuevo := replace(nombre_nuevo, 'branch_id', 'sede_id');
    nombre_nuevo := replace(nombre_nuevo, 'published', 'publicado');
    nombre_nuevo := replace(nombre_nuevo, 'closes_at', 'cierra_a');
    nombre_nuevo := replace(nombre_nuevo, 'starts_at', 'inicio');
    nombre_nuevo := replace(nombre_nuevo, 'reference', 'referencia');
    nombre_nuevo := replace(nombre_nuevo, 'branches', 'sedes');
    nombre_nuevo := replace(nombre_nuevo, 'bookings', 'reservas');
    nombre_nuevo := replace(nombre_nuevo, 'timezone', 'zona_horaria');
    nombre_nuevo := replace(nombre_nuevo, 'maps_url', 'url_mapa');
    nombre_nuevo := replace(nombre_nuevo, 'currency', 'moneda');
    nombre_nuevo := replace(nombre_nuevo, 'opens_at', 'abre_a');
    nombre_nuevo := replace(nombre_nuevo, 'modality', 'modalidad');
    nombre_nuevo := replace(nombre_nuevo, 'requires', 'requiere');
    nombre_nuevo := replace(nombre_nuevo, 'user_id', 'usuario_id');
    nombre_nuevo := replace(nombre_nuevo, 'address', 'direccion');
    nombre_nuevo := replace(nombre_nuevo, 'ends_at', 'fin');
    nombre_nuevo := replace(nombre_nuevo, 'format', 'formato');
    nombre_nuevo := replace(nombre_nuevo, 'active', 'activo');
    nombre_nuevo := replace(nombre_nuevo, 'status', 'estado');
    nombre_nuevo := replace(nombre_nuevo, 'source', 'origen');
    nombre_nuevo := replace(nombre_nuevo, 'method', 'medio');
    nombre_nuevo := replace(nombre_nuevo, 'unique', 'unico');
    nombre_nuevo := replace(nombre_nuevo, 'check', 'verificacion');
    nombre_nuevo := replace(nombre_nuevo, 'start', 'inicio');
    nombre_nuevo := replace(nombre_nuevo, 'name', 'nombre');
    nombre_nuevo := replace(nombre_nuevo, 'kind', 'tipo_recurso');
    nombre_nuevo := replace(nombre_nuevo, 'role', 'rol');
    nombre_nuevo := replace(nombre_nuevo, 'pkey', 'clave_primaria');
    nombre_nuevo := replace(nombre_nuevo, 'fkey', 'clave_foranea');
    nombre_nuevo := replace(nombre_nuevo, 'mode', 'modo');
    nombre_nuevo := replace(nombre_nuevo, 'key', 'unico');
    nombre_nuevo := replace(nombre_nuevo, 'by', 'por');
    if nombre_nuevo <> fila.conname then execute format('alter table %s rename constraint %I to %I',fila.tabla,fila.conname,nombre_nuevo); end if;
  end loop;
end $$;

alter index public.resources_by_branch rename to recursos_por_sede;

alter index public.bookings_business_start rename to reservas_negocio_inicio;

notify pgrst, 'reload schema';

commit;
