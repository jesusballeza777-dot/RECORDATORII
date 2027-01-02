// Avisos de la vista previa: un teléfono de mentira guardado en la página. Usa la misma vuelta de conciliación que el real.
import { conciliar, conciliarHabitos, enFila, textoDe, type EstadoDeRecordatorios, type Telefono } from "../datos/conciliar";
import { habitoDeRecordatorio } from "../nucleo/recordatorios";
import { esDePrueba } from "../nucleo/llegada";
import { fichaDeAviso, fichaPorId } from "../datos/consultas";
import type { Base } from "../datos/base";
import { almacen, previa } from "./previa.web";
import { ahora, zonaDelTelefono } from "./reloj.web";

export type PermisoDeAvisos = "concedido" | "denegado" | "sin_preguntar";

interface Programado {
  instante: string;
  ficha: string | null;
  titulo: string;
  cuerpo: string;
}
const CLAVE = "axiom-telefono";
const leer = (): Record<string, Programado> => JSON.parse(almacen.leer(CLAVE) ?? "{}") as Record<string, Programado>;
const guardar = (t: Record<string, Programado>): void => almacen.guardar(CLAVE, JSON.stringify(t));

export const permisoDeAvisos = async (): Promise<PermisoDeAvisos> => (previa.avisos ? "concedido" : "denegado");

const telefono: Telefono = {
  async programados() {
    const t = leer();
    // Lo que ya sonó deja de estar programado, como en un teléfono de verdad.
    for (const id of Object.keys(t)) if (t[id]!.instante <= ahora()) delete t[id];
    guardar(t);
    return Object.keys(t);
  },
  async programar({ id, instante, ficha, ocultar, habito, repaso, pulso }) {
    if (!previa.avisos) throw new Error("Sin permiso de notificaciones");
    guardar({ ...leer(), [id]: { instante, ficha: ficha?.id ?? null, ...textoDe({ ficha, habito, repaso, pulso, ocultar }) } });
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
  if (!fila)
    filas.set(
      b,
      (fila = enFila(async () => {
        await conciliar(b, telefono, ahora);
        recordatorios = await conciliarHabitos(b, telefono, ahora, zonaDelTelefono());
      })),
    );
  return fila();
}

let recordatorios: EstadoDeRecordatorios | null = null;
export const estadoDeRecordatorios = (): EstadoDeRecordatorios | null => recordatorios;

export function alTocarAviso(b: Base, abrir: (ficha: string) => void, abrirHabito?: (habito: string) => void, abrirPrueba?: () => void): () => void {
  const tocar = (clave: string) => {
    if (esDePrueba(clave)) return abrirPrueba?.();
    const habito = habitoDeRecordatorio(clave);
    if (habito) return abrirHabito?.(habito);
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
