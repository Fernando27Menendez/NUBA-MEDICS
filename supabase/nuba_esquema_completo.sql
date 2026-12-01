-- =====================================================================
-- NUBA MEDICS · Esquema completo en español (instalación desde cero)
-- =====================================================================
-- Equivale al estado final de todas las migraciones de RESERVANIA
-- (202610030001 → 202610230001) en un solo archivo, ya en español.
--
-- Uso: Supabase → SQL Editor → pegar TODO el archivo → Run. Una sola vez,
-- en un proyecto vacío. Es una transacción: si algo falla, no queda nada a medias.
-- NO ejecutar después las migraciones antiguas de supabase/migrations/.
--
-- Nota: los valores de rubro (canchas_deportivas, cancha, voley, futbol_5)
-- se mantienen para que la app actual funcione sin cambios. La adaptación
-- a clínicas/consultorios se hará en una migración posterior.
-- =====================================================================
begin;
create extension if not exists btree_gist with schema extensions;
set local search_path = public, extensions;

-- ---------------------------------------------------------------------
-- 1. Catálogo: negocios → sedes → recursos
-- ---------------------------------------------------------------------
create table public.negocios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(nombre) between 2 and 120),
  tipo_negocio text not null default 'canchas_deportivas',
  publicado boolean not null default false,
  creado_en timestamptz not null default now()
);

create table public.sedes (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id),
  nombre text not null,
  direccion text,
  zona_horaria text not null default 'America/Lima' check (zona_horaria = 'America/Lima'),
  hora_apertura smallint check (hora_apertura between 0 and 23),
  hora_cierre smallint check (hora_cierre between 1 and 24),
  url_mapa text,
  check (hora_apertura < hora_cierre),
  unique (id, negocio_id)
);

create table public.recursos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id),
  sede_id uuid not null,
  nombre text not null,
  tipo_recurso text not null default 'cancha' constraint recursos_tipo_recurso_valido check (tipo_recurso = 'cancha'),
  formato text,
  descripcion text not null default '',
  precio_hora_centimos integer check (precio_hora_centimos > 0),
  adelanto_hora_centimos integer check (adelanto_hora_centimos > 0 and adelanto_hora_centimos <= precio_hora_centimos),
  adelanto_fijo_centimos integer check (adelanto_fijo_centimos > 0),
  incremento_reserva_minutos smallint check (incremento_reserva_minutos > 0),
  modalidades text[],
  moneda text not null default 'PEN' check (moneda = 'PEN'),
  activo boolean not null default false,
  foreign key (sede_id, negocio_id) references public.sedes(id, negocio_id),
  unique (id, negocio_id, sede_id),
  constraint recurso_modo_adelanto check (adelanto_fijo_centimos is null or adelanto_hora_centimos is null),
  constraint recurso_activo_requiere_configuracion check (not activo or (
    formato is not null and length(trim(formato)) > 0
    and precio_hora_centimos is not null
    and (adelanto_fijo_centimos is not null or adelanto_hora_centimos is not null)))
);
create index recursos_por_sede on public.recursos(negocio_id, sede_id);

-- Cuentas de Supabase Auth vinculadas a un negocio.
create table public.miembros_negocio (
  negocio_id uuid not null references public.negocios(id),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  rol text not null constraint miembros_negocio_rol_valido check (rol in ('propietario', 'encargado')),
  primary key (negocio_id, usuario_id)
);

-- 1 = lunes … 7 = domingo. Un intervalo por día.
create table public.horarios_semanales_sede (
  negocio_id uuid not null,
  sede_id uuid not null,
  dia_semana_iso smallint not null check (dia_semana_iso between 1 and 7),
  abre_a time not null,
  cierra_a time not null,
  primary key (sede_id, dia_semana_iso),
  foreign key (sede_id, negocio_id) references public.sedes(id, negocio_id),
  check (abre_a < cierra_a)
);

