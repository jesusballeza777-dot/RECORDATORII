import { INDICADORES } from '../../dominio/indicadores';
import { dineroDeInforme, numeroDeInforme, porcentajeDeInforme, tiempoDeInforme, type Conciliacion, type ContenidoDeInforme, type ObjetivoDeInforme } from '../../dominio/informe';
import { sumarMeses, textoDeDia } from '../../dominio/fechas';
import { textos } from '../textos';

// F06 · Las tablas de un informe (H06.3 y H06.4). De aqui salen la pantalla, el PDF y el Excel: las cifras coinciden
// porque son las mismas celdas. Cada celda lleva el texto que se lee y, si es una cifra, su numero exacto para Excel.

const t = textos.plan.informes, th = t.hojas;

export type FormatoDeCelda = 'dinero' | 'porcentaje' | 'entero' | 'decimal';
export interface Celda {
  texto: string;
  /** La cifra exacta: pesos (no centavos), fraccion (0.5666 = 56.66%), entero o decimal. Sin numero, la celda es texto. */
  numero?: number; formato?: FormatoDeCelda;
  /** Solo en pantalla: una barra del porcentaje contra el objetivo. */
  barra?: { pb: number; objetivoPb: number };
  fuerte?: boolean;
  /** Solo en pantalla: el texto va en una marca de color («Sí» en verde, «No» en rojo). */
  marca?: 'verde' | 'rojo';
}
export interface HojaDeInforme {
  clave: 'resumen' | 'credito' | 'indicadores' | 'objetivos' | 'pendientes' | 'tiempo' | 'conciliacion'; titulo: string; columnas: string[]; filas: Celda[][]; pie?: string;
  /** Un nombre por renglon, para encontrarlo en las pruebas. */
  claves?: string[];
}

const texto = (x: string, fuerte = false): Celda => (fuerte ? { texto: x, fuerte } : { texto: x });
const dinero = (centavos: number, fuerte = false): Celda => ({ texto: dineroDeInforme(centavos), numero: centavos / 100, formato: 'dinero', ...(fuerte ? { fuerte } : {}) });
const porcentaje = (pb: number | null, fuerte = false): Celda => (pb === null ? texto(th.sinDatos, fuerte) : { texto: porcentajeDeInforme(pb), numero: pb / 10_000, formato: 'porcentaje', ...(fuerte ? { fuerte } : {}) });
const entero = (n: number): Celda => ({ texto: n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','), numero: n, formato: 'entero' });
/** El numero que se guarda es el que se lee: sale del texto ya redondeado, no de otra cuenta. */
const leido = (texto: string): number => Number(texto.replace(/,/g, ''));
const decimal = (n: number): Celda => { const tx = numeroDeInforme(n); return { texto: tx, numero: leido(tx), formato: 'decimal' }; };
const VACIA: Celda = { texto: '' };

export const nombreDeMes = (mes: string): string => textos.credito.meses[Number(mes.slice(5)) - 1]!;
/** «marzo de 2027» o «2027». */
export const nombreDePeriodo = (tipo: ContenidoDeInforme['tipo'], periodo: string): string => (tipo === 'mensual' ? t.mesDe(nombreDeMes(periodo).toLowerCase(), periodo.slice(0, 4)) : periodo);

/** Un valor de un objetivo, segun su unidad. El proyectado puede traer decimales. */
function valorDe(o: ObjetivoDeInforme, v: number | null, exacto: boolean): Celda {
  if (v === null) return texto(th.sinDatos);
  if (o.unidad === 'dinero') return dinero(Math.round(v));
  if (o.unidad === 'porcentaje') {
    if (Number.isInteger(v)) return porcentaje(v);
    const tx = numeroDeInforme(v / 100);
    return { texto: `${tx}%`, numero: leido(tx) / 100, formato: 'porcentaje' };
  }
  return exacto && Number.isInteger(v) ? entero(v) : decimal(v);
}
const llega = (o: ObjetivoDeInforme, x: boolean | null): Celda => texto(x === null ? th.sinDatos : o.terminado ? (x ? th.logrado : th.noLogrado) : x ? th.si : th.no);

/**
 * Las tablas del informe, en orden. `emitido` es el texto de cuando se emitio (el corte) y `version`, su numero:
 * van en la primera tabla para que quien lea el PDF o el Excel sepa de cuando son los datos.
 */
