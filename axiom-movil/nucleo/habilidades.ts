// Las funciones del asistente (veinte desde la 0.12.0; la 21, la rutina del gym, llegó en la 0.13.0). Cada una reconoce cómo se le pide y contesta con lo guardado en el teléfono:
// reglas fijas, sin internet y sin inventar. Cuando algo se puede guardar, no lo guarda: lo propone y espera el sí.
// Sin React, sin reloj y sin base.
import { diaDeSemanaDe, diasDeUnDiaAOtro, horaLocal, lunesDe, sumarDias, textoDeDiaHablado } from "../dominio/fechas.ts";
import { textoPlano } from "../dominio/texto.ts";
import { avanceDe } from "./avance.ts";
import { nuevoComienzo } from "./comienzo.ts";
import { NO_LO_ENCONTRE } from "./certeza.ts";
import { conversionDe, cuentaDe, diaCompleto, diaConPlazo, diaDeLaSemana, faltaDicha, FECHAS_CONOCIDAS } from "./cuentas.ts";
import { resumenDelDia } from "./dia.ts";
import { leerCuando, limpiar, planoAlineado } from "./entender.ts";
import { datosDe, fechasDe, plazosDe, proximaVez, textoDeDato, type ClaseDeDato, type Dato } from "./extraer.ts";
import { AVISO_DE_ORDENES, proponerAccion, revisarPropuesta, traeOrdenes, type AccionPropuesta, type OrigenDePropuesta, type Propuesta } from "./guardian.ts";
import { diasMarcados, estadoDeHabito, textoDeFalta, textoDeRitmo, textoDeSemana } from "./habitos.ts";
import { NOMBRE_DE_NIVEL, nivelDe } from "./memoria.ts";
import { leerPreguntaDeAgenda, responder } from "./preguntas.ts";
import { claseDePapel } from "./recibos.ts";
import { buscarFuentes, paginasDe, papelesNombrados, papelNombrado, respuestaDe, textoDeFuente, type Cita, type PapelSabido, type PendienteSabido, type Respuesta, type Saber } from "./saber.ts";
import { frasesDe } from "./trozos.ts";

export interface Habilidad {
  /** «H07». Con esto se nombra en las pruebas y en el registro de actividad. */
  id: string;
  nombre: string;
  /** Para qué sirve, en una frase. */
  para: string;
  /** Una forma de pedirla, lista para tocar. */
  ejemplo: string;
  grupo: "Tu día" | "Tus papeles" | "Cuentas" | "Tu avance" | "Tu memoria";
  /** Con Claude conectado la contesta mejor él (un resumen, una comparación): las reglas solo son el respaldo. */
  mejorConClaude?: boolean;
  /** null = la frase no pide esta función. */
  hacer: (s: Saber, frase: string, plano: string, clave: string) => Respuesta | null;
}

// --- Piezas comunes ---

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;
const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const enLista = (partes: readonly string[]): string => (partes.length <= 1 ? (partes[0] ?? "") : `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`);
const cortar = (t: string, largo: number): string => {
  const una = t.replace(/\s+/g, " ").trim();
  return una.length > largo ? `${una.slice(0, largo - 1).trimEnd()}…` : una;
};
const diaDicho = (dia: string, hoy: string): string => (dia === hoy ? "hoy" : dia === sumarDias(hoy, 1) ? "mañana" : dia === sumarDias(hoy, -1) ? "ayer" : `el ${textoDeDiaHablado(dia)}`);
const conHora = (f: Pick<PendienteSabido, "aviso">, zona: string): string => (f.aviso ? ` a las ${horaLocal(f.aviso, zona)}` : "");
const vivas = (s: Saber): PendienteSabido[] => s.fichas.filter((f) => !f.hecha);
const porDiaYHora = (a: PendienteSabido, b: PendienteSabido): number =>
  a.dia !== b.dia ? (a.dia < b.dia ? -1 : 1) : a.aviso && b.aviso ? (a.aviso < b.aviso ? -1 : a.aviso > b.aviso ? 1 : 0) : a.aviso ? -1 : b.aviso ? 1 : 0;

/** Junta fuentes sin repetirlas y entrega la marca de cada una. */
function citador(): { citas: Cita[]; marca: (c: Omit<Cita, "n">) => string } {
  const citas: Cita[] = [];
  return {
    citas,
    marca: (c) => {
      const igual = citas.find((x) => x.clase === c.clase && x.id === c.id && x.pagina === c.pagina && x.frase === c.frase);
      if (igual) return `[c${igual.n}]`;
      citas.push({ ...c, n: citas.length + 1 });
      return `[c${citas.length}]`;
    },
  };
}

/** Arma una propuesta solo si el Guardián la deja pasar. */
function proponer(s: Saber, clave: string, n: number, accion: AccionPropuesta, resumen: string, origen: OrigenDePropuesta = "persona", procedencia: string | null = null): Propuesta | null {
  const p = proponerAccion(`${clave}.p${n}`, accion, resumen, origen, procedencia);
  return revisarPropuesta(p, s.accionesEnLaHora).pasa ? p : null;
}

/** El día que nombra una frase, si nombra uno solo y claro. Entiende «mañana», «el viernes», «el 15 de marzo», «30/06/2027» y fechas con nombre. */
export function diaNombrado(s: Saber, frase: string): string | null {
  const plano = textoPlano(frase);
  for (const [nombre, [mes, dia]] of Object.entries(FECHAS_CONOCIDAS)) if (new RegExp(`\\b${nombre}\\b`).test(plano)) return proximaVez(mes, dia, s.hoy);
  const escritas = fechasDe(frase, s.hoy);
  if (escritas.length === 1) return escritas[0]!.valor;
  const c = leerCuando(planoAlineado(limpiar(frase)), s.ahora, s.zona);
  return c.ok && c.diaDicho && c.dias.length === 1 ? c.dias[0]!.dia : null;
}

const NOMBRE_DE_DATO: Record<ClaseDeDato, [string, string]> = { fecha: ["Fecha", "Fechas"], monto: ["Cantidad", "Cantidades"], telefono: ["Teléfono", "Teléfonos"], correo: ["Correo", "Correos"], folio: ["Folio", "Folios"] };

/** Los datos duros de un papel, sin repetir, cada uno con su página y la frase donde está. */
function datosDePapel(s: Saber, papel: PapelSabido): (Dato & { pagina: number; frase: string })[] {
  const salida: (Dato & { pagina: number; frase: string })[] = [];
  for (const p of paginasDe(s, papel.id))
    for (const frase of frasesDe(p.texto))
      for (const d of datosDe(frase, s.hoy)) if (!salida.some((x) => x.clase === d.clase && x.valor === d.valor)) salida.push({ ...d, pagina: p.pagina, frase });
  return salida;
}

const citaDePapel = (papel: PapelSabido, pagina: number, frase: string, texto = frase): Omit<Cita, "n"> => ({ clase: "papel", id: papel.id, titulo: papel.titulo, pagina: papel.paginas > 1 || papel.clase === "pdf" ? pagina : null, frase: cortar(frase, 280), texto, certeza: papel.certeza });

