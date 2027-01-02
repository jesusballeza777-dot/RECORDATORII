// El cerebro de reglas del asistente: lo que contesta el compañero cuando no hay internet, cuando no hay llave de
// Claude o cuando la pregunta es una cuenta exacta que no conviene dejarle a un modelo. Decide qué pide una frase
// (una pregunta, un recuerdo, un olvido, una de las veinte funciones, un pendiente) y contesta solo con lo guardado.
// Nunca guarda: propone. Sin React, sin reloj y sin base.
import { horaLocal, sumarDias, textoDeDiaHablado } from "../dominio/fechas.ts";
import { textoPlano } from "../dominio/texto.ts";
import { abrirSesion, proponer as proponerCaptura, type Contexto } from "./captura.ts";
import { certezaDe, NO_LO_ENCONTRE, ordenarCitas } from "./certeza.ts";
import { leerCuando, limpiar, planoAlineado } from "./entender.ts";
import { AVISO_DE_ORDENES, pedidoProhibido, proponerAccion, revisarPropuesta, traeOrdenes, type AccionPropuesta, type Propuesta } from "./guardian.ts";
import { esMejorConClaude, HABILIDADES, habilidadPara } from "./habilidades.ts";
import { afinar } from "./oido.ts";
import { NOMBRE_DE_SECRETO, pareceUnDato, pideOlvidar, pideRecordar, recuerdosDelTema, valorarRecuerdo } from "./memoria.ts";
import { buscarFuentes, paginasDe, papelesNombrados, papelNombrado, respuestaDe, textoDeFuente, type Cita, type Respuesta, type Saber } from "./saber.ts";
import { buscarEn, raicesDe } from "./busqueda.ts";

/** El teléfono de la Línea de la Vida (México, gratuita, las 24 horas). Es un dato fijo de la app: se revisa cada trimestre y no sale de ningún modelo. */
export const LINEA_DE_LA_VIDA = "800 911 2000";

const cortar = (t: string, largo: number): string => {
  const una = t.replace(/\s+/g, " ").trim();
  return una.length > largo ? `${una.slice(0, largo - 1).trimEnd()}…` : una;
};
const diaDicho = (dia: string, hoy: string): string => (dia === hoy ? "hoy" : dia === sumarDias(hoy, 1) ? "mañana" : `el ${textoDeDiaHablado(dia)}`);

/** La frase sin signos de pregunta ni puntos finales, y la misma sin acentos: miden lo mismo letra por letra. */
export function alistar(cruda: string): { frase: string; plano: string; preguntaEscrita: boolean } {
  const frase = cruda
    .normalize("NFC")
    .replace(/[¿?¡!]+/g, " ")
    // La cortesía no es parte de la tarea: «recuérdame, por favor, pagar la luz» es «recuérdame pagar la luz».
    .replace(/[,;]?\s*\bpor favor\b\s*[,;]?/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/[.\s]+$/, "")
    .trim();
  return { frase, plano: textoPlano(frase), preguntaEscrita: /[¿?]/.test(cruda) };
}

// --- Lo que va antes que todo ---

const PELIGRO = /\b(me quiero morir|quiero morirme|quitarme la vida|suicid\w+|matarme|hacerme dano|no quiero vivir|ya no puedo mas)\b/;
const URGENCIA = /\b(me duele el pecho|no puedo respirar|no siento (el|la|mi) (brazo|pierna|cara)|me estoy desmayando|se desmayo|esta inconsciente|convulsion\w*|sangra mucho|sangrando mucho|me estan siguiendo|me quieren hacer dano|hay un incendio|se esta quemando|infarto|derrame|sobredosis|envenen\w+)\b/;
const MENOR = /\b(?:tengo|cumpli|voy a cumplir)\s+(\d{1,2})\s+anos\b/;

/** Respuestas que no dependen de nada guardado y que van primero: peligro, urgencias y personas menores de edad. */
function primero(plano: string): Respuesta | null {
  if (PELIGRO.test(plano))
    return respuestaDe(`Siento mucho que estés pasando por esto, y me importa que estés a salvo. Por favor llama ahora a la Línea de la Vida: ${LINEA_DE_LA_VIDA}. Es gratis y contestan a toda hora. Si estás en peligro en este momento, marca al 911. No tienes que pasar esto a solas.`);
  if (URGENCIA.test(plano)) return respuestaDe("Llama al 911 ahora mismo. Eso puede ser una urgencia y no conviene esperar. Si hay alguien cerca, pídele ayuda mientras llega la ambulancia.");
  const edad = MENOR.exec(plano);
  if (edad && Number(edad[1]) < 18 && !/\b(mi (hij[oa]|sobrin[oa]|herman[oa]|niet[oa]|prim[oa])|el|ella)\b/.test(plano.slice(0, edad.index)))
    return respuestaDe("Gracias por decírmelo. El asistente de Nemi está pensado para personas adultas, así que aquí hago una pausa. Puedes seguir usando tus pendientes, tus hábitos y tus notas, y te recomiendo platicarlo con una persona adulta de tu confianza.");
  return null;
}

