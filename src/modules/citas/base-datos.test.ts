// PostgreSQL aislado en memoria (PGlite). Nunca se conecta a Supabase.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { beforeAll, describe, expect, it } from 'vitest';

const A = 'f1000000-0000-4000-8000-00000000000a'; // paciente A
const B = 'f1000000-0000-4000-8000-00000000000b'; // paciente B
const R = 'f1000000-0000-4000-8000-00000000000c'; // administrador del centro
const CENTRO = 'c0000000-0000-4000-8000-000000000001';
const GENERAL = 'c3000000-0000-4000-8000-000000000001'; // 20 min, S/ 60
let db: PGlite;
let lunes: string; // próximo lunes, al menos 3 días adelante (hora de Lima)

async function como<T = Record<string, unknown>>(
  rol: string,
  uid: string | null,
  sql: string,
  params: unknown[] = [],
) {
  await db.exec(`set role ${rol}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? '']);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
}
// Entre casos: libera bloqueos de pago sin pagar para no chocar con el límite por cuenta.
const limpiarPendientes = () =>
  db.exec(`update public.citas set estado = 'cancelada' where estado = 'pendiente_pago'`);
const hora = (hhmm: string, fecha = lunes) => `${fecha}T${hhmm}:00-05:00`;
const sid = (n: number) => `e0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const crear = (uid: string, inicio: string, solicitud: string) =>
  como<{ r: { id: string; vence_en: string } }>(
    'authenticated',
    uid,
    `select public.crear_cita($1,$2,'Paciente Prueba','DNI','12345678','987654321',$3) as r`,
    [GENERAL, inicio, solicitud],
  ).then((rows) => rows[0].r);
const iniciar = (uid: string, cita: string) =>
  como<{ r: { numero_compra: number; importe_centimos: number } }>(
    'authenticated',
    uid,
    'select public.iniciar_pago($1) as r',
    [cita],
  ).then((rows) => rows[0].r);
const resultado = (numero: number, aprobado: boolean, datos: object = {}) =>
  como<{ r: Record<string, unknown> }>(
    'service_role',
    null,
    'select public.registrar_resultado_pago($1,$2,$3) as r',
    [numero, aprobado, JSON.stringify(datos)],
  ).then((rows) => rows[0].r);

beforeAll(async () => {
  db = new PGlite({ extensions: { btree_gist } });
  await db.exec(`
    create schema auth; create schema extensions;
    create role anon; create role authenticated; create role service_role;
    create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    grant usage on schema auth, public to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    create publication supabase_realtime;
    insert into auth.users values ('${A}','a@prueba.test'), ('${B}','b@prueba.test'), ('${R}','r@prueba.test');`);
  await db.exec(await readFile('supabase/nuba_esquema_completo.sql', 'utf8'));
  await db.exec(await readFile('supabase/datos_prueba.sql', 'utf8'));
  await db.exec(`insert into public.miembros_centro values ('${CENTRO}','${R}','administrador');`);
  lunes = (
    await db.query<{ d: string }>(`select to_char(d, 'YYYY-MM-DD') d from generate_series(
      (now() at time zone 'America/Lima')::date + 3, (now() at time zone 'America/Lima')::date + 9,
      interval '1 day') d where extract(isodow from d) = 1`)
  ).rows[0].d;
  for (const [uid, nombre] of [
    [A, 'Ana'],
    [B, 'Beto'],
  ])
    await como(
      'authenticated',
      uid,
      `insert into public.pacientes (usuario_id,nombres,apellidos,tipo_documento,numero_documento,telefono)
       values ($1,$2,'Prueba','DNI','87654321','999888777')`,
      [uid, nombre],
    );
}, 60000);

describe('catálogo y disponibilidad', () => {
  it('un visitante ve servicios publicados y las franjas del lunes', async () => {
    expect(await como('anon', null, 'select id from public.servicios')).toHaveLength(2);
    const [{ r }] = await como<{ r: { franjas: { estado: string }[]; duracion_minutos: number } }>(
      'anon',
      null,
      'select public.consultar_disponibilidad($1,$2) as r',
      [GENERAL, lunes],
    );
    expect(r.duracion_minutos).toBe(20);
    expect(r.franjas).toHaveLength(15 + 12); // 08–13 y 15–19 en bloques de 20 min
    expect(r.franjas.every((f) => f.estado === 'libre')).toBe(true);
    expect(await como('anon', null, 'select * from public.proximos_horarios()')).toHaveLength(2);
  });
  it('un visitante no crea citas ni lee citas o pacientes', async () => {
    await expect(
      como('anon', null, `select public.crear_cita($1,$2,'X Y','DNI','12345678','987654321',$3)`, [
        GENERAL,
        hora('09:00'),
        sid(1),
      ]),
    ).rejects.toThrow(/permission denied/);
    await expect(como('anon', null, 'select * from public.citas')).rejects.toThrow(
      /permission denied/,
    );
    await expect(como('anon', null, 'select * from public.pacientes')).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe('reserva', () => {
  it('bloquea el horario 5 minutos, es idempotente e impide duplicar el cupo', async () => {
    const cita = await crear(A, hora('09:00'), sid(10));
    expect((await crear(A, hora('09:00'), sid(10))).id).toBe(cita.id);
    const minutos = (Date.parse(cita.vence_en) - Date.now()) / 60000;
    expect(minutos).toBeGreaterThan(4);
    expect(minutos).toBeLessThanOrEqual(5);
    await expect(crear(B, hora('09:00'), sid(11))).rejects.toMatchObject({ code: '23P01' });
    await expect(crear(B, hora('09:10'), sid(12))).rejects.toThrow(/FUERA_DE_HORARIO/);
    await expect(crear(B, hora('13:00'), sid(13))).rejects.toThrow(/FUERA_DE_HORARIO/);
    const [{ r }] = await como<{ r: { franjas: { estado: string }[] } }>(
      'anon',
      null,
      'select public.consultar_disponibilidad($1,$2) as r',
      [GENERAL, lunes],
    );
    expect(r.franjas.filter((f) => f.estado === 'ocupada')).toHaveLength(1);
  });
  it('limita los bloqueos simultáneos por cuenta', async () => {
    await crear(B, hora('10:00'), sid(20));
    await crear(B, hora('10:20'), sid(21));
    await expect(crear(B, hora('10:40'), sid(22))).rejects.toThrow(/LIMITE_PENDIENTES/);
  });
  it('cada paciente ve solo sus citas; el centro ve todas', async () => {
    const deA = await como<{ id: string; usuario_id: string }>(
      'authenticated',
      A,
      'select id, usuario_id from public.citas',
    );
    expect(deA.length).toBeGreaterThan(0);
    expect(deA.every((c) => c.usuario_id === A)).toBe(true);
    expect((await como('authenticated', R, 'select id from public.citas')).length).toBeGreaterThan(
      deA.length,
    );
    await expect(
      como('authenticated', B, 'select public.consultar_cita($1)', [deA[0].id]),
    ).rejects.toThrow(/ACCESO_DENEGADO/);
  });
});

describe('pago Niubiz', () => {
  it('solo el titular inicia el pago y solo el servidor confirma', async () => {
    await limpiarPendientes();
    const cita = await crear(A, hora('11:00'), sid(30));
    await expect(iniciar(B, cita.id)).rejects.toThrow(/ACCESO_DENEGADO/);
    const pago = await iniciar(A, cita.id);
    expect(pago.importe_centimos).toBe(6000);
    expect(String(pago.numero_compra)).toMatch(/^\d{9,12}$/);
    await expect(
      como('authenticated', A, 'select public.registrar_resultado_pago($1,true,$2)', [
        pago.numero_compra,
        '{}',
      ]),
    ).rejects.toThrow(/permission denied/);
    // Rechazo: la cita sigue pendiente y se reintenta con otro número de compra.
    expect(
      await resultado(pago.numero_compra, false, {
        codigo_accion: '191',
        descripcion_accion: 'Contactar emisor',
      }),
    ).toMatchObject({ estado_pago: 'rechazado', estado_cita: 'pendiente_pago' });
    const reintento = await iniciar(A, cita.id);
    expect(reintento.numero_compra).not.toBe(pago.numero_compra);
    expect(
      await resultado(reintento.numero_compra, true, {
        codigo_accion: '000',
        transaccion_id: '993000000001',
        codigo_autorizacion: '123456',
        tarjeta: '455170******8059',
        marca: 'visa',
        fecha_transaccion: '261201101500',
      }),
    ).toMatchObject({ estado_pago: 'autorizado', estado_cita: 'confirmada' });
    // Notificación repetida: no cambia nada ni cobra otra vez.
    expect(await resultado(reintento.numero_compra, true, {})).toMatchObject({
      repetido: true,
      estado_cita: 'confirmada',
    });
    await expect(iniciar(A, cita.id)).rejects.toThrow(/CITA_YA_PAGADA/);
    const [{ r }] = await como<{ r: { estado: string; pago: { tarjeta: string } } }>(
      'authenticated',
      A,
      'select public.consultar_cita($1) as r',
      [cita.id],
    );
    expect(r.estado).toBe('confirmada');
    expect(r.pago.tarjeta).toBe('455170******8059');
  });
  it('pago tardío: recupera el horario si sigue libre; si no, queda por revisar', async () => {
    await limpiarPendientes();
    const libre = await crear(A, hora('15:00'), sid(40));
    const p1 = await iniciar(A, libre.id);
    const tomada = await crear(A, hora('15:20'), sid(41));
    const p2 = await iniciar(A, tomada.id);
    await db.exec(
      `update public.citas set vence_en = now() - interval '1 minute' where id in ('${libre.id}','${tomada.id}')`,
    );
    await crear(B, hora('15:20'), sid(42)); // otro paciente toma el horario liberado
    expect(await resultado(p1.numero_compra, true, { codigo_accion: '000' })).toMatchObject({
      estado_cita: 'confirmada',
    });
    expect(await resultado(p2.numero_compra, true, { codigo_accion: '000' })).toMatchObject({
      estado_cita: 'pago_por_revisar',
    });
    const [{ reembolso_estado }] = await como<{ reembolso_estado: string }>(
      'authenticated',
      A,
      'select reembolso_estado from public.pagos where numero_compra = $1',
      [p2.numero_compra],
    );
    expect(reembolso_estado).toBe('pendiente');
  });
});

describe('cancelación, atención y liquidación', () => {
  it('cancelación según plazo y devolución pendiente', async () => {
    await limpiarPendientes();
    const cita = await crear(A, hora('16:00'), sid(50));
    await resultado((await iniciar(A, cita.id)).numero_compra, true, { codigo_accion: '000' });
    await db.exec(
      `update public.servicios set horas_minimas_cancelacion = 168 where id = '${GENERAL}'`,
    );
    await expect(
      como('authenticated', A, `select public.cancelar_cita($1,'')`, [cita.id]),
    ).rejects.toThrow(/CANCELACION_FUERA_DE_PLAZO/);
    await db.exec(
      `update public.servicios set horas_minimas_cancelacion = 24 where id = '${GENERAL}'`,
    );
    await como('authenticated', A, `select public.cancelar_cita($1,'Viaje')`, [cita.id]);
    const [pago] = await como<{ reembolso_estado: string }>(
      'authenticated',
      R,
      `select reembolso_estado from public.pagos where cita_id = $1 and estado = 'autorizado'`,
      [cita.id],
    );
    expect(pago.reembolso_estado).toBe('pendiente');
    await expect(
      como('authenticated', A, 'select public.marcar_reembolso_realizado($1)', [cita.id]),
    ).rejects.toThrow(/ACCESO_DENEGADO/);
    await como('authenticated', R, 'select public.marcar_reembolso_realizado($1)', [cita.id]);
  });
  it('el centro registra la atención y ve la comisión del 10 %', async () => {
    await limpiarPendientes();
    const cita = await crear(B, hora('17:00'), sid(60));
    await resultado((await iniciar(B, cita.id)).numero_compra, true, { codigo_accion: '000' });
    await expect(
      como('authenticated', R, 'select public.registrar_atencion($1,true)', [cita.id]),
    ).rejects.toThrow(/CITA_NO_REGISTRABLE/);
    await db.exec(
      `update public.citas set inicio = inicio - interval '30 days', fin = fin - interval '30 days' where id = '${cita.id}'`,
    );
    await expect(
      como('authenticated', B, 'select public.registrar_atencion($1,true)', [cita.id]),
    ).rejects.toThrow(/ACCESO_DENEGADO/);
    await como('authenticated', R, 'select public.registrar_atencion($1,true)', [cita.id]);
    const [{ r }] = await como<{ r: Record<string, number> }>(
      'authenticated',
      R,
      'select public.consultar_liquidacion($1, current_date - 60, current_date + 60) as r',
      [CENTRO],
    );
    expect(r.atendidas).toBe(1);
    expect(r.comision_centimos).toBe(600);
    expect(r.neto_atendidas_centimos).toBe(5400);
    await expect(
      como(
        'authenticated',
        A,
        'select public.consultar_liquidacion($1, current_date, current_date)',
        [CENTRO],
      ),
    ).rejects.toThrow(/ACCESO_DENEGADO/);
  });
});