function faltaElPapel(s: Saber, id: string, verbo: string): Respuesta {
  if (!s.papeles.length) return respuestaDe("Todavía no has guardado ningún papel. Guarda uno en Biblioteca y te ayudo con él.", { habilidad: id, ir: { a: "biblioteca", rotulo: "Ir a Biblioteca" } });
  return respuestaDe(`¿De cuál papel? Dime su nombre. Tienes: ${enLista(s.papeles.slice(0, 5).map((p) => `«${p.titulo}»`))}.`, { habilidad: id, sugerencias: s.papeles.slice(0, 3).map((p) => `${verbo} ${p.titulo}`) });
}

// --- Las funciones ---

const H01: Habilidad = {
  id: "H01",
  nombre: "Resumen de mi día",
  para: "Te dice en tres renglones cómo viene hoy.",
  ejemplo: "¿Cómo viene mi día?",
  grupo: "Tu día",
  hacer: (s, _f, plano) => {
    if (!/^(?:dame |hazme |dime )?(?:el |un )?resumen(?: de| del)?(?: mi| el)? (?:dia|hoy)$|^como (?:va|viene|pinta|esta|se ve)(?: mi| el)? (?:dia|hoy)$|^(?:que hay|que tengo)(?: para)? hoy$|^mi dia$|^buenos dias$|^buen dia$/.test(plano)) return null;
    const r = resumenDelDia(s.fichas.map((f) => ({ ...f })), s.hoy, s.ahora);
    const partes: string[] = [];
    if (r.estado === "por_planear") partes.push("Hoy no tienes nada planeado.");
    else if (r.estado === "completo") partes.push(`Hoy ya cumpliste todo: ${plural(r.completadas, "pendiente", "pendientes")}.`);
    else partes.push(`Hoy llevas ${r.completadas} de ${r.total}.`);
    if (r.siguiente) partes.push(`Sigue ${r.siguiente.titulo}${r.siguiente.aviso ? `,${conHora(r.siguiente, s.zona)}` : ", sin hora"}.`);
    if (r.anteriores.length) partes.push(`${r.anteriores.length === 1 ? "Quedó 1 pendiente" : `Quedaron ${r.anteriores.length} pendientes`} de días anteriores.`);
    const marcados = diasMarcados(s.marcas);
    const tocan = s.habitos.filter((h) => {
      const e = estadoDeHabito(h, marcados.get(h.id) ?? new Set(), s.hoy, h.creadoEl);
      return e.tocaHoy && !e.hechoHoy;
    });
    if (tocan.length) partes.push(`De tus hábitos hoy toca ${enLista(tocan.slice(0, 3).map((h) => h.nombre))}${tocan.length > 3 ? " y más" : ""}.`);
    const sugerencias = [...(r.anteriores.length ? ["¿Qué tengo atrasado?"] : []), "¿Qué vence pronto?", "Prepárame para mañana"];
    return respuestaDe(partes.join(" "), { habilidad: "H01", fichas: [...r.porHacer, ...r.anteriores].slice(0, 8).map((f) => f.id), sugerencias });
  },
};

const H02: Habilidad = {
  id: "H02",
  nombre: "Pregúntale a tu agenda",
  para: "Qué sigue, qué tienes un día, cuándo es algo, cuántos te faltan.",
  ejemplo: "¿Qué sigue?",
  grupo: "Tu día",
  hacer: (s, frase) => {
    const p = leerPreguntaDeAgenda(frase, s.ahora, s.zona);
    if (!p) return null;
    const r = responder(p, s.fichas, s.ahora, s.zona);
    // «¿Cuándo vence mi seguro?» puede no ser un pendiente: si no está en la agenda, se deja que lo busque la biblioteca.
    if (r.sinDatos && p.cual === "cuando") return null;
    return respuestaDe(r.texto, { habilidad: "H02", fichas: r.fichas });
  },
};

const H03: Habilidad = {
  id: "H03",
  nombre: "Plan de la semana",
  para: "Cuántos pendientes tienes cada día, de hoy al domingo.",
  ejemplo: "¿Cómo viene mi semana?",
  grupo: "Tu día",
  hacer: (s, _f, plano) => {
    if (!/^(?:dame |hazme |dime )?(?:el |un |mi )?(?:plan|resumen)(?: de| para)? (?:la|mi|esta) semana$|^como (?:va|viene|pinta|esta|se ve) (?:la|mi|esta) semana$|^mi semana$/.test(plano)) return null;
    const domingo = sumarDias(lunesDe(s.hoy), 6);
    const dias: string[] = [];
    const ids: string[] = [];
    for (let d = s.hoy; d <= domingo; d = sumarDias(d, 1)) {
      const suyas = vivas(s).filter((f) => f.dia === d).sort(porDiaYHora);
      if (!suyas.length) continue;
      ids.push(...suyas.map((f) => f.id));
      dias.push(`${mayuscula(d === s.hoy ? "hoy" : diaDeLaSemana(d))}: ${suyas.length === 1 ? suyas[0]!.titulo : `${suyas.length} (${cortar(suyas[0]!.titulo, 28)}…)`}`);
    }
    const atras = vivas(s).filter((f) => f.dia < s.hoy).length;
    const cola = atras ? ` Además ${atras === 1 ? "hay 1" : `hay ${atras}`} de días anteriores.` : "";
    if (!dias.length) return respuestaDe(`De aquí al domingo no tienes pendientes.${cola}`, { habilidad: "H03", sugerencias: atras ? ["¿Qué tengo atrasado?"] : [] });
    return respuestaDe(`De aquí al domingo tienes ${plural(ids.length, "pendiente", "pendientes")}.\n${dias.join("\n")}${cola ? `\n${cola.trim()}` : ""}`, { habilidad: "H03", fichas: ids.slice(0, 8), sugerencias: ["¿Cuál es mi día más libre?"] });
  },
};

const H04: Habilidad = {
  id: "H04",
  nombre: "Lo atrasado",
  para: "Lo que quedó de días anteriores, con la propuesta de pasarlo a hoy.",
  ejemplo: "¿Qué tengo atrasado?",
  grupo: "Tu día",
  hacer: (s, _f, plano) => {
    if (!/\b(?:atrasad\w+|rezagad\w+|retrasad\w+)\b|^que (?:se )?me (?:quedo|paso|falto)(?: pendiente)?$|^que deje pendiente$|pendientes? de (?:dias )?(?:anteriores|ayer|antes)/.test(plano)) return null;
    const atras = vivas(s).filter((f) => f.dia < s.hoy).sort(porDiaYHora);
    if (!atras.length) return respuestaDe("No tienes nada atrasado. Todo lo de días anteriores está hecho.", { habilidad: "H04" });
    const propuestas = atras
      .slice(0, 5)
      .map((f, i) => proponer(s, "", i + 1, { accion: "mover", id: f.id, titulo: f.titulo, dia: s.hoy }, `Pasar «${cortar(f.titulo, 60)}» a hoy`))
      .filter((p): p is Propuesta => !!p);
    const lista = atras.slice(0, 5).map((f) => `· ${f.titulo} (${diaDicho(f.dia, s.hoy)})`);
    return respuestaDe(`Tienes ${plural(atras.length, "pendiente atrasado", "pendientes atrasados")}.\n${lista.join("\n")}${atras.length > 5 ? `\n…y ${atras.length - 5} más.` : ""}\nNinguno se mueve solo. Si quieres, paso a hoy los que me digas.`, {
      habilidad: "H04",
      fichas: atras.slice(0, 8).map((f) => f.id),
      propuestas,
    });
  },
};

