// La memoria de Nemi: cosas que la persona quiere que recuerde («mi talla es 28», «el doctor Ruiz atiende los martes»).
// Cada recuerdo dice de dónde salió y qué tan seguro es. Hay cosas que nunca se guardan (contraseñas, NIP, tarjetas),
// cosas que se preguntan antes de guardar (salud, dinero, datos de otras personas) y reglas de «no recordar esto».
// Todo son reglas fijas: sin nube. Sin React, sin reloj y sin base.
import { textoPlano } from "../dominio/texto.ts";
import { parecido, raicesDe } from "./busqueda.ts";

export type FuenteDeRecuerdo = "dicho" | "papel" | "apunte" | "deducido";

/** Qué tan seguro es un recuerdo, en puntos base (10 000 = seguro), según de dónde salió. Son las cifras del documento de Kora. */
export const CERTEZA_DE_FUENTE: Record<FuenteDeRecuerdo, number> = { dicho: 10_000, papel: 9_500, apunte: 10_000, deducido: 7_000 };
/** Por debajo de esto no se guarda: sería recordar una suposición. */
export const CERTEZA_MINIMA = 6_000;
export const RECUERDO_MAXIMO = 400;

export type NivelDeCerteza = "verificado" | "probable" | "no_verificado";
export const nivelDe = (puntosBase: number): NivelDeCerteza => (puntosBase >= 9_000 ? "verificado" : puntosBase >= CERTEZA_MINIMA ? "probable" : "no_verificado");
export const NOMBRE_DE_NIVEL: Record<NivelDeCerteza, string> = { verificado: "Verificado", probable: "Probable", no_verificado: "No verificado" };

// --- Lo que nunca se guarda ---

export type Secreto = "contrasena" | "nip" | "cvv" | "tarjeta" | "clabe";
export const NOMBRE_DE_SECRETO: Record<Secreto, string> = { contrasena: "una contraseña", nip: "un NIP", cvv: "el código de seguridad de una tarjeta", tarjeta: "un número de tarjeta", clabe: "una CLABE" };

/** La cuenta de Luhn: la que cumplen los números de tarjeta de verdad. */
export function pasaLuhn(digitos: string): boolean {
  let suma = 0;
  let doble = false;
  for (let i = digitos.length - 1; i >= 0; i--) {
    let n = digitos.charCodeAt(i) - 48;
    if (doble) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    suma += n;
    doble = !doble;
  }
  return digitos.length > 0 && suma % 10 === 0;
}

/**
 * El secreto que trae un texto, si trae alguno. Con uno basta para no guardarlo.
 * Una tarjeta son de 13 a 19 dígitos que pasan la cuenta de Luhn; una CLABE son 18 dígitos seguidos o dicha por su nombre.
 */
export function secretoEn(texto: string): Secreto | null {
  const plano = textoPlano(texto);
  if (/\b(contrasena|password|clave de acceso|clave del? (banco|correo|wifi|internet|cajero|portal|celular|telefono)|passcode|pin de|token)\b/.test(plano) && /[:=]|\bes\b|\bson\b/.test(plano)) return "contrasena";
  if (/\bnip\b/.test(plano) && /\d{4,6}/.test(plano)) return "nip";
  if (/\b(cvv|cvc|codigo de seguridad)\b/.test(plano) && /\d{3,4}/.test(plano)) return "cvv";
  if (/\bclabe\b/.test(plano) && /\d{10,}/.test(plano.replace(/[\s-]/g, ""))) return "clabe";
  for (const m of texto.matchAll(/(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])/g)) {
    const digitos = m[0].replace(/\D/g, "");
    if (digitos.length === 18 && !pasaLuhn(digitos)) return "clabe";
    if (digitos.length >= 13 && digitos.length <= 19 && pasaLuhn(digitos)) return "tarjeta";
  }
  return null;
}

/** Tacha los secretos de un texto que va a salir del teléfono o a guardarse como parte de algo más largo. */
export function taparSecretos(texto: string): string {
  return texto
    .replace(/(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])/g, (m) => {
      const d = m.replace(/\D/g, "");
      return (d.length === 18 && !pasaLuhn(d)) || (d.length >= 13 && d.length <= 19 && pasaLuhn(d)) ? "[número tapado]" : m;
    })
    // «mi contraseña del banco es Gato2027»: lo secreto es lo que viene después de «es», no la palabra de junto.
    .replace(/\b(nip|cvv|cvc|contrase[ñn]a|password|clave)([^.\n]{0,40}?(?:\bes\b|:|=)\s*)(\S+)/gi, "$1$2[tapado]")
    .replace(/\b(nip|cvv|cvc|contrase[ñn]a|password)(\s+)(?!\[tapado\])(\S*\d\S*)/gi, "$1$2[tapado]");
}

// --- Lo que se pregunta antes de guardar ---

