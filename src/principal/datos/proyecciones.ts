import type { BaseDeProyeccion, ProyeccionDeObjetivo, Proyecciones } from '../../compartido/tipos';
import { hoyLocal, mesDeUnDia, mesesDeUnMesAOtro } from '../../dominio/fechas';
import { diaDeInicio, MAXIMO_DE_UNIDAD } from '../../dominio/plan';
import { comoValor, curvaDeHitos, curvaGuardada, desdeLaPartida, limitesDeLogro, MAXIMO_DE_MESES_DE_CURVA, mesesDelPeriodo, proyeccionLineal, proyeccionPorCurva } from '../../dominio/proyeccion';
import { baseDeEscenario } from '../../dominio/escenario';
import type { Lector } from './consultas';
import { escenariosDe } from './escenarios';
import { consultarCredito } from './credito';
import { avanceDeHitos, hayPlan, hitosVivos, lecturasDe, type FilaObjetivo } from './plan';

// F06 · H06.1 Proyecciones. Solo lee: toma los numeros reales de cada objetivo y los pasa a la regla (dominio/proyeccion).
// De donde salen los meses y lo logrado: docs/CASOS-F06.md, seccion 3.

/**
 * Los numeros reales con los que se proyecta un objetivo.
 * - Credito: de enero al ultimo mes medido; lo logrado es el credito acumulado y la meta, el objetivo sobre el estimado de compras.
 * - Con lecturas: del mes en que se creo al mes de su ultima lectura; totales, hasta el mes del corte.
 * - Por hitos: los meses completos hasta hoy; la curva sale de las fechas y pesos de los hitos.
 */
export function baseDeProyeccion(l: Lector, f: FilaObjetivo, ahora: string, hoy: string): BaseDeProyeccion {
  if (f.fuente === 'credito' && f.anio !== null) {
    const c = consultarCredito(l, ahora, f.anio), r = c.resumen, desdeMes = `${f.anio}-01`, meses = mesesDelPeriodo(desdeMes, 12);
    const transcurridos = r.ultimoMes === null ? 0 : mesesDeUnMesAOtro(desdeMes, r.ultimoMes);
    const medidos = new Set(c.meses.map((m) => m.mes));
    const nota = r.situacion === 'sin_estimado' ? 'sin_estimado' as const : r.situacion === 'estimado_rebasado' ? 'estimado_rebasado' as const : null;
    const guardada = curvaGuardada(f.curva ?? null, 12);
    let acumulado = 0;
    const historia = [...c.meses].sort((a, b) => a.mes.localeCompare(b.mes)).map((m) => ({ mes: mesesDeUnMesAOtro(desdeMes, m.mes), logrado: (acumulado += m.creditoCentavos) }));
    return {
      unidad: 'dinero', sinDatos: r.ultimoMes === null ? 'sin_mediciones' : null, desdeMes, meses, partida: 0, sentido: 1,
      // Con enteros grandes: objetivo × estimado puede pasar de lo que un numero comun guarda exacto.
      meta: nota !== null || r.anualCentavos === null ? null : Number((BigInt(c.meta.objetivoPb) * BigInt(r.anualCentavos) + 9_999n) / 10_000n),
      logrado: r.creditoCentavos, transcurridos, totales: 12, historia,
      curva: guardada === null ? null : { origen: 'escrita', pesos: guardada }, curvaCaduca: false,
      credito: { anio: f.anio, objetivoPb: c.meta.objetivoPb, cierrePb: r.avancePb, estimadoCentavos: c.meta.estimadoCentavos, totalCentavos: r.totalCentavos, nota,
        mesesSinMedir: meses.slice(0, transcurridos).filter((m) => !medidos.has(m)) },
    };
  }
  const desdeMes = mesDeUnDia(diaDeInicio(f.inicio, hoyLocal(f.creado_en, l.zona))), totales = mesesDeUnMesAOtro(desdeMes, mesDeUnDia(f.corte)), meses = mesesDelPeriodo(desdeMes, totales);
  const partida = f.base ?? 0, meta = f.meta ?? partida;
  if (f.fuente === 'hitos') {
    const hitos = hitosVivos(l.db, f.id), avance = avanceDeHitos(hitos);
    const d = desdeLaPartida(f.base, meta, avance ?? partida);
    const pesos = curvaDeHitos(hitos.map((h) => ({ fecha: h.fecha, pesoPb: h.peso_pb })), desdeMes, totales);
    // Los meses completos hasta hoy: el mes que corre todavia no cuenta.
    const transcurridos = Math.max(0, Math.min(totales, mesesDeUnMesAOtro(desdeMes, mesDeUnDia(hoy)) - 1));
    // El camino real: lo aceptado hasta el final de cada mes. Lo aceptado en el mes que corre se ve en «hoy».
    const porMes = new Map<number, number>();
    for (const h of hitos) {
      if (h.aceptado_en === null) continue;
      const k = Math.max(1, mesesDeUnMesAOtro(desdeMes, mesDeUnDia(hoyLocal(h.aceptado_en, l.zona))));
      porMes.set(k, (porMes.get(k) ?? 0) + h.peso_pb);
    }
    let suma = 0;
    const historia = [...porMes.entries()].sort((a, b) => a[0] - b[0]).map(([mes, peso]) => ({ mes, logrado: desdeLaPartida(f.base, meta, (suma += peso)).logrado }))
      .filter((x) => x.mes <= transcurridos);
    return {
      unidad: f.unidad, sinDatos: avance === null ? 'sin_hitos' : null, desdeMes, meses, partida, sentido: d.sentido, meta: d.meta, logrado: d.logrado,
      transcurridos, totales, historia,
      curva: pesos === null ? null : { origen: 'hitos', pesos }, curvaCaduca: false, credito: null,
    };
  }
  const lecturas = lecturasDe(l.db, f.id), vigente = lecturas.find((x) => x.vigente) ?? null;
  const d = desdeLaPartida(f.base, meta, vigente?.valor ?? partida);
  const guardada = curvaGuardada(f.curva ?? null, totales);
  const transcurridos = vigente === null ? 0 : Math.max(0, Math.min(totales, mesesDeUnMesAOtro(desdeMes, mesDeUnDia(vigente.fecha))));
  // El camino real: la lectura que valia al terminar cada mes (la mas reciente de ese mes).
  const delMes = new Map<number, number>();
  for (const x of [...lecturas].reverse()) delMes.set(Math.max(1, mesesDeUnMesAOtro(desdeMes, mesDeUnDia(x.fecha))), desdeLaPartida(f.base, meta, x.valor).logrado);
  const historia = [...delMes.entries()].sort((a, b) => a[0] - b[0]).map(([mes, logrado]) => ({ mes, logrado })).filter((x) => x.mes <= transcurridos);
  return {
    unidad: f.unidad, sinDatos: vigente === null ? 'sin_lecturas' : null, desdeMes, meses, partida, sentido: d.sentido, meta: d.meta, logrado: d.logrado,
    transcurridos, totales, historia,
    curva: guardada === null ? null : { origen: 'escrita', pesos: guardada }, curvaCaduca: (f.curva ?? null) !== null && guardada === null, credito: null,
  };
}

