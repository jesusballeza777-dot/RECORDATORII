// La única puerta de escritura de negocio. Cada orden lleva un identificador: repetirla no repite su efecto.
// Todo ocurre en una transacción: el cambio, la intención de aviso y el renglón de historial se guardan juntos o no se guarda nada.
import { aMilisegundos, diaValido, horaLocal, instanteDe, localAUTC, zonaValida } from "../dominio/fechas.ts";
import { LIMITES, revisarForma } from "./forma.ts";
import { cuentaDeMedicion, serieDe, TEXTO_DE_FALTA, valorVigente, MAXIMO_DE_MEDICION } from "../nucleo/medicion.ts";
import { TITULO_MAXIMO } from "../nucleo/entender.ts";
import { ErrorDeAxiom, type Base, type Ficha, type Lectura, type Meta, type Param } from "./base.ts";

export type Origen = "voz" | "teclado" | "aviso" | "sistema";
type Canal = "sin aviso" | "pendiente" | "programado" | "falló";

export interface CamposEditables {
  titulo?: string;
  nota?: string | null;
  paso?: string | null;
  meta?: string | null;
}

export type Orden =
  | { tipo: "alta"; titulo: string; dia: string; aviso: string | null; meta: string | null; origen?: Origen; zona?: string; paso?: string | null }
  | { tipo: "cerrar" | "abrir" | "deshacer"; id: string }
  | { tipo: "canal"; id: string; valor: "programado" | "falló" | "pendiente" }
  | { tipo: "meta"; nombre: string; unidad: string; fin: number; corte: string; base?: number }
  | { tipo: "lectura"; id: string; valor: number }
  /** Cambia solo los campos de `cambios`. `visto` es lo que la pantalla mostraba de esos mismos campos. */
  | { tipo: "editar"; id: string; visto: CamposEditables; cambios: CamposEditables }
  /** Cambia el día planeado. Qué pasa con el aviso se decide de forma explícita. */
  | { tipo: "mover"; id: string; version?: number; dia: string; aviso: "conservar" | "mover" | "quitar"; zona?: string }
  /** Pone, cambia (con un instante) o quita (con null) el aviso personal. */
  | { tipo: "aviso"; id: string; version?: number; instante: string | null }
  | { tipo: "cancelar"; id: string; version?: number; motivo: string }
  | { tipo: "recuperar"; id: string; version?: number }
  | { tipo: "reabrir"; id: string; version?: number; paso: string; dia: string }
  | { tipo: "medir"; meta: string; modo: "total" | "incremento"; cantidad: number; origen?: Origen }
  /** Corrige una lectura sin borrarla. `anulada` la deja sin efecto. */
  | { tipo: "corregir"; lectura: number; modo: "total" | "incremento" | "anulada"; cantidad: number };

export interface Resultado {
  /** true = esta orden ya se había aplicado; no se hizo nada otra vez. */
  repetida: boolean;
  /** true = la orden era válida pero no había nada que cambiar. No deja renglón en el historial. */
  sinCambios: boolean;
  ficha: string | null;
  meta: string | null;
}

const falla = (codigo: ConstructorParameters<typeof ErrorDeAxiom>[0], mensaje: string, detalle?: unknown): never => {
  throw new ErrorDeAxiom(codigo, mensaje, detalle);
};

const fichaDe = (b: Base, id: string): Ficha =>
  b.getAllSync<Ficha>("SELECT * FROM ficha WHERE id=?", id)[0] ?? falla("no_existe", "Esa tarea ya no existe.");

const metaDe = (b: Base, id: string): Omit<Meta, "valor"> =>
  b.getAllSync<Omit<Meta, "valor">>("SELECT * FROM meta WHERE id=?", id)[0] ?? falla("no_existe", "Esa meta ya no existe.");

export const lecturasDe = (b: Base, meta: string): Lectura[] => b.getAllSync<Lectura>("SELECT * FROM lectura WHERE meta=? ORDER BY id", meta);