-- ---------------------------------------------------------------------
-- 2. Reservas, adelantos, señal de disponibilidad e invitados
-- ---------------------------------------------------------------------
create table public.reservas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null,
  sede_id uuid not null,
  recurso_id uuid not null,
  creado_por uuid references auth.users(id),
  solicitud_id uuid not null,
  nombre_cliente text not null check (length(trim(nombre_cliente)) between 2 and 120),
  telefono_cliente text not null check (length(trim(telefono_cliente)) between 6 and 30),
  modalidad text not null,
  inicio timestamptz not null,
  fin timestamptz not null check (fin > inicio),
  estado text not null default 'pendiente_adelanto'
    constraint reservas_estado_valido check (estado in ('pendiente_adelanto','confirmada','cancelada','vencida')),
  total_centimos integer not null check (total_centimos > 0),
  adelanto_requerido_centimos integer not null check (adelanto_requerido_centimos > 0 and adelanto_requerido_centimos <= total_centimos),
  moneda text not null default 'PEN' check (moneda = 'PEN'),
  origen text not null default 'manual' constraint reservas_origen_valido check (origen in ('manual','invitado')),
  vence_en timestamptz,
  creado_en timestamptz not null default now(),
  cancelado_en timestamptz,
  cancelado_por uuid references auth.users(id),
  foreign key (recurso_id, negocio_id, sede_id) references public.recursos(id, negocio_id, sede_id),
  unique (negocio_id, creado_por, solicitud_id),
  unique (id, negocio_id),
  constraint reservas_sin_solapamientos exclude using gist
    (recurso_id with =, tstzrange(inicio, fin, '[)') with &&)
    where (estado in ('pendiente_adelanto', 'confirmada'))
);
create index reservas_negocio_inicio on public.reservas(negocio_id, inicio);

create table public.adelantos_verificados (
  id uuid primary key default gen_random_uuid(),
  reserva_id uuid not null unique,
  negocio_id uuid not null,
  solicitud_id uuid not null,
  importe_centimos integer not null check (importe_centimos > 0),
  moneda text not null default 'PEN' check (moneda = 'PEN'),
  medio text not null constraint adelantos_medio_valido check (medio in ('efectivo','yape','tarjeta','transferencia')),
  referencia text not null check (length(referencia) <= 120),
  verificado_por uuid not null references auth.users(id),
  verificado_en timestamptz not null default now(),
  foreign key (reserva_id, negocio_id) references public.reservas(id, negocio_id),
  unique (negocio_id, solicitud_id),
  constraint adelantos_referencia_requerida check (medio = 'efectivo' or length(trim(referencia)) > 0)
);

-- Señal pública para Realtime: nunca expone nombres ni teléfonos.
create table public.versiones_disponibilidad (
  recurso_id uuid primary key references public.recursos(id),
  version bigint not null default 0
);

-- Solo guarda el hash del token privado del invitado.
create table public.accesos_reserva_invitado (
  reserva_id uuid primary key references public.reservas(id),
  hash_token bytea not null unique
);

-- ---------------------------------------------------------------------
-- 3. Seguridad (RLS). El navegador solo lee; todo cambio pasa por funciones.
-- ---------------------------------------------------------------------
alter table public.negocios enable row level security;
alter table public.sedes enable row level security;
alter table public.recursos enable row level security;
alter table public.miembros_negocio enable row level security;
alter table public.horarios_semanales_sede enable row level security;
alter table public.reservas enable row level security;
alter table public.adelantos_verificados enable row level security;
alter table public.versiones_disponibilidad enable row level security;
alter table public.accesos_reserva_invitado enable row level security;

revoke all on public.negocios, public.sedes, public.recursos, public.miembros_negocio,
  public.horarios_semanales_sede, public.reservas, public.adelantos_verificados,
  public.versiones_disponibilidad, public.accesos_reserva_invitado from public, anon, authenticated;
grant select on public.negocios, public.sedes, public.recursos, public.miembros_negocio,
  public.horarios_semanales_sede, public.versiones_disponibilidad to anon, authenticated;
grant select on public.reservas, public.adelantos_verificados to authenticated;

create policy membresia_propia on public.miembros_negocio for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy negocio_visible on public.negocios for select to anon, authenticated
  using (publicado or exists (select 1 from public.miembros_negocio m
    where m.negocio_id = negocios.id and m.usuario_id = (select auth.uid())));
