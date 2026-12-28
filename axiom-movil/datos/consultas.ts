// Lecturas de la base y los dos escritores técnicos que no son órdenes de negocio: la cola de avisos y los ajustes.
import { valorVigente } from "../nucleo/medicion.ts";
import { textoPlano } from "../dominio/texto.ts";
import type { Accion } from "../nucleo/avisos.ts";
import type { Aviso, Base, EstadoDeAviso, Ficha, Lectura, Meta, Movimiento } from "./base.ts";

export interface Todo {
  /** Fichas que no están canceladas, en el orden del piloto. */
  fichas: Ficha[];
  metas: Meta[];
}

export function leer(b: Base): Todo {
  const lecturas = b.getAllSync<Lectura>("SELECT * FROM lectura ORDER BY id");
  return {
    fichas: b.getAllSync<Ficha>("SELECT * FROM ficha WHERE cancelada=0 ORDER BY dia,hecha,aviso IS NULL,aviso,rowid DESC"),
    metas: b.getAllSync<Omit<Meta, "valor">>("SELECT * FROM meta ORDER BY rowid DESC").map((m) => ({
      ...m,
      valor: valorVigente(lecturas.filter((l) => l.meta === m.id), m.base),
    })),
  };
}

export const fichaPorId = (b: Base, id: string): Ficha | null => b.getAllSync<Ficha>("SELECT * FROM ficha WHERE id=?", id)[0] ?? null;

/** Cuántos renglones enseñan las listas largas. Si hay más, la pantalla lo dice: nunca se esconden en silencio. */
export const MAXIMO_DE_BUSQUEDA = 100;
export const MAXIMO_DE_CANCELADAS = 200;

export const canceladas = (b: Base): Ficha[] =>
  b.getAllSync<Ficha>(`SELECT * FROM ficha WHERE cancelada=1 ORDER BY cancelada_en DESC, rowid DESC LIMIT ${MAXIMO_DE_CANCELADAS}`);

export const historialDeFicha = (b: Base, id: string): Movimiento[] => b.getAllSync<Movimiento>("SELECT * FROM historial WHERE ficha=? ORDER BY id DESC", id);

export const lecturasDeMeta = (b: Base, meta: string): Lectura[] => b.getAllSync<Lectura>("SELECT * FROM lectura WHERE meta=? ORDER BY id", meta);

/** Busca sin acentos ni mayúsculas: «mama» encuentra «Llamar a mamá». Incluye hechas y canceladas. */
export function buscar(b: Base, texto: string): Ficha[] {
  const q = textoPlano(texto).trim().replace(/\s+/g, " ");
  if (!q) return [];
  return b
    .getAllSync<Ficha>("SELECT * FROM ficha ORDER BY dia DESC, rowid DESC")
    .filter((f) => textoPlano(`${f.titulo} ${f.paso ?? ""} ${f.nota ?? ""}`).includes(q))
    .slice(0, MAXIMO_DE_BUSQUEDA);
}

// --- Cola de avisos ---

/** Lo que el conciliador necesita ver: lo vigente y lo que aún no se confirma retirado. */
export const colaDeAvisos = (b: Base): Aviso[] =>
  b.getAllSync<Aviso>("SELECT * FROM aviso WHERE (vigente=1 AND estado<>'vencido') OR (vigente=0 AND estado NOT IN ('retirado','vencido')) ORDER BY instante");

/** El aviso vigente de cada ficha, para decir la verdad en pantalla. */
export function avisosVigentes(b: Base): Record<string, Aviso> {
  const mapa: Record<string, Aviso> = {};
  for (const a of b.getAllSync<Aviso>("SELECT * FROM aviso WHERE vigente=1")) mapa[a.ficha] = a;
  return mapa;
}

/** A qué ficha pertenece una clave de aviso, aunque ya no esté vigente. Sirve para abrir la ficha correcta al tocarlo. */
export const fichaDeAviso = (b: Base, clave: string): string | null => b.getAllSync<{ ficha: string }>("SELECT ficha FROM aviso WHERE id=?", clave)[0]?.ficha ?? null;

const CANAL: Record<EstadoDeAviso, string> = { pendiente: "pendiente", programado: "programado", fallo: "falló", retirado: "sin aviso", vencido: "sin aviso" };