/** La proyeccion de un objetivo: los numeros reales y las dos cuentas (linea recta y, si hay curva, por curva). */
export function proyectar(l: Lector, f: FilaObjetivo, ahora: string, hoy: string): ProyeccionDeObjetivo {
  const b = baseDeProyeccion(l, f, ahora, hoy);
  // Mientras no pase la fecha de corte no hay «resultado final», aunque la ultima lectura ya sea del ultimo mes.
  const enCurso = hoy <= f.corte, datos = { ...b, enCurso, limites: limitesDeLogro(b.partida, b.sentido, MAXIMO_DE_UNIDAD[b.unidad]) };
  const lineal = b.sinDatos === null ? proyeccionLineal(datos) : null;
  const porCurva = b.sinDatos === null && b.curva !== null ? proyeccionPorCurva(datos, b.curva.pesos) : null;
  const escenarios = escenariosDe(l.db, f.id, baseDeEscenario(b));
  return {
    ...b, objetivoId: f.id, version: f.version, nombre: f.nombre, indicador: f.indicador, fuente: f.fuente, corte: f.corte, enCurso, lineal, porCurva,
    proyectadoComoValor: lineal === null || lineal.proyectado === null ? null : comoValor(b.partida, b.sentido, lineal.proyectado),
    // En credito la meta es un porcentaje: comprar mas de lo estimado no la acerca. Se compara el cierre con el objetivo.
    alcanza: lineal === null ? null : b.credito !== null ? (b.credito.cierrePb === null ? null : b.credito.cierrePb >= b.credito.objetivoPb) : lineal.alcanza,
    // Una curva se escribe mes por mes: sin meses, o con mas de diez años, no se ofrece.
    admiteCurva: f.fuente !== 'hitos' && b.totales >= 1 && b.totales <= MAXIMO_DE_MESES_DE_CURVA,
    escenarios: escenarios.vivos, escenariosArchivados: escenarios.archivados,
  };
}

/** La pestaña «Proyecciones»: los objetivos vigentes, por fecha de corte. */
export function consultarProyecciones(l: Lector, ahora: string): Proyecciones {
  const hoy = hoyLocal(ahora, l.zona), base = { ahora, hoy, zona: l.zona };
  if (!hayPlan(l.db)) return { ...base, disponible: false, objetivos: [] };
  const filas = l.db.prepare('SELECT * FROM objetivo WHERE espacio_id = ? AND archivado_en IS NULL ORDER BY corte, creado_en, id').all(l.espacioId) as FilaObjetivo[];
  return { ...base, disponible: true, objetivos: filas.map((f) => proyectar(l, f, ahora, hoy)) };
}