const H05: Habilidad = {
  id: "H05",
  nombre: "Mi día más libre",
  para: "De los próximos siete días, cuál tiene menos pendientes y cuál más.",
  ejemplo: "¿Cuál es mi día más libre?",
  grupo: "Tu día",
  hacer: (s, _f, plano) => {
    if (!/\bdia (?:mas )?(?:libre|tranquilo|ligero|cargado|pesado|ocupado|lleno)\b|^cuando (?:tengo|hay) (?:tiempo|espacio|un hueco)(?: libre)?$/.test(plano)) return null;
    const dias = Array.from({ length: 7 }, (_, i) => sumarDias(s.hoy, i)).map((d) => ({ dia: d, n: vivas(s).filter((f) => f.dia === d).length }));
    const libre = [...dias].sort((a, b) => a.n - b.n || (a.dia < b.dia ? -1 : 1))[0]!;
    const cargado = [...dias].sort((a, b) => b.n - a.n || (a.dia < b.dia ? -1 : 1))[0]!;
    if (cargado.n === 0) return respuestaDe("Los próximos siete días están libres: no tienes ningún pendiente.", { habilidad: "H05" });
    const textoLibre = libre.n === 0 ? `${mayuscula(diaDicho(libre.dia, s.hoy))} está libre` : `${mayuscula(diaDicho(libre.dia, s.hoy))} es el más libre, con ${plural(libre.n, "pendiente", "pendientes")}`;
    return respuestaDe(`${textoLibre}. El más cargado es ${diaDicho(cargado.dia, s.hoy)}, con ${plural(cargado.n, "pendiente", "pendientes")}.`, {
      habilidad: "H05",
      fichas: vivas(s).filter((f) => f.dia === cargado.dia).sort(porDiaYHora).slice(0, 8).map((f) => f.id),
    });
  },
};

/** Los plazos que hay en todo lo guardado, de hoy en adelante, cada uno con su fuente. */
export function plazosGuardados(s: Saber, hastaDias = 90): { dia: string; frase: string; cadaAnio: boolean; cita: Omit<Cita, "n"> }[] {
  const salida: { dia: string; frase: string; cadaAnio: boolean; cita: Omit<Cita, "n"> }[] = [];
  const tope = sumarDias(s.hoy, hastaDias);
  const poner = (texto: string, cita: (frase: string) => Omit<Cita, "n">): void => {
    for (const p of plazosDe(texto, s.hoy)) if (p.dia >= s.hoy && p.dia <= tope && !salida.some((x) => x.dia === p.dia && x.frase === p.frase)) salida.push({ ...p, cita: cita(p.frase) });
  };
  const papel = new Map(s.papeles.map((p) => [p.id, p]));
  for (const t of s.trozos) {
    const p = papel.get(t.papel);
    if (p) poner(t.texto, (frase) => citaDePapel(p, t.pagina, frase, t.texto));
  }
  for (const r of s.recuerdos) poner(r.texto, () => ({ clase: "recuerdo", id: r.id, titulo: "Tus recuerdos", pagina: null, frase: r.texto, texto: r.texto, certeza: r.certeza }));
  for (const a of s.apuntes) poner(a.texto, (frase) => ({ clase: "nota", id: a.id, titulo: "Tus notas", pagina: null, frase, texto: a.texto, certeza: 10_000 }));
  return salida.sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0));
}

const H06: Habilidad = {
  id: "H06",
  nombre: "Lo que vence pronto",
  para: "Las fechas de tus papeles, recuerdos y notas que se acercan.",
  ejemplo: "¿Qué vence pronto?",
  grupo: "Tus papeles",
  hacer: (s, _f, plano) => {
    if (!/^(?:que|cuales?) (?:cosas? )?(?:se )?(?:me )?(?:vence|vencen|caduca|caducan)(?: pronto| este mes| esta semana)?$|^(?:mis )?(?:proximos )?vencimientos$|^(?:mis )?(?:proximos pagos|fechas importantes|proximas fechas)$|^que (?:fechas|pagos) (?:se )?(?:vienen|vienen pronto|tengo cerca)$/.test(plano)) return null;
    const plazos = plazosGuardados(s);
    if (!plazos.length) return respuestaDe(`${NO_LO_ENCONTRE} No veo fechas de vencimiento en tus papeles, recuerdos o notas para los próximos tres meses.`, { habilidad: "H06", certeza: null });
    const c = citador();
    const renglones = plazos.slice(0, 6).map((p) => `· ${mayuscula(diaDicho(p.dia, s.hoy))}, ${faltaDicha(s.hoy, p.dia)}: ${cortar(p.frase, 90).replace(/[.\s]+$/, "")} ${c.marca(p.cita)}`);
    const conPapel = plazos.find((p) => p.cita.clase === "papel");
    return respuestaDe(`Lo más cercano ${faltaDicha(s.hoy, plazos[0]!.dia) === "es hoy" ? "es hoy" : `es ${diaDicho(plazos[0]!.dia, s.hoy)}`}.\n${renglones.join("\n")}${plazos.length > 6 ? `\n…y ${plazos.length - 6} más.` : ""}`, {
      habilidad: "H06",
      citas: c.citas,
      certeza: nivelDe(Math.min(...c.citas.map((x) => x.certeza))),
      sugerencias: conPapel ? [`Saca pendientes de ${conPapel.cita.titulo}`] : [],
    });
  },
};

const H07: Habilidad = {
  id: "H07",
  nombre: "Buscar en todo",
  para: "Busca una palabra o una idea en tus papeles, notas, recuerdos y pendientes.",
  ejemplo: "Busca garantía",
  grupo: "Tus papeles",
  hacer: (s, frase, plano) => {
    const m = /^(?:busca|buscar|buscame|encuentra|encuentrame|muestrame lo de|donde dice|donde esta|donde quedo|donde puse|donde guarde|donde aparece)\s+(?:lo de |lo que dice de |sobre |algo de |en todo )?(.+)$/.exec(plano);
    if (!m) return null;
    const buscado = frase.normalize("NFC").trim().slice(-m[1]!.length).replace(/[?¿.!]+$/, "");
    const fuentes = buscarFuentes(s, buscado, 6);
    if (!fuentes.length) return respuestaDe(`${NO_LO_ENCONTRE} Busqué «${cortar(buscado, 60)}» en tus papeles, notas, recuerdos y pendientes.`, { habilidad: "H07" });
    const renglones = fuentes.map((c) => `· ${cortar(c.frase, 110)} [c${c.n}]`);
    return respuestaDe(`Encontré ${plural(fuentes.length, "lugar", "lugares")} donde aparece.\n${renglones.join("\n")}`, { habilidad: "H07", citas: fuentes, certeza: nivelDe(Math.min(...fuentes.map((c) => c.certeza))), fichas: fuentes.filter((c) => c.clase === "pendiente").map((c) => c.id) });
  },
};

