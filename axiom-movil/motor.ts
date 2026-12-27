import {
  hoyLocal,
  horaLocal,
  sumarDias,
  localAUTC,
  sumarMinutos,
  diaValido,
} from "./dominio/fechas.ts";
import { avanceDeObjetivo } from "./dominio/plan.ts";
import { textoPlano } from "./dominio/texto.ts";

export type Captura = {
  tipo: "alta";
  titulo: string;
  dia: string;
  aviso: string | null;
};
type Peticion =
  | Captura
  | { tipo: "hoy" | "metas" }
  | { tipo: "duda"; mensaje: string };
const duda = (mensaje: string): Peticion => ({ tipo: "duda", mensaje });
const numeros = [
  "cero",
  "una",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
  "diez",
  "once",
  "doce",
];
// Gramática deliberadamente corta. La voz produce un borrador, nunca efectos externos.
export function interpretar(
  frase: string,
  ahora: string,
  zona: string,
): Peticion {
  const original = frase
    .normalize("NFC")
    .replace(/([ap])\.\s*m\./gi, "$1m")
    .replace(/[¿?¡!,;.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  let t = textoPlano(original);
  if (
    /^(que (tengo|me falta|pendientes tengo)( para)? hoy|mis pendientes( de hoy)?|que sigue)$/.test(
      t,
    )
  )
    return { tipo: "hoy" };
  if (/^(como voy( con mis metas)?|mis (metas|avances)|ver mis metas)$/.test(t))
    return { tipo: "metas" };
  if (
    /^(borra|elimina|cancela|mueve|cambia|envia|paga|manda|quita|no |mejor |cuanto|que |cuando|como )/.test(
      t,
    )
  )
    return duda(
      "Puedo agregar pendientes o consultar Hoy y Metas. Reformula la instrucción.",
    );
  const hoy = hoyLocal(ahora, zona);
  const recordatorio = /^recuerdame\b/.test(t);
  let dia = hoy,
    aviso: string | null = null;
  const dias = Array.from(t.matchAll(/\b(pasado manana|manana|hoy)\b/g)).filter(
    (x) => !t.slice(0, x.index).endsWith("de la "),
  );
  const horas = [
    ...t.matchAll(
      /\ba (?:las|la) (\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?::(\d\d))? *(am|pm|de la manana|de la tarde|de la noche)?\b/g,
    ),
  ];
  const relativo = t.match(/\ben (\d{1,3}) (minutos?|horas?)\b/);
  if (
    dias.length > 1 ||
    horas.length > 1 ||
    ((dias.length || horas.length) && relativo) ||
    /\b(y luego|mejor|tambien|cada|lunes|martes|miercoles|jueves|viernes|sabado|domingo|proxim[oa]|semana|ayer|y media|y cuarto|mediodia|medianoche|temprano|al rato|en la tarde|por la tarde|por la noche|en la noche|esta noche|esta tarde|en una hora|en un rato|en media hora|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b|\d[/-]\d/.test(
      t,
    )
  )
    return duda(
      "Usa una sola tarea con hoy o mañana y, si quieres aviso, una hora como 18:30.",
    );
  const d = dias[0],
    h = horas[0];
  if (d) dia = sumarDias(hoy, d[1] === "hoy" ? 0 : d[1] === "manana" ? 1 : 2);
  if (h) {
    const [, n, mm, marca] = h;
    let hora = /^\d/.test(n) ? Number(n) : numeros.indexOf(n);
    if (hora > 23 || Number(mm ?? 0) > 59 || (marca && (hora > 12 || hora < 1)))
      return duda("Revisa la hora.");
    if (!marca && hora >= 1 && hora <= 12 && !n.startsWith("0") && !mm)
      return duda(
        "¿Mañana o tarde? Indica la hora, por ejemplo 06:00 o 18:00.",
      );
    if (marca)
      hora = (hora % 12) + (["am", "de la manana"].includes(marca) ? 0 : 12);
    const hh = String(hora).padStart(2, "0") + ":" + (mm ?? "00");
    try {
      aviso = localAUTC(dia + "T" + hh, zona);
    } catch {
      return duda("Esa hora no existe en tu zona.");
    }
    if (aviso <= ahora)
      return duda("La hora ya pasó. Indica otra o agrega “mañana”.");
  } else if (relativo) {
    if (Number(relativo[1]) === 0) return duda("Indica un plazo mayor a cero.");
    aviso = sumarMinutos(
      ahora,
      Number(relativo[1]) * (relativo[2].startsWith("hora") ? 60 : 1),
    );
    dia = hoyLocal(aviso, zona);
  } else if (
    recordatorio ||
    /\ba las? \d|\d:\d|\d *(am|pm)\b|\bavisame\b/.test(t)
  )
    return duda(
      "¿A qué hora? Prueba “Recuérdame hoy a las 18:00 llamar a mamá”.",
    );
  const prefijo = t.match(
    /^(?:(?:agrega(?:r)?|anade|anota|pon|apunta|recuerdame)(?:me)?\b\s*)(?:(?:a |en )?(?:mis |los )?pendientes?\b(?: de| para)?\s*)?/,
  );
  const partes = [prefijo, d, h, relativo]
    .filter((x): x is RegExpMatchArray => !!x)
    .sort((a, b) => b.index! - a.index!);
  let titulo = original;
  for (const m of partes) {
    let antes = titulo.slice(0, m.index).replace(/\b(?:para|el dia de) $/i, "");
    titulo = antes + " " + titulo.slice(m.index! + m[0].length);
  }
  titulo = titulo
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:que |de |para |: )/i, "")
    .trim();
  if (
    !titulo ||
    titulo.length > 220 ||
    /\b(?:a las|a la una|[ap] m|en \d+ (dias?|horas?|minutos?))\b/i.test(titulo)
  )
    return duda("Escribe la acción y una sola fecha clara.");
  return {
    tipo: "alta",
    titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1),
    dia,
    aviso,
  };
}

