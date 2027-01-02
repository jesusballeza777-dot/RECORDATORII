// La única puerta de escritura de negocio. Cada orden lleva un identificador: repetirla no repite su efecto.
// Todo ocurre en una transacción: el cambio, la intención de aviso y el renglón de historial se guardan juntos o no se guarda nada.
import { aMilisegundos, diaValido, horaLocal, instanteDe, localAUTC, lunesDe, sumarDias, zonaValida } from "../dominio/fechas.ts";
import { LIMITES, revisarForma } from "./forma.ts";
import { cuentaDeMedicion, serieDe, TEXTO_DE_FALTA, valorVigente, MAXIMO_DE_MEDICION } from "../nucleo/medicion.ts";
import { TITULO_MAXIMO } from "../nucleo/entender.ts";
import { escribirDias } from "../nucleo/habitos.ts";
import { esClase } from "../nucleo/clases.ts";
import { CUALIDAD_DE_PREMIO } from "../nucleo/catalogo.ts";
import { estadoDelCompanero } from "../nucleo/companero.ts";
import { entradaDelCompanero } from "./companero.ts";
import { leer, planesDeHabitos, premiosDe, retosElegidos } from "./consultas.ts";
import { faltaEnPlan, limpiarPlan } from "../nucleo/plan.ts";
import { CLAVES_DE_RETO, type ClaveDeReto } from "../nucleo/retos.ts";
import { TOPE_DE_PUNTOS, esJuego, leerPartida, partidaCreible, type ClaveDeJuego } from "../nucleo/juegos.ts";
import { huellaDe } from "../nucleo/huella.ts";
import { letrasDe, limpiarPagina, MAXIMO_DE_LETRAS, MAXIMO_DE_PAGINAS, trocear } from "../nucleo/trozos.ts";
import { CERTEZA_MINIMA, secretoEn, NOMBRE_DE_SECRETO } from "../nucleo/memoria.ts";
import { ErrorDeAxiom, type Apunte, type Base, type CuidadoGuardado, type Ficha, type Habito, type Lectura, type Meta, type Olvido, type Papel, type Param, type Recuerdo, type Ritmo } from "./base.ts";

export type Origen = "voz" | "teclado" | "aviso" | "sistema" | "asistente";
type Canal = "sin aviso" | "pendiente" | "programado" | "falló";

export interface CamposEditables {
  titulo?: string;
  nota?: string | null;
  paso?: string | null;
  meta?: string | null;
  /** El tipo del pendiente. null = que se deduzca del título. */
  clase?: string | null;
}

export type Orden =
  | { tipo: "alta"; titulo: string; dia: string; aviso: string | null; meta: string | null; origen?: Origen; zona?: string; paso?: string | null; clase?: string | null }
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
  | { tipo: "corregir"; lectura: number; modo: "total" | "incremento" | "anulada"; cantidad: number }
  /** Un hábito nuevo. Su clave es la de la orden. `veces` solo cuenta con ritmo semanal. */
  | { tipo: "habito"; nombre: string; ritmo: Ritmo; veces: number; detalle?: string | null; hora?: string | null; dias?: string | null; clase?: string | null; origen?: Origen }
  | { tipo: "habito_editar"; id: string; version?: number; cambios: CamposDeHabito }
  | { tipo: "habito_archivar"; id: string; archivado: boolean }
  /** El plan «si-entonces» de un hábito (0.14.0). Con null se quita. No tiene tabla: queda en el historial, como el reto. */
  | { tipo: "habito_plan"; id: string; plan: { cuando: string; donde?: string | null; obstaculo?: string | null; salida?: string | null } | null }
  /** «Hoy sí lo hice». Una sola marca vigente por hábito y día: repetirla no suma. */
  | { tipo: "marcar"; habito: string; dia: string; nota?: string | null; origen?: Origen }
  /** Quita la marca de ese día. La marca no se borra: queda anulada y en el historial. */
  | { tipo: "desmarcar"; habito: string; dia: string }
  /** Una nota suelta. Su clave es la de la orden. */
  | { tipo: "apunte"; texto: string; dia: string; origen?: Origen }
  | { tipo: "apunte_editar"; id: string; version?: number; texto: string }
  | { tipo: "apunte_archivar"; id: string; archivado: boolean }
  /** Darle al compañero premios ya ganados. Su clave es la de la orden. Solo se puede dar lo que hay guardado. */
  | { tipo: "cuidar"; premios: Record<string, number>; dia: string; zona: string; origen?: Origen }
  /** Deshace un cuidado: los premios vuelven a estar guardados. El renglón no se borra: queda anulado. */
  | { tipo: "descuidar"; id: string }
  /**
   * Una partida terminada de un juego del compañero (0.17.0). No tiene tabla: queda en el historial, como el reto, y de
   * ahí salen las marcas y las medallas. No cambia al compañero ni marca nada. Su clave es la de la orden.
   */
  | { tipo: "partida"; juego: ClaveDeJuego; puntos: number; dia: string; metros?: number; estrellas?: number; cerquitas?: number; racha?: number; doradas?: number; intentos?: number }
  /** Elige el reto de una semana (por su lunes) entre los dos que hay. Con null vuelve al de siempre. Queda en el historial. */
  | { tipo: "reto"; semana: string; clave: ClaveDeReto | null }
  /** Un papel nuevo en la biblioteca. Su clave es la de la orden. Cada página es un texto; aquí se parte en trozos. */
  | { tipo: "papel"; titulo: string; clase: Papel["clase"]; lector: Papel["lector"]; paginas: string[]; certeza: number; dia: string; origen?: Origen }
  | { tipo: "papel_titulo"; id: string; version?: number; titulo: string }
  | { tipo: "papel_archivar"; id: string; archivado: boolean }
  /** Borra de verdad el texto de un papel y lo que se aprendió de él. No tiene Deshacer: la pantalla lo confirma antes. */
  | { tipo: "papel_borrar"; id: string }
  /** Algo para recordar. Su clave es la de la orden. Nunca una contraseña, un NIP ni una tarjeta. */
  | { tipo: "recuerdo"; texto: string; fuente: Recuerdo["fuente"]; fuenteId?: string | null; pagina?: number | null; certeza: number; sensible?: boolean; dia: string; origen?: Origen }
  | { tipo: "recuerdo_editar"; id: string; version?: number; texto: string }
  /** Olvidar (o volver a recordar). El recuerdo no se borra: deja de usarse y se puede recuperar. */
  | { tipo: "recuerdo_archivar"; id: string; archivado: boolean }
  /** Borra para siempre el texto de un recuerdo. No tiene Deshacer. */
  | { tipo: "recuerdo_borrar"; id: string }
  /** Una regla de «no recordar nada de esto». Su clave es la de la orden. */
  | { tipo: "olvido"; texto: string }
  | { tipo: "olvido_quitar"; id: string };

