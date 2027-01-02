// Lecturas de la base y los dos escritores técnicos que no son órdenes de negocio: la cola de avisos y los ajustes.
import { valorVigente } from "../nucleo/medicion.ts";
import { textoPlano } from "../dominio/texto.ts";
import type { Accion } from "../nucleo/avisos.ts";
import { limpiarPlan, type PlanDeHabito } from "../nucleo/plan.ts";
import { buscarEn } from "../nucleo/busqueda.ts";
import { leerPartida, type Partida } from "../nucleo/juegos.ts";
import type { Apunte, Aviso, Base, CuidadoGuardado, EstadoDeAviso, Ficha, Habito, Lectura, Marca, Meta, Movimiento, Olvido, Papel, Recuerdo, Trozo } from "./base.ts";

export interface Todo {
  /** Fichas que no están canceladas, en el orden del piloto. */
  fichas: Ficha[];
  metas: Meta[];
  /** Hábitos vigentes (sin los archivados), en el orden en que se crearon. */
  habitos: Habito[];
  /** Marcas vigentes de todos los hábitos, también de los archivados: los reportes de meses pasados las necesitan. */
  marcas: Marca[];
  /** Notas vigentes, de la más nueva a la más vieja. */
  apuntes: Apunte[];
  /** Hábitos archivados: ya no se esperan, pero lo que dieron al compañero se conserva. */
  habitosDeAntes: HabitoDeAntes[];
  /** Las veces que se le dieron premios al compañero (sin las deshechas), de la más vieja a la más nueva. */
  cuidados: CuidadoLeido[];
  /** El reto elegido en cada semana, por su lunes. Sale del historial: la última elección de cada semana manda. */
  retos: Record<string, string>;
  /** Las partidas jugadas con el compañero, de la más vieja a la más nueva. Salen del historial. */
  partidas: Partida[];
  /** El plan «si-entonces» de cada hábito, por su id. Sale del historial: el último de cada hábito manda. */
  planes: Record<string, PlanDeHabito>;
  /** Papeles vigentes de la biblioteca (sin los archivados ni los borrados), del más nuevo al más viejo. Sin su texto. */
  papeles: Papel[];
  /** Lo que Nemi recuerda (sin lo olvidado ni lo borrado), de lo más nuevo a lo más viejo. */
  recuerdos: Recuerdo[];
  /** Reglas vigentes de «no recordar esto». */
  olvidos: Olvido[];
}

/** Un cuidado con sus premios ya leídos. */
export interface CuidadoLeido {
  id: string;
  dia: string;
  premios: Record<string, number>;
  instante: string;
}

/** Los premios de un cuidado guardado. Un renglón ilegible vale por ninguno: nunca inventa premios. */
export function premiosDe(texto: string): Record<string, number> {
  try {
    const x: unknown = JSON.parse(texto);
    if (typeof x !== "object" || x === null || Array.isArray(x)) return {};
    const salida: Record<string, number> = {};
    for (const [premio, n] of Object.entries(x)) if (/^[a-z]{2,16}$/.test(premio) && typeof n === "number" && Number.isInteger(n) && n > 0) salida[premio] = n;
    return salida;
  } catch {
    return {};
  }
}

export const cuidadosVigentes = (b: Base): CuidadoLeido[] =>
  b.getAllSync<CuidadoGuardado>("SELECT * FROM cuidado WHERE anulado=0 ORDER BY dia, rowid").map((c) => ({ id: c.id, dia: c.dia, premios: premiosDe(c.premios), instante: c.instante }));

/** Todos los cuidados, también los deshechos, del más nuevo al más viejo: el registro de lo que se le ha dado. */
export const registroDeCuidados = (b: Base, maximo = 200): CuidadoGuardado[] => b.getAllSync<CuidadoGuardado>(`SELECT * FROM cuidado ORDER BY instante DESC, rowid DESC LIMIT ${Math.max(1, Math.floor(maximo))}`);