const H08: Habilidad = {
  id: "H08",
  nombre: "Resumen de un papel",
  para: "De qué trata un papel y qué datos trae.",
  ejemplo: "Resume mi póliza",
  grupo: "Tus papeles",
  mejorConClaude: true,
  hacer: (s, frase, plano) => {
    if (!/^(?:resume|resumeme|resumen de|resumen del|hazme un resumen de|hazme un resumen del|de que (?:trata|habla|va)|que dice|explicame|explica)\b/.test(plano)) return null;
    const papel = papelNombrado(s, frase);
    if (!papel) return /\b(?:papel|documento|archivo|contrato|poliza|recibo|pdf|foto)\b/.test(plano) || s.papeles.length ? faltaElPapel(s, "H08", "Resume") : null;
    const paginas = paginasDe(s, papel.id);
    const c = citador();
    const primeras = frasesDe(paginas[0]?.texto ?? "").filter((f) => f.length > 25).slice(0, 2);
    const partes = primeras.map((f) => `${cortar(f, 200)} ${c.marca(citaDePapel(papel, paginas[0]!.pagina, f, paginas[0]!.texto))}`);
    const datos = datosDePapel(s, papel);
    for (const clase of ["fecha", "monto"] as const) {
      const suyos = datos.filter((d) => d.clase === clase).slice(0, 3);
      if (suyos.length) partes.push(`${NOMBRE_DE_DATO[clase][suyos.length === 1 ? 0 : 1]}: ${suyos.map((d) => `${textoDeDato(d)} ${c.marca(citaDePapel(papel, d.pagina, d.frase))}`).join(", ")}.`);
    }
    if (!partes.length) return respuestaDe(`«${papel.titulo}» está guardado, pero no tiene texto que pueda resumir.`, { habilidad: "H08", ir: { a: "papel", id: papel.id, rotulo: "Abrir el papel" } });
    return respuestaDe(`«${papel.titulo}» tiene ${plural(papel.paginas, "página", "páginas")}. Empieza así:\n${partes.join("\n")}`, {
      habilidad: "H08",
      citas: c.citas,
      certeza: nivelDe(papel.certeza),
      sugerencias: [`Datos clave de ${papel.titulo}`, `Saca pendientes de ${papel.titulo}`],
      ir: { a: "papel", id: papel.id, rotulo: "Abrir el papel" },
      nota: "Es un resumen hecho con reglas: las primeras frases y los datos. Con Claude conectado lo explico con mis palabras.",
    });
  },
};

const H09: Habilidad = {
  id: "H09",
  nombre: "Datos clave de un papel",
  para: "Fechas, cantidades, teléfonos, correos y folios, cada uno con su página.",
  ejemplo: "Datos clave de mi póliza",
  grupo: "Tus papeles",
  hacer: (s, frase, plano) => {
    if (!/\bdatos? (?:clave|importantes?|principales|duros)\b|^(?:saca|sacame|dame|dime) (?:los |las )?(?:datos|fechas|cantidades|telefonos|montos)\b|^que (?:datos|fechas|cantidades|telefonos) (?:tiene|trae|hay en)\b/.test(plano)) return null;
    const papel = papelNombrado(s, frase);
    if (!papel) return faltaElPapel(s, "H09", "Datos clave de");
    const datos = datosDePapel(s, papel);
    if (!datos.length) return respuestaDe(`En «${papel.titulo}» no encontré fechas, cantidades de dinero, teléfonos, correos ni folios.`, { habilidad: "H09", ir: { a: "papel", id: papel.id, rotulo: "Abrir el papel" } });
    const c = citador();
    const renglones: string[] = [];
    for (const clase of ["fecha", "monto", "telefono", "correo", "folio"] as const) {
      const suyos = datos.filter((d) => d.clase === clase).slice(0, 6);
      if (suyos.length) renglones.push(`${NOMBRE_DE_DATO[clase][suyos.length === 1 ? 0 : 1]}: ${suyos.map((d) => `${textoDeDato(d)} ${c.marca(citaDePapel(papel, d.pagina, d.frase))}`).join(", ")}`);
    }
    return respuestaDe(`«${papel.titulo}» trae ${plural(datos.length, "dato", "datos")}.\n${renglones.join("\n")}`, { habilidad: "H09", citas: c.citas, certeza: nivelDe(papel.certeza), sugerencias: [`Saca pendientes de ${papel.titulo}`], ir: { a: "papel", id: papel.id, rotulo: "Abrir el papel" } });
  },
};

const H10: Habilidad = {
  id: "H10",
  nombre: "Comparar dos papeles",
  para: "Qué datos cambian de un papel a otro.",
  ejemplo: "Compara mi póliza con la cotización",
  grupo: "Tus papeles",
  mejorConClaude: true,
  hacer: (s, frase, plano) => {
    if (!/^(?:compara|comparame|comparar)\b|^(?:que |cuales? )?diferencias? (?:hay )?entre\b|^en que (?:se diferencian|cambian|cambia)\b|^que cambio entre\b/.test(plano)) return null;
    const [a, b] = papelesNombrados(s, frase);
    if (!a || !b) return respuestaDe(s.papeles.length < 2 ? "Para comparar hacen falta dos papeles guardados." : `Dime los dos papeles que comparo. Tienes: ${enLista(s.papeles.slice(0, 5).map((p) => `«${p.titulo}»`))}.`, { habilidad: "H10", ir: s.papeles.length < 2 ? { a: "biblioteca", rotulo: "Ir a Biblioteca" } : null });
    const da = datosDePapel(s, a);
    const db = datosDePapel(s, b);
    const c = citador();
    const renglones: string[] = [];
    for (const clase of ["fecha", "monto", "telefono", "correo", "folio"] as const) {
      const soloA = da.filter((d) => d.clase === clase && !db.some((x) => x.clase === clase && x.valor === d.valor)).slice(0, 3);
      const soloB = db.filter((d) => d.clase === clase && !da.some((x) => x.clase === clase && x.valor === d.valor)).slice(0, 3);
      if (!soloA.length && !soloB.length) continue;
      const lado = (papel: PapelSabido, suyos: typeof soloA): string => (suyos.length ? suyos.map((d) => `${textoDeDato(d)} ${c.marca(citaDePapel(papel, d.pagina, d.frase))}`).join(", ") : "no trae");
      renglones.push(`${NOMBRE_DE_DATO[clase][1]} — en «${cortar(a.titulo, 30)}»: ${lado(a, soloA)}; en «${cortar(b.titulo, 30)}»: ${lado(b, soloB)}.`);
    }
    const iguales = da.filter((d) => db.some((x) => x.clase === d.clase && x.valor === d.valor)).length;
    if (!renglones.length) return respuestaDe(`No encontré datos distintos entre «${a.titulo}» y «${b.titulo}»${iguales ? `: comparten ${plural(iguales, "dato", "datos")}` : ""}.`, { habilidad: "H10" });
    return respuestaDe(`Esto es lo que cambia entre los dos${iguales ? ` (comparten ${plural(iguales, "dato", "datos")})` : ""}.\n${renglones.join("\n")}`, {
      habilidad: "H10",
      citas: c.citas,
      certeza: nivelDe(Math.min(a.certeza, b.certeza)),
      nota: "Comparé fechas, cantidades, teléfonos, correos y folios. Con Claude conectado también comparo lo que dicen las cláusulas.",
    });
  },
};

const VERBO_DE_PLAZO: [RegExp, string][] = [
  [/\b(pag\w+|cuota|mensualidad|abono|corte)\b/, "Pagar"],
  [/\b(renov\w+)\b/, "Renovar"],
  [/\b(cumple\w*|aniversario)\b/, "Felicitar"],
  [/\b(cita|consulta)\b/, "Ir a"],
];

