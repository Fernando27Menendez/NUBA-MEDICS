// Isolated PostgreSQL in memory. Never connects to Supabase or writes production records.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { expect, it } from 'vitest';

it.each(['complete', 'partial'])(
  'repairs %s migrations and enforces occupancy, idempotency, pricing and tenant access',
  async (deployment) => {
    const db = new PGlite({ extensions: { btree_gist } });
    const owner = 'f1000000-0000-4000-8000-000000000001';
    const outsider = 'f1000000-0000-4000-8000-000000000002';
    const resource = 'a3000000-0000-4000-8000-000000000001';
    const business = 'a1000000-0000-4000-8000-000000000001';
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
      insert into auth.users values ('${owner}'), ('${outsider}');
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
      ])
        await db.exec(await readFile(`supabase/${file}`, 'utf8'));
      await db.query('insert into public.business_memberships values ($1,$2,$3)', [
        business,
        owner,
        'owner',
      ]);
      await db.exec(
        `set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false);`,
      );
      const create = (
        request: string,
        hour = 8,
        hours = 2,
        modality = 'volleyball',
        date = '2099-01-01',
      ) =>
        db.query<{ id: string }>(
          'select public.create_manual_booking($1,$2,$3,$4,$5,$6,$7,$8) as id',
          [resource, date, hour, hours, modality, 'Isolated test customer', '999000000', request],
        );
      const req = 'f2000000-0000-4000-8000-000000000001';
      const first = (await create(req)).rows[0].id;
      expect((await create(req)).rows[0].id).toBe(first);
      expect(
        (await db.query('select total_cents,deposit_due_cents from public.bookings')).rows,
      ).toEqual([{ total_cents: 6000, deposit_due_cents: 1000 }]);
      await expect(create(req, 9)).rejects.toThrow('IDEMPOTENCY_MISMATCH');
      await expect(
        create('f2000000-0000-4000-8000-000000000002', 9, 1, 'football_5'),
      ).rejects.toMatchObject({ code: '23P01' });
      await create('f2000000-0000-4000-8000-000000000003', 10, 1, 'football_5');
      await expect(create('f2000000-0000-4000-8000-000000000004', 22, 2)).rejects.toThrow(
        'OUTSIDE_HOURS',
      );
      await expect(create('f2000000-0000-4000-8000-000000000005', 12, 1, 'tennis')).rejects.toThrow(
        'RESOURCE_UNAVAILABLE',
      );
      await expect(
        create('f2000000-0000-4000-8000-000000000006', 12, 1, 'volleyball', '2000-01-01'),
      ).rejects.toThrow('PAST_BOOKING');
      await expect(
        db.exec(`update public.bookings set status = 'confirmed'`),
      ).rejects.toMatchObject({
        code: '42501',
      });
      await db.query('select public.cancel_manual_booking($1)', [first]);
      await db.query('select public.cancel_manual_booking($1)', [first]);
      await create('f2000000-0000-4000-8000-000000000007', 8, 1, 'football_5');
      const target = (
        await db.query<{ id: string }>(
          "select id from public.bookings where status = 'pending_deposit' and extract(hour from starts_at at time zone 'America/Lima') = 10",
        )
      ).rows[0].id;
      const paymentRequest = 'f3000000-0000-4000-8000-000000000001';
      const verify = (
        id = target,
        method = 'yape',
        reference = 'TEST-OP-001',
        requestId = paymentRequest,
      ) =>
        db.query<{ id: string }>('select public.verify_manual_deposit($1,$2,$3,$4) as id', [
          id,
          method,
          reference,
          requestId,
        ]);
      await expect(verify(first)).rejects.toThrow('BOOKING_NOT_PENDING');
      await expect(verify(target, 'yape', '')).rejects.toThrow('INVALID_PAYMENT');
      const paymentId = (await verify()).rows[0].id;
      expect((await verify()).rows[0].id).toBe(paymentId);
      await expect(verify(target, 'cash', '')).rejects.toThrow('DEPOSIT_ALREADY_VERIFIED');
      expect(
        (await db.query('select amount_cents, verified_by from public.booking_payments')).rows,
      ).toEqual([{ amount_cents: 1000, verified_by: owner }]);
      expect(
        (await db.query('select status from public.bookings where id = $1', [target])).rows,
      ).toEqual([{ status: 'confirmed' }]);
      await expect(db.query('select public.cancel_manual_booking($1)', [target])).rejects.toThrow(
        'CANCELLATION_REQUIRES_PAYMENT_REVIEW',
      );
      await expect(db.exec('delete from public.booking_payments')).rejects.toMatchObject({
        code: '42501',
      });
      await db.exec(`select set_config('request.jwt.claim.sub','${outsider}',false);`);
      expect((await db.query('select * from public.booking_payments')).rows).toHaveLength(0);
      await expect(verify()).rejects.toMatchObject({ code: '42501' });
      expect((await db.query('select * from public.bookings')).rows).toHaveLength(0);
      await expect(create('f2000000-0000-4000-8000-000000000008', 13, 1)).rejects.toMatchObject({
        code: '42501',
      });
      await expect(
        db.query('select public.cancel_manual_booking($1)', [first]),
      ).rejects.toMatchObject({ code: '42501' });
      await db.exec(
        `reset role; set role anon; select set_config('request.jwt.claim.sub','',false);`,
      );
      await expect(db.query('select * from public.bookings')).rejects.toMatchObject({
        code: '42501',
      });
      await expect(db.query('select * from public.booking_payments')).rejects.toMatchObject({
        code: '42501',
      });
      await expect(verify()).rejects.toMatchObject({ code: '42501' });
      await expect(create('f2000000-0000-4000-8000-000000000009')).rejects.toMatchObject({
        code: '42501',
      });
      const result = await db.query<{ data: { slots: { hour: number; state: string }[] } }>(
        'select public.get_availability($1,$2) as data',
        [resource, '2099-01-01'],
      );
      const data = result.rows[0].data;
      expect(data.slots).toHaveLength(16);
      expect(data.slots.find((slot) => slot.hour === 8)?.state).toBe('pending');
      expect(data.slots.find((slot) => slot.hour === 9)?.state).toBe('free');
      expect(data.slots.find((slot) => slot.hour === 10)?.state).toBe('occupied');
      expect(JSON.stringify(data)).not.toContain('customer');
      expect((await db.query('select version from public.availability_versions')).rows).toEqual([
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
          'select public.create_guest_booking($1,$2,12,1,$3,$4,$5,$6) as data',
          [resource, guestDay, 'volleyball', 'Guest test', '999111222', secret],
        );
      const guestId = (await guestCreate()).rows[0].data.id;
      expect((await guestCreate()).rows[0].data.id).toBe(guestId);
      await expect(
        db.query('select public.get_guest_booking($1,$2)', [guestId, 'b'.repeat(64)]),
      ).rejects.toThrow('ACCESS_DENIED');
      const guestDetail = await db.query<{ data: { status: string; deposit_due_cents: number } }>(
        'select public.get_guest_booking($1,$2) as data',
        [guestId, secret],
      );
      expect(guestDetail.rows[0].data.status).toBe('pending_deposit');
      expect(guestDetail.rows[0].data.deposit_due_cents).toBe(1000);
      await db.exec('reset role');
      const period = await db.query<{ seconds: number }>(
        'select extract(epoch from expires_at-created_at)::integer as seconds from public.bookings where id=$1',
        [guestId],
      );
      expect(period.rows[0].seconds).toBe(900);
      await db.exec('set role anon');
      await expect(db.query('select * from public.guest_booking_access')).rejects.toMatchObject({
        code: '42501',
      });
      await db.exec(
        `reset role; update public.bookings set expires_at = now() - interval '1 second' where id = '${guestId}'; set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false);`,
      );
      await expect(
        verify(guestId, 'cash', '', 'f3000000-0000-4000-8000-000000000002'),
      ).rejects.toThrow('GUEST_HOLD_EXPIRED');
      expect(
        (await db.query('select * from public.booking_payments where booking_id = $1', [guestId]))
          .rows,
      ).toHaveLength(0);
      await db.exec(
        `reset role; set role anon; select set_config('request.jwt.claim.sub','',false);`,
      );
      const afterExpiry = await db.query<{ data: { slots: { hour: number; state: string }[] } }>(
        'select public.get_availability($1,$2) as data',
        [resource, guestDay],
      );
      expect(afterExpiry.rows[0].data.slots.find((slot) => slot.hour === 12)?.state).toBe('free');
      expect(
        (
          await db.query<{ data: { status: string } }>(
            'select public.get_guest_booking($1,$2) as data',
            [guestId, secret],
          )
        ).rows[0].data.status,
      ).toBe('expired');
      await db.exec(`reset role; update public.businesses set published = false; set role anon;`);
      await expect(
        db.query('select public.get_availability($1,$2)', [resource, '2099-01-01']),
      ).rejects.toThrow('RESOURCE_UNAVAILABLE');
      expect((await db.query('select * from public.availability_versions')).rows).toHaveLength(0);
    } finally {
      await db.close();
    }
  },
  30000,
);