const SENSIBLE =
  /\b(diagnostic\w*|enfermedad|padezc\w*|padece|alergi\w*|medicamento|medicina|tratamiento|receta|cirugia|embaraz\w*|depresion|ansiedad|terapia|psiquiatr\w*|psicolog\w*|diabet\w*|presion alta|vih|cancer|tipo de sangre|sueldo|salario|gano|deuda|debo|prestamo|credito|hipoteca|cuenta de banco|saldo|curp|rfc|nss|numero de seguro social|pasaporte|ine|licencia|religion|partido|orientacion|demanda|denuncia|antecedente\w*|divorcio)\b/;

/** true = habla de salud, dinero, identidad o algo igual de delicado: se pregunta antes de guardarlo. */
export const esSensible = (texto: string): boolean => SENSIBLE.test(textoPlano(texto));

// --- Entender «recuerda que…» y «olvida…» ---

const RECORDAR = /^(?:oye[, ]+)?(?:nemi[, ]+)?(?:por favor[, ]+)?(?:recuerda(?:me)?|acuerdate(?: de)?|aprende|apunta(?: en tu memoria)?|guarda(?: en tu memoria)?|memoriza|ten en cuenta|para que (?:lo )?sepas|toma nota(?: de)?)\s*(?:,\s*)?que\s+(.+)$/;
const OLVIDAR = /^(?:oye[, ]+)?(?:nemi[, ]+)?(?:por favor[, ]+)?(?:olvidate de|olvida|ya no recuerdes|no recuerdes|borra de tu memoria|quita de tu memoria|deja de recordar)\s+(?:lo de |lo que te dije de |lo que sabes de |que |el |la |los |las |mi |mis )?(.+)$/;
const NO_RECORDAR = /^(?:oye[, ]+)?(?:nemi[, ]+)?(?:por favor[, ]+)?(?:no (?:guardes|recuerdes|apuntes) (?:nada )?(?:de|sobre|acerca de)|nunca (?:guardes|recuerdes) (?:nada )?(?:de|sobre))\s+(.+)$/;

/** Corta el texto original en el punto que corresponde al texto sin acentos (miden lo mismo letra por letra). */
function cola(original: string, plano: string, capturado: string): string {
  const i = plano.lastIndexOf(capturado);
  return (i < 0 ? capturado : original.normalize("NFC").slice(i)).replace(/[.!\s]+$/, "").trim();
}

/** «Recuerda que mi talla es 28» → «mi talla es 28». null = la frase no pide recordar un dato. */
export function pideRecordar(frase: string): string | null {
  const original = frase.normalize("NFC").trim();
  const plano = textoPlano(original);
  const m = RECORDAR.exec(plano);
  return m ? cola(original, plano, m[1]!) : null;
}

export type Olvido = { clase: "olvidar"; tema: string } | { clase: "regla"; tema: string };

/** «Olvida lo de mi talla» → olvidar «talla». «No guardes nada de mi ex» → una regla de no recordar. null = no es eso. */
export function pideOlvidar(frase: string): Olvido | null {
  const original = frase.normalize("NFC").trim();
  const plano = textoPlano(original);
  const regla = NO_RECORDAR.exec(plano);
  if (regla) return { clase: "regla", tema: cola(original, plano, regla[1]!) };
  const m = OLVIDAR.exec(plano);
  return m ? { clase: "olvidar", tema: cola(original, plano, m[1]!) } : null;
}

/** De «mi talla es 28» a «Tu talla es 28»: como lo diría quien te lo recuerda. */
export function enSegundaPersona(dato: string): string {
  const t = dato.trim().replace(/\s+/g, " ");
  const cambiado = t
    .replace(/^mis\b/i, "Tus")
    .replace(/^mi\b/i, "Tu")
    .replace(/^me\b/i, "Te")
    .replace(/^yo\b/i, "Tú")
    .replace(/^soy\b/i, "Eres")
    .replace(/^tengo\b/i, "Tienes")
    .replace(/^vivo\b/i, "Vives")
    .replace(/^trabajo\b/i, "Trabajas")
    .replace(/^prefiero\b/i, "Prefieres")
    .replace(/^uso\b/i, "Usas")
    .replace(/^naci\b/i, "Naciste")
    .replace(/^nací\b/i, "Naciste");
  const conMayuscula = cambiado.charAt(0).toUpperCase() + cambiado.slice(1);
  return /[.!?…]$/.test(conMayuscula) ? conMayuscula : `${conMayuscula}.`;
}

export interface RecuerdoSabido {
  id: string;
  texto: string;
}

export interface ReglaDeOlvido {
  id: string;
  texto: string;
}

/** La regla de «no recordar esto» que toca a un texto, si alguna lo toca: comparten todas las palabras de la regla. */
export function reglaQueLoImpide(texto: string, reglas: readonly ReglaDeOlvido[]): ReglaDeOlvido | null {
  const suyas = new Set(raicesDe(texto));
  for (const r of reglas) {
    const pedidas = raicesDe(r.texto);
    if (pedidas.length && pedidas.every((p) => suyas.has(p))) return r;
  }
  return null;
}

