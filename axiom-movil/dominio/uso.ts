import { diasDeUnDiaAOtro, sumarDias } from './fechas.ts';

/**
 * H10.5 · Decidir qué quitar (16.13): «lo que no se usó en 60 días se oculta o elimina».
 * Para poder decidirlo hace falta saber qué se usa. Aquí están las reglas, sin archivos ni pantallas:
 * qué se anota (la pantalla y el día, nada más), y qué se sugiere con eso. Sugerir no es quitar: ocultar del menú
 * lo decide Francisco, no borra nada y se deshace con una casilla.
 */
export const DIAS_PARA_DECIDIR = 60;

/** Las pantallas del menú, en su orden. Alt + 1 abre la primera, Alt + 2 la segunda… (el orden no cambia al ocultar). */
export const SECCIONES_DEL_MENU = ['hoy', 'avisos', 'bandeja', 'abiertas', 'cerradas', 'proveedores', 'bitacora', 'configuracion', 'diagnostico',
  'notas', 'seguimiento', 'agenda', 'credito', 'piloto', 'plan', 'rendimiento'] as const;
export type SeccionDelMenu = (typeof SECCIONES_DEL_MENU)[number];
/** El orden en que el menú las enseña en pantalla, de arriba abajo. «Lo que usas» las lista igual, para encontrarlas de un vistazo. */
export const ORDEN_EN_PANTALLA = ['hoy', 'avisos', 'bandeja', 'seguimiento', 'abiertas', 'agenda', 'credito', 'plan', 'rendimiento', 'cerradas', 'notas', 'proveedores',
  'bitacora', 'configuracion', 'diagnostico', 'piloto'] as const satisfies readonly SeccionDelMenu[];

/**
 * Las que nunca se ocultan: sin ellas no se puede trabajar (Hoy, Avisos, Bandeja, Pendientes), no se ve el historial
 * (Bitácora) o no se puede volver a mostrar lo oculto ni pedir ayuda (Configuración, Diagnóstico).
 */
export const SECCIONES_FIJAS = ['hoy', 'avisos', 'bandeja', 'abiertas', 'bitacora', 'configuracion', 'diagnostico'] as const satisfies readonly SeccionDelMenu[];
export const SECCIONES_OCULTABLES = ['seguimiento', 'agenda', 'credito', 'plan', 'rendimiento', 'cerradas', 'notas', 'proveedores', 'piloto'] as const satisfies readonly SeccionDelMenu[];
export type SeccionOcultable = (typeof SECCIONES_OCULTABLES)[number];
export const esFija = (s: SeccionDelMenu): boolean => (SECCIONES_FIJAS as readonly string[]).includes(s);

/** Lo que se anota además de las pantallas: las pestañas de Plan y Rendimiento y tres herramientas. Solo informan. */
export const OTRAS_PARTES = ['plan:objetivos', 'plan:proyectos', 'plan:decisiones', 'plan:proyecciones', 'plan:resumen', 'plan:informes',
  'rendimiento:indicadores', 'rendimiento:proveedores', 'rendimiento:tiempo', 'captura', 'buscador', 'cierre'] as const;
export const PARTES_DE_USO = [...SECCIONES_DEL_MENU, ...OTRAS_PARTES] as const;
export type ParteDeUso = (typeof PARTES_DE_USO)[number];

/** De cada parte: los días (AAAA-MM-DD) en que se abrió, solo los últimos 60. Ni horas, ni cuántas veces, ni qué se hizo. */
export interface RegistroDeUso {
  /** El primer día anotado: desde entonces se cuenta. null = todavía no se anota nada. */
  desde: string | null;
  partes: Partial<Record<ParteDeUso, { ultima: string; dias: string[] }>>;
  /** Días en que el reloj marcó una fecha anterior a `desde` (hasta dos). Ver anotarUso. */
  atrasos?: string[] | undefined;
}
export const REGISTRO_VACIO: RegistroDeUso = { desde: null, partes: {} };

/** El día más reciente anotado en cualquier parte. */
function ultimoDia(r: RegistroDeUso): string | null {
  let ultimo: string | null = null;
  for (const u of Object.values(r.partes)) if (u && (ultimo === null || u.ultima > ultimo)) ultimo = u.ultima;
  return ultimo;
}

/**
 * Anota que `parte` se abrió `hoy`. Devuelve el mismo objeto si no hay nada que guardar (ya estaba anotado hoy).
 *
 * El reloj de una PC puede estar mal (una pila gastada la hace arrancar con una fecha vieja, hasta que Windows la corrige).
 * Para que una fecha equivocada no haga creer que «ya pasaron 60 días»:
 *  - Un día ANTERIOR al primero anotado no se anota: el registro no retrocede. Si eso pasa en tres días distintos seguidos,
 *    sin ninguno bueno en medio, el reloj de ahora es el que vale y la cuenta empieza de nuevo desde hoy.
 *  - Si lo último anotado quedó fuera de la ventana de 60 días (el programa no se abrió en todo ese tiempo, o el primer día
 *    se anotó con una fecha muy vieja), no hay nada con qué comparar: la cuenta empieza de nuevo desde hoy.
 *  - Un día FUTURO anotado por error se borra en cuanto la parte se vuelve a abrir con la fecha correcta.
 */