function exigirVersion(f: Ficha, version: number | undefined): void {
  if (version !== undefined && version !== f.version)
    falla("cambio", "Esta tarea cambió mientras la veías. Revisa cómo quedó y vuelve a intentarlo.", { actual: f });
}

/** Texto de una sola línea: sin saltos, sin espacios dobles y sin caracteres de control (que no se ven pero estorban al buscar). */
const limpio = (t: string | null | undefined): string | null => {
  const v = (t ?? "").replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
  return v ? v : null;
};

/** Un texto opcional con tope de largo. El tope es el mismo que tiene su campo en la pantalla. */
function corto(t: string | null | undefined, maximo: number, nombre: string): string | null {
  const v = limpio(t);
  if (v && v.length > maximo) return falla("invalida", `${nombre} es demasiado largo (máximo ${maximo} letras).`);
  return v;
}

function tituloValido(t: string): string {
  const v = limpio(t);
  if (!v) return falla("invalida", "Escribe qué vas a hacer.");
  if (v.length > TITULO_MAXIMO) return falla("invalida", `El título es demasiado largo (máximo ${TITULO_MAXIMO} letras).`);
  return v;
}

function diaDe(d: string): string {
  try {
    return diaValido(d);
  } catch {
    return falla("invalida", "Revisa la fecha.");
  }
}

/** Un instante en UTC, sin milisegundos, de una fecha que existe («30 de febrero» no pasa). */
function instanteValido(i: string): boolean {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(i)) return false;
  const ms = aMilisegundos(i);
  return Number.isFinite(ms) && instanteDe(new Date(ms)) === i;
}

// --- Cola de avisos: la intención se guarda con el cambio; el teléfono se toca después de confirmar ---

/** Deja sin vigencia el aviso actual de la ficha. El conciliador lo retira del teléfono después. */
function retirarAviso(b: Base, ficha: string, ahora: string): void {
  b.runSync("UPDATE aviso SET vigente=0, actualizado=? WHERE ficha=? AND vigente=1", ahora, ficha);
}

/** Pide un aviso nuevo para la ficha. Siempre con otra clave: una versión vieja nunca puede sonar por la nueva. */
function pedirAviso(b: Base, f: Pick<Ficha, "id" | "aviso_n">, instante: string, ahora: string): number {
  retirarAviso(b, f.id, ahora);
  const n = f.aviso_n + 1;
  b.runSync("INSERT INTO aviso(id,ficha,n,instante,vigente,estado,creado,actualizado) VALUES(?,?,?,?,1,'pendiente',?,?)", `${f.id}~${n}`, f.id, n, instante, ahora, ahora);
  return n;
}

function actualizar(b: Base, id: string, campos: Record<string, Param>): void {
  const claves = Object.keys(campos);
  b.runSync(`UPDATE ficha SET ${claves.map((c) => `${c}=?`).join(",")}, version=version+1 WHERE id=?`, ...claves.map((c) => campos[c]!), id);
}

interface Renglon {
  ficha?: string | null;
  meta?: string | null;
  antes?: Record<string, unknown> | null;
  despues?: Record<string, unknown> | null;
  motivo?: string | null;
  origen?: string | null;
}

/**
 * Aplica una orden. Reglas:
 * - La misma orden con los mismos datos no hace nada la segunda vez (reintento técnico).
 * - La misma orden con otros datos se rechaza.
 * - Si algo falla, no queda ningún cambio a medias.
 */