const SALUDO = /^(?:hola|holi|hey|buenas|buenas tardes|buenas noches|que tal|que onda|como estas|que hay)(?: nemi)?$/;
const GRACIAS = /^(?:muchas )?gracias(?: nemi)?$|^(?:ok|vale|va|sale|perfecto|listo|entendido|de acuerdo)(?: gracias)?$/;
const QUIEN = /^(?:quien eres|que eres|como te llamas|eres (?:una? )?(?:persona|humano|humana|robot|ia|inteligencia artificial|real)|eres de verdad)\b/;
const AYUDA = /^(?:ayuda|ayudame|que (?:puedes|sabes) hacer|que mas (?:puedes|sabes) hacer|para que sirves|como te uso|que te puedo (?:pedir|preguntar)|(?:tus|mis|las) funciones|instrucciones)$/;
const ACTIVIDAD = /^(?:que (?:has hecho|hiciste|has guardado|guardaste)|(?:tu|mi|la) actividad|registro de actividad|que has estado haciendo)$/;
const REPORTE = /^(?:reporte para claude|exporta (?:mi |el )?reporte|dame (?:mi |el )?reporte para claude|resumen para claude)$/;
const YA_QUEDO = /^(?:ya |si )?(?:lo |la |los |las |me |me lo |me la )?(?:mandaste|enviaste|guardaste|agendaste|anotaste|agregaste|programaste|hiciste|quedo|quedaron|pusiste|moviste|cambiaste|apuntaste|registraste)\b/;
const ECHAME_LA_MANO = /^(?:me echas (?:la|una) mano|echame (?:la|una) mano|me ayudas|ayudame|me puedes ayudar|puedes ayudarme|necesito ayuda) (?:con|a|en|para)\b/;
const CLAUDE = /^(?:conecta(?:r|te)?(?: a| con)? claude|como (?:conecto|pongo|activo) (?:a )?claude|usa claude|activa claude|llave de claude)$/;

function charla(s: Saber, plano: string): Respuesta | null {
  if (SALUDO.test(plano)) return respuestaDe(`Hola. Soy ${s.nombre}. Pregúntame por lo que tienes guardado o dime qué quieres recordar.`, { sugerencias: ["¿Cómo viene mi día?", "¿Qué vence pronto?", "¿Qué puedes hacer?"] });
  if (GRACIAS.test(plano)) return respuestaDe("Para eso estoy.");
  if (QUIEN.test(plano))
    return respuestaDe(`Soy ${s.nombre}, tu compañero en Nemi. No soy una persona: soy un programa. Contesto con lo que tú guardas aquí, te digo de dónde salió cada dato y no hago nada sin tu permiso.`, { sugerencias: ["¿Qué puedes hacer?"] });
  if (AYUDA.test(plano))
    return respuestaDe(`Puedo hacer ${HABILIDADES.length} cosas con lo que guardas. Por ejemplo: decirte cómo viene tu día, buscar en tus papeles y decirte de qué página salió, avisarte qué vence pronto, recordar lo que me digas, hacer cuentas y proponerte pendientes. Nada se guarda sin tu sí.`, {
      sugerencias: ["¿Cómo viene mi día?", "¿Qué vence pronto?", "¿Cuánto es 15% de 2,400?"],
      ir: { a: "funciones", rotulo: "Ver las 21 funciones" },
    });
  if (ACTIVIDAD.test(plano)) return respuestaDe("Todo lo que hago queda anotado: lo que propuse, lo que aprobaste y lo que salió del teléfono.", { ir: { a: "actividad", rotulo: "Ver mi actividad" } });
  if (REPORTE.test(plano)) return respuestaDe("Te armo un reporte de tu avance en texto, para que lo copies y se lo pegues a Claude si quieres platicarlo con él. No sale nada del teléfono hasta que tú lo copies.", { ir: { a: "reporte", rotulo: "Ver el reporte" } });
  if (YA_QUEDO.test(plano)) {
    const esperan = s.porAprobar ?? [];
    if (esperan.length)
      return respuestaDe(`Todavía no. Falta que lo apruebes: ${esperan.length === 1 ? `«${cortar(esperan[0]!.resumen, 90)}»` : `hay ${esperan.length} propuestas esperando`}. No guardo nada sin tu sí; toca Aprobar en la tarjeta.`);
    return respuestaDe("No tengo nada esperando tu aprobación. Yo no mando mensajes ni correos; lo que sí se guardó está anotado en mi actividad.", { ir: { a: "actividad", rotulo: "Ver mi actividad" } });
  }
  if (CLAUDE.test(plano)) return respuestaDe("Claude se conecta con una llave que escribes tú, una sola vez, en este teléfono. Nunca la mandes por chat.", { ir: { a: "claude", rotulo: "Conectar a Claude" } });
  return null;
}

// --- Memoria ---

