// Avisos de la vista previa: un teléfono de mentira guardado en la página. Usa la misma vuelta de conciliación que el real.
import { conciliar, enFila, textoDeAviso, type Telefono } from "../datos/conciliar";
import { fichaDeAviso, fichaPorId } from "../datos/consultas";
import type { Base } from "../datos/base";
import { previa } from "./previa.web";
import { ahora } from "./reloj.web";

export type PermisoDeAvisos = "concedido" | "denegado" | "sin_preguntar";

interface Programado {
  instante: string;
  ficha: string | null;
  titulo: string;
  cuerpo: string;
}
const CLAVE = "axiom-telefono";
const leer = (): Record<string, Programado> => JSON.parse(localStorage.getItem(CLAVE) ?? "{}") as Record<string, Programado>;
const guardar = (t: Record<string, Programado>): void => localStorage.setItem(CLAVE, JSON.stringify(t));

export const permisoDeAvisos = async (): Promise<PermisoDeAvisos> => (previa.avisos ? "concedido" : "denegado");

const telefono: Telefono = {
  async programados() {
    const t = leer();
    // Lo que ya sonó deja de estar programado, como en un teléfono de verdad.
    for (const id of Object.keys(t)) if (t[id]!.instante <= ahora()) delete t[id];
    guardar(t);
    return Object.keys(t);
  },
  async programar({ id, instante, ficha, ocultar }) {
    if (!previa.avisos) throw new Error("Sin permiso de notificaciones");
    guardar({ ...leer(), [id]: { instante, ficha: ficha?.id ?? null, ...textoDeAviso(ficha, ocultar) } });
  },
  async retirar(id) {
    const t = leer();
    delete t[id];
    guardar(t);
  },
};

const filas = new WeakMap<Base, () => Promise<void>>();

export function conciliarAvisos(b: Base): Promise<void> {
  if (previa.telefonoApagado) return Promise.resolve();
  let fila = filas.get(b);
  if (!fila) filas.set(b, (fila = enFila(() => conciliar(b, telefono, ahora))));
  return fila();
}

export function alTocarAviso(b: Base, abrir: (ficha: string) => void): () => void {
  const tocar = (clave: string) => {
    const id = fichaDeAviso(b, clave);
    if (id && fichaPorId(b, id)) abrir(id);
  };
  previa.alTocar = tocar;
  if (previa.avisoInicial) {
    tocar(previa.avisoInicial);
    previa.avisoInicial = null;
  }
  return () => {
    previa.alTocar = null;
  };
}
