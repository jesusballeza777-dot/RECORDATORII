// La forma de una orden, revisada antes de tocar la base. Las pantallas ya mandan órdenes bien formadas (TypeScript las
// obliga); esto es el segundo candado: si algún día llega algo torcido —un respaldo viejo, un reintento guardado, un
// error de programación—, la puerta de escritura lo rechaza con un mensaje claro en vez de tronar o guardar algo ilegible.
import { ErrorDeAxiom } from "./base.ts";

/** Los mismos topes que tienen los campos de las pantallas. */
export const LIMITES = { clave: 200, paso: 220, nota: 2000, motivo: 220, nombre: 64, unidad: 24, detalle: 120, apunte: 2000, papel: 120, recuerdo: 400, olvido: 120 } as const;

export const ORIGENES = ["voz", "teclado", "aviso", "sistema", "asistente"] as const;
const TIPOS = ["alta", "cerrar", "abrir", "deshacer", "canal", "meta", "lectura", "editar", "mover", "aviso", "cancelar", "recuperar", "reabrir", "medir", "corregir", "habito", "habito_editar", "habito_archivar", "habito_plan", "marcar", "desmarcar", "apunte", "apunte_editar", "apunte_archivar", "cuidar", "descuidar", "reto", "partida", "papel", "papel_titulo", "papel_archivar", "papel_borrar", "recuerdo", "recuerdo_editar", "recuerdo_archivar", "recuerdo_borrar", "olvido", "olvido_quitar"];
const RITMOS = ["diario", "laborables", "semanal"];

const MAL_FORMADA = "No pude guardar eso: faltan datos o no tienen la forma esperada.";

type Campos = Record<string, unknown>;
const esTexto = (v: unknown): v is string => typeof v === "string";
const esNumero = (v: unknown): v is number => typeof v === "number";
const esObjeto = (v: unknown): v is Campos => typeof v === "object" && v !== null && !Array.isArray(v);
const opcional = (v: unknown, prueba: (x: unknown) => boolean): boolean => v === undefined || prueba(v);
const textoONulo = (v: unknown): boolean => v === null || esTexto(v);
const uno = (lista: readonly string[]) => (v: unknown): boolean => esTexto(v) && lista.includes(v);
const version = (v: unknown): boolean => opcional(v, (x) => Number.isSafeInteger(x));