/**
 * El reto que se eligió cada semana. No tiene tabla propia: cada elección es un renglón del historial (tipo «reto») y
 * aquí se lee la última de cada semana. Volver al de siempre deja la clave en null.
 */
/** Las partidas de los juegos del compañero: cada renglón «partida» del historial que se entiende. */
export function partidasJugadas(b: Base): Partida[] {
  const salida: Partida[] = [];
  for (const f of b.getAllSync<{ despues: string | null }>("SELECT despues FROM historial WHERE tipo='partida' ORDER BY id")) {
    try {
      const p = leerPartida(JSON.parse(f.despues ?? "null"));
      if (p) salida.push(p);
    } catch {
      // Un renglón ilegible no cuenta: las demás partidas siguen valiendo.
    }
  }
  return salida;
}

export function retosElegidos(b: Base): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const f of b.getAllSync<{ despues: string | null }>("SELECT despues FROM historial WHERE tipo='reto' ORDER BY id")) {
    try {
      const d = JSON.parse(f.despues ?? "null") as { semana?: unknown; clave?: unknown } | null;
      if (!d || typeof d.semana !== "string") continue;
      if (typeof d.clave === "string") salida[d.semana] = d.clave;
      else delete salida[d.semana];
    } catch {
      // Un renglón ilegible no cambia nada: esa semana se queda con el reto de siempre.
    }
  }
  return salida;
}

/**
 * El plan «si-entonces» de cada hábito. No tiene tabla propia: cada cambio es un renglón del historial (tipo
 * «habito_plan») y el último de cada hábito es el que vale. Un plan quitado (null) deja al hábito sin plan.
 */
export function planesDeHabitos(b: Base): Record<string, PlanDeHabito> {
  const salida: Record<string, PlanDeHabito> = {};
  for (const f of b.getAllSync<{ habito: string | null; despues: string | null }>("SELECT habito, despues FROM historial WHERE tipo='habito_plan' ORDER BY id")) {
    if (!f.habito) continue;
    try {
      const plan = limpiarPlan((JSON.parse(f.despues ?? "null") as { plan?: Record<string, unknown> | null } | null)?.plan ?? null);
      if (plan) salida[f.habito] = plan;
      else delete salida[f.habito];
    } catch {
      // Un renglón ilegible no cambia nada: ese hábito se queda con el plan que tenía.
    }
  }
  return salida;
}

export function leer(b: Base): Todo {
  const lecturas = b.getAllSync<Lectura>("SELECT * FROM lectura ORDER BY id");
  return {
    fichas: b.getAllSync<Ficha>("SELECT * FROM ficha WHERE cancelada=0 ORDER BY dia,hecha,aviso IS NULL,aviso,rowid DESC"),
    metas: b.getAllSync<Omit<Meta, "valor">>("SELECT * FROM meta ORDER BY rowid DESC").map((m) => ({
      ...m,
      valor: valorVigente(lecturas.filter((l) => l.meta === m.id), m.base),
    })),
    habitos: b.getAllSync<Habito>("SELECT * FROM habito WHERE archivado=0 ORDER BY rowid"),
    marcas: b.getAllSync<Marca>("SELECT * FROM marca WHERE anulada=0 ORDER BY dia, rowid"),
    apuntes: b.getAllSync<Apunte>("SELECT * FROM apunte WHERE archivado=0 ORDER BY creado DESC, rowid DESC"),
    habitosDeAntes: habitosArchivados(b),
    cuidados: cuidadosVigentes(b),
    retos: retosElegidos(b),
    partidas: partidasJugadas(b),
    planes: planesDeHabitos(b),
    papeles: b.getAllSync<Papel>("SELECT * FROM papel WHERE archivado=0 AND borrado=0 ORDER BY creado DESC, rowid DESC"),
    recuerdos: b.getAllSync<Recuerdo>("SELECT * FROM recuerdo WHERE archivado=0 AND borrado=0 ORDER BY creado DESC, rowid DESC"),
    olvidos: b.getAllSync<Olvido>("SELECT * FROM olvido WHERE quitado=0 ORDER BY rowid"),
  };
}

// --- Biblioteca ---