export function hojasDeInforme(c: ContenidoDeInforme, emitido: string, version: number): HojaDeInforme[] {
  const anio = c.periodo.slice(0, 4), hastaMes = c.tipo === 'mensual' ? c.periodo : `${anio}-12`;
  const meses: string[] = [];
  for (let m = `${anio}-01`; m <= hastaMes; m = sumarMeses(m, 1)) meses.push(m);

  const credito: Celda[][] = meses.map((mes) => {
    const m = c.credito.mediciones.find((x) => x.mes === mes), suyo = c.tipo === 'mensual' && mes === c.periodo;
    if (!m) return [texto(nombreDeMes(mes), suyo), ...(c.credito.mesesSinMedir.includes(mes) ? [texto(th.sinMedicion), VACIA, VACIA, VACIA] : [VACIA, VACIA, VACIA, VACIA])];
    const pb = m.totalCentavos > 0 ? Number((BigInt(m.creditoCentavos) * 10_000n) / BigInt(m.totalCentavos)) : null;
    return [texto(nombreDeMes(mes), suyo), dinero(m.totalCentavos, suyo), dinero(m.creditoCentavos, suyo),
      pb === null ? texto(th.sinDatos, suyo) : { ...porcentaje(pb, suyo), barra: { pb, objetivoPb: c.credito.objetivoPb } }, texto(th.version(m.version))];
  });
  credito.push([texto(th.acumulado, true), dinero(c.credito.acumulado.totalCentavos, true), dinero(c.credito.acumulado.creditoCentavos, true),
    c.credito.acumulado.pb === null ? texto(th.sinDatos, true) : { ...porcentaje(c.credito.acumulado.pb, true), barra: { pb: c.credito.acumulado.pb, objetivoPb: c.credito.objetivoPb } }, VACIA]);
  credito.push([texto(th.objetivoDelAnio), VACIA, VACIA, porcentaje(c.credito.objetivoPb), VACIA]);

  const nombres = textos.rendimiento.indicadores.nombre as Record<string, string>;
  const indicadores: HojaDeInforme = c.tipo === 'mensual'
    ? { clave: 'indicadores', titulo: th.titulos.indicadores, columnas: [th.columnas.indicador, th.columnas.resultado, th.columnas.cumplen, th.columnas.de],
      filas: (c.indicadores[0]?.valores ?? []).map((i) => [texto(nombres[i.clave] ?? i.clave), porcentaje(i.pb), entero(i.numerador), entero(i.denominador)]) }
    : { clave: 'indicadores', titulo: th.titulos.indicadores, columnas: [th.columnas.mes, ...INDICADORES.map((k) => nombres[k] ?? k)],
      filas: c.indicadores.map((m) => [texto(nombreDeMes(m.mes)), ...INDICADORES.map((k) => porcentaje(m.valores.find((v) => v.clave === k)?.pb ?? null))]) };

  const r = c.tiempo.realMin, p = c.tiempo.planeadoMin;
  return [
    { clave: 'resumen', titulo: th.titulos.resumen, columnas: [th.columnas.concepto, th.columnas.valor], filas: [
      [texto(th.periodo), texto(c.tipo === 'mensual' ? t.tituloMensual(nombreDePeriodo(c.tipo, c.periodo)) : t.tituloAnual(c.periodo))],
      [texto(th.emitido), texto(emitido)],
      [texto(th.versionDelInforme), entero(version)],
      [texto(th.estado), texto(c.enCurso ? th.parcial : th.cerrado)],
      ...(c.nota === null ? [] : [[texto(th.nota), texto(c.nota)]]),
    ] },
    { clave: 'credito', titulo: th.titulos.credito, columnas: [th.columnas.mes, th.columnas.total, th.columnas.aCredito, th.columnas.porcentaje, th.columnas.medicion], filas: credito,
      ...(c.credito.mesesSinMedir.length > 0 ? { pie: th.faltaMedir(c.credito.mesesSinMedir.map((m) => nombreDeMes(m).toLowerCase()).join(', ')) } : {}) },
    indicadores,
    { clave: 'objetivos', titulo: th.titulos.objetivos, columnas: [th.columnas.objetivo, th.columnas.vaEn, th.columnas.meta, th.columnas.proyectado, th.columnas.llega, th.columnas.segunPlan, th.columnas.detalle],
      filas: c.objetivos.map((o) => [texto(o.nombre), valorDe(o, o.actual, true), valorDe(o, o.meta, true), valorDe(o, o.proyectado, false), llega(o, o.alcanza),
        o.segunPlan === null ? VACIA : llega(o, o.segunPlan),
        o.fuente === 'credito' && o.objetivoPb !== null ? texto(o.cierrePb === null ? th.creditoSinCierre(porcentajeDeInforme(o.objetivoPb)) : th.creditoCierre(porcentajeDeInforme(o.cierrePb), porcentajeDeInforme(o.objetivoPb))) : VACIA]),
      ...(c.objetivos.length === 0 ? { pie: th.sinObjetivos } : { pie: th.supuesto }) },
    { clave: 'pendientes', titulo: th.titulos.pendientes, columnas: [th.columnas.concepto, th.columnas.cantidad], filas: [
      [texto(th.pendientes.creados), entero(c.pendientes.creados)], [texto(th.pendientes.completados), entero(c.pendientes.completados)], [texto(th.pendientes.cancelados), entero(c.pendientes.cancelados)],
      [texto(th.pendientes.abiertos), entero(c.pendientes.abiertosAlCorte)], [texto(th.pendientes.vencidos), entero(c.pendientes.vencidosAlCorte)],
    ] },
    { clave: 'tiempo', titulo: th.titulos.tiempo, columnas: [th.columnas.concepto, th.columnas.tiempo, th.columnas.minutos], filas: [
      [texto(th.tiempo.registrado), texto(r === null ? th.sinRegistro : tiempoDeInforme(r)), r === null ? VACIA : entero(r)],
      [texto(th.tiempo.planeado), texto(p === null ? th.sinPlan : tiempoDeInforme(p)), p === null ? VACIA : entero(p)],
      ...(r !== null && p !== null ? [[texto(th.tiempo.diferencia), texto(r === p ? th.tiempo.igual : r > p ? th.tiempo.deMas(tiempoDeInforme(r - p)) : th.tiempo.deMenos(tiempoDeInforme(p - r))), entero(r - p)]] : []),
      [texto(th.tiempo.dias), VACIA, entero(c.tiempo.diasConRegistro)],
    ] },
  ];
}

