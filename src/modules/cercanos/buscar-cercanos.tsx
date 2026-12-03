'use client';
import 'leaflet/dist/leaflet.css';
import Link from 'next/link';
import { LocateFixed } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapaLeaflet, LayerGroup } from 'leaflet';
import { Aviso, useJson } from '@/components/comun';
import { BotonMapa } from '@/components/boton-mapa';
import { formatearSoles, type ServicioCatalogo } from '@/modules/citas/contratos';
import { formatearDistancia, sedesCercanas, type Punto, type SedeCercana } from './distancia';

// Plaza de Armas de Puno: centro del mapa mientras no se conoce la ubicación del usuario.
const PUNO: Punto = { lat: -15.8402, lng: -70.0219 };
const RADIO_CERCA_KM = 5;

type EstadoUbicacion = 'inicial' | 'buscando' | 'lista' | 'denegada' | 'no_disponible';

export function BuscarCercanos() {
  const catalogo = useJson<ServicioCatalogo[]>('/api/v1/catalogo');
  const [usuario, setUsuario] = useState<Punto | null>(null);
  const [precision, setPrecision] = useState<number | null>(null);
  const [estado, setEstado] = useState<EstadoUbicacion>('inicial');
  const [elegida, setElegida] = useState<string | null>(null);
  const sedes = useMemo(
    () => sedesCercanas(catalogo.data ?? [], usuario),
    [catalogo.data, usuario],
  );

  function ubicarme() {
    if (!('geolocation' in navigator)) return setEstado('no_disponible');
    setEstado('buscando');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUsuario({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setPrecision(pos.coords.accuracy);
        setEstado('lista');
      },
      (err) => setEstado(err.code === err.PERMISSION_DENIED ? 'denegada' : 'no_disponible'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  const cercanas = usuario
    ? sedes.filter((s) => (s.distanciaKm ?? Infinity) <= RADIO_CERCA_KM).length
    : 0;

  return (
    <section>
      <div className="encabezado">
        <div>
          <span className="antetitulo">BUSCAR CERCANOS</span>
          <h1>Centros de salud cerca de ti</h1>
          <p className="apagado">
            Comparte tu ubicación para ordenar los centros por distancia. Tu ubicación se usa solo
            en este navegador: no se envía ni se guarda en NUBA.
          </p>
        </div>
        <button className="boton primario" onClick={ubicarme} disabled={estado === 'buscando'}>
          <LocateFixed size={18} aria-hidden="true" />
          {estado === 'buscando'
            ? 'Buscando tu ubicación…'
            : usuario
              ? 'Actualizar ubicación'
              : 'Usar mi ubicación'}
        </button>
      </div>

      {estado === 'denegada' && (
        <Aviso tipo="alerta">
          No diste permiso de ubicación. Puedes activarlo en la configuración del navegador;
          mientras tanto te mostramos todos los centros.
        </Aviso>
      )}
      {estado === 'no_disponible' && (
        <Aviso tipo="alerta">
          No pudimos obtener tu ubicación. Revisa el GPS o inténtalo de nuevo.
        </Aviso>
      )}
      {usuario && (
        <Aviso tipo="info">
          {cercanas
            ? `${cercanas} ${cercanas === 1 ? 'sede' : 'sedes'} a menos de ${RADIO_CERCA_KM} km.`
            : `No hay sedes a menos de ${RADIO_CERCA_KM} km; te mostramos las más cercanas.`}
          {precision != null && precision > 500 && ' Tu ubicación es aproximada.'}
        </Aviso>
      )}
      {catalogo.error && <Aviso tipo="error">{catalogo.error}</Aviso>}

      <div className="cercanos">
        <Mapa
          sedes={sedes}
          usuario={usuario}
          precision={precision}
          elegida={elegida}
          alElegir={setElegida}
        />
        <ol className="lista-cercanos" aria-label="Sedes ordenadas por cercanía">
          {catalogo.cargando && !catalogo.data && <li>Cargando centros…</li>}
          {catalogo.data && !sedes.length && (
            <li>Todavía no hay sedes con ubicación registrada.</li>
          )}
          {sedes.map((s, i) => (
            <li
              key={s.id}
              className={`tarjeta sede-cercana${elegida === s.id ? ' activa' : ''}`}
              onMouseEnter={() => setElegida(s.id)}
            >
              <div className="fila-entre">
                <span className="numero-sede">{i + 1}</span>
                {s.distanciaKm != null && (
                  <span className="insignia azul">{formatearDistancia(s.distanciaKm)}</span>
                )}
              </div>
              <h2>{s.centro}</h2>
              <p className="apagado">
                {s.sede} · {s.direccion}
              </p>
              <ul className="servicios-sede">
                {s.servicios.map((sv) => (
                  <li key={sv.id}>
                    <Link href={`/servicios/${sv.id}`}>{sv.nombre}</Link>
                    <span>{formatearSoles(sv.precio_centimos)}</span>
                  </li>
                ))}
              </ul>
              <BotonMapa url={s.urlMapa} lugar={s.centro} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Mapa Leaflet + OpenStreetMap. Se carga solo en el navegador. */
function Mapa({
  sedes,
  usuario,
  precision,
  elegida,
  alElegir,
}: {
  sedes: SedeCercana[];
  usuario: Punto | null;
  precision: number | null;
  elegida: string | null;
  alElegir: (id: string) => void;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  const capas = useRef<LayerGroup | null>(null);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    let cancelado = false;
    void import('leaflet').then(({ default: L }) => {
      if (cancelado || !contenedor.current || mapa.current) return;
      mapa.current = L.map(contenedor.current, { scrollWheelZoom: false }).setView(
        [PUNO.lat, PUNO.lng],
        14,
      );
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(mapa.current);
      capas.current = L.layerGroup().addTo(mapa.current);
      setListo(true);
    });
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // Dibuja sedes y usuario, y encuadra al usuario con las sedes más cercanas.
  useEffect(() => {
    if (!listo || !mapa.current || !capas.current) return;
    void import('leaflet').then(({ default: L }) => {
      const grupo = capas.current!;
      grupo.clearLayers();
      const marca =
        getComputedStyle(document.documentElement).getPropertyValue('--marca').trim() || '#4c5bb5';
      sedes.forEach((s, i) => {
        const icono = L.divIcon({
          className: '',
          html: `<span class="pin-sede${elegida === s.id ? ' activo' : ''}"><b>${i + 1}</b></span>`,
          iconSize: [32, 32],
          iconAnchor: [16, 32],
        });
        L.marker([s.punto.lat, s.punto.lng], { icon: icono, title: s.centro, alt: s.centro })
          .bindPopup(
            `<strong>${escapar(s.centro)}</strong><br>${escapar(s.direccion)}` +
              (s.distanciaKm != null ? `<br>${formatearDistancia(s.distanciaKm)} de ti` : ''),
          )
          .on('click', () => alElegir(s.id))
          .addTo(grupo);
      });
      if (usuario) {
        if (precision)
          L.circle([usuario.lat, usuario.lng], {
            radius: precision,
            color: marca,
            weight: 1,
            fillOpacity: 0.08,
          }).addTo(grupo);
        L.circleMarker([usuario.lat, usuario.lng], {
          radius: 8,
          color: '#fff',
          weight: 3,
          fillColor: '#1a73e8',
          fillOpacity: 1,
        })
          .bindTooltip('Estás aquí')
          .addTo(grupo);
      }
      const puntos: [number, number][] = [
        ...(usuario ? [[usuario.lat, usuario.lng] as [number, number]] : []),
        ...sedes
          .slice(0, usuario ? 3 : sedes.length)
          .map((s) => [s.punto.lat, s.punto.lng] as [number, number]),
      ];
      if (puntos.length > 1)
        mapa.current!.fitBounds(L.latLngBounds(puntos), { padding: [40, 40], maxZoom: 16 });
      else if (puntos.length === 1) mapa.current!.setView(puntos[0], 15);
    });
  }, [listo, sedes, usuario, precision, elegida, alElegir]);

  return (
    <div
      ref={contenedor}
      className="mapa-cercanos"
      role="region"
      aria-label="Mapa de centros de salud"
    />
  );
}

const escapar = (t: string) =>
  t.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
