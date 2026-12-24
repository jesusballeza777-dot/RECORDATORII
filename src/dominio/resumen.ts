import { diaValido, lunesDe, sumarDias } from './fechas';

// Resumen semanal (F04, H04.6): logros, desvios, bloqueos y decisiones que se necesitan.
// Solo reglas: sin base, sin pantalla y sin reloj propio. Cada version se guarda con su corte y no se reescribe;
// editar agrega otra version. Nada de esto cambia una ficha.

export const SECCIONES_DE_RESUMEN = ['logros', 'desvios', 'bloqueos', 'decisiones'] as const;
export type SeccionDeResumen = (typeof SECCIONES_DE_RESUMEN)[number];

/** Por que entro un renglon que puso el programa. */
export const CLASES_DE_RENGLON = ['completada', 'vencida', 'cancelada', 'bloqueada', 'por_validar', 'decision'] as const;
export type ClaseDeRenglon = (typeof CLASES_DE_RENGLON)[number];
export const SECCION_DE_CLASE: Record<ClaseDeRenglon, SeccionDeResumen> = {
  completada: 'logros', vencida: 'desvios', cancelada: 'desvios', bloqueada: 'bloqueos', por_validar: 'decisiones', decision: 'decisiones',
};

/** Un renglon del resumen. de: lo puso el programa al leer los datos, o lo escribio Francisco a mano. Con ficha, el renglon la abre. */
export interface RenglonDeResumen {
  id: string; texto: string; fichaId: string | null; numero: number | null; decisionId: string | null;
  de: 'programa' | 'mano'; clase: ClaseDeRenglon | null;
}
export type SeccionesDeResumen = Record<SeccionDeResumen, RenglonDeResumen[]>;

/** Lo que se conto al leer los datos. No se edita: es el dato del corte. */
export const CLAVES_DE_CIFRAS = ['completadas', 'canceladas', 'vencidas', 'bloqueadas', 'porValidar', 'decisiones'] as const;
export type CifrasDeResumen = Record<typeof CLAVES_DE_CIFRAS[number], number>;

export interface ContenidoDeResumen {
  forma: 1; lunes: string; domingo: string; nota: string | null; secciones: SeccionesDeResumen; cifras: CifrasDeResumen;
}

/** Cuantos renglones caben en una seccion. Las cifras dicen el total aunque no quepan todos. */
export const MAX_RENGLONES = 60;
export const MAX_TEXTO_DE_RENGLON = 500;

/** La semana (lunes a domingo) que contiene a un dia. */
export function semanaQueContiene(d: string): { lunes: string; domingo: string } {
  const lunes = lunesDe(diaValido(d));
  return { lunes, domingo: sumarDias(lunes, 6) };
}

export const seccionesVacias = (): SeccionesDeResumen => ({ logros: [], desvios: [], bloqueos: [], decisiones: [] });

/** Reparte los renglones del programa en su seccion, en el orden en que llegan, hasta el tope de cada una. */
export function repartir(renglones: readonly RenglonDeResumen[]): SeccionesDeResumen {
  const s = seccionesVacias();
  for (const r of renglones) {
    if (r.clase === null) continue;
    const lista = s[SECCION_DE_CLASE[r.clase]];
    if (lista.length < MAX_RENGLONES) lista.push(r);
  }
  return s;
}

/**
 * Al volver a leer los datos, lo escrito a mano no se pierde: los renglones «a mano» de la version anterior pasan TODOS a la
 * nueva, al final de su parte. Si la parte llega al tope, lo que se recorta es lo del programa (que se puede volver a leer),
 * nunca lo escrito a mano. Lo que puso el programa se vuelve a armar con los datos de ahora.
 */
export function conLoEscritoAMano(nuevas: SeccionesDeResumen, anteriores: SeccionesDeResumen | null): SeccionesDeResumen {
  if (anteriores === null) return nuevas;
  const s = seccionesVacias();
  for (const k of SECCIONES_DE_RESUMEN) {
    const mano = anteriores[k].filter((r) => r.de === 'mano').slice(0, MAX_RENGLONES);
    s[k] = [...nuevas[k].slice(0, MAX_RENGLONES - mano.length), ...mano];
  }
  return s;
}

