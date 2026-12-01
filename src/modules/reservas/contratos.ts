import { z } from 'zod';
export const esquemaFecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const fecha = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === value;
  });
export const datosReserva = z.object({
  recursoId: z.uuid(),
  fecha: esquemaFecha,
  horaInicio: z.number().int().min(0).max(23),
  horas: z.number().int().min(1).max(16),
  modalidad: z.enum(['voley', 'futbol_5']),
  nombreCliente: z.string().trim().min(2).max(120),
  telefonoCliente: z.string().trim().min(6).max(30),
  solicitudId: z.uuid(),
});
export type Franja = {
  inicio: string;
  fin: string;
  hora: number;
  estado: 'libre' | 'pendiente' | 'ocupada' | 'pasada';
};
export type Disponibilidad = { franjas: Franja[]; zona_horaria: string; hora_servidor: string };
export type Reserva = {
  id: string;
  recurso_id: string;
  nombre_cliente: string;
  telefono_cliente: string;
  modalidad: string;
  inicio: string;
  fin: string;
  estado: 'pendiente_adelanto' | 'confirmada' | 'cancelada' | 'vencida';
  total_centimos: number;
  adelanto_requerido_centimos: number;
  adelantos_verificados: {
    importe_centimos: number;
    medio: string;
    referencia: string;
    verificado_en: string;
  } | null;
};
export function hoyEnLima() {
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
export function rangoDia(fecha: string) {
  const start = new Date(`${fecha}T00:00:00-05:00`);
  return { start: start.toISOString(), end: new Date(start.getTime() + 86400000).toISOString() };
}