create policy sede_visible on public.sedes for select to anon, authenticated
  using (exists (select 1 from public.negocios b where b.id = sedes.negocio_id and b.publicado)
    or exists (select 1 from public.miembros_negocio m where m.negocio_id = sedes.negocio_id and m.usuario_id = (select auth.uid())));
create policy recurso_visible on public.recursos for select to anon, authenticated
  using ((activo and exists (select 1 from public.negocios b where b.id = recursos.negocio_id and b.publicado))
    or exists (select 1 from public.miembros_negocio m where m.negocio_id = recursos.negocio_id and m.usuario_id = (select auth.uid())));
create policy horarios_visibles on public.horarios_semanales_sede for select to anon, authenticated
  using (exists (select 1 from public.sedes b
    where b.id = horarios_semanales_sede.sede_id and b.negocio_id = horarios_semanales_sede.negocio_id));
create policy miembros_leen_reservas on public.reservas for select to authenticated
  using (exists (select 1 from public.miembros_negocio m
    where m.negocio_id = reservas.negocio_id and m.usuario_id = (select auth.uid())));
create policy miembros_leen_adelantos on public.adelantos_verificados for select to authenticated
  using (exists (select 1 from public.miembros_negocio m
    where m.negocio_id = adelantos_verificados.negocio_id and m.usuario_id = (select auth.uid())));
create policy version_disponibilidad_publicada on public.versiones_disponibilidad for select to anon, authenticated
  using (exists (select 1 from public.recursos r join public.negocios b on b.id = r.negocio_id
    where r.id = versiones_disponibilidad.recurso_id and r.activo and b.publicado));

-- ---------------------------------------------------------------------
-- 4. Funciones y triggers
-- ---------------------------------------------------------------------
create function public.notificar_cambio_reserva() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.versiones_disponibilidad(recurso_id, version) values (new.recurso_id, 1)
  on conflict (recurso_id) do update set version = public.versiones_disponibilidad.version + 1;
  return new;
end $$;
revoke all on function public.notificar_cambio_reserva() from public, anon, authenticated;

create function public.vencer_reservas_invitado(p_recurso_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.reservas where recurso_id = p_recurso_id and estado = 'pendiente_adelanto' and vence_en <= now()) then
    perform 1 from public.recursos where id = p_recurso_id for update;
    update public.reservas set estado = 'vencida' where recurso_id = p_recurso_id
      and estado = 'pendiente_adelanto' and vence_en <= now();
  end if;
end $$;
revoke all on function public.vencer_reservas_invitado(uuid) from public, anon, authenticated;

create function public.proteger_vencimiento_reserva() returns trigger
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

create trigger reserva_cambiada after insert or update on public.reservas
  for each row execute function public.notificar_cambio_reserva();
create trigger proteger_vencimiento before insert or update on public.reservas
  for each row execute function public.proteger_vencimiento_reserva();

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

-- Solo ocupación por franja; sin datos de clientes.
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

create function public.consultar_disponibilidad(p_recurso_id uuid, p_fecha date) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.vencer_reservas_invitado(p_recurso_id);
  return public.calcular_disponibilidad(p_recurso_id, p_fecha);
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

create function public.crear_reserva_invitado(p_recurso_id uuid, p_fecha date, p_hora_inicio integer, p_horas integer,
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
  -- Límite básico por teléfono (no verifica la titularidad del número).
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

create function public.consultar_reserva_invitado(p_id uuid, p_token text) returns jsonb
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
    'inicio',b.inicio,'fin',b.fin,'vence_en',b.vence_en,'hora_servidor',clock_timestamp(),
    'total_centimos',b.total_centimos,'adelanto_requerido_centimos',b.adelanto_requerido_centimos);
end $$;
revoke all on function public.consultar_reserva_invitado(uuid,text) from public, anon, authenticated;
grant execute on function public.consultar_reserva_invitado(uuid,text) to anon, authenticated;

-- Realtime: la agenda escucha solo el contador de versiones.
alter publication supabase_realtime add table public.versiones_disponibilidad;

notify pgrst, 'reload schema';
commit;

-- Comprobación: deben aparecer 9 tablas, todas con RLS = true.
select tablename, rowsecurity from pg_tables
where schemaname = 'public' order by tablename;
