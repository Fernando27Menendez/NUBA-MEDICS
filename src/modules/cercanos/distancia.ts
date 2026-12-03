import type { ServicioCatalogo } from '@/modules/citas/contratos';

export type Punto = { lat: number; lng: number };

/** Distancia en kilómetros sobre la superficie terrestre (fórmula del semiverseno). */
export function distanciaKm(a: Punto, b: Punto) {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type SedeCercana = {
  id: string;
  centro: string;
  sede: string;
  direccion: string;
  urlMapa: string | null;
  punto: Punto;
  servicios: { id: string; nombre: string; especialidad: string; precio_centimos: number }[];
  desdeCentimos: number;
  distanciaKm: number | null;
};

/** Agrupa los servicios por sede con coordenadas y los ordena por cercanía al usuario. */
export function sedesCercanas(servicios: ServicioCatalogo[], usuario: Punto | null): SedeCercana[] {
  const porSede = new Map<string, SedeCercana>();
  for (const s of servicios) {
    const { latitud, longitud } = s.sede;
    if (latitud == null || longitud == null) continue;
    const sede =
      porSede.get(s.sede.id) ??
      ({
        id: s.sede.id,
        centro: s.centro.nombre,
        sede: s.sede.nombre,
        direccion: [s.sede.direccion, s.sede.distrito, s.sede.ciudad].filter(Boolean).join(' · '),
        urlMapa: s.sede.url_mapa,
        punto: { lat: latitud, lng: longitud },
        servicios: [],
        desdeCentimos: Infinity,
        distanciaKm: null,
      } satisfies SedeCercana);
    sede.servicios.push({
      id: s.id,
      nombre: s.nombre,
      especialidad: s.especialidad.nombre,
      precio_centimos: s.precio_centimos,
    });
    sede.desdeCentimos = Math.min(sede.desdeCentimos, s.precio_centimos);
    porSede.set(s.sede.id, sede);
  }
  const lista = [...porSede.values()].map((s) => ({
    ...s,
    distanciaKm: usuario ? distanciaKm(usuario, s.punto) : null,
  }));
  return lista.sort((a, b) =>
    a.distanciaKm != null && b.distanciaKm != null
      ? a.distanciaKm - b.distanciaKm
      : a.centro.localeCompare(b.centro, 'es'),
  );
}

export const formatearDistancia = (km: number) =>
  km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;