export function ejecutar(b: Base, orden: string, o: Orden, ahora: string): Resultado {
  revisarForma(orden, o);
  const datos = JSON.stringify(o);
  let resultado: Resultado = { repetida: false, sinCambios: false, ficha: null, meta: null };
  b.withTransactionSync(() => {
    const previa = b.getAllSync<{ datos: string; ficha: string | null; meta: string | null }>("SELECT datos, ficha, meta FROM historial WHERE orden=?", orden)[0];
    if (previa) {
      if (previa.datos !== datos) falla("repetida", "Orden repetida con cambios");
      resultado = { repetida: true, sinCambios: false, ficha: previa.ficha, meta: previa.meta };
      return;
    }
    const r = aplicar(b, orden, o, ahora);
    if (r === null) {
      resultado = { ...resultado, sinCambios: true, ficha: "id" in o ? o.id : null };
      return;
    }
    b.runSync(
      "INSERT INTO historial(orden,datos,instante,tipo,ficha,meta,antes,despues,motivo,origen) VALUES(?,?,?,?,?,?,?,?,?,?)",
      orden,
      datos,
      ahora,
      o.tipo,
      r.ficha ?? null,
      r.meta ?? null,
      r.antes ? JSON.stringify(r.antes) : null,
      r.despues ? JSON.stringify(r.despues) : null,
      r.motivo ?? null,
      r.origen ?? null,
    );
    resultado = { repetida: false, sinCambios: false, ficha: r.ficha ?? null, meta: r.meta ?? null };
  });
  return resultado;
}

