-- =====================================================================
-- NUBA MEDICS · Esquema completo (v2: citas en centros de salud + pagos Niubiz)
-- =====================================================================
-- Base: Plan de Negocio NUBA, capítulo 3 (Gestión operativa).
--   · Catálogo y filtros: especialidad / necesidad declarada, precio y ubicación.
--   · Disponibilidad: horarios, profesional, duración y cupos (una agenda por servicio).
--   · Reserva y pago: bloqueo temporal (5 min), checkout y confirmación validada en servidor.
--   · Cuenta del paciente: sus citas, comprobantes y cancelación (solo su información).
--   · Panel del centro: agenda, atención y liquidación, con roles.
--
-- Uso: Supabase → SQL Editor → pegar TODO → Run. Una sola vez, en un proyecto vacío.
-- Todo cambio de datos desde el navegador pasa por funciones; las tablas solo se leen.
-- =====================================================================
begin;
create extension if not exists btree_gist with schema extensions;
set local search_path = public, extensions;

-- ---------------------------------------------------------------------
-- 1. Catálogo: centros → sedes → servicios (agenda) ; especialidades y profesionales
-- ---------------------------------------------------------------------
create table public.centros (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 2 and 120),
  tipo text not null default 'clinica' check (tipo in ('clinica','hospital_privado','centro_salud','consultorio','laboratorio')),
  ruc text check (ruc ~ '^[0-9]{11}$'),
  codigo_renipress text check (length(codigo_renipress) <= 20),
  telefono text check (length(telefono) <= 30),
  descripcion text not null default '' check (length(descripcion) <= 600),
  -- Comisión acordada en el convenio; se congela en cada cita al reservar.
  comision_porcentaje numeric(5,2) not null default 10 check (comision_porcentaje between 0 and 50),
  publicado boolean not null default false,
  creado_en timestamptz not null default now()
);

create table public.sedes (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centros(id),
  nombre text not null check (length(trim(nombre)) between 2 and 120),
  direccion text check (length(direccion) <= 200),
  distrito text check (length(distrito) <= 80),
  ciudad text not null default 'Puno' check (length(ciudad) <= 80),
  url_mapa text check (url_mapa ~ '^https://'),
  latitud double precision,
  longitud double precision,
  constraint sedes_coordenadas_validas check (
    (latitud is null and longitud is null)
    or (latitud is not null and longitud is not null
        and latitud between -90 and 90 and longitud between -180 and 180)),
  zona_horaria text not null default 'America/Lima' check (zona_horaria = 'America/Lima'),
  unique (id, centro_id)
);

-- Catálogo común. "categoria" es la necesidad declarada por el usuario (informativa, no diagnóstico).
create table public.especialidades (
  id smallint generated always as identity primary key,
  nombre text not null unique,
  categoria text not null
);

create table public.profesionales (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centros(id),
  nombres text not null check (length(trim(nombres)) between 2 and 120),
  colegiatura text check (length(colegiatura) <= 20),   -- CMP, COP, CPsP, etc.
  especialidad_id smallint references public.especialidades(id),
  activo boolean not null default true,
  unique (id, centro_id)
);

-- Un servicio es lo que se reserva y tiene UNA agenda: sus citas no se solapan.
create table public.servicios (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centros(id),
  sede_id uuid not null,
  especialidad_id smallint not null references public.especialidades(id),
  profesional_id uuid,
  nombre text not null check (length(trim(nombre)) between 2 and 120),
  descripcion text not null default '' check (length(descripcion) <= 600),
  duracion_minutos smallint not null check (duracion_minutos between 10 and 240),
  precio_centimos integer check (precio_centimos > 0),
  moneda text not null default 'PEN' check (moneda = 'PEN'),
  horas_minimas_cancelacion smallint not null default 24 check (horas_minimas_cancelacion between 0 and 168),
  condiciones text not null default '' check (length(condiciones) <= 600),
  activo boolean not null default false,
  foreign key (sede_id, centro_id) references public.sedes(id, centro_id),
  foreign key (profesional_id, centro_id) references public.profesionales(id, centro_id),
  unique (id, centro_id, sede_id),
  constraint servicio_activo_requiere_precio check (not activo or precio_centimos is not null)
);
create index servicios_por_centro on public.servicios(centro_id, sede_id);
create index servicios_por_especialidad on public.servicios(especialidad_id) where activo;

-- 1 = lunes … 7 = domingo. Admite turnos partidos (mañana y tarde) sin solaparse.
create table public.horarios_servicio (
  servicio_id uuid not null references public.servicios(id),
  dia_semana_iso smallint not null check (dia_semana_iso between 1 and 7),
  abre_a time not null,
  cierra_a time not null,
  primary key (servicio_id, dia_semana_iso, abre_a),
  check (abre_a < cierra_a),
  constraint horarios_sin_solapamientos exclude using gist (
    servicio_id with =, dia_semana_iso with =,
    int4range((extract(epoch from abre_a) / 60)::integer, (extract(epoch from cierra_a) / 60)::integer) with &&)
);

