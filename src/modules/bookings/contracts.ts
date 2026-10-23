import { z } from 'zod';
export const daySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  });
export const bookingInput = z.object({
  resourceId: z.uuid(),
  date: daySchema,
  startHour: z.number().int().min(0).max(23),
  hours: z.number().int().min(1).max(16),
  modality: z.enum(['volleyball', 'football_5']),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(6).max(30),
  requestId: z.uuid(),
});
export type Slot = {
  starts_at: string;
  ends_at: string;
  hour: number;
  state: 'free' | 'pending' | 'occupied' | 'past';
};
export type Availability = { slots: Slot[]; timezone: string; server_now: string };
export type Booking = {
  id: string;
  resource_id: string;
  customer_name: string;
  customer_phone: string;
  modality: string;
  starts_at: string;
  ends_at: string;
  status: 'pending_deposit' | 'confirmed' | 'cancelled' | 'expired';
  total_cents: number;
  deposit_due_cents: number;
  booking_payments: {
    amount_cents: number;
    method: string;
    reference: string;
    verified_at: string;
  } | null;
};
export function limaToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day']
    .map((key) => parts.find((part) => part.type === key)!.value)
    .join('-');
}
export function dayRange(date: string) {
  const start = new Date(`${date}T00:00:00-05:00`);
  return { start: start.toISOString(), end: new Date(start.getTime() + 86400000).toISOString() };
}