/** Los pendientes que se pueden proponer a partir de los plazos de un papel. Nunca llevan hora: el papel no la dice. */
export function propuestasDePapel(s: Saber, papel: PapelSabido, clave: string): Propuesta[] {
  const salida: Propuesta[] = [];
  const vistos = new Set<string>();
  for (const p of paginasDe(s, papel.id))
    for (const plazo of plazosDe(p.texto, s.hoy)) {
      if (plazo.dia < s.hoy || vistos.has(plazo.dia) || salida.length >= 5) continue;
      vistos.add(plazo.dia);
      const plano = textoPlano(plazo.frase);
      const verbo = VERBO_DE_PLAZO.find(([forma]) => forma.test(plano))?.[1] ?? "Revisar";
      const titulo = cortar(`${verbo}: ${papel.titulo}`, 100);
      // Si ya hay un pendiente igual ese día, no se propone otra vez.
      if (s.fichas.some((f) => !f.hecha && f.dia === plazo.dia && textoPlano(f.titulo) === textoPlano(titulo))) continue;
      const propuesta = proponer(s, clave, salida.length + 1, { accion: "pendiente", titulo, dia: plazo.dia, aviso: null }, `${titulo} — ${diaDicho(plazo.dia, s.hoy)}`, "papel", `${textoDeFuente({ titulo: papel.titulo, pagina: papel.paginas > 1 ? p.pagina : null })}: «${cortar(plazo.frase, 90)}»`);
      if (propuesta) salida.push(propuesta);
    }
  return salida;
}

const H11: Habilidad = {
  id: "H11",
  nombre: "Pendientes desde un papel",
  para: "Lee las fechas de un papel y te propone un pendiente para cada una.",
  ejemplo: "Saca pendientes de mi póliza",
  grupo: "Tus papeles",
  hacer: (s, frase, plano, clave) => {
    if (!/^(?:saca|sacame|crea|creame|haz|hazme|genera|pon|ponme|arma)\w* (?:los |unos |mis )?(?:pendientes|recordatorios|avisos)(?: de| del| desde| con| para)\b/.test(plano)) return null;
    const papel = papelNombrado(s, frase);
    if (!papel) return faltaElPapel(s, "H11", "Saca pendientes de");
    // Un papel que trae órdenes para un asistente no es de fiar: de él no sale ninguna propuesta.
    if (paginasDe(s, papel.id).some((p) => traeOrdenes(p.texto)))
      return respuestaDe(`${AVISO_DE_ORDENES} Por eso no te propongo pendientes de «${papel.titulo}». Si confías en él, dime el pendiente tú y lo dejo listo.`, { habilidad: "H11", ir: { a: "papel", id: papel.id, rotulo: "Abrir el papel" } });
    const propuestas = propuestasDePapel(s, papel, clave);
    if (!propuestas.length) return respuestaDe(`En «${papel.titulo}» no encontré fechas de vencimiento que vengan en camino, así que no hay nada que proponer.`, { habilidad: "H11", ir: { a: "papel", id: papel.id, rotulo: "Abrir el papel" } });
    return respuestaDe(`Encontré ${plural(propuestas.length, "fecha", "fechas")} en «${papel.titulo}». Te propongo ${propuestas.length === 1 ? "este pendiente" : "estos pendientes"}; no guardo ninguno hasta que digas que sí.`, {
      habilidad: "H11",
      propuestas,
      nota: "Estas propuestas salieron de un papel, no de algo que tú pediste palabra por palabra. Revísalas antes de aprobar. No llevan hora porque el papel no la dice.",
    });
  },
};

const H12: Habilidad = {
  id: "H12",
  nombre: "Hacer una lista",
  para: "Convierte lo que dictes en una lista con casillas y la guarda como nota.",
  ejemplo: "Haz una lista: leche, pan y huevos",
  grupo: "Tu memoria",
  hacer: (s, frase, plano, clave) => {
    const m = /^(?:haz|hazme|crea|creame|arma|armame|anota|anotame|apunta|apuntame)\s+(?:una |la |mi )?lista(?:\s+(?:de|del|para)\s+([^:]{2,40}?))?\s*(?::|\bcon\b)\s*(.+)$/.exec(plano);
    if (!m) return null;
    const original = frase.normalize("NFC").trim();
    const cuerpo = original.slice(original.length - m[2]!.length);
    const cosas = cuerpo
      .split(/\s*(?:,|;|\n|\s+y\s+|\s+e\s+(?=[ih]))\s*/)
      .map((c) => c.replace(/[.!]+$/, "").trim())
      .filter(Boolean)
      .slice(0, 40);
    if (cosas.length < 2) return respuestaDe("Dime al menos dos cosas, separadas por comas. Por ejemplo: «Haz una lista: leche, pan y huevos».", { habilidad: "H12" });
    const nombre = m[1] ? (/lista\s+(?:de|del|para)\s+([^:]+?)\s*(?::|\bcon\b)/i.exec(original)?.[1]?.trim() ?? m[1]) : null;
    const texto = `${nombre ? `Lista de ${nombre}` : "Lista"}\n${cosas.map((c) => `☐ ${mayuscula(c)}`).join("\n")}`;
    const propuesta = proponer(s, clave, 1, { accion: "nota", texto }, `Guardar una nota con ${cosas.length} cosas`);
    return respuestaDe(`Armé la lista con ${cosas.length} cosas:\n${cosas.map((c) => `☐ ${mayuscula(c)}`).join("\n")}`, { habilidad: "H12", propuestas: propuesta ? [propuesta] : [] });
  },
};

const H13: Habilidad = {
  id: "H13",
  nombre: "Cuenta regresiva",
  para: "Cuántos días faltan para una fecha, una fiesta o algo tuyo.",
  ejemplo: "¿Cuánto falta para Navidad?",
  grupo: "Cuentas",
  hacer: (s, frase, plano) => {
    const m = /^(?:cuanto|cuantos dias|cuantas semanas|cuanto tiempo) (?:falta|faltan|queda|quedan) (?:para|pa)\s+(.+)$/.exec(plano);
    if (!m) return null;
    const original = frase.normalize("NFC").trim().replace(/[?¿.!]+$/, "");
    const objetivo = original.slice(original.length - m[1]!.replace(/[?¿.!]+$/, "").length);
    const dia = diaNombrado(s, objetivo);
    if (dia) return respuestaDe(`Para ${dia === sumarDias(s.hoy, 1) || dia === s.hoy ? diaDicho(dia, s.hoy) : `el ${textoDeDiaHablado(dia)}`} ${faltaDicha(s.hoy, dia, true)}. Cae en ${diaDeLaSemana(dia)}.`, { habilidad: "H13" });
    // Algo tuyo: primero un pendiente con ese nombre; después una fecha en tus papeles, recuerdos o notas.
    const ficha = responder({ cual: "cuando", buscado: textoPlano(objetivo).replace(/\b(?:el|la|los|las|mi|mis|de|del|al)\b/g, " ").replace(/\s+/g, " ").trim() }, s.fichas, s.ahora, s.zona);
    const suya = ficha.fichas[0] ? s.fichas.find((f) => f.id === ficha.fichas[0]) : undefined;
    if (suya && !ficha.sinDatos) {
      const cerca = Math.abs(diasDeUnDiaAOtro(s.hoy, suya.dia)) <= 1;
      return respuestaDe(cerca ? `${suya.titulo} es ${diaDicho(suya.dia, s.hoy)}${conHora(suya, s.zona)}.` : `Para ${suya.titulo} ${faltaDicha(s.hoy, suya.dia, true)}: es ${diaDicho(suya.dia, s.hoy)}${conHora(suya, s.zona)}.`, { habilidad: "H13", fichas: [suya.id] });
    }
    for (const c of buscarFuentes(s, objetivo, 4, ["recuerdo", "papel", "nota"])) {
      const fechas = fechasDe(c.frase, s.hoy);
      const f = fechas.find((x) => x.valor >= s.hoy) ?? fechas[0];
      if (!f) continue;
      const proxima = f.valor >= s.hoy ? f.valor : (proximaVez(Number(f.valor.slice(5, 7)), Number(f.valor.slice(8, 10)), s.hoy) ?? f.valor);
      const repetida = proxima !== f.valor;
      return respuestaDe(`${mayuscula(faltaDicha(s.hoy, proxima))}: ${repetida ? "la próxima vez que cae es" : "es"} el ${textoDeDiaHablado(proxima)} [c1].`, { habilidad: "H13", citas: [{ ...c, n: 1 }], certeza: repetida || f.anioSupuesto ? "probable" : nivelDe(c.certeza) });
    }
    return respuestaDe(`${NO_LO_ENCONTRE} No sé qué día es «${cortar(objetivo, 50)}». Dime la fecha y hago la cuenta.`, { habilidad: "H13" });
  },
};