/** El recuerdo ya guardado que dice lo mismo (o casi): no se guarda dos veces. */
export const recuerdoIgual = (texto: string, guardados: readonly RecuerdoSabido[]): RecuerdoSabido | null => guardados.find((r) => parecido(r.texto, texto) >= 0.8) ?? null;

/** El recuerdo que habla de lo mismo pero dice otra cosa («mi talla es 28» contra «mi talla es 30»): se ofrece cambiarlo. */
export function recuerdoQueCambia(texto: string, guardados: readonly RecuerdoSabido[]): RecuerdoSabido | null {
  const sujeto = sujetoDe(texto);
  if (!sujeto) return null;
  return guardados.find((r) => r.texto !== texto && sujetoDe(r.texto) === sujeto) ?? null;
}

const VERBO_DE_DATO = /\s(?:es|son|era|se llama|se llaman|esta en|estan en|queda en|vive en|trabaja en|vence|vencen|cumple|atiende|cuesta|mide|pesa|nacio|empieza|termina)\s/;

/** De qué habla un dato: lo que va antes del verbo («tu talla de camisa» en «Tu talla de camisa es mediana»). */
function sujetoDe(texto: string): string | null {
  const plano = textoPlano(texto);
  const corte = VERBO_DE_DATO.exec(plano);
  if (!corte || corte.index < 3) return null;
  const raices = raicesDe(plano.slice(0, corte.index));
  return raices.length ? raices.join(" ") : null;
}

/** Los recuerdos que tocan un tema: todos los que traen todas sus palabras. */
export function recuerdosDelTema(tema: string, guardados: readonly RecuerdoSabido[]): RecuerdoSabido[] {
  const pedidas = raicesDe(tema);
  if (!pedidas.length) return [];
  // «alergia» y «alérgica» son el mismo tema: basta con que una raíz empiece como la otra (de cinco letras en adelante).
  const parecidas = (a: string, b: string): boolean => a === b || (Math.min(a.length, b.length) >= 5 && (a.startsWith(b) || b.startsWith(a)));
  return guardados.filter((r) => {
    const suyas = raicesDe(r.texto);
    return pedidas.every((p) => suyas.some((x) => parecidas(p, x)));
  });
}

export type VeredictoDeRecuerdo =
  | { tipo: "guardar"; texto: string; certeza: number; sensible: boolean }
  | { tipo: "secreto"; cual: Secreto }
  | { tipo: "regla"; regla: ReglaDeOlvido }
  | { tipo: "repetido"; recuerdo: RecuerdoSabido }
  | { tipo: "cambia"; recuerdo: RecuerdoSabido; texto: string; certeza: number; sensible: boolean }
  | { tipo: "dudoso" }
  | { tipo: "vacio" };

/**
 * Qué hacer con algo que se quiere recordar. El orden importa: primero lo prohibido, luego lo que la persona pidió no
 * recordar, luego lo repetido. Lo delicado se guarda, pero solo después de preguntar.
 */
export function valorarRecuerdo(dato: string, fuente: FuenteDeRecuerdo, guardados: readonly RecuerdoSabido[], reglas: readonly ReglaDeOlvido[], certeza: number = CERTEZA_DE_FUENTE[fuente]): VeredictoDeRecuerdo {
  const limpio = dato.replace(/\s+/g, " ").trim();
  if (limpio.length < 3) return { tipo: "vacio" };
  const secreto = secretoEn(limpio);
  if (secreto) return { tipo: "secreto", cual: secreto };
  if (certeza < CERTEZA_MINIMA) return { tipo: "dudoso" };
  const regla = reglaQueLoImpide(limpio, reglas);
  if (regla) return { tipo: "regla", regla };
  const texto = (fuente === "dicho" ? enSegundaPersona(limpio) : limpio).slice(0, RECUERDO_MAXIMO);
  const igual = recuerdoIgual(texto, guardados);
  if (igual) return { tipo: "repetido", recuerdo: igual };
  const sensible = esSensible(texto);
  const cambia = recuerdoQueCambia(texto, guardados);
  if (cambia) return { tipo: "cambia", recuerdo: cambia, texto, certeza, sensible };
  return { tipo: "guardar", texto, certeza, sensible };
}

const SOBRE_MI = /^(?:mi|mis)\s+[a-zñ ]{2,40}\s+(?:es|son|se llama|se llaman|esta en|estan en|vence|cumple)\s+.{1,200}$|^(?:soy alergic[oa] a|naci el|vivo en|trabajo en|mi cumpleanos es)\s+.{2,200}$/;

/** true = la frase es un dato sobre la persona dicho de corrido («mi tipo de sangre es O positivo»), sin pedir nada. */
export const pareceUnDato = (frase: string): boolean => SOBRE_MI.test(textoPlano(frase).replace(/[.!]+$/, "").trim());