export type Ficha = {
  id: string;
  titulo: string;
  dia: string;
  aviso: string | null;
  hecha: number;
  meta: string | null;
  canal: string;
};
export type Meta = {
  id: string;
  nombre: string;
  unidad: string;
  fin: number;
  corte: string;
  valor: number | null;
};
export const porcentaje = (m: Meta) => avanceDeObjetivo(0, m.fin, m.valor);
export function detalle(c: Captura, zona: string) {
  return (
    c.dia + (c.aviso ? " · Aviso " + horaLocal(c.aviso, zona) : " · Sin alarma")
  );
}
type Param = number | string | null;
export interface Base {
  execSync(s: string): void;
  runSync(s: string, ...p: Param[]): { changes: number };
  getAllSync<T>(s: string, ...p: Param[]): T[];
  withTransactionSync(fn: () => void): void;
}
export function preparar(b: Base) {
  b.execSync(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS meta(id TEXT PRIMARY KEY,nombre TEXT NOT NULL,unidad TEXT NOT NULL,fin INTEGER NOT NULL CHECK(fin>0),corte TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS lectura(id INTEGER PRIMARY KEY,meta TEXT NOT NULL REFERENCES meta,valor INTEGER NOT NULL CHECK(valor>=0),instante TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS ficha(id TEXT PRIMARY KEY,titulo TEXT NOT NULL,dia TEXT NOT NULL,aviso TEXT,hecha INTEGER NOT NULL DEFAULT 0,cancelada INTEGER NOT NULL DEFAULT 0,meta TEXT REFERENCES meta,canal TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS historial(id INTEGER PRIMARY KEY,orden TEXT UNIQUE NOT NULL,datos TEXT NOT NULL,instante TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS dia_ficha ON ficha(dia);
 CREATE INDEX IF NOT EXISTS lectura_meta ON lectura(meta,id);`);
}
export const leer = (b: Base) => ({
  fichas: b.getAllSync<Ficha>(
    "SELECT * FROM ficha WHERE cancelada=0 ORDER BY dia,hecha,aviso IS NULL,aviso,rowid DESC",
  ),
  metas: b.getAllSync<Meta>(
    "SELECT *, (SELECT valor FROM lectura WHERE meta=meta.id ORDER BY lectura.id DESC LIMIT 1) valor FROM meta ORDER BY rowid DESC",
  ),
});
type Orden =
  | (Captura & { meta: string | null })
  | { tipo: "cerrar" | "abrir" | "deshacer"; id: string }
  | { tipo: "canal"; id: string; valor: "programado" | "falló" | "pendiente" }
  | { tipo: "meta"; nombre: string; unidad: string; fin: number; corte: string }
  | { tipo: "lectura"; id: string; valor: number };
export function ejecutar(b: Base, orden: string, o: Orden, ahora: string) {
  const datos = JSON.stringify(o);
  b.withTransactionSync(() => {
    const previa = b.getAllSync<{ datos: string }>(
      "SELECT datos FROM historial WHERE orden=?",
      orden,
    )[0];
    if (previa) {
      if (previa.datos !== datos) throw Error("Orden repetida con cambios");
      return;
    }
    switch (o.tipo) {
      case "alta":
        if (
          !o.titulo.trim() ||
          o.titulo.length > 220 ||
          (o.aviso && o.aviso <= ahora)
        )
          throw Error("Revisa la acción y la hora");
        b.runSync(
          "INSERT INTO ficha(id,titulo,dia,aviso,meta,canal) VALUES(?,?,?,?,?,?)",
          orden,
          o.titulo,
          diaValido(o.dia),
          o.aviso,
          o.meta,
          o.aviso ? "pendiente" : "sin aviso",
        );
        break;
      case "deshacer":
        if (
          !b.runSync(
            "UPDATE ficha SET cancelada=1 WHERE id=? AND hecha=0 AND aviso IS NULL AND cancelada=0",
            o.id,
          ).changes
        )
          throw Error("Ya no se puede deshacer");
        break;
      case "cerrar":
      case "abrir":
        if (
          !b.runSync(
            "UPDATE ficha SET hecha=? WHERE id=? AND cancelada=0 AND hecha=?",
            o.tipo === "cerrar" ? 1 : 0,
            o.id,
            o.tipo === "cerrar" ? 0 : 1,
          ).changes
        )
          throw Error("La ficha cambió");
        break;
      case "canal":
        if (
          !b.runSync("UPDATE ficha SET canal=? WHERE id=?", o.valor, o.id)
            .changes
        )
          throw Error("Sin ficha");
        break;
      case "meta":
        if (
          !o.nombre.trim() ||
          !o.unidad.trim() ||
          !Number.isSafeInteger(o.fin) ||
          o.fin < 1 ||
          o.fin > 1e9
        )
          throw Error("Faltan datos o el objetivo no es válido");
        b.runSync(
          "INSERT INTO meta VALUES(?,?,?,?,?)",
          orden,
          o.nombre.trim(),
          o.unidad.trim(),
          o.fin,
          diaValido(o.corte),
        );
        break;
      case "lectura":
        if (!Number.isSafeInteger(o.valor) || o.valor < 0 || o.valor > 1e9)
          throw Error("Revisa la lectura");
        b.runSync(
          "INSERT INTO lectura(meta,valor,instante) VALUES(?,?,?)",
          o.id,
          o.valor,
          ahora,
        );
    }
    b.runSync(
      "INSERT INTO historial(orden,datos,instante) VALUES(?,?,?)",
      orden,
      datos,
      ahora,
    );
  });
}

// Esta ruta solo se habilita para el resultado final del micrófono.
export function altaDirecta(
  t: string,
  p: Peticion,
  lista: Ficha[],
  hoy: string,
): boolean {
  if (p.tipo !== "alta" || p.aviso || p.dia !== hoy || p.titulo.length > 110)
    return false;
  const f = textoPlano(t).trim().replace(/[.!]$/, "");
  if (
    !/^agrega a mis pendientes de hoy[, :] +\S/.test(f) &&
    !/^agrega a mis pendientes de hoy \S/.test(f)
  )
    return false;
  if (
    /\b(y|pero|no|mejor|despues|antes|luego|tarde|noche|hora|horas|avisa|avisame|recuerdame|programa|alarma|madrugada|medio|mediodia|domingo|lunes|manana|cancelar|borra|elimina|tambien)\b|\d[:/]|[?¿;]/.test(
      f,
    )
  )
    return false;
  const norm = (v: string) => textoPlano(v).trim().replace(/\s+/g, " ");
  return !lista.some((x) => x.dia === hoy && norm(x.titulo) === norm(p.titulo));
}
