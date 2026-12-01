'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { Disponibilidad, Reserva } from '@/modules/reservas/contratos';
import { weekDays } from './dates';

export function usarAgenda(recursoId: string, fecha: string, admin: boolean) {
  const [snapshot, setSnapshot] = useState<{
    availability: Record<string, Disponibilidad>;
    reservas: Reserva[];
  } | null>(null);
  const [error, setError] = useState('');
  const [live, setLive] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((value) => value + 1);
  useEffect(() => {
    let stopped = false;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setSnapshot(null);
    setError('');
    setLive(false);
    async function update() {
      if (document.hidden || stopped) return;
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const days = weekDays(fecha);
        const responses = await Promise.all([
          ...days.map((day) =>
            fetch(`/api/v1/disponibilidad?recursoId=${recursoId}&fecha=${day}`, {
              cache: 'no-store',
              signal: request.signal,
            }),
          ),
          ...(admin
            ? [
                fetch(`/api/v1/reservas?fecha=${days[0]}&days=7`, {
                  cache: 'no-store',
                  signal: request.signal,
                }),
              ]
            : []),
        ]);
        const bodies = await Promise.all(responses.map((response) => response.json()));
        for (let index = 0; index < responses.length; index++) {
          if (!responses[index].ok)
            throw new Error(bodies[index].error || 'No se pudo consultar la agenda.');
        }
        if (!stopped && !request.signal.aborted) {
          setSnapshot({
            availability: Object.fromEntries(days.map((day, index) => [day, bodies[index].data])),
            reservas: bodies[7]?.data ?? [],
          });
          setError('');
        }
      } catch (failure) {
        if (!stopped && !request.signal.aborted) {
          setSnapshot(null);
          setError(failure instanceof Error ? failure.message : 'No se pudo consultar la agenda.');
        }
      }
    }
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(update, 180);
    };
    const onVisible = () => {
      if (!document.hidden) schedule();
    };
    void update();
    const fallback = setInterval(schedule, 30000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', schedule);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const db =
      url && key
        ? createClient(url, key, {
            auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
          })
        : null;
    const channel = db
      ?.channel(`availability:${recursoId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'versiones_disponibilidad',
          filter: `recurso_id=eq.${recursoId}`,
        },
        schedule,
      )
      .subscribe((status) => {
        if (!stopped) {
          setLive(status === 'SUBSCRIBED');
          if (status === 'SUBSCRIBED') schedule();
        }
      });
    return () => {
      stopped = true;
      controller?.abort();
      clearTimeout(timer);
      clearInterval(fallback);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', schedule);
      if (db && channel) void db.removeChannel(channel);
    };
  }, [recursoId, fecha, admin, revision]);
  return { snapshot, error, live, refresh };
}