const UNIDAD_DE_PLAZO: Record<string, "dias" | "semanas" | "meses" | "anios"> = { dia: "dias", dias: "dias", semana: "semanas", semanas: "semanas", mes: "meses", meses: "meses", ano: "anios", anos: "anios" };
const UNIDAD_ESCRITA: Record<string, string> = { dia: "día", dias: "días", ano: "año", anos: "años" };
const escrita = (u: string): string => UNIDAD_ESCRITA[u] ?? u;

const H14: Habilidad = {
  id: "H14",
  nombre: "Calculadora de fechas",
  para: "Qué día será en 45 días, en qué cae una fecha, cuántos días hay entre dos.",
  ejemplo: "¿Qué día será en 45 días?",
  grupo: "Cuentas",
  hacer: (s, frase, plano) => {
    let m = /^(?:que (?:dia|fecha) (?:sera|es|seria|cae|caera)|cuando (?:es|sera|seria)) (?:en|dentro de) (\d{1,4}) (dias?|semanas?|mes|meses|anos?)$/.exec(plano);
    if (m) {
      const dia = diaConPlazo(s.hoy, Number(m[1]), UNIDAD_DE_PLAZO[m[2]!]!);
      return respuestaDe(`En ${m[1]} ${escrita(m[2]!)} será ${diaCompleto(dia).toLowerCase()}.`, { habilidad: "H14" });
    }
    m = /^(?:que (?:dia|fecha) (?:fue|era)) hace (\d{1,4}) (dias?|semanas?|mes|meses|anos?)$/.exec(plano);
    if (m) {
      const dia = diaConPlazo(s.hoy, -Number(m[1]), UNIDAD_DE_PLAZO[m[2]!]!);
      return respuestaDe(`Hace ${m[1]} ${escrita(m[2]!)} fue ${diaCompleto(dia).toLowerCase()}.`, { habilidad: "H14" });
    }
    if (/^cuantos dias (?:hay |pasan |faltan )?(?:entre|del?|desde)\b/.test(plano)) {
      const fechas = fechasDe(frase, s.hoy);
      const desde = fechas[0]?.valor ?? (/\b(?:hoy|aqui|ahora)\b/.test(plano) ? s.hoy : null);
      const hasta = fechas.length >= 2 ? fechas[1]!.valor : fechas.length === 1 && /\b(?:hoy|aqui|ahora)\b/.test(plano) ? fechas[0]!.valor : null;
      const inicio = fechas.length >= 2 ? desde : hasta ? s.hoy : null;
      if (!inicio || !hasta) return respuestaDe("Dime las dos fechas completas. Por ejemplo: «¿Cuántos días hay entre el 3 de marzo y el 20 de abril?».", { habilidad: "H14" });
      const n = Math.abs(diasDeUnDiaAOtro(inicio, hasta));
      return respuestaDe(`Entre ${diaDicho(inicio, s.hoy)} y ${diaDicho(hasta, s.hoy)} hay ${plural(n, "día", "días")}${n >= 14 ? ` (${Math.floor(n / 7)} semanas${n % 7 ? ` y ${plural(n % 7, "día", "días")}` : ""})` : ""}.`, { habilidad: "H14" });
    }
    m = /^(?:en )?que (?:dia|dia de la semana) (?:cae|es|sera|caera|fue|cayo) (?:el |la )?(.+)$/.exec(plano);
    if (m) {
      const dia = diaNombrado(s, frase.normalize("NFC").replace(/[?¿.!]+/g, " "));
      if (!dia) return null;
      const n = diasDeUnDiaAOtro(s.hoy, dia);
      return respuestaDe(`${diaCompleto(dia)}: ${n < 0 ? "cayó" : "cae"} en ${diaDeLaSemana(dia)}${n === 0 ? " y es hoy" : n > 0 ? `; ${faltaDicha(s.hoy, dia)}` : ""}.`, { habilidad: "H14" });
    }
    return null;
  },
};

const H15: Habilidad = {
  id: "H15",
  nombre: "Cuentas y porcentajes",
  para: "Porcentajes, propinas, dividir la cuenta y operaciones.",
  ejemplo: "¿Cuánto es 15% de 2,400?",
  grupo: "Cuentas",
  hacer: (_s, frase) => {
    const c = cuentaDe(frase);
    return c ? respuestaDe(c.texto, { habilidad: "H15" }) : null;
  },
};

const H16: Habilidad = {
  id: "H16",
  nombre: "Convertir unidades",
  para: "Kilómetros a millas, kilos a libras, grados, litros y más.",
  ejemplo: "Convierte 5 km a millas",
  grupo: "Cuentas",
  hacer: (_s, frase) => {
    const c = conversionDe(frase);
    return c ? respuestaDe(c.texto, { habilidad: "H16" }) : null;
  },
};

const H17: Habilidad = {
  id: "H17",
  nombre: "Cómo voy con mis hábitos",
  para: "Cómo va la semana de cada hábito y qué falta.",
  ejemplo: "¿Cómo voy con mis hábitos?",
  grupo: "Tu avance",
  hacer: (s, _f, plano) => {
    if (!/^como (?:voy|vamos|ando) (?:con|en) (?:mis |los )?(?:habitos|rutinas?)$|^(?:mis habitos|mi semana de habitos|resumen de (?:mis )?habitos)$/.test(plano)) return null;
    if (!s.habitos.length) return respuestaDe("Todavía no tienes hábitos. Crea uno en Plan y aquí te digo cómo vas cada semana.", { habilidad: "H17", ir: { a: "habitos", rotulo: "Ir a mis hábitos" } });
    const marcados = diasMarcados(s.marcas);
    const estados = s.habitos.map((h) => ({ h, e: estadoDeHabito(h, marcados.get(h.id) ?? new Set(), s.hoy, h.creadoEl) }));
    const cumplidos = estados.filter((x) => x.e.cumplida).length;
    const renglones = estados.slice(0, 8).map(({ h, e }) => {
      const falta = textoDeFalta(e);
      return `· ${h.nombre} (${textoDeRitmo(h)}): ${textoDeSemana(e)}${falta ? `. ${falta}` : ""}`;
    });
    return respuestaDe(`Esta semana llevas ${cumplidos} de ${plural(estados.length, "hábito cumplido", "hábitos cumplidos")}.\n${renglones.join("\n")}`, { habilidad: "H17", ir: { a: "habitos", rotulo: "Ver mis hábitos" } });
  },
};

