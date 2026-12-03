import { describe, expect, it } from 'vitest';
import type { ServicioCatalogo } from '@/modules/citas/contratos';
import { distanciaKm, formatearDistancia, sedesCercanas } from './distancia';

const servicio = (
  id: string,
  sede: string,
  lat: number | null,
  lng: number | null,
  precio: number,
) =>
  ({
    id,
    nombre: `Servicio ${id}`,
    precio_centimos: precio,
    centro: { nombre: `Centro ${sede}` },
    especialidad: { nombre: 'Medicina general' },
    sede: {
      id: sede,
      nombre: 'Sede',
      direccion: 'Calle 1',
      distrito: null,
      ciudad: 'Puno',
      url_mapa: null,
      latitud: lat,
      longitud: lng,
    },
  }) as unknown as ServicioCatalogo;

describe('cercanía', () => {
  it('calcula distancias reales (Puno → Juliaca ≈ 38 km en línea recta)', () => {
    const km = distanciaKm({ lat: -15.8402, lng: -70.0219 }, { lat: -15.4997, lng: -70.1336 });
    expect(km).toBeGreaterThan(36);
    expect(km).toBeLessThan(40);
    expect(distanciaKm({ lat: 1, lng: 1 }, { lat: 1, lng: 1 })).toBe(0);
  });
  it('agrupa por sede, ignora sedes sin coordenadas y ordena por cercanía', () => {
    const usuario = { lat: -15.84, lng: -70.02 };
    const lista = sedesCercanas(
      [
        servicio('a', 'lejos', -15.5, -70.13, 9000),
        servicio('b', 'cerca', -15.842, -70.0218, 6000),
        servicio('c', 'cerca', -15.842, -70.0218, 4000),
        servicio('d', 'sin-mapa', null, null, 1000),
      ],
      usuario,
    );
    expect(lista.map((s) => s.id)).toEqual(['cerca', 'lejos']);
    expect(lista[0].servicios).toHaveLength(2);
    expect(lista[0].desdeCentimos).toBe(4000);
    expect(lista[0].distanciaKm!).toBeLessThan(1);
  });
  it('sin ubicación del usuario, ordena por nombre y no inventa distancias', () => {
    const lista = sedesCercanas(
      [servicio('a', 'z', -15, -70, 1), servicio('b', 'a', -15, -70, 1)],
      null,
    );
    expect(lista.map((s) => s.id)).toEqual(['a', 'z']);
    expect(lista.every((s) => s.distanciaKm === null)).toBe(true);
  });
  it('formatea metros y kilómetros', () => {
    expect(formatearDistancia(0.35)).toBe('350 m');
    expect(formatearDistancia(2.345)).toBe('2.3 km');
    expect(formatearDistancia(34.6)).toBe('35 km');
  });
});