/** El texto de un papel, trozo por trozo y en orden. */
export const trozosDe = (b: Base, papel: string): Trozo[] => b.getAllSync<Trozo>("SELECT * FROM trozo WHERE papel=? ORDER BY n", papel);
/** Todos los trozos de los papeles vigentes: sobre esto busca el asistente. */
export const trozosVigentes = (b: Base): Trozo[] => b.getAllSync<Trozo>("SELECT t.* FROM trozo t JOIN papel p ON p.id=t.papel WHERE p.archivado=0 AND p.borrado=0 ORDER BY t.papel, t.n");
export const papelPorId = (b: Base, id: string): Papel | null => b.getAllSync<Papel>("SELECT * FROM papel WHERE id=? AND borrado=0", id)[0] ?? null;
export const papelesArchivados = (b: Base): Papel[] => b.getAllSync<Papel>("SELECT * FROM papel WHERE archivado=1 AND borrado=0 ORDER BY creado DESC, rowid DESC LIMIT 200");
/** Lo olvidado que todavía se puede recuperar. */
export const recuerdosOlvidados = (b: Base): Recuerdo[] => b.getAllSync<Recuerdo>("SELECT * FROM recuerdo WHERE archivado=1 AND borrado=0 ORDER BY creado DESC, rowid DESC LIMIT 200");
export const historialDePapel = (b: Base, id: string): Movimiento[] => b.getAllSync<Movimiento>("SELECT * FROM historial WHERE papel=? ORDER BY id DESC LIMIT 100", id);
/** Cuántos papeles y recuerdos se han borrado para siempre: el tablero lo cuenta sin enseñar nada de ellos. */
/** Cuántos movimientos guarda el historial (nunca se borra ninguno). */
export const cuentaDeMovimientos = (b: Base): number => b.getAllSync<{ n: number }>("SELECT COUNT(*) n FROM historial")[0]?.n ?? 0;

export const cuentaDeBorrados = (b: Base): { papeles: number; recuerdos: number } => ({
  papeles: b.getAllSync<{ n: number }>("SELECT COUNT(*) n FROM papel WHERE borrado=1")[0]?.n ?? 0,
  recuerdos: b.getAllSync<{ n: number }>("SELECT COUNT(*) n FROM recuerdo WHERE borrado=1")[0]?.n ?? 0,
});

/** Un hábito archivado, con el instante en que se archivó (sale del historial; null si el historial no lo trae). */
export type HabitoDeAntes = Habito & { archivado_en: string | null };

export const habitosArchivados = (b: Base): HabitoDeAntes[] =>
  b.getAllSync<HabitoDeAntes>("SELECT h.*, (SELECT MAX(x.instante) FROM historial x WHERE x.habito=h.id AND x.tipo='habito_archivar') AS archivado_en FROM habito h WHERE h.archivado=1 ORDER BY h.rowid");
export const apuntesArchivados = (b: Base): Apunte[] => b.getAllSync<Apunte>("SELECT * FROM apunte WHERE archivado=1 ORDER BY creado DESC, rowid DESC LIMIT 200");
export const historialDeHabito = (b: Base, id: string): Movimiento[] => b.getAllSync<Movimiento>("SELECT * FROM historial WHERE habito=? ORDER BY id DESC LIMIT 200", id);

/** Cuántas veces se ha cambiado de día cada pendiente. */
export function cambiosDeDia(b: Base): Record<string, number> {
  const salida: Record<string, number> = {};
  for (const r of b.getAllSync<{ ficha: string; n: number }>("SELECT ficha, COUNT(*) n FROM historial WHERE tipo='mover' AND ficha IS NOT NULL GROUP BY ficha")) salida[r.ficha] = r.n;
  return salida;
}

/** Todos los movimientos de un tramo de tiempo, para los reportes. */
export const movimientosEntre = (b: Base, desde: string, hasta: string): Movimiento[] =>
  b.getAllSync<Movimiento>("SELECT * FROM historial WHERE instante>=? AND instante<? ORDER BY id", desde, hasta);