function aplicar(b: Base, orden: string, o: Orden, ahora: string): Renglon | null {
  switch (o.tipo) {
    case "alta": {
      const titulo = tituloValido(o.titulo);
      const dia = diaDe(o.dia);
      if (o.aviso !== null && (!instanteValido(o.aviso) || o.aviso <= ahora)) falla("invalida", "La hora del aviso ya pasó. Elige otra.");
      if (o.meta !== null) metaDe(b, o.meta);
      if (o.zona !== undefined && !zonaValida(o.zona)) falla("invalida", "No reconozco la zona horaria.");
      const paso = corto(o.paso, LIMITES.paso, "El siguiente paso");
      if (b.getAllSync("SELECT 1 FROM ficha WHERE id=?", orden).length) falla("repetida", "Orden repetida con cambios");
      b.runSync(
        "INSERT INTO ficha(id,titulo,dia,aviso,meta,canal,origen,zona,paso,creada) VALUES(?,?,?,?,?,?,?,?,?,?)",
        orden,
        titulo,
        dia,
        o.aviso,
        o.meta,
        o.aviso ? "pendiente" : "sin aviso",
        o.origen ?? "desconocido",
        o.zona ?? null,
        paso,
        ahora,
      );
      if (o.aviso) {
        const n = pedirAviso(b, { id: orden, aviso_n: 0 }, o.aviso, ahora);
        b.runSync("UPDATE ficha SET aviso_n=? WHERE id=?", n, orden);
      }
      return { ficha: orden, meta: o.meta, despues: { titulo, dia, aviso: o.aviso, meta: o.meta }, origen: o.origen ?? null };
    }

    case "deshacer": {
      // Compensa una captura: la tarea no se borra, queda cancelada con su motivo y se puede recuperar.
      const f = fichaDe(b, o.id);
      if (f.cancelada || f.hecha) falla("cambio", "Ya no se puede deshacer", { actual: f });
      retirarAviso(b, f.id, ahora);
      actualizar(b, f.id, { cancelada: 1, cancelada_en: ahora, motivo: "Captura deshecha", canal: "sin aviso" });
      return { ficha: f.id, meta: f.meta, antes: { cancelada: 0 }, despues: { cancelada: 1 }, motivo: "Captura deshecha" };
    }

    case "cerrar": {
      const f = fichaDe(b, o.id);
      if (f.cancelada || f.hecha) falla("cambio", "La ficha cambió", { actual: f });
      retirarAviso(b, f.id, ahora);
      actualizar(b, f.id, { hecha: 1, cerrada: ahora, canal: "sin aviso" });
      return { ficha: f.id, meta: f.meta, antes: { hecha: 0 }, despues: { hecha: 1 } };
    }

    case "abrir": {
      // Deshace un cierre. Si su aviso sigue en el futuro, se vuelve a pedir; si ya pasó, no se inventa otro.
      const f = fichaDe(b, o.id);
      if (f.cancelada || !f.hecha) falla("cambio", "La ficha cambió", { actual: f });
      const sigue = f.aviso !== null && f.aviso > ahora;
      const n = sigue ? pedirAviso(b, f, f.aviso!, ahora) : f.aviso_n;
      actualizar(b, f.id, { hecha: 0, cerrada: null, aviso: sigue ? f.aviso : null, aviso_n: n, canal: sigue ? "pendiente" : "sin aviso" });
      return { ficha: f.id, meta: f.meta, antes: { hecha: 1, aviso: f.aviso }, despues: { hecha: 0, aviso: sigue ? f.aviso : null } };
    }

    case "canal": {
      // Orden heredada del piloto. El estado real del aviso vive en la cola; esto solo conserva el dato visible.
      if (!b.runSync("UPDATE ficha SET canal=? WHERE id=?", o.valor satisfies Canal, o.id).changes) falla("no_existe", "Sin ficha");
      return { ficha: o.id };
    }

    case "meta": {
      const nombre = corto(o.nombre, LIMITES.nombre, "El nombre");
      const unidad = corto(o.unidad, LIMITES.unidad, "La unidad");
      const base = o.base ?? 0;
      if (!nombre || !unidad) return falla("invalida", "Faltan datos o el objetivo no es válido");
      if (!Number.isSafeInteger(o.fin) || o.fin < 1 || o.fin > MAXIMO_DE_MEDICION) falla("invalida", "Faltan datos o el objetivo no es válido");
      if (!Number.isSafeInteger(base) || base < 0 || base >= o.fin) falla("invalida", "El punto de partida debe ser menor que el objetivo.");
      const corte = diaDe(o.corte);
      b.runSync("INSERT INTO meta(id,nombre,unidad,fin,corte,base,creada) VALUES(?,?,?,?,?,?,?)", orden, nombre, unidad, o.fin, corte, base, ahora);
      return { meta: orden, despues: { nombre, unidad, fin: o.fin, corte, base } };
    }

    case "lectura":
      return medir(b, orden, o.id, "total", o.valor, null, ahora);
    case "medir":
      return medir(b, orden, o.meta, o.modo, o.cantidad, o.origen ?? null, ahora);

    case "corregir": {
      const l = b.getAllSync<Lectura>("SELECT * FROM lectura WHERE id=?", o.lectura)[0] ?? falla("no_existe", "Esa lectura ya no existe.");
      const m = metaDe(b, l.meta);
      const todas = lecturasDe(b, m.id);
      if (todas.some((x) => x.corrige === l.id)) falla("cambio", "Esa lectura ya se corrigió. Corrige la más reciente.");
      const cantidad = o.modo === "anulada" ? 0 : o.cantidad;
      if (!Number.isSafeInteger(cantidad) || cantidad < 0 || cantidad > MAXIMO_DE_MEDICION) falla("invalida", "Revisa la cantidad.");
      if (o.modo === "incremento" && cantidad === 0) falla("invalida", TEXTO_DE_FALTA.cero);
      const antes = valorVigente(todas, m.base);
      const nueva: Lectura = { id: Number.MAX_SAFE_INTEGER, meta: m.id, valor: 0, instante: ahora, modo: o.modo, cantidad, orden, corrige: l.id, origen: null };
      const paso = serieDe([...todas, nueva], m.base).find((p) => p.efectiva === nueva);
      if (o.modo === "incremento" && paso?.anterior == null) falla("sin_base", TEXTO_DE_FALTA.sin_base);
      const despues = valorVigente([...todas, nueva], m.base);
      if (despues !== null && despues > MAXIMO_DE_MEDICION) falla("invalida", TEXTO_DE_FALTA.demasiado);
      b.runSync("INSERT INTO lectura(meta,valor,instante,modo,cantidad,orden,corrige) VALUES(?,?,?,?,?,?,?)", m.id, despues ?? 0, ahora, o.modo, cantidad, orden, l.id);
      return { meta: m.id, antes: { total: antes }, despues: { total: despues }, motivo: o.modo === "anulada" ? "Lectura anulada" : "Lectura corregida" };
    }

    case "editar": {
      const f = fichaDe(b, o.id);
      if (f.cancelada) falla("cambio", "Esta tarea está cancelada. Recupérala para editarla.", { actual: f });
      const actual: Required<CamposEditables> = { titulo: f.titulo, nota: f.nota, paso: f.paso, meta: f.meta };
      const nuevos: Record<string, Param> = {};
      const antes: Record<string, unknown> = {};
      const choques: { campo: string; tuyo: unknown; guardado: unknown }[] = [];
      for (const campo of ["titulo", "nota", "paso", "meta"] as const) {
        if (!(campo in o.cambios)) continue;
        const crudo = o.cambios[campo];
        const valor =
          campo === "titulo"
            ? tituloValido(String(crudo ?? ""))
            : campo === "meta"
              ? (crudo ?? null)
              : campo === "nota"
                ? corto(crudo, LIMITES.nota, "La nota")
                : corto(crudo, LIMITES.paso, "El siguiente paso");
        if (valor === actual[campo]) continue;
        // Otra pantalla cambió este mismo campo: no se pisa; se enseña campo por campo.
        if (campo in o.visto && (o.visto[campo] ?? null) !== actual[campo]) {
          choques.push({ campo, tuyo: valor, guardado: actual[campo] });
          continue;
        }
        if (campo === "meta" && valor !== null) metaDe(b, valor);
        nuevos[campo] = valor;
        antes[campo] = actual[campo];
      }
      if (choques.length) falla("conflicto", "Otra pantalla cambió esta tarea. Compara y decide con cuál te quedas.", { campos: choques, actual: f });
      if (!Object.keys(nuevos).length) return null;
      const despues = { ...nuevos };
      // El aviso lleva el título: si cambia, se pide de nuevo con otra clave para que no suene el texto viejo.
      if ("titulo" in nuevos && !f.hecha && f.aviso !== null && f.aviso > ahora) nuevos.aviso_n = pedirAviso(b, f, f.aviso, ahora);
      actualizar(b, f.id, nuevos);
      return { ficha: f.id, meta: "meta" in despues ? (despues.meta as string | null) : f.meta, antes, despues };
    }

    case "mover": {
      const f = fichaDe(b, o.id);
      exigirVersion(f, o.version);
      if (f.cancelada || f.hecha) falla("cambio", "Solo se mueve una tarea que sigue pendiente.", { actual: f });
      const dia = diaDe(o.dia);
      let aviso = f.aviso;
      if (o.aviso === "quitar") aviso = null;
      if (o.aviso === "mover" && f.aviso) {
        const zona = o.zona ?? f.zona;
        if (!zona || !zonaValida(zona)) return falla("invalida", "No reconozco la zona horaria.");
        try {
          aviso = localAUTC(`${dia}T${horaLocal(f.aviso, zona)}`, zona);
        } catch {
          return falla("invalida", "Esa hora no existe ese día. Elige otra hora para el aviso.");
        }
        if (aviso <= ahora) falla("invalida", "A esa hora el aviso ya habría pasado. Elige otra hora o quítalo.");
      }
      if (dia === f.dia && aviso === f.aviso) return null;
      const campos: Record<string, Param> = { dia };
      if (aviso !== f.aviso) {
        campos.aviso = aviso;
        if (aviso) campos.aviso_n = pedirAviso(b, f, aviso, ahora);
        else retirarAviso(b, f.id, ahora);
        campos.canal = aviso ? "pendiente" : "sin aviso";
      }
      actualizar(b, f.id, campos);
      return { ficha: f.id, meta: f.meta, antes: { dia: f.dia, aviso: f.aviso }, despues: { dia, aviso } };
    }

    case "aviso": {
      const f = fichaDe(b, o.id);
      exigirVersion(f, o.version);
      if (f.cancelada || f.hecha) falla("cambio", "Solo se avisa de una tarea que sigue pendiente.", { actual: f });
      if (o.instante !== null && (!instanteValido(o.instante) || o.instante <= ahora)) falla("invalida", "La hora del aviso ya pasó. Elige otra.");
      if (o.instante === f.aviso) return null;
      const campos: Record<string, Param> = { aviso: o.instante, canal: o.instante ? "pendiente" : "sin aviso" };
      if (o.instante) campos.aviso_n = pedirAviso(b, f, o.instante, ahora);
      else retirarAviso(b, f.id, ahora);
      actualizar(b, f.id, campos);
      return { ficha: f.id, meta: f.meta, antes: { aviso: f.aviso }, despues: { aviso: o.instante } };
    }

    case "cancelar": {
      const f = fichaDe(b, o.id);
      exigirVersion(f, o.version);
      if (f.cancelada) falla("cambio", "Esta tarea ya estaba cancelada.", { actual: f });
      const motivo = corto(o.motivo, LIMITES.motivo, "El motivo");
      if (!motivo) return falla("invalida", "Escribe por qué la cancelas. Sirve para acordarte después.");
      retirarAviso(b, f.id, ahora);
      actualizar(b, f.id, { cancelada: 1, hecha: 0, cerrada: null, cancelada_en: ahora, motivo, canal: "sin aviso" });
      return { ficha: f.id, meta: f.meta, antes: { cancelada: 0, hecha: f.hecha }, despues: { cancelada: 1 }, motivo };
    }

    case "recuperar": {
      const f = fichaDe(b, o.id);
      exigirVersion(f, o.version);
      if (!f.cancelada) falla("cambio", "Esta tarea no está cancelada.", { actual: f });
      const sigue = f.aviso !== null && f.aviso > ahora;
      const n = sigue ? pedirAviso(b, f, f.aviso!, ahora) : f.aviso_n;
      actualizar(b, f.id, { cancelada: 0, cancelada_en: null, aviso: sigue ? f.aviso : null, aviso_n: n, canal: sigue ? "pendiente" : "sin aviso" });
      return { ficha: f.id, meta: f.meta, antes: { cancelada: 1, motivo: f.motivo }, despues: { cancelada: 0, aviso: sigue ? f.aviso : null } };
    }

    case "reabrir": {
      // Una tarea hecha vuelve a pendiente con su siguiente paso y un día nuevo. El cierre anterior queda en el historial.
      const f = fichaDe(b, o.id);
      exigirVersion(f, o.version);
      if (f.cancelada || !f.hecha) falla("cambio", "Solo se reabre una tarea que está hecha.", { actual: f });
      const paso = corto(o.paso, LIMITES.paso, "El siguiente paso");
      if (!paso) return falla("invalida", "Escribe cuál es el siguiente paso.");
      const dia = diaDe(o.dia);
      actualizar(b, f.id, { hecha: 0, cerrada: null, paso, dia, aviso: null, canal: "sin aviso" });
      return { ficha: f.id, meta: f.meta, antes: { hecha: 1, cerrada: f.cerrada, dia: f.dia, paso: f.paso, aviso: f.aviso }, despues: { hecha: 0, dia, paso, aviso: null } };
    }
  }
}

function medir(b: Base, orden: string, metaId: string, modo: "total" | "incremento", cantidad: number, origen: Origen | null, ahora: string): Renglon {
  const m = metaDe(b, metaId);
  const anterior = valorVigente(lecturasDe(b, m.id), m.base);
  const cuenta = cuentaDeMedicion(modo, cantidad, anterior);
  if (typeof cuenta === "string") return falla(cuenta === "sin_base" ? "sin_base" : "invalida", cuenta === "no_entera" || cuenta === "negativa" ? "Revisa la lectura" : TEXTO_DE_FALTA[cuenta]);
  b.runSync("INSERT INTO lectura(meta,valor,instante,modo,cantidad,orden,origen) VALUES(?,?,?,?,?,?,?)", m.id, cuenta.nuevo, ahora, modo, cantidad, orden, origen);
  return { meta: m.id, antes: { total: anterior }, despues: { total: cuenta.nuevo }, origen };
}
