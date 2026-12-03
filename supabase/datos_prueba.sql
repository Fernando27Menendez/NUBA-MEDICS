-- DATOS DE PRUEBA FICTICIOS para desarrollo y sandbox de Niubiz.
-- No representan ninguna institución real. No ejecutar en producción.
-- Requiere nuba_esquema_completo.sql (v2). Repetible: no duplica registros.
begin;
insert into public.centros (id, nombre, tipo, telefono, descripcion, comision_porcentaje, publicado) values
  ('c0000000-0000-4000-8000-000000000001', 'Centro Médico de Prueba NUBA', 'clinica', '051000000',
   'Centro ficticio para probar reservas y pagos en el entorno de pruebas.', 10, true)
on conflict (id) do nothing;

insert into public.sedes (id, centro_id, nombre, direccion, distrito, ciudad, url_mapa, latitud, longitud) values
  ('c1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'Sede principal', 'Dirección de prueba 123', 'Puno', 'Puno', 'https://maps.app.goo.gl/UBV3ehPCFVQZqgzBA',
   -15.8421518, -70.0217781)
on conflict (id) do nothing;

insert into public.profesionales (id, centro_id, nombres, colegiatura, especialidad_id) values
  ('c2000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Dra. Prueba Uno', '000001',
   (select id from public.especialidades where nombre = 'Medicina general')),
  ('c2000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Dr. Prueba Dos', '000002',
   (select id from public.especialidades where nombre = 'Pediatría'))
on conflict (id) do nothing;

insert into public.servicios (id, centro_id, sede_id, especialidad_id, profesional_id, nombre, descripcion,
  duracion_minutos, precio_centimos, horas_minimas_cancelacion, condiciones, activo) values
  ('c3000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001',
   (select id from public.especialidades where nombre = 'Medicina general'), 'c2000000-0000-4000-8000-000000000001',
   'Consulta de medicina general', 'Evaluación general en consultorio.', 20, 6000, 24,
   'Puedes cancelar hasta 24 horas antes y se devuelve el importe completo. Llega 10 minutos antes con tu documento.', true),
  ('c3000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001',
   (select id from public.especialidades where nombre = 'Pediatría'), 'c2000000-0000-4000-8000-000000000002',
   'Consulta pediátrica', 'Control y consulta para niñas y niños.', 30, 8000, 24,
   'Puedes cancelar hasta 24 horas antes y se devuelve el importe completo.', true)
on conflict (id) do nothing;

-- Lunes a viernes 08:00–13:00 y 15:00–19:00; sábado 08:00–12:00.
insert into public.horarios_servicio (servicio_id, dia_semana_iso, abre_a, cierra_a)
select s.id, d, t.abre, t.cierra
from (values ('c3000000-0000-4000-8000-000000000001'::uuid), ('c3000000-0000-4000-8000-000000000002'::uuid)) s(id)
cross join generate_series(1, 5) d
cross join (values ('08:00'::time, '13:00'::time), ('15:00'::time, '19:00'::time)) t(abre, cierra)
union all
select s.id, 6, '08:00', '12:00'
from (values ('c3000000-0000-4000-8000-000000000001'::uuid), ('c3000000-0000-4000-8000-000000000002'::uuid)) s(id)
on conflict do nothing;
commit;

select c.nombre, s.nombre as servicio, s.duracion_minutos, s.precio_centimos, count(h.*) as turnos
from public.centros c join public.servicios s on s.centro_id = c.id
left join public.horarios_servicio h on h.servicio_id = s.id
where c.id = 'c0000000-0000-4000-8000-000000000001' group by 1, 2, 3, 4;