/**
 * Anota lo que pasó en el teléfono. No es una orden de negocio ni deja historial: es el estado técnico de la cola.
 * Solo toca el renglón si sigue como estaba cuando se planeó (misma clave), así un resultado tardío no pisa nada.
 */
export function anotarAviso(b: Base, id: string, estado: EstadoDeAviso, error: string | null, ahora: string): void {
  b.withTransactionSync(() => {
    const a = b.getAllSync<Aviso>("SELECT * FROM aviso WHERE id=?", id)[0];
    if (!a) return;
    // Un aviso que dejó de valer mientras se programaba no puede quedar como «programado»: lo retira la siguiente vuelta.
    const final: EstadoDeAviso = !a.vigente && (estado === "programado" || estado === "fallo") ? "pendiente" : estado;
    b.runSync("UPDATE aviso SET estado=?, error=?, intentos=intentos+?, actualizado=? WHERE id=?", final, error, estado === "programado" || estado === "fallo" ? 1 : 0, ahora, id);
    if (a.vigente) b.runSync("UPDATE ficha SET canal=? WHERE id=? AND aviso_n=?", CANAL[final], a.ficha, a.n);
  });
}

export const anotarAcciones = (b: Base, acciones: readonly Accion[], ahora: string): void => {
  for (const x of acciones) if (x.tipo === "anotar") anotarAviso(b, x.id, x.estado, x.error, ahora);
};

// --- Ajustes ---

export interface Ajustes {
  /** «Revisar siempre antes de guardar»: ningún dictado se guarda solo. */
  revisarSiempre: boolean;
  /** No mostrar el título de la tarea en el aviso (pantalla bloqueada). Encendido de fábrica. */
  ocultarContenido: boolean;
  /** Calendario elegido para la Agenda (solo lectura). */
  calendario: string | null;
  /** Texto que se estaba capturando cuando algo falló. */
  borrador: string;
  /** Cuándo se creó el último archivo de respaldo en este teléfono. null = nunca. */
  ultimoRespaldo: string | null;
}

const CLAVES: Record<keyof Ajustes, string> = { revisarSiempre: "revisar_siempre", ocultarContenido: "ocultar_contenido", calendario: "calendario", borrador: "borrador", ultimoRespaldo: "ultimo_respaldo" };

export function leerAjustes(b: Base): Ajustes {
  const v: Record<string, string> = {};
  for (const r of b.getAllSync<{ clave: string; valor: string }>("SELECT clave, valor FROM ajuste")) v[r.clave] = r.valor;
  return {
    revisarSiempre: v[CLAVES.revisarSiempre] === "1",
    ocultarContenido: v[CLAVES.ocultarContenido] !== "0",
    calendario: v[CLAVES.calendario] || null,
    borrador: v[CLAVES.borrador] ?? "",
    ultimoRespaldo: v[CLAVES.ultimoRespaldo] || null,
  };
}

export function guardarAjuste<K extends keyof Ajustes>(b: Base, clave: K, valor: Ajustes[K], ahora: string): void {
  const texto: string = typeof valor === "boolean" ? (valor ? "1" : "0") : String(valor ?? "");
  b.withTransactionSync(() => {
    const antes = b.getAllSync<{ valor: string }>("SELECT valor FROM ajuste WHERE clave=?", CLAVES[clave])[0]?.valor;
    b.runSync("INSERT INTO ajuste(clave,valor) VALUES(?,?) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor", CLAVES[clave], texto);
    // El texto del aviso depende de este ajuste: los avisos vivos se piden de nuevo con otra clave.
    if (clave === "ocultarContenido" && antes !== texto) {
      for (const f of b.getAllSync<Ficha>("SELECT * FROM ficha WHERE hecha=0 AND cancelada=0 AND aviso IS NOT NULL AND aviso>?", ahora)) {
        const n = f.aviso_n + 1;
        b.runSync("UPDATE aviso SET vigente=0, actualizado=? WHERE ficha=? AND vigente=1", ahora, f.id);
        b.runSync("INSERT INTO aviso(id,ficha,n,instante,vigente,estado,creado,actualizado) VALUES(?,?,?,?,1,'pendiente',?,?)", `${f.id}~${n}`, f.id, n, f.aviso, ahora, ahora);
        b.runSync("UPDATE ficha SET aviso_n=?, canal='pendiente' WHERE id=?", n, f.id);
      }
    }
  });
}