export interface CamposDeHabito {
  nombre?: string;
  ritmo?: Ritmo;
  veces?: number;
  detalle?: string | null;
  hora?: string | null;
  /** Días elegidos de la semana, «1,3,5». Solo con ritmo «semanal»; con otro ritmo se guarda vacío. */
  dias?: string | null;
  clase?: string | null;
}

export interface Resultado {
  /** true = esta orden ya se había aplicado; no se hizo nada otra vez. */
  repetida: boolean;
  /** true = la orden era válida pero no había nada que cambiar. No deja renglón en el historial. */
  sinCambios: boolean;
  ficha: string | null;
  meta: string | null;
  habito?: string | null;
  apunte?: string | null;
  papel?: string | null;
  recuerdo?: string | null;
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

/** El tipo elegido a mano. Vacío o nulo = que se deduzca del título. */
function claseValida(c: unknown): string | null {
  if (c === null || c === undefined || c === "") return null;
  if (!esClase(c)) falla("invalida", "No reconozco ese tipo de pendiente.");
  return c as string;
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
  habito?: string | null;
  apunte?: string | null;
  papel?: string | null;
  recuerdo?: string | null;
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
  const datos = JSON.stringify(paraElHistorial(o));
  let resultado: Resultado = { repetida: false, sinCambios: false, ficha: null, meta: null };
  b.withTransactionSync(() => {
    const previa = b.getAllSync<{ datos: string; ficha: string | null; meta: string | null; habito: string | null; apunte: string | null; papel: string | null; recuerdo: string | null }>(
      "SELECT datos, ficha, meta, habito, apunte, papel, recuerdo FROM historial WHERE orden=?",
      orden,
    )[0];
    if (previa) {
      if (previa.datos !== datos) falla("repetida", "Orden repetida con cambios");
      resultado = { repetida: true, sinCambios: false, ficha: previa.ficha, meta: previa.meta, habito: previa.habito, apunte: previa.apunte, papel: previa.papel, recuerdo: previa.recuerdo };
      return;
    }
    const r = aplicar(b, orden, o, ahora);
    if (r === null) {
      resultado = { ...resultado, sinCambios: true, ficha: "id" in o ? o.id : null };
      return;
    }
    b.runSync(
      "INSERT INTO historial(orden,datos,instante,tipo,ficha,meta,habito,apunte,papel,recuerdo,antes,despues,motivo,origen) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      orden,
      datos,
      ahora,
      o.tipo,
      r.ficha ?? null,
      r.meta ?? null,
      r.habito ?? null,
      r.apunte ?? null,
      r.papel ?? null,
      r.recuerdo ?? null,
      r.antes ? JSON.stringify(r.antes) : null,
      r.despues ? JSON.stringify(r.despues) : null,
      r.motivo ?? null,
      r.origen ?? null,
    );
    resultado = { repetida: false, sinCambios: false, ficha: r.ficha ?? null, meta: r.meta ?? null, habito: r.habito ?? null, apunte: r.apunte ?? null, papel: r.papel ?? null, recuerdo: r.recuerdo ?? null };
  });
  return resultado;
}

/**
 * Lo que queda escrito en el historial de una orden. Casi siempre, la orden tal cual. La excepción son los textos del
 * asistente: de un papel o de un recuerdo solo queda su huella, no sus letras. Así el historial no duplica un papel
 * entero y, si la persona borra un papel o un recuerdo, su texto no sigue viviendo en otro lado. La huella basta para
 * reconocer un reintento de la misma orden.
 */
function paraElHistorial(o: Orden): unknown {
  if (o.tipo === "papel") return { ...o, paginas: o.paginas.length, huella: huellaDe(o.paginas.join("\f")) };
  if (o.tipo === "recuerdo" || o.tipo === "recuerdo_editar") return { ...o, texto: undefined, huella: huellaDe(o.texto) };
  return o;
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
      const clase = claseValida(o.clase);
      if (b.getAllSync("SELECT 1 FROM ficha WHERE id=?", orden).length) falla("repetida", "Orden repetida con cambios");
      b.runSync(
        "INSERT INTO ficha(id,titulo,dia,aviso,meta,canal,origen,zona,paso,creada,clase) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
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
        clase,
      );
      if (o.aviso) {
        const n = pedirAviso(b, { id: orden, aviso_n: 0 }, o.aviso, ahora);
        b.runSync("UPDATE ficha SET aviso_n=? WHERE id=?", n, orden);
      }
      return { ficha: orden, meta: o.meta, despues: { titulo, dia, aviso: o.aviso, meta: o.meta, ...(clase ? { clase } : {}) }, origen: o.origen ?? null };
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
      const actual: Required<CamposEditables> = { titulo: f.titulo, nota: f.nota, paso: f.paso, meta: f.meta, clase: f.clase ?? null };
      const nuevos: Record<string, Param> = {};
      const antes: Record<string, unknown> = {};
      const choques: { campo: string; tuyo: unknown; guardado: unknown }[] = [];
      for (const campo of ["titulo", "nota", "paso", "meta", "clase"] as const) {
        if (!(campo in o.cambios)) continue;
        const crudo = o.cambios[campo];
        const valor =
          campo === "titulo"
            ? tituloValido(String(crudo ?? ""))
            : campo === "meta"
              ? (crudo ?? null)
              : campo === "clase"
                ? claseValida(crudo)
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

    case "habito": {
      const h = camposDeHabito(o, { ritmo: o.ritmo, veces: o.veces });
      if (b.getAllSync("SELECT 1 FROM habito WHERE id=?", orden).length) falla("repetida", "Orden repetida con cambios");
      b.runSync("INSERT INTO habito(id,nombre,ritmo,veces,detalle,hora,creado,dias,clase) VALUES(?,?,?,?,?,?,?,?,?)", orden, h.nombre!, h.ritmo, h.veces, h.detalle ?? null, h.hora ?? null, ahora, h.dias ?? null, h.clase ?? null);
      // Los días y la clase solo se anotan en el historial cuando existen: así un hábito de antes se lee igual que siempre.
      const extras: Record<string, Param> = {};
      if (h.dias) extras.dias = h.dias;
      if (h.clase) extras.clase = h.clase;
      return { habito: orden, despues: { nombre: h.nombre, ritmo: h.ritmo, veces: h.veces, detalle: h.detalle ?? null, hora: h.hora ?? null, ...extras }, origen: o.origen ?? null };
    }

    case "habito_editar": {
      const h = habitoDe(b, o.id);
      if (o.version !== undefined && o.version !== h.version) falla("cambio", "Este hábito cambió mientras lo veías. Revisa cómo quedó y vuelve a intentarlo.", { actual: h });
      // Los días dependen del ritmo: si cambia el ritmo y no se dicen días, los de antes solo valen si sigue «semanal».
      const nuevo = camposDeHabito({ ...o.cambios, dias: "dias" in o.cambios ? o.cambios.dias : h.dias }, { ritmo: o.cambios.ritmo ?? h.ritmo, veces: o.cambios.veces ?? h.veces });
      const antes: Record<string, unknown> = {};
      const despues: Record<string, Param> = {};
      const actual: Record<string, Param> = { nombre: h.nombre, ritmo: h.ritmo, veces: h.veces, detalle: h.detalle, hora: h.hora, dias: h.dias, clase: h.clase };
      const tocaRitmo = o.cambios.ritmo !== undefined || o.cambios.veces !== undefined || "dias" in o.cambios;
      for (const campo of ["nombre", "ritmo", "veces", "detalle", "hora", "dias", "clase"] as const) {
        const pedido = campo === "ritmo" || campo === "veces" || campo === "dias" ? (tocaRitmo ? (nuevo[campo] ?? null) : undefined) : campo in o.cambios ? nuevo[campo] : undefined;
        if (pedido === undefined || pedido === actual[campo]) continue;
        antes[campo] = actual[campo];
        despues[campo] = pedido;
      }
      const claves = Object.keys(despues);
      if (!claves.length) return null;
      b.runSync(`UPDATE habito SET ${claves.map((c) => `${c}=?`).join(",")}, version=version+1 WHERE id=?`, ...claves.map((c) => despues[c]!), h.id);
      return { habito: h.id, antes, despues };
    }

    case "habito_archivar": {
      const h = habitoDe(b, o.id);
      if (!!h.archivado === o.archivado) return null;
      b.runSync("UPDATE habito SET archivado=?, version=version+1 WHERE id=?", o.archivado ? 1 : 0, h.id);
      return { habito: h.id, antes: { archivado: h.archivado }, despues: { archivado: o.archivado ? 1 : 0 } };
    }

    case "habito_plan": {
      const h = habitoDe(b, o.id);
      if (h.archivado) falla("cambio", "Ese hábito está archivado. Recupéralo para ponerle un plan.", { actual: h });
      const plan = limpiarPlan(o.plan);
      // Un plan que llega vacío no es «quitar el plan»: para quitarlo se manda null, a propósito.
      const falta = plan ? faltaEnPlan(plan) : o.plan ? "Dime después de qué lo vas a hacer. Por ejemplo: «Después de desayunar»." : null;
      if (falta) falla("invalida", falta);
      const antes = planesDeHabitos(b)[h.id] ?? null;
      if (JSON.stringify(antes) === JSON.stringify(plan)) return null;
      // Sube la versión del hábito para que sus avisos ya encargados se renueven con el plan nuevo (llevan la versión en su clave).
      b.runSync("UPDATE habito SET version=version+1 WHERE id=?", h.id);
      return { habito: h.id, antes: { plan: antes }, despues: { plan } };
    }

    case "marcar": {
      const h = habitoDe(b, o.habito);
      if (h.archivado) falla("cambio", "Ese hábito está archivado. Recupéralo para seguir marcándolo.", { actual: h });
      const dia = diaDe(o.dia);
      // Se puede marcar hoy o un día pasado que se olvidó; nunca un día que todavía no llega (con un día de margen por las zonas horarias).
      if (dia > sumarDias(ahora.slice(0, 10), 1)) falla("invalida", "Ese día todavía no llega.");
      const nota = corto(o.nota, LIMITES.detalle, "La nota");
      if (b.getAllSync("SELECT 1 FROM marca WHERE habito=? AND dia=? AND anulada=0", h.id, dia).length) return null;
      if (b.getAllSync("SELECT 1 FROM marca WHERE id=?", orden).length) falla("repetida", "Orden repetida con cambios");
      b.runSync("INSERT INTO marca(id,habito,dia,detalle,nota,instante,origen) VALUES(?,?,?,?,?,?,?)", orden, h.id, dia, h.detalle, nota, ahora, o.origen ?? null);
      return { habito: h.id, despues: { dia, hecho: 1, nota, detalle: h.detalle }, origen: o.origen ?? null };
    }

    case "desmarcar": {
      const h = habitoDe(b, o.habito);
      const dia = diaDe(o.dia);
      if (!b.runSync("UPDATE marca SET anulada=1 WHERE habito=? AND dia=? AND anulada=0", h.id, dia).changes) return null;
      return { habito: h.id, antes: { dia, hecho: 1 }, despues: { dia, hecho: 0 } };
    }

    case "apunte": {
      const texto = textoDeApunte(o.texto);
      const dia = diaDe(o.dia);
      if (b.getAllSync("SELECT 1 FROM apunte WHERE id=?", orden).length) falla("repetida", "Orden repetida con cambios");
      b.runSync("INSERT INTO apunte(id,texto,dia,creado,origen) VALUES(?,?,?,?,?)", orden, texto, dia, ahora, o.origen ?? null);
      return { apunte: orden, despues: { texto, dia }, origen: o.origen ?? null };
    }

    case "apunte_editar": {
      const p = apunteDe(b, o.id);
      if (o.version !== undefined && o.version !== p.version) falla("cambio", "Esta nota cambió mientras la veías. Revisa cómo quedó y vuelve a intentarlo.", { actual: p });
      const texto = textoDeApunte(o.texto);
      if (texto === p.texto) return null;
      b.runSync("UPDATE apunte SET texto=?, version=version+1 WHERE id=?", texto, p.id);
      return { apunte: p.id, antes: { texto: p.texto }, despues: { texto } };
    }

    case "apunte_archivar": {
      const p = apunteDe(b, o.id);
      if (!!p.archivado === o.archivado) return null;
      b.runSync("UPDATE apunte SET archivado=?, version=version+1 WHERE id=?", o.archivado ? 1 : 0, p.id);
      return { apunte: p.id, antes: { archivado: p.archivado }, despues: { archivado: o.archivado ? 1 : 0 } };
    }

    case "cuidar": {
      const dia = diaDe(o.dia);
      if (!zonaValida(o.zona)) falla("invalida", "No reconozco la zona horaria del teléfono.");
      if (dia > sumarDias(ahora.slice(0, 10), 1)) falla("invalida", "Ese día todavía no llega.");
      const pedidos = Object.entries(o.premios).sort(([x], [y]) => (x < y ? -1 : 1));
      if (!pedidos.length || pedidos.length > 24) falla("invalida", "Elige qué premio darle.");
      for (const [premio, cuantos] of pedidos) if (!(premio in CUALIDAD_DE_PREMIO) || !(cuantos >= 1 && cuantos <= 9999)) falla("invalida", "No reconozco ese premio.");
      if (b.getAllSync("SELECT 1 FROM cuidado WHERE id=?", orden).length) falla("repetida", "Orden repetida con cambios");
      // Solo se da lo que hay: lo ganado (que sale de las marcas y los pendientes hechos) menos lo que ya se dio.
      const todo = leer(b);
      const ganados = new Map(estadoDelCompanero(entradaDelCompanero(todo, o.zona, dia)).premios.map((p) => [p.premio, p.cuantos]));
      const dados = new Map<string, number>();
      for (const c of todo.cuidados) for (const [premio, n] of Object.entries(c.premios)) dados.set(premio, (dados.get(premio) ?? 0) + n);
      for (const [premio, cuantos] of pedidos)
        if (cuantos > (ganados.get(premio) ?? 0) - (dados.get(premio) ?? 0)) falla("invalida", "Ya no tienes tantos premios guardados. Revisa cuántos quedan.");
      const premios = Object.fromEntries(pedidos);
      b.runSync("INSERT INTO cuidado(id,dia,premios,instante,origen) VALUES(?,?,?,?,?)", orden, dia, JSON.stringify(premios), ahora, o.origen ?? null);
      return { despues: { dia, premios }, origen: o.origen ?? null };
    }

    case "descuidar": {
      const c = b.getAllSync<CuidadoGuardado>("SELECT * FROM cuidado WHERE id=?", o.id)[0] ?? falla("no_existe", "Ese cuidado ya no existe.");
      if (c.anulado) return null;
      b.runSync("UPDATE cuidado SET anulado=1 WHERE id=?", c.id);
      return { antes: { dia: c.dia, premios: premiosDe(c.premios) }, despues: { anulado: 1 } };
    }

    case "reto": {
      const semana = diaDe(o.semana);
      if (lunesDe(semana) !== semana) falla("invalida", "El reto se elige por semana, empezando en lunes.");
      // Solo la semana que corre (con un día de holgura por la zona horaria): lo ya pasado no se reescribe.
      const hoy = ahora.slice(0, 10);
      if (semana > sumarDias(hoy, 1) || semana < sumarDias(hoy, -8)) falla("invalida", "Solo se puede elegir el reto de esta semana.");
      if (o.clave !== null && !CLAVES_DE_RETO.includes(o.clave)) falla("invalida", "No reconozco ese reto.");
      const antes = retosElegidos(b)[semana] ?? null;
      if (antes === o.clave) return null;
      return { antes: { semana, clave: antes }, despues: { semana, clave: o.clave } };
    }

    case "partida": {
      const dia = diaDe(o.dia);
      // Solo se apunta lo que se acaba de jugar (con un día de holgura por la zona horaria).
      const hoy = ahora.slice(0, 10);
      if (dia > sumarDias(hoy, 1) || dia < sumarDias(hoy, -1)) falla("invalida", "Una partida se guarda el día que se juega.");
      if (!esJuego(o.juego) || !Number.isInteger(o.puntos) || o.puntos < 0 || o.puntos > TOPE_DE_PUNTOS) falla("invalida", "No reconozco esa partida.");
      // Los datos del juego, si vienen, son enteros que no bajan de cero; y los números tienen que cuadrar con el juego.
      for (const campo of ["metros", "estrellas", "cerquitas", "racha", "doradas", "intentos"] as const) {
        const v = o[campo];
        if (v !== undefined && (!Number.isInteger(v) || v < 0 || v > TOPE_DE_PUNTOS)) falla("invalida", "No reconozco esa partida.");
      }
      const partida = leerPartida({ ...o, dia });
      if (!partida || !partidaCreible(partida)) falla("invalida", "No reconozco esa partida.");
      return { despues: { ...partida } };
    }

    case "papel": {
      const titulo = corto(o.titulo, LIMITES.papel, "El nombre del papel");
      if (!titulo) return falla("invalida", "Ponle un nombre al papel.");
      const dia = diaDe(o.dia);
      if (!(o.certeza >= 0 && o.certeza <= 10_000)) falla("invalida", "No pude guardar ese papel: su lectura no tiene una certeza válida.");
      if (o.paginas.length > MAXIMO_DE_PAGINAS) falla("invalida", `Ese papel tiene demasiadas páginas (máximo ${MAXIMO_DE_PAGINAS}).`);
      const paginas = o.paginas.map(limpiarPagina);
      const letras = letrasDe(paginas);
      if (!letras) return falla("invalida", "Ese papel no tiene texto que se pueda leer.");
      if (letras > MAXIMO_DE_LETRAS) falla("invalida", "Ese papel es demasiado largo para guardarlo completo. Guarda solo la parte que te importa.");
      if (b.getAllSync("SELECT 1 FROM papel WHERE id=?", orden).length) falla("repetida", "Orden repetida con cambios");
      const huella = huellaDe(paginas.join("\f"));
      const igual = b.getAllSync<Papel>("SELECT * FROM papel WHERE huella=? AND borrado=0", huella)[0];
      if (igual) falla("invalida", `Ese papel ya está guardado: «${igual.titulo}».`, { actual: igual });
      b.runSync("INSERT INTO papel(id,titulo,clase,lector,paginas,letras,certeza,huella,dia,creado,origen) VALUES(?,?,?,?,?,?,?,?,?,?,?)", orden, titulo, o.clase, o.lector, paginas.length, letras, o.certeza, huella, dia, ahora, o.origen ?? null);
      for (const t of trocear(paginas)) b.runSync("INSERT INTO trozo(papel,n,pagina,texto) VALUES(?,?,?,?)", orden, t.n, t.pagina, t.texto);
      return { papel: orden, despues: { titulo, clase: o.clase, lector: o.lector, paginas: paginas.length, letras }, origen: o.origen ?? null };
    }

    case "papel_titulo": {
      const p = papelDe(b, o.id);
      if (o.version !== undefined && o.version !== p.version) falla("cambio", "Este papel cambió mientras lo veías. Revisa cómo quedó y vuelve a intentarlo.", { actual: p });
      const titulo = corto(o.titulo, LIMITES.papel, "El nombre del papel");
      if (!titulo) return falla("invalida", "Ponle un nombre al papel.");
      if (titulo === p.titulo) return null;
      b.runSync("UPDATE papel SET titulo=?, version=version+1 WHERE id=?", titulo, p.id);
      return { papel: p.id, antes: { titulo: p.titulo }, despues: { titulo } };
    }

    case "papel_archivar": {
      const p = papelDe(b, o.id);
      if (!!p.archivado === o.archivado) return null;
      b.runSync("UPDATE papel SET archivado=?, version=version+1 WHERE id=?", o.archivado ? 1 : 0, p.id);
      return { papel: p.id, antes: { archivado: p.archivado }, despues: { archivado: o.archivado ? 1 : 0 } };
    }

    case "papel_borrar": {
      // Lo único de Nemi que se borra de verdad, porque es un papel de la persona y ella decide. El renglón queda (sin
      // texto) para que el historial siga contando lo que pasó; lo que se aprendió de ese papel se borra con él.
      const p = papelDe(b, o.id);
      const trozos = b.runSync("DELETE FROM trozo WHERE papel=?", p.id).changes;
      const aprendidos = b.getAllSync<{ id: string }>("SELECT id FROM recuerdo WHERE fuente='papel' AND fuente_id=? AND borrado=0", p.id).map((r) => r.id);
      // Con todos los nombres que tuvo: una propuesta hecha antes de cambiarle el nombre lo cita con el de entonces.
      const nombres = new Set([p.titulo]);
      for (const h of b.getAllSync<{ antes: string | null; despues: string | null }>("SELECT antes, despues FROM historial WHERE papel=?", p.id))
        for (const lado of [h.antes, h.despues]) {
          try {
            const t = (JSON.parse(lado ?? "{}") as { titulo?: unknown }).titulo;
            if (typeof t === "string" && t) nombres.add(t);
          } catch {
            /* un renglón ilegible no detiene el borrado */
          }
        }
      quitarDeLaPlatica(b, [p.id, ...aprendidos], [...nombres]);
      const recuerdos = b.runSync("UPDATE recuerdo SET texto='', borrado=1, archivado=1, version=version+1 WHERE fuente='papel' AND fuente_id=? AND borrado=0", p.id).changes;
      b.runSync("UPDATE papel SET borrado=1, archivado=1, letras=0, version=version+1 WHERE id=?", p.id);
      return { papel: p.id, antes: { titulo: p.titulo, paginas: p.paginas }, despues: { borrado: 1, trozos, recuerdos }, motivo: "Papel borrado" };
    }

    case "recuerdo": {
      const texto = textoDeRecuerdo(o.texto);
      const dia = diaDe(o.dia);
      if (!(o.certeza >= CERTEZA_MINIMA && o.certeza <= 10_000)) falla("invalida", "De eso no hay suficiente certeza para guardarlo como recuerdo.");
      const pagina = o.pagina ?? null;
      if (pagina !== null && pagina < 1) falla("invalida", "Revisa la página de donde salió.");
      const fuenteId = o.fuenteId ?? null;
      if (o.fuente === "papel") papelDe(b, fuenteId ?? "");
      if (o.fuente === "apunte") apunteDe(b, fuenteId ?? "");
      if (b.getAllSync("SELECT 1 FROM recuerdo WHERE id=?", orden).length) falla("repetida", "Orden repetida con cambios");
      b.runSync(
        "INSERT INTO recuerdo(id,texto,fuente,fuente_id,fuente_pagina,certeza,sensible,dia,creado,origen) VALUES(?,?,?,?,?,?,?,?,?,?)",
        orden,
        texto,
        o.fuente,
        o.fuente === "dicho" || o.fuente === "deducido" ? null : fuenteId,
        o.fuente === "papel" ? pagina : null,
        o.certeza,
        o.sensible ? 1 : 0,
        dia,
        ahora,
        o.origen ?? null,
      );
      return { recuerdo: orden, papel: o.fuente === "papel" ? fuenteId : null, despues: { fuente: o.fuente, certeza: o.certeza, sensible: o.sensible ? 1 : 0, letras: texto.length }, origen: o.origen ?? null };
    }

    case "recuerdo_editar": {
      const r = recuerdoDe(b, o.id);
      if (o.version !== undefined && o.version !== r.version) falla("cambio", "Este recuerdo cambió mientras lo veías. Revisa cómo quedó y vuelve a intentarlo.", { actual: r });
      const texto = textoDeRecuerdo(o.texto);
      if (texto === r.texto) return null;
      // Lo que la persona corrige a mano queda como dicho por ella, con toda la certeza.
      b.runSync("UPDATE recuerdo SET texto=?, certeza=10000, version=version+1 WHERE id=?", texto, r.id);
      return { recuerdo: r.id, antes: { letras: r.texto.length, certeza: r.certeza }, despues: { letras: texto.length, certeza: 10_000 }, motivo: "Recuerdo corregido" };
    }

    case "recuerdo_archivar": {
      const r = recuerdoDe(b, o.id);
      if (!!r.archivado === o.archivado) return null;
      b.runSync("UPDATE recuerdo SET archivado=?, version=version+1 WHERE id=?", o.archivado ? 1 : 0, r.id);
      return { recuerdo: r.id, antes: { archivado: r.archivado }, despues: { archivado: o.archivado ? 1 : 0 } };
    }

    case "recuerdo_borrar": {
      const r = recuerdoDe(b, o.id);
      quitarDeLaPlatica(b, [r.id]);
      b.runSync("UPDATE recuerdo SET texto='', borrado=1, archivado=1, version=version+1 WHERE id=?", r.id);
      return { recuerdo: r.id, antes: { letras: r.texto.length }, despues: { borrado: 1 }, motivo: "Recuerdo borrado" };
    }

    case "olvido": {
      const texto = corto(o.texto, LIMITES.olvido, "La regla");
      if (!texto || texto.length < 2) return falla("invalida", "Escribe de qué no quieres que guarde nada.");
      if (b.getAllSync("SELECT 1 FROM olvido WHERE id=?", orden).length) falla("repetida", "Orden repetida con cambios");
      b.runSync("INSERT INTO olvido(id,texto,creado) VALUES(?,?,?)", orden, texto, ahora);
      return { despues: { regla: texto } };
    }

    case "olvido_quitar": {
      const regla = b.getAllSync<Olvido>("SELECT * FROM olvido WHERE id=?", o.id)[0] ?? falla("no_existe", "Esa regla ya no existe.");
      if (regla.quitado) return null;
      b.runSync("UPDATE olvido SET quitado=1 WHERE id=?", regla.id);
      return { antes: { regla: regla.texto }, despues: { quitado: 1 } };
    }
  }
}

/**
 * Lo que se borra para siempre también se quita de la plática: los renglones que lo citaban y, si fue un recuerdo que
 * salió de la plática, el renglón donde se dijo. La plática es un registro técnico (datos/charla.ts), no historial de negocio.
 */
function quitarDeLaPlatica(b: Base, ids: readonly string[], titulos: readonly string[] = []): number {
  let n = 0;
  const tachar = (donde: string, ...valores: string[]): void => {
    for (const f of b.getAllSync<{ id: number; detalle: string | null }>(`SELECT id, detalle FROM actividad WHERE ${donde}`, ...valores)) {
      let d: Record<string, unknown> = {};
      try {
        d = JSON.parse(f.detalle ?? "{}") as Record<string, unknown>;
      } catch {
        d = {};
      }
      // El registro de actividad conserva que algo pasó (y cómo deshacerlo), pero ya no dice qué decía.
      if ("resumen" in d) d.resumen = "(borrado)";
      delete d.procedencia;
      b.runSync("UPDATE actividad SET detalle=? WHERE id=?", JSON.stringify(d), f.id);
    }
  };
  for (const id of ids) {
    const raiz = id.replace(/\.[pc]\d+$/, "");
    // De un papel, además, lo que lo nombra por su título: ahí van las propuestas que citaban sus renglones.
    const donde = `instr(COALESCE(extra,''), ?) > 0 OR clave IN (?, ?)${titulos.map(() => " OR instr(COALESCE(extra,''), ?) > 0").join("")}`;
    const valores = [`"${id}"`, raiz, `${raiz}.r`, ...titulos];
    // Las propuestas que venían en esos renglones (por ejemplo, la de «olvida eso») también nombraban lo borrado.
    const hallados = b.getAllSync<{ clave: string; extra: string | null }>(`SELECT clave, extra FROM charla WHERE ${donde}`, ...valores);
    for (const f of hallados) {
      try {
        for (const p of (JSON.parse(f.extra ?? "{}") as { propuestas?: { id?: unknown }[] }).propuestas ?? []) if (typeof p.id === "string" && p.id !== id) tachar("clave IN (?, ?, ?, ?, ?)", `prop:${p.id}`, `si:${p.id}`, `no:${p.id}`, `deshecha:${p.id}`, `freno:${p.id}`);
      } catch {
        /* un renglón ilegible no detiene el borrado */
      }
    }
    // Se va el turno entero: la respuesta que lo citaba y la pregunta que la pidió (que suele nombrar lo borrado).
    for (const clave of new Set(hallados.map((f) => f.clave.replace(/\.r$/, "")))) n += b.runSync("DELETE FROM charla WHERE clave IN (?, ?)", clave, `${clave}.r`).changes;
    tachar("clave IN (?, ?, ?, ?, ?)", `prop:${id}`, `si:${id}`, `no:${id}`, `deshecha:${id}`, `freno:${id}`);
  }
  for (const titulo of titulos) tachar("instr(COALESCE(detalle,''), ?) > 0", titulo);
  return n;
}

const papelDe = (b: Base, id: string): Papel => b.getAllSync<Papel>("SELECT * FROM papel WHERE id=? AND borrado=0", id)[0] ?? falla("no_existe", "Ese papel ya no existe.");
const recuerdoDe = (b: Base, id: string): Recuerdo => b.getAllSync<Recuerdo>("SELECT * FROM recuerdo WHERE id=? AND borrado=0", id)[0] ?? falla("no_existe", "Ese recuerdo ya no existe.");

/** Un recuerdo es una frase: sin saltos, con tope de largo y nunca un secreto. Es el último candado: la pantalla ya lo revisó antes. */
function textoDeRecuerdo(t: string): string {
  const v = limpio(t);
  if (!v) return falla("invalida", "Escribe qué quieres que recuerde.");
  if (v.length > LIMITES.recuerdo) return falla("invalida", `El recuerdo es demasiado largo (máximo ${LIMITES.recuerdo} letras).`);
  const secreto = secretoEn(v);
  if (secreto) return falla("invalida", `Eso parece ${NOMBRE_DE_SECRETO[secreto]} y aquí no se guarda. Es por tu seguridad.`);
  return v;
}

const habitoDe = (b: Base, id: string): Habito => b.getAllSync<Habito>("SELECT * FROM habito WHERE id=?", id)[0] ?? falla("no_existe", "Ese hábito ya no existe.");
const apunteDe = (b: Base, id: string): Apunte => b.getAllSync<Apunte>("SELECT * FROM apunte WHERE id=?", id)[0] ?? falla("no_existe", "Esa nota ya no existe.");

/** Una nota conserva sus renglones: solo se le quitan los caracteres que no se ven y los espacios de las orillas. */
function textoDeApunte(t: string): string {
  const v = t.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!v) return falla("invalida", "Escribe la nota.");
  if (v.length > LIMITES.apunte) return falla("invalida", `La nota es demasiado larga (máximo ${LIMITES.apunte} letras).`);
  return v;
}