-- Feriados, vacaciones o cierres puntuales.
create table public.bloqueos_agenda (
  id uuid primary key default gen_random_uuid(),
  servicio_id uuid not null references public.servicios(id),
  inicio timestamptz not null,
  fin timestamptz not null check (fin > inicio),
  motivo text not null default '' check (length(motivo) <= 200)
);
create index bloqueos_por_servicio on public.bloqueos_agenda(servicio_id, inicio);

create table public.miembros_centro (
  centro_id uuid not null references public.centros(id),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  rol text not null check (rol in ('administrador', 'recepcion')),
  primary key (centro_id, usuario_id)
);

-- ---------------------------------------------------------------------
-- 2. Pacientes, citas, pagos
-- ---------------------------------------------------------------------
-- Datos mínimos de identidad y contacto (Ley 29733). Sin datos clínicos.
create table public.pacientes (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  nombres text not null check (length(trim(nombres)) between 2 and 80),
  apellidos text not null check (length(trim(apellidos)) between 2 and 80),
  tipo_documento text not null check (tipo_documento in ('DNI','CE','PASAPORTE')),
  numero_documento text not null check (numero_documento ~ '^[A-Za-z0-9]{6,15}$'),
  telefono text not null check (telefono ~ '^[0-9+ ()-]{6,20}$'),
  acepta_terminos_en timestamptz not null default now(),
  -- Consentimiento separado: reservar no autoriza publicidad.
  acepta_publicidad boolean not null default false,
  creado_en timestamptz not null default now()
);

create table public.citas (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null,
  sede_id uuid not null,
  servicio_id uuid not null,
  usuario_id uuid not null references auth.users(id),
  solicitud_id uuid not null,
  -- Persona atendida (puede ser un familiar del titular de la cuenta).
  paciente_nombre text not null check (length(trim(paciente_nombre)) between 2 and 120),
  paciente_tipo_documento text not null check (paciente_tipo_documento in ('DNI','CE','PASAPORTE')),
  paciente_numero_documento text not null check (paciente_numero_documento ~ '^[A-Za-z0-9]{6,15}$'),
  paciente_telefono text not null check (paciente_telefono ~ '^[0-9+ ()-]{6,20}$'),
  inicio timestamptz not null,
  fin timestamptz not null check (fin > inicio),
  estado text not null default 'pendiente_pago' check (estado in (
    'pendiente_pago',   -- horario bloqueado mientras se paga
    'confirmada',       -- pago autorizado y validado en servidor
    'vencida',          -- el bloqueo terminó sin pago
    'cancelada',
    'pago_por_revisar', -- pago llegó tarde y el horario ya no estaba libre: devolver o reprogramar
    'atendida',
    'no_asistio')),
  precio_centimos integer not null check (precio_centimos > 0),
  comision_centimos integer not null check (comision_centimos >= 0 and comision_centimos <= precio_centimos),
  moneda text not null default 'PEN' check (moneda = 'PEN'),
  vence_en timestamptz not null,
  creado_en timestamptz not null default now(),
  confirmada_en timestamptz,
  cancelado_en timestamptz,
  cancelado_por uuid references auth.users(id),
  motivo_cancelacion text check (length(motivo_cancelacion) <= 200),
  foreign key (servicio_id, centro_id, sede_id) references public.servicios(id, centro_id, sede_id),
  unique (usuario_id, solicitud_id),
  unique (id, centro_id),
  constraint citas_sin_solapamientos exclude using gist
    (servicio_id with =, tstzrange(inicio, fin, '[)') with &&)
    where (estado in ('pendiente_pago', 'confirmada', 'atendida', 'no_asistio'))
);
create index citas_centro_inicio on public.citas(centro_id, inicio);
create index citas_usuario on public.citas(usuario_id, inicio desc);

-- purchaseNumber de Niubiz: numérico, único por intento, máximo 12 dígitos.
create sequence public.numero_compra_seq as bigint start 100000001 maxvalue 999999999999 no cycle;

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  cita_id uuid not null,
  centro_id uuid not null,
  usuario_id uuid not null references auth.users(id),
  pasarela text not null default 'niubiz' check (pasarela = 'niubiz'),
  numero_compra bigint not null unique default nextval('public.numero_compra_seq'),
  importe_centimos integer not null check (importe_centimos > 0),
  moneda text not null default 'PEN' check (moneda = 'PEN'),
  estado text not null default 'iniciado' check (estado in ('iniciado','autorizado','rechazado','error')),
  -- Datos devueltos por Niubiz. Nunca se guarda el número completo de tarjeta.
  transaccion_id text check (length(transaccion_id) <= 64),
  codigo_autorizacion text check (length(codigo_autorizacion) <= 20),
  codigo_accion text check (length(codigo_accion) <= 10),
  descripcion_accion text check (length(descripcion_accion) <= 200),
  tarjeta_enmascarada text check (tarjeta_enmascarada ~ '^[0-9*]{12,19}$'),
  marca_tarjeta text check (length(marca_tarjeta) <= 20),
  fecha_transaccion text check (length(fecha_transaccion) <= 20),  -- yyMMddHHmmss, necesaria para anular
  reembolso_estado text check (reembolso_estado in ('pendiente','realizado')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (cita_id, centro_id) references public.citas(id, centro_id)
);
create unique index un_pago_autorizado_por_cita on public.pagos(cita_id) where estado = 'autorizado';
create index pagos_centro on public.pagos(centro_id, creado_en);