/** Notas que contienen el texto, sin acentos ni mayúsculas. */
export function buscarApuntes(b: Base, texto: string): Apunte[] {
  const q = textoPlano(texto).trim().replace(/\s+/g, " ");
  if (!q) return [];
  const todos = b.getAllSync<Apunte>("SELECT * FROM apunte WHERE archivado=0 ORDER BY creado DESC, rowid DESC");
  return conParecidos(todos, todos.filter((p) => textoPlano(p.texto).includes(q)), texto, (p) => p.texto);
}

/**
 * Primero lo que trae la frase tal cual; después (0.15.0) lo que habla de lo mismo con otras palabras o con un
 * dedazo: «doctor» encuentra «médico» y «polisa» encuentra «póliza». Lo parecido solo entra si cubre todo lo buscado.
 */
function conParecidos<T extends { id: string }>(todos: readonly T[], exactos: readonly T[], texto: string, textoDe: (x: T) => string): T[] {
  const ya = new Set(exactos.map((x) => x.id));
  const porId = new Map(todos.map((x) => [x.id, x]));
  const parecidos = buscarEn(todos.filter((x) => !ya.has(x.id)).map((x) => ({ id: x.id, texto: textoDe(x) })), texto, MAXIMO_DE_BUSQUEDA)
    .filter((h) => h.cobertura === 1)
    .map((h) => porId.get(h.id)!)
    .filter(Boolean);
  return [...exactos, ...parecidos].slice(0, MAXIMO_DE_BUSQUEDA);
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
  const todas = b.getAllSync<Ficha>("SELECT * FROM ficha ORDER BY dia DESC, rowid DESC");
  const textoDe = (f: Ficha): string => `${f.titulo} ${f.paso ?? ""} ${f.nota ?? ""}`;
  return conParecidos(todas, todas.filter((f) => textoPlano(textoDe(f)).includes(q)), texto, textoDe);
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
  /** Sugerencias de «Nemi nota» que la persona cerró, con el día en que lo hizo: {clave: "AAAA-MM-DD"} en JSON. */
  descartes: string;
  /** Tema de la app: seguir al teléfono, siempre claro o siempre oscuro. */
  tema: "automatico" | "claro" | "oscuro";
  /** La paleta de colores elegida (0.18.0). Viaja en el respaldo. Lo que falta o no se reconoce es «mercado». */
  paleta: PaletaGuardable;
  /** El compañero elegido («ajolote», «colibri»…). Vacío = todavía no elige. */
  companero: string;
  /** El nombre que la persona le puso a su compañero. Vacío = se usa el de la especie. */
  nombreDelCompanero: string;
  /** Sonidos cortos al ganar un premio o crecer. Encendidos de fábrica; se apagan en Ajustes. */
  sonidos: boolean;
  /** Hora del repaso «¿Cumpliste hoy?» («22:00»). Vacío = sin aviso de repaso. */
  repaso: string;
  /** El compañero flota en todas las pantallas (0.10.0). Encendido de fábrica; se guarda en Ajustes. */
  burbuja: boolean;
  /** Dónde dejó la persona a su compañero flotante en ESTE teléfono: «der:0.82» (lado y altura de 0 a 1). Vacío = abajo a la derecha. */
  lugarDeBurbuja: string;
  /** Cuántas veces se ha abierto la app en este teléfono: con eso el compañero va rotando lo que dice. */
  turno: number;
  /** La ropa que lleva puesta el compañero (0.12.0), en JSON por ranura: {"cabeza":"gorra","ojos":"lentes"}. Vacío = nada puesto. */
  atuendo: string;
  /** El día (AAAA-MM-DD) en que se eligió al compañero: de ahí salen los «días contigo». Vacío = no se sabe. */
  companeroDesde: string;
  /** Los avisos de cada tres horas, de la hora en que empieza el día a la hora en que cierra (0.12.0). Encendidos de fábrica. */
  pulsos: boolean;
  /** Cuántos: «pocos» (uno o dos al día, de fábrica desde la 0.14.0) o «tres_horas» (seis al día, como en la 0.13.0). */
  ritmoDeAvisos: "pocos" | "tres_horas";
  /** Los widgets enseñan los títulos de los pendientes (0.15.0, el dueño lo pidió). Apagado: solo dicen cuántos son. */
  titulosEnWidget: boolean;
  /** Dónde se quedó el compañero la última vez: en su cuarto o en el patio de juego (0.16.0). */
  lugar: "cuarto" | "patio";
  /** «Haz que tus avisos lleguen» (0.14.0): los pasos ya hechos y el aviso de prueba, en JSON. De este teléfono: no viaja en el respaldo. */
  llegada: string;
  /** Usar a Claude por internet cuando haya una llave guardada en ESTE teléfono. Apagado de fábrica; no viaja en el respaldo. */
  claude: boolean;
  /** Qué tan capaz (y caro) es el Claude que contesta: «automatico» sigue la tabla del documento de Kora. */
  modeloDeClaude: "automatico" | "rapido" | "capaz";
  /** Tope de gasto en Claude por mes, en centavos de dólar. Al llegar, el asistente sigue solo con sus reglas. */
  topeDeClaude: number;
  /** El instante en que la persona aceptó el aviso de qué sale del teléfono con Claude. Vacío = no lo ha aceptado. De este teléfono. */
  permisoDeClaude: string;
  /** Respaldo automático cada semana (0.13.0). Apagado de fábrica. De este teléfono: no viaja en el respaldo. */
  respaldoAuto: boolean;
  /** La carpeta elegida para el respaldo automático (su dirección en ESTE teléfono). Vacío = no hay. */
  carpetaDeRespaldo: string;
  /** Cuándo falló el último intento automático. Vacío = no ha fallado desde el último que salió bien. */
  intentoDeRespaldo: string;
  /** Por qué falló: «carpeta», «clave» u «otro». Vacío = no falló. */
  falloDeRespaldo: "" | "carpeta" | "clave" | "otro";
}

