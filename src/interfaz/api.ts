import { useCallback, useEffect, useRef, useState } from 'react';
import type { Cambio, Consulta, Operacion, Respuesta } from '../compartido/tipos';

// Las dos unicas puertas de la interfaz hacia el programa (12.4), con tipos.

export const consultar = <T,>(nombre: Consulta, entrada?: unknown): Promise<Respuesta<T>> =>
  window.axiom.consultar<T>(nombre, entrada).catch((): Respuesta<T> => ({ ok: false, codigo: 'ERROR_INTERNO' }));

export const ordenar = <T,>(nombre: Operacion, operacionId: string, entrada?: unknown): Promise<Respuesta<T>> =>
  window.axiom.ordenar<T>(nombre, operacionId, entrada).catch((): Respuesta<T> => ({ ok: false, codigo: 'ERROR_INTERNO' }))
    .then((r) => {
      // Lo que se guardo se anuncia a quien quiera decirlo en pantalla (las confirmaciones de abajo).
      if (r.ok) window.dispatchEvent(new CustomEvent('axiom:hecho', { detail: nombre }));
      return r;
    });

export const nuevoId = (): string => crypto.randomUUID();

export function alCambiar(fn: (c: Cambio) => void): () => void { return window.axiom.alCambiar(fn); }

/** Lee una consulta y la repite cada vez que el programa avisa de un cambio. */
export function useConsulta<T>(nombre: Consulta, entrada?: unknown): {
  datos: T | null; codigo: string | null; cargando: boolean; recargar: () => void;
} {
  const [datos, setDatos] = useState<T | null>(null);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const clave = JSON.stringify(entrada ?? null);
  const turno = useRef(0);

  const recargar = useCallback(() => {
    const mio = ++turno.current;
    void consultar<T>(nombre, JSON.parse(clave) ?? undefined).then((r) => {
      if (mio !== turno.current) return;               // llego tarde: ya hay otra peticion
      if (r.ok) { setDatos(r.datos); setCodigo(null); } else { setCodigo(r.codigo); }
      setCargando(false);
    });
  }, [nombre, clave]);

  useEffect(() => {
    setCargando(true);
    recargar();
    return alCambiar((c) => { if (c.vistas.includes('*') || c.vistas.includes(nombre)) recargar(); });
  }, [recargar, nombre]);

  return { datos, codigo, cargando, recargar };
}

/** Identificador de operacion que nace al abrir el formulario y se renueva tras cada guardado (R01). */
/**
 * El identificador de operacion solo se cambia cuando ya cumplio (se guardo) o ya no sirve (se uso con otros datos).
 * Ante cualquier otra falla se reintenta con el mismo: asi un reintento nunca guarda dos veces (12.4, 14.3).
 */
export const seGuardoOSeGasto = (r: { ok: boolean; codigo?: string }): boolean => r.ok || r.codigo === 'OPERACION_REUTILIZADA';

export function useOperacionId(): [string, () => void] {
  const [id, setId] = useState(nuevoId);
  return [id, useCallback(() => setId(nuevoId()), [])];
}