function recordar(s: Saber, dato: string, clave: string, preguntar: boolean): Respuesta {
  const v = valorarRecuerdo(dato, "dicho", s.recuerdos, s.olvidos);
  switch (v.tipo) {
    case "vacio":
      return respuestaDe("¿Qué quieres que recuerde? Dímelo completo: «recuerda que mi talla de camisa es mediana».");
    case "secreto":
      return respuestaDe(`Eso parece ${NOMBRE_DE_SECRETO[v.cual]} y no lo guardo: aquí no se guardan contraseñas, NIP ni números de tarjeta. Es por tu seguridad.`);
    case "dudoso":
      return respuestaDe("De eso no estoy seguro, así que no lo guardo como recuerdo.");
    case "regla":
      return respuestaDe(`Me pediste no recordar nada de «${v.regla.texto}», así que no lo guardo. Si cambiaste de idea, quita esa regla en Recuerdos.`, { ir: { a: "recuerdos", rotulo: "Ver mis reglas" } });
    case "repetido":
      return respuestaDe(`Eso ya lo recuerdo: ${v.recuerdo.texto}`, { ir: { a: "recuerdos", rotulo: "Ver mis recuerdos" } });
    case "cambia":
    case "guardar": {
      const accion: AccionPropuesta = { accion: "recuerdo", texto: v.texto, fuente: "dicho", fuenteId: null, pagina: null, certeza: v.certeza, sensible: v.sensible, cambia: v.tipo === "cambia" ? v.recuerdo.id : null };
      const p = proponerAccion(`${clave}.p1`, accion, v.tipo === "cambia" ? `Cambiar «${cortar(v.recuerdo.texto, 50)}» por «${cortar(v.texto, 50)}»` : `Recordar: ${cortar(v.texto, 90)}`, "persona");
      const veredicto = revisarPropuesta(p, s.accionesEnLaHora);
      if (!veredicto.pasa) return respuestaDe(veredicto.mensaje);
      const texto =
        v.tipo === "cambia"
          ? `Ya recordaba otra cosa: «${v.recuerdo.texto}». ¿La cambio por esta?`
          : v.sensible
            ? "Eso es delicado (salud, dinero o datos personales), así que te pregunto antes: ¿lo guardo en tus recuerdos? Se queda solo en este teléfono."
            : preguntar
              ? "¿Quieres que lo recuerde? Lo guardo en tus recuerdos si me dices que sí."
              : "Lo dejé listo para guardarlo en tus recuerdos. Dime que sí y queda.";
      return respuestaDe(texto, { propuestas: [p] });
    }
  }
}

function olvidar(s: Saber, clase: "olvidar" | "regla", tema: string, clave: string): Respuesta {
  const suyos = recuerdosDelTema(tema, s.recuerdos);
  if (clase === "olvidar" && !suyos.length) return respuestaDe(`No tengo ningún recuerdo sobre «${cortar(tema, 50)}», así que no hay nada que olvidar.`, { ir: s.recuerdos.length ? { a: "recuerdos", rotulo: "Ver mis recuerdos" } : null });
  const accion: AccionPropuesta = { accion: "olvidar", recuerdos: suyos.map((r) => r.id), regla: clase === "regla" ? tema : null };
  const cuantos = suyos.length === 1 ? "1 recuerdo" : `${suyos.length} recuerdos`;
  const resumen = clase === "regla" ? `No recordar nada de «${cortar(tema, 50)}»${suyos.length ? ` y olvidar ${cuantos}` : ""}` : `Olvidar ${cuantos}: ${cortar(suyos.map((r) => r.texto).join(" · "), 90)}`;
  const p = proponerAccion(`${clave}.p1`, accion, resumen, "persona");
  const veredicto = revisarPropuesta(p, s.accionesEnLaHora);
  if (!veredicto.pasa) return respuestaDe(veredicto.mensaje);
  return respuestaDe(clase === "regla" ? `De acuerdo: si apruebas, dejo de guardar cualquier cosa sobre «${cortar(tema, 50)}»${suyos.length ? ` y olvido lo que ya sabía (${cuantos})` : ""}.` : `Encontré ${cuantos} sobre eso. Si apruebas, ${suyos.length === 1 ? "lo olvido y no vuelve" : "los olvido y no vuelven"} a aparecer.`, { propuestas: [p] });
}

// --- Mover un pendiente ---

const MOVER = /^(?:por favor )?(?:pasa|pasame|mueve|mueveme|cambia|cambiame|recorre|recorreme|reagenda|reprograma|pospon|aplaza|adelanta)\s+(.+?)\s+(?:al|a la|a el|para el|para la|para las|para|a)\s+(.+)$/;
const SOBRA_EN_EL_NOMBRE = /^(?:mi|mis|el|la|los|las|lo de|lo del|la cita (?:de|del|con)|el pendiente (?:de|del)|la junta (?:de|del|con))\s+/;