const H18: Habilidad = {
  id: "H18",
  nombre: "Cómo voy con mis metas",
  para: "El avance de cada meta y cuánto falta.",
  ejemplo: "¿Cómo voy con mis metas?",
  grupo: "Tu avance",
  hacer: (s, _f, plano) => {
    if (!/^como (?:voy|vamos|ando) (?:con|en) (?:mis |las )?metas$|^(?:mis metas|avance de (?:mis )?metas|resumen de (?:mis )?metas)$/.test(plano)) return null;
    if (!s.metas.length) return respuestaDe("Todavía no tienes metas. Crea una en Plan y aquí te digo cómo va.", { habilidad: "H18", ir: { a: "metas", rotulo: "Ir a mis metas" } });
    const renglones = s.metas.slice(0, 8).map((m) => {
      const a = avanceDe(m);
      if (!a.conDatos) return `· ${m.nombre}: sin datos todavía (objetivo ${m.fin} ${m.unidad})`;
      const dias = diasDeUnDiaAOtro(s.hoy, m.corte);
      return `· ${m.nombre}: ${a.porcentaje}% (${m.valor} de ${m.fin} ${m.unidad})${a.lograda ? ". ¡Lograda!" : `. Faltan ${a.faltan} ${m.unidad}${dias >= 0 ? ` y quedan ${plural(dias, "día", "días")}` : ""}.`}`;
    });
    const logradas = s.metas.filter((m) => avanceDe(m).lograda).length;
    return respuestaDe(`Tienes ${plural(s.metas.length, "meta", "metas")}${logradas ? `, ${logradas === 1 ? "1 ya lograda" : `${logradas} ya logradas`}` : ""}.\n${renglones.join("\n")}`, { habilidad: "H18", ir: { a: "metas", rotulo: "Ver mis metas" } });
  },
};

const NOMBRE_DE_FUENTE = { dicho: "me lo dijiste", papel: "salió de un papel", apunte: "salió de una nota", deducido: "lo deduje" } as const;

const H19: Habilidad = {
  id: "H19",
  nombre: "Qué sabes de mí",
  para: "Todo lo que Nemi recuerda, con su fuente y qué tan seguro es.",
  ejemplo: "¿Qué sabes de mí?",
  grupo: "Tu memoria",
  hacer: (s, _f, plano) => {
    if (!/^que (?:sabes|recuerdas|tienes guardado|has aprendido|te he dicho|conoces) (?:de|sobre|acerca de) mi$|^que (?:recuerdas|te he dicho|tienes en tu memoria)$|^(?:mis recuerdos|tu memoria|que hay en tu memoria)$/.test(plano)) return null;
    if (!s.recuerdos.length) return respuestaDe("Todavía no recuerdo nada de ti. Dime «recuerda que…» y lo guardo con tu permiso.", { habilidad: "H19", sugerencias: ["Recuerda que mi talla de camisa es mediana"] });
    const renglones = s.recuerdos.slice(0, 8).map((r, i) => `· ${r.texto} [c${i + 1}] — ${NOMBRE_DE_FUENTE[r.fuente]} · ${NOMBRE_DE_NIVEL[nivelDe(r.certeza)].toLowerCase()}`);
    const citas: Cita[] = s.recuerdos.slice(0, 8).map((r, i) => ({ n: i + 1, clase: "recuerdo", id: r.id, titulo: "Tus recuerdos", pagina: null, frase: r.texto, texto: r.texto, certeza: r.certeza }));
    return respuestaDe(`Recuerdo ${plural(s.recuerdos.length, "cosa", "cosas")} de ti.\n${renglones.join("\n")}${s.recuerdos.length > 8 ? `\n…y ${s.recuerdos.length - 8} más.` : ""}`, { habilidad: "H19", citas, ir: { a: "recuerdos", rotulo: "Ver y corregir mis recuerdos" } });
  },
};

const H20: Habilidad = {
  id: "H20",
  nombre: "Prepárame para mañana",
  para: "Lo de mañana, a qué hora empieza y lo que conviene dejar listo hoy.",
  ejemplo: "Prepárame para mañana",
  grupo: "Tu día",
  hacer: (s, _f, plano) => {
    if (!/^(?:preparame|prepara|prepararme|alistame)(?: todo)? (?:para|pa) manana$|^como (?:viene|pinta|esta|se ve) manana$|^que (?:necesito|ocupo|debo tener listo) (?:para )?manana$/.test(plano)) return null;
    const manana = sumarDias(s.hoy, 1);
    const suyas = vivas(s).filter((f) => f.dia === manana).sort(porDiaYHora);
    const partes: string[] = [];
    if (!suyas.length) partes.push(`Mañana, ${textoDeDiaHablado(manana)}, no tienes pendientes.`);
    else {
      const primera = suyas.find((f) => f.aviso);
      partes.push(`Mañana, ${textoDeDiaHablado(manana)}, tienes ${plural(suyas.length, "pendiente", "pendientes")}${primera ? `. El primero con hora es ${primera.titulo},${conHora(primera, s.zona)}` : ", ninguno con hora"}.`);
      partes.push(suyas.slice(0, 5).map((f) => `· ${f.titulo}${conHora(f, s.zona)}`).join("\n"));
    }
    const deHoy = vivas(s).filter((f) => f.dia === s.hoy).length;
    const atras = vivas(s).filter((f) => f.dia < s.hoy).length;
    if (deHoy || atras) partes.push(`Hoy todavía ${deHoy === 1 ? "queda 1" : `quedan ${deHoy}`}${atras ? ` y hay ${atras} de días anteriores` : ""}. Lo que no hagas hoy no se mueve solo.`);
    const marcados = diasMarcados(s.marcas);
    const tocan = s.habitos.filter((h) => estadoDeHabito(h, marcados.get(h.id) ?? new Set(), manana, h.creadoEl).tocaHoy && diaDeSemanaDe(manana) >= 1);
    if (tocan.length) partes.push(`De tus hábitos, mañana toca ${enLista(tocan.slice(0, 4).map((h) => h.nombre))}.`);
    const plazo = plazosGuardados(s, 3)[0];
    const c = citador();
    if (plazo) partes.push(`Ojo: ${diaDicho(plazo.dia, s.hoy)} hay una fecha en lo que guardaste: ${cortar(plazo.frase, 90)} ${c.marca(plazo.cita)}`);
    return respuestaDe(partes.join("\n"), { habilidad: "H20", fichas: suyas.slice(0, 8).map((f) => f.id), citas: c.citas, certeza: c.citas.length ? nivelDe(c.citas[0]!.certeza) : null, sugerencias: atras ? ["¿Qué tengo atrasado?"] : [] });
  },
};

const DIAS_DE_RUTINA = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"] as const;
const UN_DIA = "(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)";
const numeroDeDia = (nombre: string): number => DIAS_DE_RUTINA.findIndex((d) => textoPlano(d) === textoPlano(nombre)) + 1;

/**
 * Una rutina partida por día de la semana (1 = lunes): del renglón que nombra un día al siguiente que nombra otro.
 * «Lunes y jueves: pecho» vale para los dos. Lo que viene antes del primer día no es de ninguno.
 */