-- Señal pública para Realtime: nunca expone datos de pacientes.
create table public.versiones_disponibilidad (
  servicio_id uuid primary key references public.servicios(id),
  version bigint not null default 0
);

-- ---------------------------------------------------------------------
-- 3. Seguridad (RLS)
-- ---------------------------------------------------------------------
alter table public.centros enable row level security;
alter table public.sedes enable row level security;
alter table public.especialidades enable row level security;
alter table public.profesionales enable row level security;
alter table public.servicios enable row level security;
alter table public.horarios_servicio enable row level security;
alter table public.bloqueos_agenda enable row level security;
alter table public.miembros_centro enable row level security;
alter table public.pacientes enable row level security;
alter table public.citas enable row level security;
alter table public.pagos enable row level security;
alter table public.versiones_disponibilidad enable row level security;

revoke all on public.centros, public.sedes, public.especialidades, public.profesionales, public.servicios,
  public.horarios_servicio, public.bloqueos_agenda, public.miembros_centro, public.pacientes,
  public.citas, public.pagos, public.versiones_disponibilidad from public, anon, authenticated;
revoke all on sequence public.numero_compra_seq from public, anon, authenticated;
grant select on public.centros, public.sedes, public.especialidades, public.profesionales, public.servicios,
  public.horarios_servicio, public.bloqueos_agenda, public.versiones_disponibilidad to anon, authenticated;
grant select on public.miembros_centro, public.citas, public.pagos to authenticated;
grant select, insert, update on public.pacientes to authenticated;

-- Atajo reutilizable para las políticas: ¿el usuario actual pertenece al centro?
create function public.es_miembro(p_centro_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros_centro m
    where m.centro_id = p_centro_id and m.usuario_id = (select auth.uid()))
$$;
revoke all on function public.es_miembro(uuid) from public, anon, authenticated;
grant execute on function public.es_miembro(uuid) to anon, authenticated;

create policy membresia_propia on public.miembros_centro for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy centro_visible on public.centros for select to anon, authenticated
  using (publicado or public.es_miembro(id));
create policy sede_visible on public.sedes for select to anon, authenticated
  using (exists (select 1 from public.centros c where c.id = sedes.centro_id and c.publicado) or public.es_miembro(centro_id));
create policy especialidades_publicas on public.especialidades for select to anon, authenticated using (true);
create policy profesional_visible on public.profesionales for select to anon, authenticated
  using ((activo and exists (select 1 from public.centros c where c.id = profesionales.centro_id and c.publicado)) or public.es_miembro(centro_id));
create policy servicio_visible on public.servicios for select to anon, authenticated
  using ((activo and exists (select 1 from public.centros c where c.id = servicios.centro_id and c.publicado)) or public.es_miembro(centro_id));
create policy horario_visible on public.horarios_servicio for select to anon, authenticated
  using (exists (select 1 from public.servicios s where s.id = horarios_servicio.servicio_id));
create policy bloqueo_visible on public.bloqueos_agenda for select to anon, authenticated
  using (exists (select 1 from public.servicios s where s.id = bloqueos_agenda.servicio_id));
create policy version_visible on public.versiones_disponibilidad for select to anon, authenticated
  using (exists (select 1 from public.servicios s where s.id = versiones_disponibilidad.servicio_id));

create policy perfil_propio_leer on public.pacientes for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy perfil_propio_crear on public.pacientes for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy perfil_propio_editar on public.pacientes for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

create policy citas_propias_o_del_centro on public.citas for select to authenticated
  using (usuario_id = (select auth.uid()) or public.es_miembro(centro_id));
create policy pagos_propios_o_del_centro on public.pagos for select to authenticated
  using (usuario_id = (select auth.uid()) or public.es_miembro(centro_id));

-- ---------------------------------------------------------------------
-- 4. Parámetros, vencimientos y señal de cambios
-- ---------------------------------------------------------------------
-- Plan 3.3: bloqueo de cinco minutos como parámetro inicial de prueba.
create function public.minutos_bloqueo() returns integer language sql immutable as 'select 5';
-- Ventana de reserva hacia adelante.
create function public.dias_reserva_maximos() returns integer language sql immutable as 'select 60';

create function public.vencer_citas_pendientes(p_servicio_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.citas where servicio_id = p_servicio_id
      and estado = 'pendiente_pago' and vence_en <= now()) then
    perform 1 from public.servicios where id = p_servicio_id for update;
    update public.citas set estado = 'vencida'
      where servicio_id = p_servicio_id and estado = 'pendiente_pago' and vence_en <= now();
  end if;