/** Lo que llega de la pantalla al editar: de cada renglon, su texto y a que ficha o decision apunta. */
export interface RenglonEditado { id: string; texto: string; fichaId?: string | null | undefined; decisionId?: string | null | undefined }
export type SeccionesEditadas = Record<SeccionDeResumen, readonly RenglonEditado[]>;

/** Lo que le falta a un resumen editado para guardarse, por su codigo. Vacio = se puede guardar. */
export function faltaEnResumen(secciones: SeccionesEditadas): string[] {
  const f = new Set<string>(), vistos = new Set<string>();
  for (const s of SECCIONES_DE_RESUMEN) {
    if (secciones[s].length > MAX_RENGLONES) f.add('DEMASIADOS_RENGLONES');
    for (const r of secciones[s]) {
      if (r.texto.trim() === '') f.add('RENGLON_VACIO');
      if (r.texto.trim().length > MAX_TEXTO_DE_RENGLON) f.add('RENGLON_LARGO');
      if (vistos.has(r.id)) f.add('RENGLON_REPETIDO');
      vistos.add(r.id);
    }
  }
  return [...f];
}

/**
 * Arma las secciones de la version nueva a partir de lo editado. Un renglon que ya existia conserva quien lo puso y por que
 * (la pantalla no puede hacer pasar por dato del programa lo escrito a mano); uno nuevo es «a mano». A un renglon del programa
 * solo se le corrige el texto: su ficha y su decision no se cambian. numeroDe: el folio de cada ficha, leido de la base.
 */
export function aplicarEdicion(base: SeccionesDeResumen, editadas: SeccionesEditadas, numeroDe: (fichaId: string) => number): SeccionesDeResumen {
  const antes = new Map(SECCIONES_DE_RESUMEN.flatMap((s) => base[s]).map((r) => [r.id, r]));
  const nuevas = seccionesVacias();
  for (const s of SECCIONES_DE_RESUMEN) {
    nuevas[s] = editadas[s].map((r) => {
      const previo = antes.get(r.id);
      // Lo que no llega (undefined) se queda como estaba; null lo quita.
      const fijo = previo?.de === 'programa';
      const fichaId = fijo || r.fichaId === undefined ? previo?.fichaId ?? null : r.fichaId;
      const decisionId = fijo || r.decisionId === undefined ? previo?.decisionId ?? null : r.decisionId;
      return {
        id: r.id, texto: r.texto.trim(), fichaId, numero: fichaId === null ? null : numeroDe(fichaId), decisionId,
        de: previo?.de ?? 'mano', clase: previo?.clase ?? null,
      };
    });
  }
  return nuevas;
}

const limpia = (nota: string | null | undefined): string | null => (nota === null || nota === undefined || nota.trim() === '' ? null : nota.trim());
export const notaLimpia = limpia;

/** Volver a leer no cambio nada: mismos renglones, misma nota y mismas cifras. */
export const mismaLectura = (a: ContenidoDeResumen, b: ContenidoDeResumen): boolean =>
  mismoResumen(a, b) && CLAVES_DE_CIFRAS.every((k) => a.cifras[k] === b.cifras[k]);

/** Dos versiones dicen lo mismo: misma nota y los mismos renglones, en el mismo orden. */
export const mismoResumen = (a: { nota: string | null; secciones: SeccionesDeResumen }, b: { nota: string | null; secciones: SeccionesDeResumen }): boolean =>
  a.nota === b.nota && JSON.stringify(SECCIONES_DE_RESUMEN.map((s) => a.secciones[s])) === JSON.stringify(SECCIONES_DE_RESUMEN.map((s) => b.secciones[s]));

/** Cuantos renglones tiene cada seccion: lo que se anota en el historial. */
export const cuentaDeRenglones = (s: SeccionesDeResumen): Record<SeccionDeResumen, number> =>
  ({ logros: s.logros.length, desvios: s.desvios.length, bloqueos: s.bloqueos.length, decisiones: s.decisiones.length });