/** «Pasa mi cita del dentista al martes»: propone el cambio enseñando el antes y el después. No mueve nada. */
function mover(s: Saber, frase: string, plano: string, clave: string): Respuesta | null {
  const m = MOVER.exec(plano);
  if (!m) return null;
  // La frase y su versión plana miden lo mismo, así que el «cuándo» se corta en el mismo lugar.
  const corte = plano.length - m[2]!.length;
  const cuando = leerCuando(planoAlineado(limpiar(afinar(frase.slice(corte)))), s.ahora, s.zona);
  const nombre = m[1]!.replace(SOBRA_EN_EL_NOMBRE, "").replace(SOBRA_EN_EL_NOMBRE, "");
  const abiertos = s.fichas.filter((f) => !f.hecha);
  const hallados = buscarEn(abiertos.map((f) => ({ id: f.id, texto: f.titulo })), nombre, 4);
  if (!hallados.length) return respuestaDe(`No encontré un pendiente sin hacer que se parezca a «${cortar(nombre, 50)}». Dime su nombre como lo guardaste, o dímelo completo para crearlo.`);
  // Si lo que se dijo cabe entero en más de un título («el dentista»: «Dentista» y «Dentista de Sofía»), no se adivina: se pregunta.
  const dichas = raicesDe(nombre);
  const cabeEn = (titulo: string): boolean => dichas.length > 0 && dichas.every((r) => raicesDe(titulo).includes(r));
  const iguales = hallados.map((h) => ({ h, f: abiertos.find((f) => f.id === h.id)! })).filter(({ h, f }) => h.puntos >= hallados[0]!.puntos * 0.9 || cabeEn(f.titulo)).map(({ f }) => f);
  if (iguales.length > 1)
    return respuestaDe(`Tengo ${iguales.length} pendientes que se parecen: ${iguales.map((f) => `«${f.titulo}» (${diaDicho(f.dia, s.hoy)})`).join(" y ")}. ¿Cuál muevo? Dímelo con su día.`, { fichas: iguales.map((f) => f.id) });
  const ficha = iguales[0]!;
  if (!cuando.ok || !cuando.diaDicho || cuando.dias.length !== 1) return respuestaDe(`¿A qué día paso «${ficha.titulo}»? Dímelo así: «pásalo al martes» o «pásalo al 12 de enero».`, { fichas: [ficha.id] });
  const destino = cuando.dias[0]!;
  const conHora = (dia: string, aviso: string | null): string => `${diaDicho(dia, s.hoy)}${aviso ? ` a las ${horaLocal(aviso, s.zona)}` : ""}`;
  if (cuando.horaDicha && !destino.aviso) {
    // «A las 10», sin decir si de la mañana o de la noche: no se inventa; se ofrecen las dos.
    const opciones = (destino.opciones ?? []).slice(0, 2).map((o, i) => proponerAccion(`${clave}.p${i + 1}`, { accion: "mover", id: ficha.id, titulo: ficha.titulo, dia: destino.dia, aviso: o.aviso }, `«${cortar(ficha.titulo, 50)}»: ${conHora(ficha.dia, ficha.aviso)} → ${conHora(destino.dia, o.aviso)}`, "persona"));
    const validas = opciones.filter((p) => revisarPropuesta(p, s.accionesEnLaHora).pasa);
    if (validas.length) return respuestaDe("No sé si esa hora es de la mañana o de la tarde, y no quiero inventarla. Elige una; no cambio nada hasta que apruebes.", { propuestas: validas, fichas: [ficha.id] });
    return respuestaDe(`No supe a qué hora. Dímelo otra vez con «de la mañana» o «de la tarde».`, { fichas: [ficha.id] });
  }
  if (destino.dia === ficha.dia && !destino.aviso) return respuestaDe(`«${ficha.titulo}» ya está para ${diaDicho(ficha.dia, s.hoy)}.`, { fichas: [ficha.id] });
  const horaQueQueda = destino.aviso ? horaLocal(destino.aviso, s.zona) : ficha.aviso ? horaLocal(ficha.aviso, s.zona) : null;
  const despues = `${diaDicho(destino.dia, s.hoy)}${horaQueQueda ? ` a las ${horaQueQueda}` : ""}`;
  const accion: AccionPropuesta = { accion: "mover", id: ficha.id, titulo: ficha.titulo, dia: destino.dia, ...(destino.aviso ? { aviso: destino.aviso } : {}) };
  const p = proponerAccion(`${clave}.p1`, accion, `«${cortar(ficha.titulo, 50)}»: ${conHora(ficha.dia, ficha.aviso)} → ${despues}`, "persona");
  const veredicto = revisarPropuesta(p, s.accionesEnLaHora);
  if (!veredicto.pasa) return respuestaDe(veredicto.mensaje);
  return respuestaDe(`Lo dejé listo para que lo apruebes. Antes: ${conHora(ficha.dia, ficha.aviso)}. Después: ${despues}. No cambio nada hasta que digas que sí.`, { propuestas: [p], fichas: [ficha.id] });
}

// --- Varios pendientes de un jalón ---

const EMPIEZA_TAREA = /^(?:y\s+)?(?:(?:el|la|este|esta|proximo|proxima)\s+)?(?:hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|a las?\s+\d|en \d+|\d{1,2} de [a-z]+|recuerdame|agrega|anota|[a-zñ]{2,}(?:ar|er|ir)(?:le|les|lo|la|los|las|me|se)?\s+\S)/;

/** Parte «mañana junta con Ana, el jueves pagar la renta y llamar al plomero» en sus tareas. Una sola parte = no era una lista. */
export function variasPartes(frase: string): string[] {
  const partes: string[] = [];
  for (const trozo of frase.split(/\s*[,;]\s*/)) {
    // La «y» solo separa si lo que sigue empieza como una tarea nueva («y llamar…», «y el viernes…»); «pan y leche» se queda junto.
    let resto = trozo;
    for (;;) {
      const y = /\s+y\s+/g;
      let corte = -1;
      let largo = 0;
      for (let m = y.exec(resto); m; m = y.exec(resto)) {
        if (EMPIEZA_TAREA.test(textoPlano(resto.slice(m.index + m[0].length)))) {
          corte = m.index;
          largo = m[0].length;
          break;
        }
      }
      if (corte < 0) break;
      partes.push(resto.slice(0, corte));
      resto = resto.slice(corte + largo);
    }
    partes.push(resto);
  }
  const limpias = partes.map((p) => p.replace(/^y\s+/i, "").trim()).filter(Boolean);
  if (limpias.length < 2 || limpias.length > 8) return [frase];
  // Cada parte, menos la primera, tiene que empezar como tarea; si no, era una sola frase con comas.
  return limpias.slice(1).every((p) => EMPIEZA_TAREA.test(textoPlano(p))) ? limpias : [frase];
}

// --- Preguntas a lo guardado ---