/** Valida los campos de un hábito que vengan en `c`. El ritmo manda sobre las veces: diario es 7 y de lunes a viernes es 5. */
function camposDeHabito(c: CamposDeHabito, r: { ritmo: Ritmo; veces: number }): CamposDeHabito & { ritmo: Ritmo; veces: number } {
  const salida: CamposDeHabito & { ritmo: Ritmo; veces: number } = { ritmo: r.ritmo, veces: r.ritmo === "diario" ? 7 : r.ritmo === "laborables" ? 5 : r.veces };
  if (!Number.isInteger(salida.veces) || salida.veces < 1 || salida.veces > 7) return falla("invalida", "Elige entre 1 y 7 días por semana.");
  if (c.nombre !== undefined) {
    const nombre = limpio(c.nombre);
    if (!nombre) return falla("invalida", "Escribe el nombre del hábito.");
    if (nombre.length > LIMITES.nombre) return falla("invalida", `El nombre es demasiado largo (máximo ${LIMITES.nombre} letras).`);
    salida.nombre = nombre;
  }
  if (c.detalle !== undefined) salida.detalle = corto(c.detalle, LIMITES.detalle, "El detalle");
  if (c.hora !== undefined) {
    if (c.hora !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(c.hora)) return falla("invalida", "Revisa la hora del aviso (por ejemplo 21:30).");
    salida.hora = c.hora;
  }
  if (c.dias !== undefined) {
    // Solo «algunas veces por semana» lleva días elegidos. Se guardan ordenados y sin repetir; la meta no puede pedir más días de los elegidos.
    const elegidos = c.dias && salida.ritmo === "semanal" ? escribirDias(c.dias.split(",").map(Number)) : null;
    if (c.dias && salida.ritmo === "semanal" && !/^[1-7](,[1-7])*$/.test(c.dias)) return falla("invalida", "Revisa los días de la semana.");
    salida.dias = elegidos;
    const cuantos = elegidos ? elegidos.split(",").length : 0;
    if (cuantos && salida.veces > cuantos) salida.veces = cuantos;
  }
  if (c.clase !== undefined) {
    if (c.clase !== null && !/^[a-z]{2,24}$/.test(c.clase)) return falla("invalida", "No reconozco ese tipo de objetivo.");
    salida.clase = c.clase;
  }
  return salida;
}

function medir(b: Base, orden: string, metaId: string, modo: "total" | "incremento", cantidad: number, origen: Origen | null, ahora: string): Renglon {
  const m = metaDe(b, metaId);
  const anterior = valorVigente(lecturasDe(b, m.id), m.base);
  const cuenta = cuentaDeMedicion(modo, cantidad, anterior);
  if (typeof cuenta === "string") return falla(cuenta === "sin_base" ? "sin_base" : "invalida", cuenta === "no_entera" || cuenta === "negativa" ? "Revisa la lectura" : TEXTO_DE_FALTA[cuenta]);
  b.runSync("INSERT INTO lectura(meta,valor,instante,modo,cantidad,orden,origen) VALUES(?,?,?,?,?,?,?)", m.id, cuenta.nuevo, ahora, modo, cantidad, orden, origen);
  return { meta: m.id, antes: { total: anterior }, despues: { total: cuenta.nuevo }, origen };
}