export function anotarUso(r: RegistroDeUso, parte: ParteDeUso, hoy: string): RegistroDeUso {
  const deNuevo: RegistroDeUso = { desde: hoy, partes: { [parte]: { ultima: hoy, dias: [hoy] } } };
  if (r.desde === null) return deNuevo;
  if (hoy < r.desde) {
    const atrasos = r.atrasos ?? [];
    if (atrasos.includes(hoy)) return r;
    return atrasos.length < 2 ? { ...r, atrasos: [...atrasos, hoy] } : deNuevo;
  }
  const corte = sumarDias(hoy, -(DIAS_PARA_DECIDIR - 1));
  const ultimo = ultimoDia(r);
  if (ultimo !== null && ultimo < corte) return deNuevo;
  const antes = r.partes[parte];
  if (antes?.ultima === hoy) return r.atrasos ? { desde: r.desde, partes: r.partes } : r;
  const dias = [...(antes?.dias ?? []).filter((d) => d >= corte && d < hoy), hoy];
  return { desde: r.desde, partes: { ...r.partes, [parte]: { ultima: hoy, dias } } };
}

/**
 * esperar   = todavía no hay 60 días anotados: no se puede decir «no se usó en 60 días».
 * conservar = se abrió en los últimos 60 días, o es de las que nunca se ocultan.
 * ocultar   = ya hay 60 días anotados y en ninguno se abrió.
 */
export type SugerenciaDeUso = 'esperar' | 'conservar' | 'ocultar';
export interface FilaDeUso {
  parte: ParteDeUso;
  ultima: string | null;
  /** Días desde la última vez. null = nunca se abrió desde que se anota. */
  diasSinAbrir: number | null;
  /** En cuántos de los últimos 60 días se abrió. */
  diasUsados: number;
  sugerencia: SugerenciaDeUso;
}
export interface FilaDeSeccion extends FilaDeUso { parte: SeccionDelMenu; fija: boolean; oculta: boolean }
export interface ResumenDeUso {
  hoy: string;
  desde: string | null;
  /** Días que lleva el registro, contando hoy. 0 si no ha empezado. */
  diasAnotados: number;
  /** Cuántos faltan para poder sugerir. 0 = ya se puede. */
  faltan: number;
  secciones: FilaDeSeccion[];
  otras: FilaDeUso[];
  /** Las que hoy se sugiere ocultar y siguen a la vista. */
  porOcultar: SeccionDelMenu[];
}

export function resumirUso(r: RegistroDeUso, ocultas: readonly string[], hoy: string): ResumenDeUso {
  const diasAnotados = r.desde === null ? 0 : Math.max(0, diasDeUnDiaAOtro(r.desde, hoy)) + 1;
  const faltan = Math.max(0, DIAS_PARA_DECIDIR - diasAnotados);
  const corte = sumarDias(hoy, -(DIAS_PARA_DECIDIR - 1));
  const fila = <P extends ParteDeUso>(parte: P, fija: boolean): FilaDeUso & { parte: P } => {
    const u = r.partes[parte];
    const diasUsados = (u?.dias ?? []).filter((d) => d >= corte && d <= hoy).length;
    const diasSinAbrir = u ? Math.max(0, diasDeUnDiaAOtro(u.ultima, hoy)) : null;
    const sugerencia: SugerenciaDeUso = fija || diasUsados > 0 ? 'conservar' : faltan > 0 ? 'esperar' : 'ocultar';
    return { parte, ultima: u?.ultima ?? null, diasSinAbrir, diasUsados, sugerencia };
  };
  const secciones = ORDEN_EN_PANTALLA.map((s): FilaDeSeccion => ({ ...fila(s, esFija(s)), fija: esFija(s), oculta: !esFija(s) && ocultas.includes(s) }));
  return {
    hoy, desde: r.desde, diasAnotados, faltan, secciones,
    otras: OTRAS_PARTES.map((p) => fila(p, false)),
    porOcultar: secciones.filter((s) => s.sugerencia === 'ocultar' && !s.oculta).map((s) => s.parte),
  };
}

/** Las pantallas que el menú enseña: todas menos las ocultas; la que está abierta se enseña aunque esté oculta. */
export function seccionesVisibles(ocultas: readonly string[], abierta: string | null): SeccionDelMenu[] {
  return ORDEN_EN_PANTALLA.filter((s) => esFija(s) || !ocultas.includes(s) || s === abierta);
}
