// La plática con el compañero y el registro de lo que hizo el asistente. Son dos bitácoras técnicas, como la cola de
// avisos: no son órdenes de negocio (no cambian pendientes, metas ni hábitos), así que no pasan por ejecutar(). Lo que
// el asistente propone y la persona aprueba SÍ pasa por ejecutar(), con la clave de la propuesta.
// El registro de actividad solo se agrega: nunca se edita. La plática se puede borrar entera si la persona lo pide.
import type { Actividad, Base, Charla } from "./base.ts";

export const CHARLA_MAXIMA = 8000;

/** Anota un renglón de la plática. Repetir la misma clave no lo duplica. */
export function anotarCharla(b: Base, clave: string, rol: Charla["rol"], texto: string, extra: unknown, ahora: string): void {
  b.runSync("INSERT OR IGNORE INTO charla(clave,rol,texto,extra,instante) VALUES(?,?,?,?,?)", clave, rol, texto.slice(0, CHARLA_MAXIMA), extra === null || extra === undefined ? null : JSON.stringify(extra), ahora);
}

/** Los últimos renglones de la plática, del más viejo al más nuevo. */
export const leerCharla = (b: Base, maximo = 60): Charla[] => b.getAllSync<Charla>(`SELECT * FROM (SELECT * FROM charla ORDER BY id DESC LIMIT ${Math.max(1, Math.floor(maximo))}) ORDER BY id`);

/** Borra la plática entera. Lo aprobado ya está guardado por su cuenta y no se toca; el registro de actividad tampoco. */
export function borrarCharla(b: Base, ahora: string): number {
  let n = 0;
  b.withTransactionSync(() => {
    n = b.runSync("DELETE FROM charla").changes;
    if (n) anotarActividad(b, `platica-borrada:${ahora}`, "platica_borrada", { renglones: n }, 0, ahora);
  });
  return n;
}

export type TipoDeActividad =
  | "pregunta" // la persona preguntó y se contestó
  | "propuesta" // el asistente propuso algo y espera el sí
  | "aprobada" // la persona dijo que sí y se guardó
  | "rechazada" // la persona dijo que no
  | "deshecha" // la persona deshizo algo que había aprobado
  | "frenada" // el Guardián no la dejó pasar
  | "claude" // salió algo del teléfono hacia Claude
  | "claude_fallo" // se intentó y no se pudo: se contestó con reglas
  | "papel_leido" // Claude leyó una foto o un PDF
  | "permiso" // la persona aceptó o quitó el permiso de usar Claude
  | "platica_borrada";

/** Anota algo que hizo el asistente. Repetir la misma clave no lo duplica. `micros` = costo en millonésimas de dólar. */
export function anotarActividad(b: Base, clave: string, tipo: TipoDeActividad, detalle: unknown, micros: number, ahora: string): void {
  b.runSync("INSERT OR IGNORE INTO actividad(clave,tipo,detalle,micros,instante) VALUES(?,?,?,?,?)", clave, tipo, detalle === null || detalle === undefined ? null : JSON.stringify(detalle), Math.max(0, Math.round(micros)), ahora);
}

/** Lo más reciente del registro, de lo más nuevo a lo más viejo. */
export const leerActividad = (b: Base, maximo = 200): Actividad[] => b.getAllSync<Actividad>(`SELECT * FROM actividad ORDER BY id DESC LIMIT ${Math.max(1, Math.floor(maximo))}`);

/** Lo gastado en Claude entre dos instantes (el segundo no entra), en millonésimas de dólar. */
export const gastoEntre = (b: Base, desde: string, hasta: string): number => b.getAllSync<{ total: number | null }>("SELECT SUM(micros) total FROM actividad WHERE instante>=? AND instante<?", desde, hasta)[0]?.total ?? 0;

/** Cuántas acciones del asistente se aprobaron desde ese instante: lo que mira el Guardián para hacer una pausa. */
export const aprobadasDesde = (b: Base, desde: string): number => b.getAllSync<{ n: number }>("SELECT COUNT(*) n FROM actividad WHERE tipo='aprobada' AND instante>=?", desde)[0]?.n ?? 0;

/** Qué pasó con cada propuesta. Al aprobar se anota «si:<clave>»; al rechazar, «no:<clave>». Sin renglón = sigue esperando. */
export function estadoDePropuestas(b: Base, claves: readonly string[]): Record<string, "aprobada" | "rechazada"> {
  const salida: Record<string, "aprobada" | "rechazada"> = {};
  if (!claves.length) return salida;
  const buscadas = claves.flatMap((k) => [`si:${k}`, `no:${k}`]);
  for (const f of b.getAllSync<{ clave: string }>(`SELECT clave FROM actividad WHERE clave IN (${buscadas.map(() => "?").join(",")}) ORDER BY id`, ...buscadas))
    salida[f.clave.slice(3)] = f.clave.startsWith("si:") ? "aprobada" : "rechazada";
  return salida;
}

/** Cuántos renglones hay de cada tipo desde un instante: lo que enseña el tablero. */
export function cuentaDeActividad(b: Base, desde: string): Record<string, number> {
  const salida: Record<string, number> = {};
  for (const f of b.getAllSync<{ tipo: string; n: number }>("SELECT tipo, COUNT(*) n FROM actividad WHERE instante>=? GROUP BY tipo", desde)) salida[f.tipo] = f.n;
  return salida;
}
