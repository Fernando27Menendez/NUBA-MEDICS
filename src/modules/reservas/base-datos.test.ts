// Isolated PostgreSQL in memory. Never connects to Supabase or writes production records.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { expect, it } from 'vitest';

it.each(['complete', 'partial'])(
  'repairs %s migrations and enforces occupancy, idempotency, pricing and tenant access',
  async (deployment) => {
    const db = new PGlite({ extensions: { btree_gist } });
    const propietario = 'f1000000-0000-4000-8000-000000000001';
    const outsider = 'f1000000-0000-4000-8000-000000000002';
    const recurso = 'a3000000-0000-4000-8000-000000000001';
    const negocio = 'a1000000-0000-4000-8000-000000000001';
    try {
      await db.exec(`
      create schema auth; create schema extensions;
      create role anon; create role authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      grant usage on schema auth, public to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
      create publication supabase_realtime;
      insert into auth.users values ('${propietario}'), ('${outsider}');
    `);
      for (const file of [
        'migrations/202610030001_foundation.sql',
        'migrations/202610040001_draft_catalog.sql',
        'seed.sql',
        'migrations/202610050001_fixed_deposit.sql',
        'configure_rinconcito.sql',
        'migrations/202610050002_weekly_hours.sql',
        'migrations/202610050003_booking_agenda.sql',
        'migrations/202610050004_manual_deposit.sql',
        ...(deployment === 'complete' ? ['migrations/202610050005_guest_bookings.sql'] : []),
        'migrations/202610060001_guest_countdown.sql',
        'migrations/202610060002_repair_guest_checkout.sql',
        'migrations/202610060002_repair_guest_checkout.sql',
        'migrations/202610230001_modelo_en_espanol.sql',
      ]) {
        if (file.endsWith('202610230001_modelo_en_espanol.sql')) {
          // Registros aislados ANTERIORES a la traducción; nunca se escriben en Supabase.
          await db.exec(`
            insert into public.business_memberships values ('${negocio}','${propietario}','owner');
            insert into public.bookings
              (id,business_id,branch_id,resource_id,created_by,request_id,customer_name,customer_phone,
               modality,starts_at,ends_at,status,total_cents,deposit_due_cents,source,expires_at)
            select ('f9000000-0000-4000-8000-00000000000' || n)::uuid,
              '${negocio}','a2000000-0000-4000-8000-000000000001','${recurso}',
              case when n=2 then null else '${propietario}'::uuid end,
              gen_random_uuid(),'Cliente anterior','999222333','volleyball',
              '2098-01-01 12:00:00+00'::timestamptz+n*interval '1 hour',
              '2098-01-01 13:00:00+00'::timestamptz+n*interval '1 hour',
              (array['confirmed','pending_deposit','cancelled','expired'])[n],3000,1000,
              case when n=2 then 'guest' else 'manual' end,
              case when n=2 then now()+interval '10 minutes' else null end
            from generate_series(1,4) as n;
            insert into public.booking_payments
              (booking_id,business_id,request_id,amount_cents,method,reference,verified_by)
            values ('f9000000-0000-4000-8000-000000000001','${negocio}',gen_random_uuid(),1000,'cash','','${propietario}');
            insert into public.guest_booking_access values
              ('f9000000-0000-4000-8000-000000000002',sha256(convert_to(repeat('c',64),'UTF8')));
          `);
          const antes = await db.query(`select id,starts_at as inicio,ends_at as fin,
            total_cents as total_centimos,deposit_due_cents as adelanto_requerido_centimos,
            expires_at as vence_en,customer_name as nombre_cliente from public.bookings order by id`);
          await db.exec(await readFile(`supabase/${file}`, 'utf8'));
          expect((await db.query(`select id,inicio,fin,total_centimos,adelanto_requerido_centimos,
            vence_en,nombre_cliente from public.reservas order by id`)).rows).toEqual(antes.rows);
          expect((await db.query('select estado from public.reservas order by id')).rows)
            .toEqual(['confirmada','pendiente_adelanto','cancelada','vencida'].map(estado => ({estado})));
          expect((await db.query('select medio,referencia,importe_centimos from public.adelantos_verificados')).rows)
            .toEqual([{medio:'efectivo',referencia:'',importe_centimos:1000}]);
          expect((await db.query('select rol from public.miembros_negocio')).rows).toEqual([{rol:'propietario'}]);
          expect((await db.query("select modalidades from public.recursos")).rows)
            .toEqual([{modalidades:['voley','futbol_5']}]);
          const enlace = await db.query<{resultado:{id:string;estado:string}}>(
            "select public.consultar_reserva_invitado('f9000000-0000-4000-8000-000000000002',repeat('c',64)) as resultado");
          expect(enlace.rows[0].resultado.estado).toBe('pendiente_adelanto');
          expect(enlace.rows[0].resultado.id).toBe('f9000000-0000-4000-8000-000000000002');
          expect((await db.query("select relrowsecurity from pg_class where oid='public.reservas'::regclass")).rows)
            .toEqual([{relrowsecurity:true}]);
          // Limpiar exclusivamente los datos aislados de esta prueba en memoria.
          await db.exec(`delete from public.accesos_reserva_invitado;
            delete from public.adelantos_verificados; delete from public.reservas;
            delete from public.versiones_disponibilidad; delete from public.miembros_negocio;`);
        } else await db.exec(await readFile(`supabase/${file}`, 'utf8'));
      }
      await db.query('insert into public.miembros_negocio values ($1,$2,$3)', [
        negocio,
        propietario,
        'propietario',
      ]);
      await db.exec(
        `set role authenticated; select set_config('request.jwt.claim.sub','${propietario}',false);`,
      );
      const create = (
        request: string,
        hora = 8,
        hours = 2,
        modalidad = 'voley',
        date = '2099-01-01',
      ) =>
        db.query<{ id: string }>(
          'select public.crear_reserva_manual($1,$2,$3,$4,$5,$6,$7,$8) as id',
          [recurso, date, hora, hours, modalidad, 'Isolated test customer', '999000000', request],
        );
      const req = 'f2000000-0000-4000-8000-000000000001';
      const first = (await create(req)).rows[0].id;
      expect((await create(req)).rows[0].id).toBe(first);
      expect(
        (await db.query('select total_centimos,adelanto_requerido_centimos from public.reservas')).rows,
      ).toEqual([{ total_centimos: 6000, adelanto_requerido_centimos: 1000 }]);
      await expect(create(req, 9)).rejects.toThrow('SOLICITUD_CON_DATOS_DISTINTOS');
      await expect(
        create('f2000000-0000-4000-8000-000000000002', 9, 1, 'futbol_5'),
      ).rejects.toMatchObject({ code: '23P01' });
      await create('f2000000-0000-4000-8000-000000000003', 10, 1, 'futbol_5');
      await expect(create('f2000000-0000-4000-8000-000000000004', 22, 2)).rejects.toThrow(
        'FUERA_DE_HORARIO',
      );
      await expect(create('f2000000-0000-4000-8000-000000000005', 12, 1, 'tennis')).rejects.toThrow(
        'RECURSO_NO_DISPONIBLE',
      );
      await expect(
        create('f2000000-0000-4000-8000-000000000006', 12, 1, 'voley', '2000-01-01'),
      ).rejects.toThrow('HORA_INICIADA');
      await expect(
        db.exec(`update public.reservas set estado = 'confirmada'`),
      ).rejects.toMatchObject({
        code: '42501',
      });
      await db.query('select public.cancelar_reserva_manual($1)', [first]);
      await db.query('select public.cancelar_reserva_manual($1)', [first]);
      await create('f2000000-0000-4000-8000-000000000007', 8, 1, 'futbol_5');
      const target = (
        await db.query<{ id: string }>(
          "select id from public.reservas where estado = 'pendiente_adelanto' and extract(hour from inicio at time zone 'America/Lima') = 10",
        )
      ).rows[0].id;
      const paymentRequest = 'f3000000-0000-4000-8000-000000000001';
      const verify = (
        id = target,
        medio = 'yape',
        referencia = 'TEST-OP-001',
        solicitudId = paymentRequest,
      ) =>
        db.query<{ id: string }>('select public.validar_adelanto_manual($1,$2,$3,$4) as id', [
          id,
          medio,
          referencia,
          solicitudId,
        ]);
      await expect(verify(first)).rejects.toThrow('RESERVA_NO_PENDIENTE');
      await expect(verify(target, 'yape', '')).rejects.toThrow('PAGO_INVALIDO');
      const paymentId = (await verify()).rows[0].id;
      expect((await verify()).rows[0].id).toBe(paymentId);
      await expect(verify(target, 'efectivo', '')).rejects.toThrow('ADELANTO_YA_VALIDADO');
      expect(
        (await db.query('select importe_centimos, verificado_por from public.adelantos_verificados')).rows,
      ).toEqual([{ importe_centimos: 1000, verificado_por: propietario }]);
      expect(
        (await db.query('select estado from public.reservas where id = $1', [target])).rows,
      ).toEqual([{ estado: 'confirmada' }]);
      await expect(db.query('select public.cancelar_reserva_manual($1)', [target])).rejects.toThrow(
        'CANCELACION_REQUIERE_REVISION_PAGO',
      );
      await expect(db.exec('delete from public.adelantos_verificados')).rejects.toMatchObject({
        code: '42501',
      });
      await db.exec(`select set_config('request.jwt.claim.sub','${outsider}',false);`);
      expect((await db.query('select * from public.adelantos_verificados')).rows).toHaveLength(0);
      await expect(verify()).rejects.toMatchObject({ code: '42501' });
      expect((await db.query('select * from public.reservas')).rows).toHaveLength(0);
      await expect(create('f2000000-0000-4000-8000-000000000008', 13, 1)).rejects.toMatchObject({
        code: '42501',
      });
      await expect(
        db.query('select public.cancelar_reserva_manual($1)', [first]),
      ).rejects.toMatchObject({ code: '42501' });
      await db.exec(
        `reset role; set role anon; select set_config('request.jwt.claim.sub','',false);`,
      );
      await expect(db.query('select * from public.reservas')).rejects.toMatchObject({
        code: '42501',
      });
      await expect(db.query('select * from public.adelantos_verificados')).rejects.toMatchObject({
        code: '42501',
      });
      await expect(verify()).rejects.toMatchObject({ code: '42501' });
      await expect(create('f2000000-0000-4000-8000-000000000009')).rejects.toMatchObject({
        code: '42501',
      });
      const result = await db.query<{ data: { franjas: { hora: number; estado: string }[] } }>(
        'select public.consultar_disponibilidad($1,$2) as data',
        [recurso, '2099-01-01'],
      );
      const data = result.rows[0].data;
      expect(data.franjas).toHaveLength(16);
      expect(data.franjas.find((franja) => franja.hora === 8)?.estado).toBe('pendiente');
      expect(data.franjas.find((franja) => franja.hora === 9)?.estado).toBe('libre');
      expect(data.franjas.find((franja) => franja.hora === 10)?.estado).toBe('ocupada');
      expect(JSON.stringify(data)).not.toContain('customer');
      expect((await db.query('select version from public.versiones_disponibilidad')).rows).toEqual([
        { version: 5 },
      ]);
      const guestDay = (
        await db.query<{ day: string }>(
          "select ((now() at time zone 'America/Lima')::date + 2)::text as day",
        )
      ).rows[0].day;
      const secret = 'a'.repeat(64);
      const guestCreate = () =>
        db.query<{ data: { id: string } }>(
          'select public.crear_reserva_invitado($1,$2,12,1,$3,$4,$5,$6) as data',
          [recurso, guestDay, 'voley', 'Guest test', '999111222', secret],
        );
      const guestId = (await guestCreate()).rows[0].data.id;
      expect((await guestCreate()).rows[0].data.id).toBe(guestId);
      await expect(
        db.query('select public.consultar_reserva_invitado($1,$2)', [guestId, 'b'.repeat(64)]),
      ).rejects.toThrow('ACCESO_DENEGADO');
      const guestDetail = await db.query<{ data: { estado: string; adelanto_requerido_centimos: number } }>(
        'select public.consultar_reserva_invitado($1,$2) as data',
        [guestId, secret],
      );
      expect(guestDetail.rows[0].data.estado).toBe('pendiente_adelanto');
      expect(guestDetail.rows[0].data.adelanto_requerido_centimos).toBe(1000);
      await db.exec('reset role');
      const period = await db.query<{ seconds: number }>(
        'select extract(epoch from vence_en-creado_en)::integer as seconds from public.reservas where id=$1',
        [guestId],
      );
      expect(period.rows[0].seconds).toBe(900);
      await db.exec('set role anon');
      await expect(db.query('select * from public.accesos_reserva_invitado')).rejects.toMatchObject({
        code: '42501',
      });
      await db.exec(
        `reset role; update public.reservas set vence_en = now() - interval '1 second' where id = '${guestId}'; set role authenticated; select set_config('request.jwt.claim.sub','${propietario}',false);`,
      );
      await expect(
        verify(guestId, 'efectivo', '', 'f3000000-0000-4000-8000-000000000002'),
      ).rejects.toThrow('PLAZO_INVITADO_VENCIDO');
      expect(
        (await db.query('select * from public.adelantos_verificados where reserva_id = $1', [guestId]))
          .rows,
      ).toHaveLength(0);
      await db.exec(
        `reset role; set role anon; select set_config('request.jwt.claim.sub','',false);`,
      );
      const afterExpiry = await db.query<{ data: { franjas: { hora: number; estado: string }[] } }>(
        'select public.consultar_disponibilidad($1,$2) as data',
        [recurso, guestDay],
      );
      expect(afterExpiry.rows[0].data.franjas.find((franja) => franja.hora === 12)?.estado).toBe('libre');
      expect(
        (
          await db.query<{ data: { estado: string } }>(
            'select public.consultar_reserva_invitado($1,$2) as data',
            [guestId, secret],
          )
        ).rows[0].data.estado,
      ).toBe('vencida');
      await db.exec(`reset role; update public.negocios set publicado = false; set role anon;`);
      await expect(
        db.query('select public.consultar_disponibilidad($1,$2)', [recurso, '2099-01-01']),
      ).rejects.toThrow('RECURSO_NO_DISPONIBLE');
      expect((await db.query('select * from public.versiones_disponibilidad')).rows).toHaveLength(0);
    } finally {
      await db.close();
    }
  },
  30000,
);