end $$;
revoke all on function public.vencer_citas_pendientes(uuid) from public, anon, authenticated;

create function public.notificar_cambio_cita() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.versiones_disponibilidad(servicio_id, version) values (new.servicio_id, 1)
  on conflict (servicio_id) do update set version = public.versiones_disponibilidad.version + 1;
  return new;
end $$;
revoke all on function public.notificar_cambio_cita() from public, anon, authenticated;
create trigger cita_cambiada after insert or update on public.citas
  for each row execute function public.notificar_cambio_cita();

-- ¿p_inicio es el comienzo de una franja válida del servicio? Devuelve el fin o null.
create function public.validar_franja(p_servicio public.servicios, p_inicio timestamptz) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare tz text; local_ts timestamp; dur interval; v_fin timestamptz;
begin
  select zona_horaria into tz from public.sedes where id = p_servicio.sede_id;
  local_ts := p_inicio at time zone tz;
  dur := pg_catalog.make_interval(mins => p_servicio.duracion_minutos);
  v_fin := p_inicio + dur;
  if not exists (select 1 from public.horarios_servicio h
      where h.servicio_id = p_servicio.id
        and h.dia_semana_iso = extract(isodow from local_ts)::integer
        and local_ts::time >= h.abre_a
        and (v_fin at time zone tz)::date = local_ts::date
        and (v_fin at time zone tz)::time <= h.cierra_a
        and (extract(epoch from (local_ts::time - h.abre_a)) / 60)::integer % p_servicio.duracion_minutos = 0
        and extract(second from local_ts) = 0)
    then return null; end if;
  if exists (select 1 from public.bloqueos_agenda b where b.servicio_id = p_servicio.id
      and b.inicio < v_fin and b.fin > p_inicio) then return null; end if;
  return v_fin;