const REGLAS: Record<string, (o: Campos) => boolean> = {
  alta: (o) =>
    esTexto(o.titulo) && esTexto(o.dia) && textoONulo(o.aviso) && textoONulo(o.meta) && opcional(o.origen, uno(ORIGENES)) && opcional(o.zona, esTexto) && opcional(o.paso, textoONulo) && opcional(o.clase, textoONulo),
  cerrar: (o) => esTexto(o.id),
  abrir: (o) => esTexto(o.id),
  deshacer: (o) => esTexto(o.id),
  canal: (o) => esTexto(o.id) && uno(["programado", "falló", "pendiente"])(o.valor),
  meta: (o) => esTexto(o.nombre) && esTexto(o.unidad) && esNumero(o.fin) && esTexto(o.corte) && opcional(o.base, esNumero),
  lectura: (o) => esTexto(o.id) && esNumero(o.valor),
  editar: (o) => {
    if (!esTexto(o.id) || !esObjeto(o.visto) || !esObjeto(o.cambios)) return false;
    for (const lado of [o.visto, o.cambios])
      for (const campo of ["titulo", "nota", "paso", "meta", "clase"]) if (campo in lado && !opcional(lado[campo], textoONulo)) return false;
    return !("titulo" in o.cambios) || esTexto(o.cambios.titulo);
  },
  mover: (o) => esTexto(o.id) && version(o.version) && esTexto(o.dia) && uno(["conservar", "mover", "quitar"])(o.aviso) && opcional(o.zona, esTexto),
  aviso: (o) => esTexto(o.id) && version(o.version) && textoONulo(o.instante),
  cancelar: (o) => esTexto(o.id) && version(o.version) && esTexto(o.motivo),
  recuperar: (o) => esTexto(o.id) && version(o.version),
  reabrir: (o) => esTexto(o.id) && version(o.version) && esTexto(o.paso) && esTexto(o.dia),
  medir: (o) => esTexto(o.meta) && uno(["total", "incremento"])(o.modo) && esNumero(o.cantidad) && opcional(o.origen, uno(ORIGENES)),
  habito: (o) =>
    esTexto(o.nombre) && uno(RITMOS)(o.ritmo) && Number.isSafeInteger(o.veces) && opcional(o.detalle, textoONulo) && opcional(o.hora, textoONulo) && opcional(o.dias, textoONulo) && opcional(o.clase, textoONulo) && opcional(o.origen, uno(ORIGENES)),
  habito_editar: (o) => {
    if (!esTexto(o.id) || !version(o.version) || !esObjeto(o.cambios)) return false;
    const c = o.cambios;
    return opcional(c.nombre, esTexto) && opcional(c.ritmo, uno(RITMOS)) && opcional(c.veces, (x) => Number.isSafeInteger(x)) && opcional(c.detalle, textoONulo) && opcional(c.hora, textoONulo) && opcional(c.dias, textoONulo) && opcional(c.clase, textoONulo);
  },
  habito_archivar: (o) => esTexto(o.id) && typeof o.archivado === "boolean",
  habito_plan: (o) => esTexto(o.id) && (o.plan === null || (esObjeto(o.plan) && esTexto(o.plan.cuando) && opcional(o.plan.donde, textoONulo) && opcional(o.plan.obstaculo, textoONulo) && opcional(o.plan.salida, textoONulo))),
  marcar: (o) => esTexto(o.habito) && esTexto(o.dia) && opcional(o.nota, textoONulo) && opcional(o.origen, uno(ORIGENES)),
  desmarcar: (o) => esTexto(o.habito) && esTexto(o.dia),
  apunte: (o) => esTexto(o.texto) && esTexto(o.dia) && opcional(o.origen, uno(ORIGENES)),
  apunte_editar: (o) => esTexto(o.id) && version(o.version) && esTexto(o.texto),
  apunte_archivar: (o) => esTexto(o.id) && typeof o.archivado === "boolean",
  cuidar: (o) => esObjeto(o.premios) && Object.values(o.premios).every((n) => Number.isSafeInteger(n)) && esTexto(o.dia) && esTexto(o.zona) && opcional(o.origen, uno(ORIGENES)),
  descuidar: (o) => esTexto(o.id),
  reto: (o) => esTexto(o.semana) && textoONulo(o.clave),
  partida: (o) => esTexto(o.juego) && Number.isSafeInteger(o.puntos) && esTexto(o.dia) && ["metros", "estrellas", "cerquitas", "racha", "doradas", "intentos"].every((c) => opcional(o[c], (n) => Number.isSafeInteger(n))),
  papel: (o) =>
    esTexto(o.titulo) && uno(["texto", "archivo", "foto", "pdf"])(o.clase) && uno(["telefono", "claude"])(o.lector) && Array.isArray(o.paginas) && o.paginas.length > 0 && o.paginas.every(esTexto) && Number.isSafeInteger(o.certeza) && esTexto(o.dia) && opcional(o.origen, uno(ORIGENES)),
  papel_titulo: (o) => esTexto(o.id) && version(o.version) && esTexto(o.titulo),
  papel_archivar: (o) => esTexto(o.id) && typeof o.archivado === "boolean",
  papel_borrar: (o) => esTexto(o.id),
  recuerdo: (o) =>
    esTexto(o.texto) && uno(["dicho", "papel", "apunte", "deducido"])(o.fuente) && opcional(o.fuenteId, textoONulo) && opcional(o.pagina, (x) => x === null || Number.isSafeInteger(x)) && Number.isSafeInteger(o.certeza) && opcional(o.sensible, (x) => typeof x === "boolean") && esTexto(o.dia) && opcional(o.origen, uno(ORIGENES)),
  recuerdo_editar: (o) => esTexto(o.id) && version(o.version) && esTexto(o.texto),
  recuerdo_archivar: (o) => esTexto(o.id) && typeof o.archivado === "boolean",
  recuerdo_borrar: (o) => esTexto(o.id),
  olvido: (o) => esTexto(o.texto),
  olvido_quitar: (o) => esTexto(o.id),
  corregir: (o) => Number.isSafeInteger(o.lectura) && uno(["total", "incremento", "anulada"])(o.modo) && (o.modo === "anulada" ? opcional(o.cantidad, esNumero) : esNumero(o.cantidad)),
};

/** Lanza `invalida` si la clave o la orden no tienen la forma de una orden de Nemi. No consulta la base. */
export function revisarForma(clave: unknown, o: unknown): void {
  const claveBuena = esTexto(clave) && clave.length > 0 && clave.length <= LIMITES.clave && clave === clave.trim() && !/[\u0000-\u001f\u007f]/.test(clave);
  const regla = esObjeto(o) && esTexto(o.tipo) && TIPOS.includes(o.tipo) ? REGLAS[o.tipo] : undefined;
  if (!claveBuena || !regla || !regla(o as Campos)) throw new ErrorDeAxiom("invalida", MAL_FORMADA);
}