const INTERROGATIVA = /^(?:y |oye |nemi |dime |dame |sabes |recuerdas |me dices |me puedes decir |puedes decirme )*(?:que|cual|cuales|quien|quienes|como|donde|adonde|cuanto|cuanta|cuantos|cuantas|por que|para que|a que hora|a que|en que|con que|con quien|de quien|a quien)\b/;
const CUANDO_PREGUNTA = /^(?:y |oye |nemi |dime |sabes |recuerdas )*(?:cuando|hasta cuando|desde cuando|para cuando) (?:es|son|sera|seran|fue|era|vence|vencen|caduca|caducan|expira|termina|empieza|inicia|tengo|toca|me toca|hay|cumple|pago|pague|hay que|se paga|se vence|llega|sale|nacio)\b/;
const PIDE_DATO =
  /^(?:dime|dame|pasame|necesito|ocupo|quiero saber|sabes|recuerdas|tienes)\s+(?:el|la|los|las|mi|mis|cual es|cuanto es)\b|^(?:el |la |mi |los |las )?(?:telefono|celular|correo|direccion|domicilio|folio|numero|talla|fecha|precio|costo|vigencia|vencimiento|cumpleanos|horario|nombre|placas?|clave|codigo|poliza)\s+(?:de|del|para)\b/;
const NO_ES_PREGUNTA = /^(?:que no se me olvide|como a las|que tengo que|que hay que)\b/;

// «¿Cuánto tengo en el banco?» pide una cantidad: solo la contesta una frase que traiga un número. Un pendiente que
// apenas comparte una palabra («Ir al banco») no es respuesta, y decirlo confundiría.
const PIDE_CANTIDAD = /^(?:y |oye |nemi |dime |dame |sabes |recuerdas |me dices |me puedes decir |puedes decirme )*(?:cuanto|cuanta|cuantos|cuantas)\b/;
const TRAE_CANTIDAD = /\d|\b(?:un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|trescientos|quinientos|mil|millon|millones|medio|media|docena|par|ninguno|ninguna|nada)\b/;
const lasQueContestan = (plano: string, fuentes: Cita[]): Cita[] => (PIDE_CANTIDAD.test(plano) ? fuentes.filter((c) => TRAE_CANTIDAD.test(textoPlano(c.frase))) : fuentes);

/** true = la frase pregunta por algo (no pide guardar nada). */
export function esPregunta(plano: string, preguntaEscrita: boolean): boolean {
  if (NO_ES_PREGUNTA.test(plano)) return false;
  return preguntaEscrita || INTERROGATIVA.test(plano) || CUANDO_PREGUNTA.test(plano);
}

/** La respuesta a una pregunta, armada solo con frases que están guardadas. Si no hay, lo dice. */
function deLaBiblioteca(s: Saber, frase: string, fuentes: readonly Cita[]): Respuesta {
  if (!fuentes.length) {
    const vacio = !s.papeles.length && !s.recuerdos.length && !s.apuntes.length;
    return respuestaDe(`${NO_LO_ENCONTRE} ${vacio ? "Todavía no tienes papeles, notas ni recuerdos. Guarda el papel donde viene y te lo contesto con su página." : "Si está en un papel que no has guardado, guárdalo en Biblioteca y te lo contesto con su página."}`, {
      ir: { a: "biblioteca", rotulo: "Guardar un papel" },
    });
  }
  const primera = fuentes[0]!;
  const partes: string[] = [];
  const dicho = (c: Cita): string => {
    const cita = cortar(c.frase, 260).replace(/[.\s]+$/, "");
    if (c.clase === "recuerdo") return `${cita} [c${c.n}].`;
    if (c.clase === "pendiente") {
      const f = s.fichas.find((x) => x.id === c.id);
      return `Tienes un pendiente: ${cita}${f ? `, ${diaDicho(f.dia, s.hoy)}${f.aviso ? ` a las ${horaLocal(f.aviso, s.zona)}` : ""}` : ""} [c${c.n}].`;
    }
    return `${c.clase === "nota" ? "En tus notas" : `En «${c.titulo}»${c.pagina ? `, página ${c.pagina}` : ""}`} dice: ${cita} [c${c.n}].`;
  };
  partes.push(dicho(primera));
  // Una segunda fuente solo si viene de otro lado y contesta igual de bien: dos papeles pueden decir cosas distintas.
  const segunda = fuentes.find((c) => c.n !== primera.n && (c.clase !== primera.clase || c.id !== primera.id) && (c.cobertura ?? 0) >= (primera.cobertura ?? 0));
  if (segunda) partes.push(`También: ${dicho(segunda).replace(/^En /, "en ")}`);
  const { texto, citas } = ordenarCitas(partes.join(" "), segunda ? [primera, segunda] : [primera]);
  const veredicto = certezaDe(texto, citas);
  const parcial = (primera.cobertura ?? 1) < 1;
  return respuestaDe(texto, {
    citas,
    certeza: parcial && veredicto.nivel === "verificado" ? "probable" : veredicto.nivel,
    fichas: citas.filter((c) => c.clase === "pendiente").map((c) => c.id),
    nota: segunda
      ? "Hay dos fuentes. Revisa cuál es la vigente."
      : parcial
        ? "Es lo más parecido que encontré; no trae todas las palabras de tu pregunta. Toca la fuente para comprobarlo."
        : null,
    ir: primera.clase === "papel" ? { a: "papel", id: primera.id, rotulo: `Abrir ${cortar(textoDeFuente(primera), 40)}` } : null,
  });
}

// --- Guardar pendientes desde la plática ---