end $$;
revoke all on function public.validar_franja(public.servicios, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Disponibilidad pública (solo ocupación, sin datos de pacientes)
-- ---------------------------------------------------------------------
create function public.calcular_disponibilidad(p_servicio_id uuid, p_fecha date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s public.servicios%rowtype; tz text; franjas jsonb; dur interval;
begin
  select sv.* into s from public.servicios sv join public.centros c on c.id = sv.centro_id
    where sv.id = p_servicio_id and sv.activo and c.publicado;
  if not found or p_fecha is null then raise exception 'SERVICIO_NO_DISPONIBLE'; end if;
  select zona_horaria into tz from public.sedes where id = s.sede_id;
  dur := pg_catalog.make_interval(mins => s.duracion_minutos);
  select coalesce(jsonb_agg(jsonb_build_object(
      'inicio', t, 'fin', t + dur,
      'estado', case
        when t <= now() or p_fecha > (now() at time zone tz)::date + public.dias_reserva_maximos() then 'pasada'
        when exists (select 1 from public.bloqueos_agenda b where b.servicio_id = s.id and b.inicio < t + dur and b.fin > t) then 'bloqueada'
        when exists (select 1 from public.citas ci where ci.servicio_id = s.id
          and ci.estado in ('pendiente_pago','confirmada','atendida','no_asistio')
          and not (ci.estado = 'pendiente_pago' and ci.vence_en <= now())
          and ci.inicio < t + dur and ci.fin > t) then 'ocupada'
        else 'libre' end
    ) order by t), '[]'::jsonb) into franjas
  from public.horarios_servicio h,
    lateral pg_catalog.generate_series((p_fecha + h.abre_a) at time zone tz,
      ((p_fecha + h.cierra_a) at time zone tz) - dur, dur) as times(t)
  where h.servicio_id = s.id and h.dia_semana_iso = extract(isodow from p_fecha)::integer;
  return jsonb_build_object('franjas', franjas, 'zona_horaria', tz, 'hora_servidor', now(),
    'duracion_minutos', s.duracion_minutos);
end $$;
revoke all on function public.calcular_disponibilidad(uuid,date) from public, anon, authenticated;

create function public.consultar_disponibilidad(p_servicio_id uuid, p_fecha date) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.vencer_citas_pendientes(p_servicio_id);
  return public.calcular_disponibilidad(p_servicio_id, p_fecha);
end $$;
revoke all on function public.consultar_disponibilidad(uuid,date) from public, anon, authenticated;
grant execute on function public.consultar_disponibilidad(uuid,date) to anon, authenticated;

-- "Próximo horario disponible" de cada servicio publicado (para el buscador). Mira 14 días.
create function public.proximos_horarios() returns table (servicio_id uuid, inicio timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare s record; d date; f jsonb; hoy date;
begin
  hoy := (now() at time zone 'America/Lima')::date;
  for s in select sv.id from public.servicios sv join public.centros c on c.id = sv.centro_id
      where sv.activo and c.publicado loop
    for d in select g::date from generate_series(hoy, hoy + 13, interval '1 day') g loop
      f := jsonb_path_query_first(public.calcular_disponibilidad(s.id, d), '$.franjas[*] ? (@.estado == "libre")');
      if f is not null then
        servicio_id := s.id; inicio := (f->>'inicio')::timestamptz; return next; exit;
      end if;
    end loop;
  end loop;
end $$;
revoke all on function public.proximos_horarios() from public, anon, authenticated;
grant execute on function public.proximos_horarios() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Ciclo de la cita
-- ---------------------------------------------------------------------
create function public.crear_cita(
  p_servicio_id uuid, p_inicio timestamptz, p_paciente_nombre text, p_paciente_tipo_documento text,
  p_paciente_numero_documento text, p_paciente_telefono text, p_solicitud_id uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.servicios%rowtype; c public.centros%rowtype; previa public.citas%rowtype;
  v_fin timestamptz; tz text; resultado public.citas%rowtype;
begin
  if auth.uid() is null then raise exception 'SESION_REQUERIDA' using errcode = '42501'; end if;
  if not exists (select 1 from public.pacientes where usuario_id = auth.uid()) then raise exception 'PERFIL_REQUERIDO'; end if;
  if p_solicitud_id is null or p_inicio is null
    or p_paciente_nombre is null or length(trim(p_paciente_nombre)) not between 2 and 120
    or p_paciente_tipo_documento is null or p_paciente_tipo_documento not in ('DNI','CE','PASAPORTE')
    or p_paciente_numero_documento is null or p_paciente_numero_documento !~ '^[A-Za-z0-9]{6,15}$'
    or (p_paciente_tipo_documento = 'DNI' and p_paciente_numero_documento !~ '^[0-9]{8}$')
    or p_paciente_telefono is null or p_paciente_telefono !~ '^[0-9+ ()-]{6,20}$'
    then raise exception 'DATOS_INVALIDOS'; end if;
  -- Idempotencia: reintentar la misma solicitud devuelve la misma cita.
  select * into previa from public.citas where usuario_id = auth.uid() and solicitud_id = p_solicitud_id;
  if found then
    if previa.servicio_id <> p_servicio_id or previa.inicio <> p_inicio
      or previa.paciente_numero_documento <> p_paciente_numero_documento
      then raise exception 'SOLICITUD_CON_DATOS_DISTINTOS'; end if;
    return jsonb_build_object('id', previa.id, 'vence_en', previa.vence_en);
  end if;
  select * into s from public.servicios where id = p_servicio_id for update;
  if not found or not s.activo or s.precio_centimos is null then raise exception 'SERVICIO_NO_DISPONIBLE'; end if;
  select * into c from public.centros where id = s.centro_id;
  if not c.publicado then raise exception 'SERVICIO_NO_DISPONIBLE'; end if;
  select zona_horaria into tz from public.sedes where id = s.sede_id;
  if p_inicio <= now() or (p_inicio at time zone tz)::date > (now() at time zone tz)::date + public.dias_reserva_maximos()
    then raise exception 'FECHA_INVALIDA'; end if;
  v_fin := public.validar_franja(s, p_inicio);
  if v_fin is null then raise exception 'FUERA_DE_HORARIO'; end if;
  perform public.vencer_citas_pendientes(s.id);
  -- Evita acaparar horarios: máximo 2 bloqueos de pago simultáneos por cuenta.
  if (select count(*) from public.citas where usuario_id = auth.uid()
      and estado = 'pendiente_pago' and vence_en > now()) >= 2 then raise exception 'LIMITE_PENDIENTES'; end if;
  insert into public.citas (centro_id, sede_id, servicio_id, usuario_id, solicitud_id,
    paciente_nombre, paciente_tipo_documento, paciente_numero_documento, paciente_telefono,
    inicio, fin, precio_centimos, comision_centimos, vence_en)
  values (s.centro_id, s.sede_id, s.id, auth.uid(), p_solicitud_id,
    trim(p_paciente_nombre), p_paciente_tipo_documento, upper(p_paciente_numero_documento), trim(p_paciente_telefono),
    p_inicio, v_fin, s.precio_centimos, round(s.precio_centimos * c.comision_porcentaje / 100)::integer,
    now() + pg_catalog.make_interval(mins => public.minutos_bloqueo()))
  returning * into resultado;
  return jsonb_build_object('id', resultado.id, 'vence_en', resultado.vence_en);
end $$;
revoke all on function public.crear_cita(uuid,timestamptz,text,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.crear_cita(uuid,timestamptz,text,text,text,text,uuid) to authenticated;

-- Detalle de una cita para su titular o para el centro, con hora del servidor para el contador.
create function public.consultar_cita(p_cita_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ci public.citas%rowtype; resultado jsonb;
begin
  select * into ci from public.citas where id = p_cita_id;
  if not found or auth.uid() is null or (ci.usuario_id <> auth.uid() and not public.es_miembro(ci.centro_id))
    then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  perform public.vencer_citas_pendientes(ci.servicio_id);
  select jsonb_build_object(
    'id', ci.id, 'estado', ci.estado, 'inicio', ci.inicio, 'fin', ci.fin, 'vence_en', ci.vence_en,
    'hora_servidor', clock_timestamp(), 'precio_centimos', ci.precio_centimos,
    'paciente_nombre', ci.paciente_nombre, 'motivo_cancelacion', ci.motivo_cancelacion,
    'centro', c.nombre, 'sede', se.nombre, 'direccion', se.direccion, 'url_mapa', se.url_mapa,
    'servicio', sv.nombre, 'condiciones', sv.condiciones, 'horas_minimas_cancelacion', sv.horas_minimas_cancelacion,
    'profesional', p.nombres, 'especialidad', e.nombre,
    'pago', (select jsonb_build_object('estado', pg.estado, 'numero_compra', pg.numero_compra,
        'tarjeta', pg.tarjeta_enmascarada, 'marca', pg.marca_tarjeta, 'codigo_autorizacion', pg.codigo_autorizacion,
        'descripcion', pg.descripcion_accion, 'reembolso_estado', pg.reembolso_estado, 'fecha', pg.actualizado_en)
      from public.pagos pg where pg.cita_id = ci.id order by (pg.estado = 'autorizado') desc, pg.creado_en desc limit 1))
  into resultado
  from public.citas x
  join public.centros c on c.id = x.centro_id
  join public.sedes se on se.id = x.sede_id
  join public.servicios sv on sv.id = x.servicio_id
  join public.especialidades e on e.id = sv.especialidad_id
  left join public.profesionales p on p.id = sv.profesional_id
  where x.id = p_cita_id;
  -- Reflejar el estado tras vencer, sin otra consulta.
  return resultado || jsonb_build_object('estado', (select estado from public.citas where id = p_cita_id));
end $$;
revoke all on function public.consultar_cita(uuid) from public, anon, authenticated;
grant execute on function public.consultar_cita(uuid) to authenticated;

create function public.cancelar_cita(p_cita_id uuid, p_motivo text) returns text
language plpgsql security definer set search_path = '' as $$
declare ci public.citas%rowtype; s public.servicios%rowtype; del_centro boolean;
begin
  select * into ci from public.citas where id = p_cita_id for update;
  if not found or auth.uid() is null then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  del_centro := public.es_miembro(ci.centro_id);
  if ci.usuario_id <> auth.uid() and not del_centro then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  if p_motivo is not null and length(p_motivo) > 200 then raise exception 'DATOS_INVALIDOS'; end if;
  if ci.estado = 'cancelada' then return ci.estado; end if;
  if ci.estado not in ('pendiente_pago','confirmada') then raise exception 'CITA_NO_CANCELABLE'; end if;
  select * into s from public.servicios where id = ci.servicio_id;
  if ci.estado = 'confirmada' then
    if ci.inicio <= now() then raise exception 'CITA_NO_CANCELABLE'; end if;
    -- El paciente cancela según las condiciones visibles antes de pagar; el centro puede cancelar siempre.
    if not del_centro and ci.inicio - now() < pg_catalog.make_interval(hours => s.horas_minimas_cancelacion)
      then raise exception 'CANCELACION_FUERA_DE_PLAZO'; end if;
    update public.pagos set reembolso_estado = 'pendiente', actualizado_en = now()
      where cita_id = ci.id and estado = 'autorizado';
  end if;
  update public.citas set estado = 'cancelada', cancelado_en = now(), cancelado_por = auth.uid(),
    motivo_cancelacion = nullif(trim(p_motivo), '') where id = ci.id;
  return 'cancelada';
end $$;
revoke all on function public.cancelar_cita(uuid,text) from public, anon, authenticated;
grant execute on function public.cancelar_cita(uuid,text) to authenticated;

-- El centro registra si la atención ocurrió (base de la comisión).
create function public.registrar_atencion(p_cita_id uuid, p_asistio boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare ci public.citas%rowtype;
begin
  select * into ci from public.citas where id = p_cita_id for update;
  if not found or not public.es_miembro(ci.centro_id) then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  if p_asistio is null then raise exception 'DATOS_INVALIDOS'; end if;
  if ci.estado not in ('confirmada','atendida','no_asistio') or ci.inicio > now() then raise exception 'CITA_NO_REGISTRABLE'; end if;
  update public.citas set estado = case when p_asistio then 'atendida' else 'no_asistio' end where id = ci.id;
  return case when p_asistio then 'atendida' else 'no_asistio' end;
end $$;
revoke all on function public.registrar_atencion(uuid,boolean) from public, anon, authenticated;
grant execute on function public.registrar_atencion(uuid,boolean) to authenticated;

-- El centro marca como realizada una devolución hecha (anulación Niubiz o transferencia).
create function public.marcar_reembolso_realizado(p_cita_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare ci public.citas%rowtype;
begin
  select * into ci from public.citas where id = p_cita_id;
  if not found or not exists (select 1 from public.miembros_centro m where m.centro_id = ci.centro_id
      and m.usuario_id = auth.uid() and m.rol = 'administrador') then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  update public.pagos set reembolso_estado = 'realizado', actualizado_en = now()
    where cita_id = ci.id and estado = 'autorizado' and reembolso_estado = 'pendiente';
  if not found then raise exception 'SIN_REEMBOLSO_PENDIENTE'; end if;
end $$;
revoke all on function public.marcar_reembolso_realizado(uuid) from public, anon, authenticated;
grant execute on function public.marcar_reembolso_realizado(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Pagos con Niubiz
-- ---------------------------------------------------------------------
-- Paso 1 (paciente): abre un intento con un purchaseNumber nuevo. El importe sale de la cita, nunca del navegador.
create function public.iniciar_pago(p_cita_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ci public.citas%rowtype; pg public.pagos%rowtype; pa public.pacientes%rowtype; correo text;
begin
  select * into ci from public.citas where id = p_cita_id for update;
  if not found or auth.uid() is null or ci.usuario_id <> auth.uid() then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  perform public.vencer_citas_pendientes(ci.servicio_id);
  select * into ci from public.citas where id = p_cita_id;
  if exists (select 1 from public.pagos where cita_id = ci.id and estado = 'autorizado') then raise exception 'CITA_YA_PAGADA'; end if;
  if ci.estado <> 'pendiente_pago' then raise exception 'BLOQUEO_VENCIDO'; end if;
  if (select count(*) from public.pagos where cita_id = ci.id) >= 5 then raise exception 'LIMITE_INTENTOS'; end if;
  select * into pa from public.pacientes where usuario_id = auth.uid();
  select email into correo from auth.users where id = auth.uid();
  insert into public.pagos (cita_id, centro_id, usuario_id, importe_centimos)
    values (ci.id, ci.centro_id, ci.usuario_id, ci.precio_centimos) returning * into pg;
  return jsonb_build_object('numero_compra', pg.numero_compra, 'importe_centimos', pg.importe_centimos,
    'vence_en', ci.vence_en, 'hora_servidor', clock_timestamp(), 'correo', correo,
    'nombres', pa.nombres, 'apellidos', pa.apellidos, 'telefono', pa.telefono,
    'dias_registrado', greatest(0, (now()::date - pa.creado_en::date)));
end $$;
revoke all on function public.iniciar_pago(uuid) from public, anon, authenticated;
grant execute on function public.iniciar_pago(uuid) to authenticated;

-- Datos que el servidor necesita para autorizar: importe guardado, nunca el enviado por el navegador.
create function public.datos_pago(p_numero_compra bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cita_id', cita_id, 'importe_centimos', importe_centimos, 'estado', estado,
    'usuario_id', usuario_id)
  from public.pagos where numero_compra = p_numero_compra
$$;
revoke all on function public.datos_pago(bigint) from public, anon, authenticated;
grant execute on function public.datos_pago(bigint) to service_role;

-- Paso final (solo servidor, con la clave secreta): guarda el resultado de la autorización
-- y confirma la cita. Repetible: una notificación duplicada no cambia nada (Plan 3.3).
create function public.registrar_resultado_pago(p_numero_compra bigint, p_aprobado boolean, p_datos jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pg public.pagos%rowtype; ci public.citas%rowtype; estado_cita text;
begin
  select * into pg from public.pagos where numero_compra = p_numero_compra for update;
  if not found then raise exception 'PAGO_NO_ENCONTRADO'; end if;
  select * into ci from public.citas where id = pg.cita_id for update;
  if pg.estado <> 'iniciado' then
    return jsonb_build_object('cita_id', ci.id, 'estado_pago', pg.estado, 'estado_cita', ci.estado, 'repetido', true);
  end if;
  update public.pagos set
    estado = case when p_aprobado then 'autorizado' when p_datos ? 'codigo_accion' then 'rechazado' else 'error' end,
    transaccion_id = left(p_datos->>'transaccion_id', 64),
    codigo_autorizacion = left(p_datos->>'codigo_autorizacion', 20),
    codigo_accion = left(p_datos->>'codigo_accion', 10),
    descripcion_accion = left(p_datos->>'descripcion_accion', 200),
    tarjeta_enmascarada = case when p_datos->>'tarjeta' ~ '^[0-9*]{12,19}$' then p_datos->>'tarjeta' end,
    marca_tarjeta = left(p_datos->>'marca', 20),
    fecha_transaccion = left(p_datos->>'fecha_transaccion', 20),
    actualizado_en = now()
  where id = pg.id returning * into pg;
  if not p_aprobado then
    return jsonb_build_object('cita_id', ci.id, 'estado_pago', pg.estado, 'estado_cita', ci.estado);
  end if;
  if exists (select 1 from public.pagos where cita_id = ci.id and estado = 'autorizado' and id <> pg.id) then
    -- No debería ocurrir (índice único), pero nunca se cobra dos veces sin revisión.
    raise exception 'PAGO_DUPLICADO';
  end if;
  estado_cita := ci.estado;
  if ci.estado = 'pendiente_pago' then
    -- Mientras siga pendiente nadie más pudo tomar el horario (restricción de exclusión).
    estado_cita := 'confirmada';
  elsif ci.estado = 'vencida' and ci.inicio > now() and not exists (
      select 1 from public.citas o where o.servicio_id = ci.servicio_id and o.id <> ci.id
        and o.estado in ('pendiente_pago','confirmada','atendida','no_asistio')
        and o.inicio < ci.fin and o.fin > ci.inicio) then
    -- Pago tardío y el horario sigue libre: se recupera sin desplazar a nadie.
    estado_cita := 'confirmada';
  else
    -- Pago tardío sin horario (o cita cancelada): devolver o reprogramar.
    estado_cita := 'pago_por_revisar';
    update public.pagos set reembolso_estado = 'pendiente' where id = pg.id;
  end if;
  update public.citas set estado = estado_cita,
    confirmada_en = case when estado_cita = 'confirmada' then now() else confirmada_en end
    where id = ci.id;
  return jsonb_build_object('cita_id', ci.id, 'estado_pago', 'autorizado', 'estado_cita', estado_cita);
end $$;
revoke all on function public.registrar_resultado_pago(bigint,boolean,jsonb) from public, anon, authenticated;
grant execute on function public.registrar_resultado_pago(bigint,boolean,jsonb) to service_role;

-- ---------------------------------------------------------------------
-- 8. Liquidación del centro (Plan 3.4): cobrado, comisión, neto y devoluciones
-- ---------------------------------------------------------------------
create function public.consultar_liquidacion(p_centro_id uuid, p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_miembro(p_centro_id) then raise exception 'ACCESO_DENEGADO' using errcode = '42501'; end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 366 then raise exception 'DATOS_INVALIDOS'; end if;
  return (
    with base as (
      select ci.estado, ci.precio_centimos, ci.comision_centimos, pg.reembolso_estado
      from public.citas ci join public.pagos pg on pg.cita_id = ci.id and pg.estado = 'autorizado'
      where ci.centro_id = p_centro_id
        and (ci.inicio at time zone 'America/Lima')::date between p_desde and p_hasta)
    select jsonb_build_object(
      'cobrado_centimos', coalesce(sum(precio_centimos), 0),
      'atendidas', count(*) filter (where estado = 'atendida'),
      'comision_centimos', coalesce(sum(comision_centimos) filter (where estado = 'atendida'), 0),
      'neto_atendidas_centimos', coalesce(sum(precio_centimos - comision_centimos) filter (where estado = 'atendida'), 0),
      'por_atender', count(*) filter (where estado = 'confirmada'),
      'no_asistio', count(*) filter (where estado = 'no_asistio'),
      'reembolsos_pendientes', count(*) filter (where reembolso_estado = 'pendiente'),
      'reembolsos_pendientes_centimos', coalesce(sum(precio_centimos) filter (where reembolso_estado = 'pendiente'), 0))
    from base);
end $$;
revoke all on function public.consultar_liquidacion(uuid,date,date) from public, anon, authenticated;
grant execute on function public.consultar_liquidacion(uuid,date,date) to authenticated;

-- ---------------------------------------------------------------------
-- 9. Catálogo inicial de especialidades (categoría = necesidad declarada)
-- ---------------------------------------------------------------------
insert into public.especialidades (nombre, categoria) values
  ('Medicina general', 'Chequeo y malestar general'),
  ('Medicina interna', 'Chequeo y malestar general'),
  ('Pediatría', 'Salud de niñas y niños'),
  ('Ginecología y obstetricia', 'Salud de la mujer y embarazo'),
  ('Cardiología', 'Corazón y presión arterial'),
  ('Dermatología', 'Piel, cabello y uñas'),
  ('Traumatología', 'Huesos, articulaciones y lesiones'),
  ('Oftalmología', 'Vista'),
  ('Otorrinolaringología', 'Oído, nariz y garganta'),
  ('Odontología', 'Dientes y boca'),
  ('Psicología', 'Salud mental y emocional'),
  ('Psiquiatría', 'Salud mental y emocional'),
  ('Nutrición', 'Alimentación y peso'),
  ('Endocrinología', 'Diabetes, tiroides y hormonas'),
  ('Gastroenterología', 'Estómago y digestión'),
  ('Neurología', 'Cerebro y sistema nervioso'),
  ('Urología', 'Vías urinarias'),
  ('Neumología', 'Pulmones y respiración'),
  ('Laboratorio clínico', 'Análisis y exámenes'),
  ('Imagenología', 'Análisis y exámenes');

alter publication supabase_realtime add table public.versiones_disponibilidad;

notify pgrst, 'reload schema';
commit;

-- Comprobación: 12 tablas, todas con RLS = true.
select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;