/** La hora de fábrica del repaso del día. La eligió el dueño. */
/** 22:00 desde la 0.9.1: a las 21:30 el dueño ya tiene su aviso de «Meditar 30 minutos» y pidió no juntarlos. */
export const REPASO_DE_FABRICA = "22:00";

/**
 * Las paletas que se pueden guardar, con la de fábrica primero. datos/ no importa interfaz/: la lista va escrita aquí
 * y la prueba MV08 exige que sea la misma que la de interfaz/paletas.ts.
 */
export const PALETAS_GUARDABLES = ["mercado", "cempasuchil", "laguna", "nopal", "jacaranda", "contraste"] as const;
export type PaletaGuardable = (typeof PALETAS_GUARDABLES)[number];

const CLAVES: Record<keyof Ajustes, string> = { revisarSiempre: "revisar_siempre", ocultarContenido: "ocultar_contenido", calendario: "calendario", borrador: "borrador", ultimoRespaldo: "ultimo_respaldo", descartes: "descartes", tema: "tema", paleta: "paleta", companero: "companero", nombreDelCompanero: "nombre_del_companero", sonidos: "sonidos", repaso: "repaso", burbuja: "burbuja", lugarDeBurbuja: "lugar_de_burbuja", turno: "turno_de_mensaje", atuendo: "atuendo", companeroDesde: "companero_desde", pulsos: "pulsos", ritmoDeAvisos: "ritmo_de_avisos", titulosEnWidget: "titulos_en_widget", lugar: "lugar_del_companero", llegada: "llegada", claude: "claude", modeloDeClaude: "modelo_de_claude", topeDeClaude: "tope_de_claude", permisoDeClaude: "permiso_de_claude", respaldoAuto: "respaldo_auto", carpetaDeRespaldo: "carpeta_de_respaldo", intentoDeRespaldo: "intento_de_respaldo", falloDeRespaldo: "fallo_de_respaldo" };

/** Tope de fábrica del gasto mensual en Claude: tres dólares. */
export const TOPE_DE_CLAUDE_DE_FABRICA = 300;