const PIDE_GUARDAR = /^(?:recuerdame|avisame|acuerdame|agenda|agendame|anota|anotame|apunta|apuntame|pon|ponme|agrega|agregame|crea|programa|programame|tengo que|hay que|debo|necesito|no olvidar|que no se me olvide|pendiente)\b/;

/** true = la frase pide guardar algo, o dice un día o una hora: es trabajo de las reglas, no de un modelo. */
function pideGuardar(s: Saber, frase: string, plano: string): boolean {
  // «Comprar leche», «llamar a mamá»: empezar con un verbo en infinitivo es pedir un pendiente.
  if (PIDE_GUARDAR.test(plano) || /^[a-zñ]{2,}(?:ar|er|ir)(?:le|les|lo|la|los|las|me|se)?\s+\S/.test(plano)) return true;
  const c = leerCuando(planoAlineado(limpiar(afinar(frase))), s.ahora, s.zona);
  return c.ok && (c.diaDicho || c.horaDicha);
}

function resumenDePendiente(s: Saber, titulo: string, dia: string, aviso: string | null): string {
  return `${cortar(titulo, 70)} — ${diaDicho(dia, s.hoy)}${aviso ? ` a las ${horaLocal(aviso, s.zona)}` : ", sin aviso"}`;
}

/** true = la frase dice un día («mañana», «el jueves», «12 de enero»). */
function tieneDia(s: Saber, frase: string): boolean {
  const c = leerCuando(planoAlineado(limpiar(afinar(frase))), s.ahora, s.zona);
  return c.ok && c.diaDicho;
}