/**
 * La conciliacion como tabla: cada mes del informe junto a la medicion que uso, tal como esta guardada, y la suma.
 * No es parte de lo emitido: se calcula al mirar, contra la base de hoy.
 */
/**
 * La conciliacion contra la base. Sus primeras columnas son del informe y no cambian; la ultima («Vigente al…») se lee
 * el dia que se consulta o se exporta, y por eso lleva la fecha: dos archivos de la misma version pueden diferir solo ahi.
 */
export function hojaDeConciliacion(c: ContenidoDeInforme, k: Conciliacion, alDia: string): HojaDeInforme {
  const tc = t.conciliacion, coincide = (si: boolean): Celda => ({ texto: si ? tc.si : tc.no, marca: si ? 'verde' : 'rojo' });
  const meses = (lista: string[]): string => lista.map((m) => nombreDeMes(m).toLowerCase()).join(', ');
  return {
    clave: 'conciliacion', titulo: tc.titulo,
    columnas: [tc.columnas.mes, tc.columnas.totalInforme, tc.columnas.creditoInforme, tc.columnas.medicion, tc.columnas.totalOriginal, tc.columnas.creditoOriginal, tc.columnas.coincide, tc.columnas.hoy(textoDeDia(alDia, '0000'))],
    claves: [...k.renglones.map((r) => r.mes), 'suma'],
    filas: [
      ...k.renglones.map((r) => [texto(nombreDeMes(r.mes)), dinero(r.enInforme.totalCentavos), dinero(r.enInforme.creditoCentavos), texto(th.version(r.enInforme.version)),
        ...(r.original === null ? [texto(tc.noEsta), VACIA] : [dinero(r.original.totalCentavos), dinero(r.original.creditoCentavos)]), coincide(r.coincide),
        texto(r.vigenteHoy === null ? tc.igual : tc.cambio(r.vigenteHoy.version, dineroDeInforme(r.vigenteHoy.totalCentavos), dineroDeInforme(r.vigenteHoy.creditoCentavos)))]),
      [texto(tc.suma, true), dinero(c.credito.acumulado.totalCentavos, true), dinero(c.credito.acumulado.creditoCentavos, true), VACIA,
        dinero(k.suma.totalCentavos, true), dinero(k.suma.creditoCentavos, true), coincide(k.sumaCoincide), VACIA],
    ],
    pie: [k.concilia ? tc.concilia : tc.noConcilia, ...(k.cambiaronDespues.length > 0 ? [tc.cambiaron(meses(k.cambiaronDespues))] : []), ...(k.medidosDespues.length > 0 ? [tc.medidos(meses(k.medidosDespues))] : [])].join(' · '),
  };
}