export function rutinaPorDia(texto: string): Map<number, string[]> {
  const salida = new Map<number, string[]>();
  let actuales: number[] = [];
  const cabeza = new RegExp(`^${UN_DIA}((?:\\s*(?:,|/|y|e)\\s*${UN_DIA})*)\\b[\\s:.\\-–—]*(.*)$`, "i");
  for (const crudo of texto.split(/\n+/)) {
    const renglon = crudo.replace(/\s+/g, " ").trim();
    if (!renglon) continue;
    const m = cabeza.exec(renglon);
    if (m) {
      const nombres = [m[1]!, ...(m[2] ?? "").split(/\s*(?:,|\/|\by\b|\be\b)\s*/).filter(Boolean)];
      actuales = [...new Set(nombres.map(numeroDeDia).filter((n) => n > 0))];
      const resto = (m[m.length - 1] ?? "").trim();
      for (const d of actuales) salida.set(d, [...(salida.get(d) ?? []), ...(resto ? [resto] : [])]);
    } else for (const d of actuales) salida.get(d)!.push(renglon);
  }
  return salida;
}

const H21: Habilidad = {
  id: "H21",
  nombre: "Tu rutina del gym",
  para: "Lo que te toca hoy, mañana o el día que digas, según la rutina que guardaste.",
  ejemplo: "¿Qué me toca hoy en el gym?",
  grupo: "Tus papeles",
  hacer: (s, _f, plano) => {
    if (!/^(?:que|cual|cuales|dime|muestrame|ensename)\b.*\b(?:gym|gimnasio|rutina|entrenamiento|entreno)\b|^(?:mi )?rutina(?: del? (?:gym|gimnasio))?(?: (?:de|del|para|para el))?(?: (?:hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo))?$/.test(plano)) return null;
    const rutinas = s.papeles.filter((p) => /\b(?:rutina|gym|gimnasio|entrenamiento)\b/.test(textoPlano(p.titulo)) || claseDePapel(paginasDe(s, p.id).map((x) => x.texto).join("\n")) === "rutina");
    if (!rutinas.length) return respuestaDe("Todavía no has guardado tu rutina. Tómale una foto o escríbela en Biblioteca y te digo qué toca cada día.", { habilidad: "H21", ir: { a: "biblioteca", rotulo: "Ir a Biblioteca" } });
    // La más reciente manda.
    const papel = [...rutinas].sort((a, b) => (a.dia < b.dia ? 1 : -1))[0]!;
    const paginas = paginasDe(s, papel.id);
    const texto = paginas.map((x) => x.texto).join("\n");
    const porDia = rutinaPorDia(texto);
    const c = citador();
    const citaDe = (frase: string): string => {
      const pagina = paginas.find((x) => x.texto.includes(frase)) ?? paginas[0];
      return c.marca(citaDePapel(papel, pagina?.pagina ?? 1, frase, pagina?.texto ?? texto));
    };
    const cierre = { habilidad: "H21", citas: c.citas, certeza: nivelDe(papel.certeza) } as const;
    if (!porDia.size) {
      const renglones = texto.split(/\n+/).map((r) => r.trim()).filter(Boolean).slice(0, 8);
      return respuestaDe(`«${papel.titulo}» no viene separada por días. Esto dice:\n${renglones.map((r) => `· ${cortar(r, 90)}`).join("\n")} ${citaDe(renglones[0] ?? texto)}`, cierre);
    }
    const nombrado = DIAS_DE_RUTINA.findIndex((d) => new RegExp(`\\b${textoPlano(d)}\\b`).test(plano));
    const esManana = nombrado < 0 && /\bmanana\b/.test(plano);
    const dia = nombrado >= 0 ? nombrado + 1 : esManana ? (diaDeSemanaDe(s.hoy) % 7) + 1 : diaDeSemanaDe(s.hoy);
    const cuando = nombrado >= 0 ? `El ${DIAS_DE_RUTINA[dia - 1]}` : esManana ? `Mañana, ${DIAS_DE_RUTINA[dia - 1]},` : `Hoy, ${DIAS_DE_RUTINA[dia - 1]},`;
    const toca = porDia.get(dia);
    const trae = [...porDia.keys()].sort((a, b) => a - b).map((d) => DIAS_DE_RUTINA[d - 1]!);
    if (!toca) return respuestaDe(`${cuando} no trae nada tu rutina. Trae: ${enLista(trae)}. ${citaDe(texto.split(/\n+/).find((r) => r.trim()) ?? texto)}`, { ...cierre, sugerencias: trae.slice(0, 3).map((d) => `¿Qué me toca el ${d} en el gym?`) });
    const renglones = toca.length ? toca.slice(0, 12).map((r) => `· ${cortar(r, 90)}`) : ["· (el papel no dice más)"];
    return respuestaDe(`${cuando} te toca, según «${papel.titulo}»:\n${renglones.join("\n")} ${citaDe(toca[0] ?? DIAS_DE_RUTINA[dia - 1]!)}`, cierre);
  },
};

/**
 * Lo que dice el compañero al abrir «Platicar»: saluda según la hora y cuenta cómo va el día (0.13.0, a pedido del
 * dueño: «Saludando y mi resumen»). Es lo mismo que contesta «¿Cómo viene mi día?», más la fecha más cercana de lo
 * guardado si cae en los próximos cuatro días. No guarda nada.
 */
export function saludoDelDia(s: Saber): { saludo: string; comienzo: string | null; texto: string; sugerencias: string[] } {
  const hora = horaLocal(s.ahora, s.zona);
  const saludo = hora < "12:00" ? "Buenos días" : hora < "19:00" ? "Buenas tardes" : "Buenas noches";
  const r = H01.hacer(s, "mi día", "mi dia", "saludo");
  const plazo = plazosGuardados(s, 4)[0];
  const ojo = plazo ? ` Ojo: ${diaDicho(plazo.dia, s.hoy)} hay una fecha en lo que guardaste: ${cortar(plazo.frase, 80).replace(/[.\s]+$/, "")}.` : "";
  // (0.14.0) En un «nuevo comienzo» (lunes, primero de mes, año nuevo) lo dice aparte, antes del resumen.
  return { saludo, comienzo: nuevoComienzo(s.hoy)?.frase ?? null, texto: `${r?.texto ?? ""}${ojo}`.trim(), sugerencias: (r?.sugerencias ?? []).slice(0, 3) };
}

/** Todas, en el orden en que se prueban: primero las que piden algo muy concreto. */
export const HABILIDADES: readonly Habilidad[] = [H16, H15, H14, H13, H12, H11, H10, H09, H08, H07, H06, H04, H05, H03, H20, H21, H01, H17, H18, H19, H02];

/** Las mismas, en el orden en que se enseñan en «Qué puedo hacer». */
export const HABILIDADES_EN_ORDEN: readonly Habilidad[] = [...HABILIDADES].sort((a, b) => (a.id < b.id ? -1 : 1));

/** La función que contesta una frase, si alguna la reconoce. */
export function habilidadPara(s: Saber, frase: string, plano: string, clave: string): Respuesta | null {
  for (const h of HABILIDADES) {
    const r = h.hacer(s, frase, plano, clave);
    if (!r) continue;
    // Las propuestas armadas sin clave (H04) la reciben aquí.
    return { ...r, propuestas: r.propuestas.map((p, i) => (p.id.startsWith(".p") ? { ...p, id: `${clave}.p${i + 1}` } : p)) };
  }
  return null;
}

export const esMejorConClaude = (id: string | null): boolean => !!id && !!HABILIDADES.find((h) => h.id === id)?.mejorConClaude;