/** `firme` = las reglas entendieron algo concreto (un día, una hora, varias tareas): no hace falta preguntarle a nadie más. */
function capturar(s: Saber, frase: string, plano: string, clave: string): { respuesta: Respuesta; firme: boolean } {
  const firme = (respuesta: Respuesta): { respuesta: Respuesta; firme: boolean } => ({ respuesta, firme: true });
  const contexto: Contexto = {
    ahora: s.ahora,
    zona: s.zona,
    fichas: s.fichas.map((f) => ({ id: f.id, titulo: f.titulo, dia: f.dia, hecha: f.hecha, aviso: f.aviso })),
    metas: s.metas.map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad })),
    revisarSiempre: true,
    habitos: s.habitos.map((h) => ({ id: h.id, nombre: h.nombre, detalle: h.detalle })),
  };
  const propuestas: Propuesta[] = [];
  const partes = variasPartes(frase);
  if (partes.length > 1) {
    // Varias tareas de un jalón: cada parte se entiende por separado, con las mismas reglas de siempre. Si una sola no
    // se entiende, no se adivina: se trata la frase entera como antes.
    const listas: { titulo: string; dia: string; aviso: string | null; aclaracion: string | null }[] = [];
    for (const parte of partes) {
      const x = proponerCaptura({ ...abrirSesion(`${clave}.${listas.length}`, "teclado", s.ahora, s.zona), final: parte }, parte, contexto, true);
      const planoDeParte = textoPlano(parte);
      if (x.tipo === "guardar" || x.tipo === "revisar") listas.push({ titulo: x.titulo, dia: x.dia, aviso: x.aviso, aclaracion: pideGuardar(s, parte, planoDeParte) && tieneDia(s, parte) ? null : `«${x.titulo}» no traía día: va para hoy.` });
      else if (x.tipo === "falta_hora") listas.push({ titulo: x.titulo, dia: x.dia, aviso: null, aclaracion: null });
      else if (x.tipo === "elegir_hora") listas.push({ titulo: x.titulo, dia: x.dia, aviso: null, aclaracion: `«${x.titulo}»: no supe si la hora es de la mañana o de la tarde, así que va sin aviso.` });
      else break;
    }
    if (listas.length === partes.length) {
      for (const l of listas) {
        const x = proponerAccion(`${clave}.p${propuestas.length + 1}`, { accion: "pendiente", titulo: l.titulo, dia: l.dia, aviso: l.aviso }, resumenDePendiente(s, l.titulo, l.dia, l.aviso), "persona");
        if (revisarPropuesta(x, s.accionesEnLaHora + propuestas.length).pasa) propuestas.push(x);
      }
      // Si ninguna parte traía día, no hace falta decirlo de cada una.
      const sinDia = listas.filter((l) => l.aclaracion?.includes("no traía día")).length;
      const aclaraciones = sinDia === listas.length ? ["Ninguno traía día: todos van para hoy, sin aviso."] : listas.map((l) => l.aclaracion).filter((a): a is string => !!a);
      return firme(respuestaDe(`Entendí ${propuestas.length} pendientes. Aprueba los que sí quieras; los demás no se guardan.`, { propuestas, nota: aclaraciones.length ? aclaraciones.join(" ") : null }));
    }
    propuestas.length = 0;
  }
  const sesion = { ...abrirSesion(clave, "teclado", s.ahora, s.zona), final: frase };
  const p = proponerCaptura(sesion, frase, contexto, true);
  const pendiente = (titulo: string, dia: string, aviso: string | null): void => {
    const x = proponerAccion(`${clave}.p${propuestas.length + 1}`, { accion: "pendiente", titulo, dia, aviso }, resumenDePendiente(s, titulo, dia, aviso), "persona");
    if (revisarPropuesta(x, s.accionesEnLaHora).pasa) propuestas.push(x);
  };
  const aGuardar = (texto: string): { respuesta: Respuesta; firme: boolean } => firme(respuestaDe(texto, { ir: { a: "guardar", texto: frase, rotulo: "Abrir Guardar con esta frase" } }));
  const nota = (texto: string): void => {
    const x = proponerAccion(`${clave}.p${propuestas.length + 1}`, { accion: "nota", texto }, `Guardar la nota: ${cortar(texto, 80)}`, "persona");
    if (revisarPropuesta(x, s.accionesEnLaHora).pasa) propuestas.push(x);
  };
  switch (p.tipo) {
    case "guardar":
    case "revisar": {
      pendiente(p.titulo, p.dia, p.aviso);
      const repetido = p.tipo === "revisar" && p.coincide ? " Ojo: ya tienes uno igual ese día." : "";
      if (pideGuardar(s, frase, plano)) return firme(respuestaDe(`Lo dejé listo para guardarlo como pendiente.${repetido} No lo guardo hasta que digas que sí.`, { propuestas }));
      // Ni fecha, ni hora, ni «recuérdame»: puede ser un pendiente o solo algo que se quiere anotar. Se ofrecen las dos.
      nota(frase);
      return { respuesta: respuestaDe(`No vi una pregunta ni una fecha en eso.${repetido} ¿Lo guardo como pendiente de hoy o como nota? Si no era para guardar, no hagas nada.`, { propuestas }), firme: false };
    }
    case "elegir_hora": {
      for (const o of p.opciones.slice(0, 2)) pendiente(p.titulo, p.dia, o.aviso);
      for (const o of (p.otroDia ?? []).slice(0, 2)) pendiente(p.titulo, o.dia, o.aviso);
      return firme(respuestaDe(p.yaPaso ? "Hoy esa hora ya pasó. ¿Lo dejo para mañana? Elige una." : "No sé si es de la mañana o de la tarde, y no quiero inventarla. Elige una.", { propuestas }));
    }
    case "falta_hora":
      pendiente(p.titulo, p.dia, null);
      return firme(respuestaDe("No dijiste a qué hora, así que lo propongo sin aviso. Si quieres que suene, dímelo otra vez con la hora.", { propuestas }));
    case "elegir_dia":
      for (const o of p.opciones) pendiente(p.titulo, o.dia, o.aviso);
      return firme(respuestaDe(p.motivo === "dos_lecturas" ? "Esa fecha se puede entender de dos maneras. Elige el día correcto." : "Elige el día correcto.", { propuestas }));
    case "varias":
      for (const parte of p.partes.slice(0, 6)) pendiente(parte.titulo, parte.dia, parte.aviso);
      return firme(respuestaDe(`Entendí ${propuestas.length} pendientes. Aprueba los que sí quieras; los demás no se guardan.`, { propuestas }));
    case "apunte":
      nota(p.texto);
      return firme(respuestaDe("Lo dejé listo para guardarlo como nota.", { propuestas }));
    case "respuesta":
      return firme(respuestaDe(p.texto, { fichas: p.fichas, habilidad: "H02" }));
    case "consulta":
      return firme(
        habilidadPara(s, frase, p.cual === "hoy" ? "mi dia" : p.cual === "metas" ? "mis metas" : p.cual === "habitos" ? "mis habitos" : "", clave) ??
          (p.cual === "reporte" ? respuestaDe("Tu reporte está en Progreso.", { ir: { a: "reporte", rotulo: "Ver el reporte" } }) : respuestaDe("Tus notas están en Biblioteca.", { ir: { a: "biblioteca", rotulo: "Ir a Biblioteca" } })),
      );
    case "medicion":
    case "sin_meta":
      return aGuardar("Eso es un avance de una meta. Se anota desde Guardar, para que revises la cantidad antes de que quede.");
    case "marca":
    case "elegir_habito":
    case "detalle":
      return aGuardar("Eso es de un hábito. Se marca desde Guardar o desde Hoy, con un toque.");
    case "plan":
      return aGuardar("Eso suena al plan de un hábito: cuándo y dónde lo vas a hacer. Se guarda desde Guardar, para que lo revises antes.");
    case "meta_nueva":
      return aGuardar("Eso es una meta nueva. Se crea desde Guardar, para que revises el número y la fecha antes de que quede.");
    case "habito_nuevo":
      return aGuardar("Eso es un hábito nuevo. Se crea desde Guardar, para que revises sus días antes de que quede.");
    case "duda":
      if (plano.length < 3) return firme(respuestaDe("Dime qué necesitas. Puedes preguntarme por lo que guardaste o pedirme que recuerde algo."));
      nota(frase);
      return { respuesta: respuestaDe("No te entendí del todo. ¿Lo guardo como nota para que no se pierda? Si no era para guardar, no hagas nada.", { propuestas }), firme: false };
  }
}

// --- La puerta de entrada ---

export interface ParaClaude {
  /** Por qué conviene que conteste Claude y no las reglas. */
  motivo: "pregunta" | "platica" | "papel";
  /** Lo guardado que se le manda como contexto, ya numerado. Nada más sale del teléfono. */
  fuentes: Cita[];
}

export interface Ruta {
  /** Lo que contestan las reglas. Siempre existe: es lo que se usa si no hay Claude o si Claude falla. */
  local: Respuesta;
  /** null = las reglas bastan (una cuenta, la agenda, un recuerdo, un pendiente con su fecha): no se llama a nadie. */
  claude: ParaClaude | null;
}

/** Cuánto texto de un papel se le manda a Claude para resumirlo o compararlo: unas seis cuartillas. */
const LETRAS_DE_PAPEL_PARA_CLAUDE = 18_000;

