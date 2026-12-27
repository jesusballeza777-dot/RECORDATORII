// Condiciones comerciales de un proveedor (9.1 y 21.2). Dinero en centavos enteros, porcentajes en puntos base.

export const TIPOS_DE_CONDICION = ['plazo_credito', 'limite_credito', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago'] as const;
export type TipoDeCondicion = (typeof TIPOS_DE_CONDICION)[number];
export type Unidad = 'dias' | 'centavos' | 'puntos_base';

/** La unidad la decide el tipo, no quien captura. La lista de precios no lleva numero: lleva su referencia. */
export const UNIDAD_DE: Record<TipoDeCondicion, Unidad | null> = {
  plazo_credito: 'dias', limite_credito: 'centavos', lista_precios: null, descuento_volumen: 'puntos_base', descuento_pronto_pago: 'puntos_base',
};
const VALOR_OBLIGATORIO: readonly TipoDeCondicion[] = ['plazo_credito', 'limite_credito', 'descuento_pronto_pago'];
const DETALLE_OBLIGATORIO: readonly TipoDeCondicion[] = ['lista_precios', 'descuento_volumen', 'descuento_pronto_pago'];
const MAXIMO: Record<Unidad, number> = { dias: 3650, centavos: 100_000_000_000_00, puntos_base: 10_000 };

/** Que le falta a una condicion para poder guardarse. Lista vacia = se puede. */
export function faltantesCondicion(tipo: TipoDeCondicion, valor: number | null, detalle: string): string[] {
  const f: string[] = [];
  const unidad = UNIDAD_DE[tipo];
  if (valor === null) { if (VALOR_OBLIGATORIO.includes(tipo)) f.push('FALTA_VALOR'); }
  else if (unidad === null || !Number.isInteger(valor) || valor < 0 || valor > MAXIMO[unidad]) f.push('VALOR_INVALIDO');
  if (DETALLE_OBLIGATORIO.includes(tipo) && detalle.trim() === '') f.push('FALTA_DETALLE');
  return f;
}

/** "150,000.50", "$1500" o "1 500" a centavos enteros. null si no es una cantidad. */
export function aCentavos(texto: string): number | null {
  const t = texto.replace(/[$\s,]/g, '');
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(t)) return null;
  const [pesos, centavos = ''] = t.split('.');
  return Number(pesos) * 100 + Number(centavos.padEnd(2, '0'));
}

/** "2.5", "2,5" o "2.5 %" a puntos base (250). null si no es un porcentaje entre 0 y 100. */
export function aPuntosBase(texto: string): number | null {
  const t = texto.replace(/[%\s]/g, '').replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const [enteros, decimales = ''] = t.split('.');
  const pb = Number(enteros) * 100 + Number(decimales.padEnd(2, '0'));
  return pb > 10_000 ? null : pb;
}

/** Centavos a "150,000.50" sin depender del idioma de la computadora. */
export function pesosDe(centavos: number): string {
  const entero = Math.trunc(centavos / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const resto = centavos % 100;
  return resto === 0 ? entero : `${entero}.${resto.toString().padStart(2, '0')}`;
}

/** Puntos base a "2.5" (sin ceros de sobra). */
export function porcentajeDe(puntosBase: number): string {
  const resto = puntosBase % 100;
  return resto === 0 ? `${puntosBase / 100}` : `${Math.trunc(puntosBase / 100)}.${resto.toString().padStart(2, '0').replace(/0$/, '')}`;
}

/** La version vigente en un dia: la mas nueva que ya empezo y no ha terminado. */
export function vigenteEn<T extends { version: number; vigenteDesde: string; vigenteHasta: string | null }>(versiones: T[], dia: string): T | null {
  const enVigor = versiones.filter((v) => v.vigenteDesde <= dia && (v.vigenteHasta === null || v.vigenteHasta >= dia));
  return enVigor.sort((a, b) => b.version - a.version)[0] ?? null;
}
