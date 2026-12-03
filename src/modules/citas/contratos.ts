import { z } from 'zod';

export const esquemaFecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const fecha = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === value;
  });

export const tipoDocumento = z.enum(['DNI', 'CE', 'PASAPORTE']);
const documento = z
  .object({
    tipo: tipoDocumento,
    numero: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{6,15}$/),
  })
  .refine((d) => d.tipo !== 'DNI' || /^\d{8}$/.test(d.numero), {
    message: 'El DNI tiene 8 dígitos.',
  });
const telefono = z
  .string()
  .trim()
  .regex(/^[0-9+ ()-]{6,20}$/);

export const datosCita = z.object({
  servicioId: z.uuid(),
  inicio: z.iso.datetime({ offset: true }),
  pacienteNombre: z.string().trim().min(2).max(120),
  documento,
  pacienteTelefono: telefono,
  solicitudId: z.uuid(),
});

export const datosPerfil = z.object({
  nombres: z.string().trim().min(2).max(80),
  apellidos: z.string().trim().min(2).max(80),
  documento,
  telefono,
  aceptaPublicidad: z.boolean(),
});

export type EstadoCita =
  | 'pendiente_pago'
  | 'confirmada'
  | 'vencida'
  | 'cancelada'
  | 'pago_por_revisar'
  | 'atendida'
  | 'no_asistio';

export const ETIQUETA_ESTADO: Record<EstadoCita, string> = {
  pendiente_pago: 'Pendiente de pago',
  confirmada: 'Confirmada',
  vencida: 'Bloqueo vencido',
  cancelada: 'Cancelada',
  pago_por_revisar: 'Pago en revisión',
  atendida: 'Atendida',
  no_asistio: 'No asistió',
};

export type Franja = {
  inicio: string;
  fin: string;
  estado: 'libre' | 'ocupada' | 'pasada' | 'bloqueada';
};
export type Disponibilidad = {
  franjas: Franja[];
  zona_horaria: string;
  hora_servidor: string;
  duracion_minutos: number;
};

export type ServicioCatalogo = {
  id: string;
  nombre: string;
  descripcion: string;
  duracion_minutos: number;
  precio_centimos: number;
  horas_minimas_cancelacion: number;
  condiciones: string;
  centro: { id: string; nombre: string; tipo: string; telefono: string | null };
  sede: {
    id: string;
    nombre: string;
    direccion: string | null;
    distrito: string | null;
    ciudad: string;
    url_mapa: string | null;
    latitud: number | null;
    longitud: number | null;
  };
  especialidad: { nombre: string; categoria: string };
  profesional: { nombres: string; colegiatura: string | null } | null;
  proximo_horario: string | null;
};

export type DetalleCita = {
  id: string;
  estado: EstadoCita;
  inicio: string;
  fin: string;
  vence_en: string;
  hora_servidor: string;
  precio_centimos: number;
  paciente_nombre: string;
  motivo_cancelacion: string | null;
  centro: string;
  sede: string;
  direccion: string | null;
  url_mapa: string | null;
  servicio: string;
  condiciones: string;
  horas_minimas_cancelacion: number;
  profesional: string | null;
  especialidad: string;
  pago: {
    estado: 'iniciado' | 'autorizado' | 'rechazado' | 'error';
    numero_compra: number;
    tarjeta: string | null;
    marca: string | null;
    codigo_autorizacion: string | null;
    descripcion: string | null;
    reembolso_estado: 'pendiente' | 'realizado' | null;
    fecha: string;
  } | null;
};

/** Mensajes para los códigos que lanzan las funciones de la base. */
const MENSAJES: [string, string, number][] = [
  ['SESION_REQUERIDA', 'Inicia sesión para continuar.', 401],
  ['PERFIL_REQUERIDO', 'Completa tus datos de paciente antes de reservar.', 409],
  ['DATOS_INVALIDOS', 'Revisa los datos ingresados.', 400],
  [
    'SOLICITUD_CON_DATOS_DISTINTOS',
    'Esta solicitud ya existe con otros datos. Vuelve a elegir el horario.',
    409,
  ],
  ['SERVICIO_NO_DISPONIBLE', 'Este servicio ya no está disponible.', 409],
  ['FECHA_INVALIDA', 'Elige un horario futuro dentro de los próximos 60 días.', 400],
  ['FUERA_DE_HORARIO', 'Ese horario no pertenece a la agenda del servicio.', 400],
  ['LIMITE_PENDIENTES', 'Tienes dos citas esperando pago. Págalas o espera a que venzan.', 429],
  ['ACCESO_DENEGADO', 'No tienes acceso a esta cita.', 403],
  ['CITA_NO_CANCELABLE', 'Esta cita ya no se puede cancelar.', 409],
  ['CANCELACION_FUERA_DE_PLAZO', 'El plazo para cancelar terminó. Comunícate con el centro.', 409],
  [
    'CITA_NO_REGISTRABLE',
    'Solo se registra la atención de citas confirmadas que ya comenzaron.',
    409,
  ],
  ['SIN_REEMBOLSO_PENDIENTE', 'Esta cita no tiene una devolución pendiente.', 409],
  ['CITA_YA_PAGADA', 'Esta cita ya está pagada.', 409],
  ['BLOQUEO_VENCIDO', 'El tiempo para pagar terminó. Elige el horario otra vez.', 409],
  ['LIMITE_INTENTOS', 'Se alcanzó el límite de intentos de pago para esta cita.', 429],
];
export function errorDeBase(error: { code?: string; message?: string }) {
  if (error.code === '23P01')
    return { mensaje: 'Ese horario acaba de ocuparse. Elige otro.', estado: 409 };
  const m = MENSAJES.find(([codigo]) => error.message?.includes(codigo));
  if (m) return { mensaje: m[1], estado: m[2] };
  if (error.code === '42501')
    return { mensaje: 'No tienes permiso para esta operación.', estado: 403 };
  return null;
}

export const formatearSoles = (centimos: number) =>
  new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(centimos / 100);
export const formatearFechaHora = (valor: string, opciones: Intl.DateTimeFormatOptions = {}) =>
  new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    dateStyle: 'full',
    timeStyle: 'short',
    ...opciones,
  }).format(new Date(valor));
export const formatearHora = (valor: string) =>
  new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(valor));
export function hoyEnLima(desplazamientoDias = 0) {
  const d = new Date(Date.now() + desplazamientoDias * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(d);
}