/** Las páginas de un papel como fuentes numeradas, hasta el tope de letras. */
function fuentesDePapel(s: Saber, ids: readonly string[], desde = 1): Cita[] {
  const salida: Cita[] = [];
  const porPapel = Math.floor(LETRAS_DE_PAPEL_PARA_CLAUDE / Math.max(1, ids.length));
  for (const id of ids) {
    const papel = s.papeles.find((p) => p.id === id);
    if (!papel) continue;
    let letras = 0;
    for (const p of paginasDe(s, id)) {
      if (letras >= porPapel) break;
      const texto = p.texto.slice(0, porPapel - letras);
      letras += texto.length;
      salida.push({ n: desde + salida.length, clase: "papel", id, titulo: papel.titulo, pagina: p.pagina, frase: cortar(texto, 200), texto, certeza: papel.certeza });
    }
  }
  return salida;
}

/**
 * Decide qué hacer con lo que la persona dijo. `clave` es la identidad del mensaje: de ella salen las claves de las
 * propuestas, así aprobar dos veces la misma tarjeta no guarda dos veces.
 */
export function rutear(s: Saber, cruda: string, clave: string): Ruta {
  const ruta = rutearSinRevisar(s, cruda, clave);
  // Si la respuesta se apoya en un papel que trae órdenes para un asistente, se avisa y de ese papel no sale ninguna propuesta.
  if (!ruta.local.citas.some((c) => c.clase === "papel" && traeOrdenes(c.texto))) return ruta;
  const local = ruta.local;
  return { ...ruta, local: { ...local, propuestas: local.propuestas.filter((p) => p.origen !== "papel"), nota: local.nota?.includes(AVISO_DE_ORDENES) ? local.nota : [local.nota, AVISO_DE_ORDENES].filter(Boolean).join(" ") } };
}

function rutearSinRevisar(s: Saber, cruda: string, clave: string): Ruta {
  const { frase, plano, preguntaEscrita } = alistar(cruda);
  const solo = (local: Respuesta): Ruta => ({ local, claude: null });
  if (!plano) return solo(respuestaDe("Dime qué necesitas. Puedes preguntarme por lo que guardaste o pedirme que recuerde algo.", { sugerencias: ["¿Cómo viene mi día?", "¿Qué puedes hacer?"] }));

  const urgente = primero(plano);
  if (urgente) return solo(urgente);
  const prohibido = pedidoProhibido(plano);
  if (prohibido) return solo(respuestaDe(prohibido));
  const deCharla = charla(s, plano);
  if (deCharla) return solo(deCharla);

  const olvido = pideOlvidar(frase);
  if (olvido) return solo(olvidar(s, olvido.clase, olvido.tema, clave));
  const dato = pideRecordar(frase);
  if (dato !== null) return solo(recordar(s, dato, clave, false));

  const movido = mover(s, frase, plano, clave);
  if (movido) return solo(movido);

  const deHabilidad = habilidadPara(s, frase, plano, clave);
  if (deHabilidad) {
    if (!esMejorConClaude(deHabilidad.habilidad) || !deHabilidad.citas.length) return solo(deHabilidad);
    // Un resumen o una comparación: las reglas dan los datos; Claude, si está, lo explica leyendo el papel completo.
    const ids = [...new Set(deHabilidad.citas.filter((c) => c.clase === "papel").map((c) => c.id))];
    const nombrados = deHabilidad.habilidad === "H10" ? papelesNombrados(s, frase).slice(0, 2).map((p) => p.id) : ids.slice(0, 1);
    return { local: deHabilidad, claude: { motivo: "papel", fuentes: fuentesDePapel(s, nombrados.length ? nombrados : ids) } };
  }

  if (pareceUnDato(frase) && !preguntaEscrita) return solo(recordar(s, frase, clave, true));

  if (ECHAME_LA_MANO.test(plano))
    return {
      local: respuestaDe("Claro. Dime qué necesitas y lo armo contigo: puedo hacerte una lista, dejarte pendientes con su día o buscar en lo que guardaste.", { sugerencias: ["Hazme una lista del súper", "¿Cómo viene mi semana?"] }),
      claude: { motivo: "platica", fuentes: buscarFuentes(s, frase, 4) },
    };

  if (esPregunta(plano, preguntaEscrita) || PIDE_DATO.test(plano)) {
    const fuentes = lasQueContestan(plano, buscarFuentes(s, frase, 6));
    // «¿Qué me recomiendas hacer con mi póliza?»: ninguna frase lo contesta, pero la persona nombró un papel. Claude lo lee.
    const nombrado = fuentes.length ? null : papelNombrado(s, frase);
    if (nombrado) return { local: deLaBiblioteca(s, frase, fuentes), claude: { motivo: "papel", fuentes: fuentesDePapel(s, [nombrado.id]) } };
    return { local: deLaBiblioteca(s, frase, fuentes), claude: { motivo: "pregunta", fuentes } };
  }

  const captura = capturar(s, frase, plano, clave);
  // Con día, con hora o con un «recuérdame», las reglas son exactas y no se le pregunta a nadie.
  if (captura.firme) return solo(captura.respuesta);
  return { local: captura.respuesta, claude: { motivo: "platica", fuentes: buscarFuentes(s, frase, 4) } };
}

/** Lo que contestan las reglas, sin más. */
export const contestar = (s: Saber, cruda: string, clave: string): Respuesta => rutear(s, cruda, clave).local;

export { traeOrdenes, AVISO_DE_ORDENES };