export function leerAjustes(b: Base): Ajustes {
  const v: Record<string, string> = {};
  for (const r of b.getAllSync<{ clave: string; valor: string }>("SELECT clave, valor FROM ajuste")) v[r.clave] = r.valor;
  return {
    revisarSiempre: v[CLAVES.revisarSiempre] === "1",
    ocultarContenido: v[CLAVES.ocultarContenido] !== "0",
    calendario: v[CLAVES.calendario] || null,
    borrador: v[CLAVES.borrador] ?? "",
    ultimoRespaldo: v[CLAVES.ultimoRespaldo] || null,
    descartes: v[CLAVES.descartes] || "{}",
    tema: v[CLAVES.tema] === "claro" ? "claro" : v[CLAVES.tema] === "oscuro" ? "oscuro" : "automatico",
    paleta: PALETAS_GUARDABLES.find((p) => p === v[CLAVES.paleta]) ?? PALETAS_GUARDABLES[0],
    companero: v[CLAVES.companero] ?? "",
    nombreDelCompanero: v[CLAVES.nombreDelCompanero] ?? "",
    sonidos: v[CLAVES.sonidos] !== "0",
    // «no» = la persona apagó el repaso. Sin valor = la hora de fábrica.
    repaso: v[CLAVES.repaso] === "no" ? "" : /^([01]\d|2[0-3]):[0-5]\d$/.test(v[CLAVES.repaso] ?? "") ? v[CLAVES.repaso]! : REPASO_DE_FABRICA,
    burbuja: v[CLAVES.burbuja] !== "0",
    lugarDeBurbuja: /^(izq|der):(0|1|0\.\d{1,3})$/.test(v[CLAVES.lugarDeBurbuja] ?? "") ? v[CLAVES.lugarDeBurbuja]! : "",
    turno: /^\d{1,9}$/.test(v[CLAVES.turno] ?? "") ? Number(v[CLAVES.turno]) : 0,
    atuendo: v[CLAVES.atuendo] ?? "",
    companeroDesde: /^\d{4}-\d{2}-\d{2}$/.test(v[CLAVES.companeroDesde] ?? "") ? v[CLAVES.companeroDesde]! : "",
    pulsos: v[CLAVES.pulsos] !== "0",
    ritmoDeAvisos: v[CLAVES.ritmoDeAvisos] === "tres_horas" ? "tres_horas" : "pocos",
    titulosEnWidget: v[CLAVES.titulosEnWidget] !== "0",
    lugar: v[CLAVES.lugar] === "patio" ? "patio" : "cuarto",
    llegada: v[CLAVES.llegada] ?? "",
    claude: v[CLAVES.claude] === "1",
    modeloDeClaude: v[CLAVES.modeloDeClaude] === "rapido" ? "rapido" : v[CLAVES.modeloDeClaude] === "capaz" ? "capaz" : "automatico",
    topeDeClaude: /^\d{1,6}$/.test(v[CLAVES.topeDeClaude] ?? "") ? Number(v[CLAVES.topeDeClaude]) : TOPE_DE_CLAUDE_DE_FABRICA,
    permisoDeClaude: v[CLAVES.permisoDeClaude] ?? "",
    respaldoAuto: v[CLAVES.respaldoAuto] === "1",
    carpetaDeRespaldo: v[CLAVES.carpetaDeRespaldo] ?? "",
    intentoDeRespaldo: /^\d{4}-\d{2}-\d{2}T/.test(v[CLAVES.intentoDeRespaldo] ?? "") ? v[CLAVES.intentoDeRespaldo]! : "",
    falloDeRespaldo: (["carpeta", "clave", "otro"] as const).find((x) => x === v[CLAVES.falloDeRespaldo]) ?? "",
  };
}

export function guardarAjuste<K extends keyof Ajustes>(b: Base, clave: K, valor: Ajustes[K], ahora: string): void {
  const texto: string = typeof valor === "boolean" ? (valor ? "1" : "0") : clave === "repaso" && !valor ? "no" : String(valor ?? "");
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
