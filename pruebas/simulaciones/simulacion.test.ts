import { afterAll, describe, expect, it } from 'vitest';
import { simular } from './simulador';

// Cuantas historias y de que largo. `npm run simular` usa 400 historias de 300 acciones.
const HISTORIAS = Number(process.env.AXIOM_SIMULACIONES ?? 24);
const PASOS = Number(process.env.AXIOM_PASOS ?? 150);
const PRIMERA = Number(process.env.AXIOM_SEMILLA ?? 1);
const POR_TANDA = 20;

const total = { objetivosConInicio: 0, proyeccionesTopadas: 0, ultimosMesesEnCurso: 0, aniosCerrados: 0, aniosRechazados: 0, aniosConInformePrevio: 0, aniosConMetaNueva: 0, cierresDeAnioRevisados: 0, exportacionesRevisadas: 0, celdasExportadas: 0, textosNeutralizados: 0, informesEmitidos: 0, informesSinCambio: 0, informesRechazados: 0, informesConciliados: 0, escenariosGuardados: 0, escenariosCambiados: 0, escenariosArchivados: 0, escenariosRevisados: 0, curvasFijadas: 0, curvasQuitadas: 0, proyeccionesRevisadas: 0, proyeccionesConCurva: 0, diasEncimadosConOtro: 0, relojesOlvidadosEnCerradas: 0, relojesSeguidos: 0, tramosHastaMedianoche: 0, guardadas: 0, rechazos: 0, fichas: 0, eventos: 0, avisos: 0, reinicios: 0, dias: 0, solicitudes: 0, gestiones: 0, incumplidas: 0, entregas: 0, devueltas: 0, aceptadas: 0, descartadas: 0, bloqueos: 0, vinculos: 0, liberadas: 0, tareas360: 0, folios360: 0, cerradasCon360: 0, prontosPago: 0, recalculadas: 0, rutinas: 0, ocurrencias: 0, canceladasPorRutina: 0, bloques: 0, bloquesMovidos: 0, bloquesQuitados: 0, diasConExceso: 0, cambiosDeResultados: 0, diasConResultados: 0, cierres: 0, decisionesDeCierre: 0, cierresRechazados: 0, mediciones: 0, correcciones: 0, metasFijadas: 0, objetivosCreados: 0, objetivosCambiados: 0, objetivosArchivados: 0, objetivosRegresados: 0, lecturasAnotadas: 0, lecturasCorregidas: 0, hitosGuardados: 0, hitosAceptados: 0, hitosReabiertos: 0, proyectosCreados: 0, proyectosCambiados: 0, situacionesDeProyecto: 0, vinculosPuestos: 0, vinculosQuitados: 0, decisionesRegistradas: 0, decisionesCambiadas: 0, decisionesEvaluadas: 0, resumenesArmados: 0, resumenesEditados: 0, indicadoresConDatos: 0, indicadoresSinDatos: 0, etapasConHistoria: 0, tiemposIniciados: 0, tiemposDetenidos: 0, tiemposAnotados: 0, tiemposCorregidos: 0, tiemposAnulados: 0, diasConTraslape: 0, puntajesPuestos: 0, puntajeEncendido: 0, listasPorPuntaje: 0, vistasGuardadas: 0, vistasQuitadas: 0, cambiosDePiloto: 0, capturasMedidas: 0, omitidosVistos: 0 };
const codigos: Record<string, number> = {};
const tandas = Array.from({ length: Math.ceil(HISTORIAS / POR_TANDA) }, (_, i) => ({
  desde: PRIMERA + i * POR_TANDA, hasta: Math.min(PRIMERA + HISTORIAS, PRIMERA + (i + 1) * POR_TANDA) - 1,
}));

describe('Simulaciones de uso al azar', () => {
  it.each(tandas)(`S01 historias $desde a $hasta, ${PASOS} acciones cada una: nada se pierde, todo deja historial y ningun rechazo guarda algo`, ({ desde, hasta }) => {
    for (let s = desde; s <= hasta; s++) {
      const r = simular(s, PASOS);
      total.guardadas += r.guardadas; total.fichas += r.fichas; total.eventos += r.eventos; total.avisos += r.avisosEnPC;
      total.reinicios += r.reinicios; total.dias += r.diasSimulados;
      total.solicitudes += r.solicitudes; total.gestiones += r.gestiones; total.incumplidas += r.promesasIncumplidas;
      total.bloqueos += r.bloqueos; total.vinculos += r.vinculos; total.liberadas += r.liberadas;
      total.tareas360 += r.tareas360; total.folios360 += r.folios360; total.cerradasCon360 += r.cerradasCon360;
      total.prontosPago += r.prontosPago; total.recalculadas += r.recalculadas;
      total.rutinas += r.rutinas; total.ocurrencias += r.ocurrencias; total.canceladasPorRutina += r.canceladasPorRutina;
      total.bloques += r.bloques; total.bloquesMovidos += r.bloquesMovidos; total.bloquesQuitados += r.bloquesQuitados; total.diasConExceso += r.diasConExceso;
      total.cambiosDeResultados += r.cambiosDeResultados; total.diasConResultados += r.diasConResultados;
      total.cierres += r.cierres; total.decisionesDeCierre += r.decisionesDeCierre; total.cierresRechazados += r.cierresRechazados;
      total.mediciones += r.mediciones; total.correcciones += r.correcciones; total.metasFijadas += r.metasFijadas;
      total.objetivosCreados += r.objetivosCreados; total.objetivosCambiados += r.objetivosCambiados; total.objetivosArchivados += r.objetivosArchivados;
      total.objetivosRegresados += r.objetivosRegresados; total.lecturasAnotadas += r.lecturasAnotadas; total.lecturasCorregidas += r.lecturasCorregidas;
      total.aniosCerrados += r.aniosCerrados; total.aniosRechazados += r.aniosRechazados; total.aniosConInformePrevio += r.aniosConInformePrevio; total.aniosConMetaNueva += r.aniosConMetaNueva; total.cierresDeAnioRevisados += r.cierresDeAnioRevisados;
      total.exportacionesRevisadas += r.exportacionesRevisadas; total.celdasExportadas += r.celdasExportadas; total.textosNeutralizados += r.textosNeutralizados;
      total.informesEmitidos += r.informesEmitidos; total.informesSinCambio += r.informesSinCambio; total.informesRechazados += r.informesRechazados; total.informesConciliados += r.informesConciliados;
      total.escenariosGuardados += r.escenariosGuardados; total.escenariosCambiados += r.escenariosCambiados; total.escenariosArchivados += r.escenariosArchivados; total.escenariosRevisados += r.escenariosRevisados;
      total.objetivosConInicio += r.objetivosConInicio; total.proyeccionesTopadas += r.proyeccionesTopadas; total.ultimosMesesEnCurso += r.ultimosMesesEnCurso;
      total.curvasFijadas += r.curvasFijadas; total.curvasQuitadas += r.curvasQuitadas; total.proyeccionesRevisadas += r.proyeccionesRevisadas; total.proyeccionesConCurva += r.proyeccionesConCurva;
      total.hitosGuardados += r.hitosGuardados; total.hitosAceptados += r.hitosAceptados; total.hitosReabiertos += r.hitosReabiertos;
      total.proyectosCreados += r.proyectosCreados; total.proyectosCambiados += r.proyectosCambiados; total.situacionesDeProyecto += r.situacionesDeProyecto;
      total.vinculosPuestos += r.vinculosPuestos; total.vinculosQuitados += r.vinculosQuitados;
      total.decisionesRegistradas += r.decisionesRegistradas; total.decisionesCambiadas += r.decisionesCambiadas; total.decisionesEvaluadas += r.decisionesEvaluadas;
      total.resumenesArmados += r.resumenesArmados; total.resumenesEditados += r.resumenesEditados;
      total.indicadoresConDatos += r.indicadoresConDatos; total.indicadoresSinDatos += r.indicadoresSinDatos; total.etapasConHistoria += r.etapasConHistoria;
      total.tiemposIniciados += r.tiemposIniciados; total.tiemposDetenidos += r.tiemposDetenidos; total.tiemposAnotados += r.tiemposAnotados;
      total.tiemposCorregidos += r.tiemposCorregidos; total.tiemposAnulados += r.tiemposAnulados; total.diasConTraslape += r.diasConTraslape;
      total.diasEncimadosConOtro += r.diasEncimadosConOtro; total.relojesOlvidadosEnCerradas += r.relojesOlvidadosEnCerradas; total.relojesSeguidos += r.relojesSeguidos; total.tramosHastaMedianoche += r.tramosHastaMedianoche;
      total.puntajesPuestos += r.puntajesPuestos; total.puntajeEncendido += r.puntajeEncendido; total.listasPorPuntaje += r.listasPorPuntaje;
      total.vistasGuardadas += r.vistasGuardadas; total.vistasQuitadas += r.vistasQuitadas;
      total.cambiosDePiloto += r.cambiosDePiloto; total.capturasMedidas += r.capturasMedidas; total.omitidosVistos += r.omitidosVistos;
      total.entregas += r.entregas; total.devueltas += r.devueltas; total.aceptadas += r.aceptadas; total.descartadas += r.descartadas;
      for (const [c, n] of Object.entries(r.rechazadas)) { codigos[c] = (codigos[c] ?? 0) + n; total.rechazos += n; }
    }
  }, 300_000);

  it('S02 las historias ejercitaron de verdad el programa: guardaron, rechazaron, avisaron y reiniciaron', () => {
    expect(total.guardadas).toBeGreaterThan(HISTORIAS * PASOS * 0.3);
    expect(total.eventos).toBeGreaterThan(total.guardadas * 0.8);
    expect(total.rechazos).toBeGreaterThan(0);
    if (HISTORIAS * PASOS >= 2000) {
      expect(total.avisos).toBeGreaterThan(0); expect(total.reinicios).toBeGreaterThan(0);
      // F02: tambien pidieron a personas, registraron gestiones y vieron promesas incumplirse.
      expect(total.solicitudes).toBeGreaterThan(0); expect(total.gestiones).toBeGreaterThan(0); expect(total.incumplidas).toBeGreaterThan(0);
      expect(total.entregas).toBeGreaterThan(0); expect(total.devueltas).toBeGreaterThan(0); expect(total.aceptadas).toBeGreaterThan(0); expect(total.descartadas).toBeGreaterThan(0);
      expect(total.bloqueos).toBeGreaterThan(0); expect(total.vinculos).toBeGreaterThan(0); expect(total.liberadas).toBeGreaterThan(0);
      // F03: ligaron fichas al 360 y anotaron folios.
      expect(total.tareas360).toBeGreaterThan(0); expect(total.folios360).toBeGreaterThan(0);
      // H03.3: fijaron prontos pago y algún cambio de calendario recalculó su aviso.
      expect(total.prontosPago).toBeGreaterThan(0);
      // H03.4: hubo rutinas y crearon sus fichas.
      expect(total.rutinas).toBeGreaterThan(0); expect(total.ocurrencias).toBeGreaterThan(0);
      // H03.5: hubo bloques en la agenda, se movieron y se quitaron.
      expect(total.bloques).toBeGreaterThan(0); expect(total.bloquesMovidos).toBeGreaterThan(0); expect(total.bloquesQuitados).toBeGreaterThan(0);
      // H03.6: se eligieron y cambiaron resultados del día.
      expect(total.cambiosDeResultados).toBeGreaterThan(0); expect(total.diasConResultados).toBeGreaterThan(0);
      // H03.7: se cerraron días, se guardaron decisiones y hubo cierres rechazados enteros.
      expect(total.cierres).toBeGreaterThan(0); expect(total.decisionesDeCierre).toBeGreaterThan(0); expect(total.cierresRechazados).toBeGreaterThan(0);
      // H03.8: se midieron meses, se corrigieron (otra versión) y se fijó la meta.
      expect(total.mediciones).toBeGreaterThan(0); expect(total.correcciones).toBeGreaterThan(0); expect(total.metasFijadas).toBeGreaterThan(0);
      // H03.9: se guardaron y se quitaron vistas.
      expect(total.vistasGuardadas).toBeGreaterThan(0); expect(total.vistasQuitadas).toBeGreaterThan(0);
      expect(total.cambiosDePiloto).toBeGreaterThan(0); expect(total.capturasMedidas).toBeGreaterThan(0);
      // H04.2: se crearon, cambiaron, archivaron y regresaron objetivos; se anotaron valores y se corrigieron.
      expect(total.objetivosCreados).toBeGreaterThan(0); expect(total.objetivosCambiados).toBeGreaterThan(0); expect(total.objetivosArchivados).toBeGreaterThan(0);
      expect(total.objetivosRegresados).toBeGreaterThan(0); expect(total.lecturasAnotadas).toBeGreaterThan(0); expect(total.lecturasCorregidas).toBeGreaterThan(0);
      expect(total.aniosCerrados).toBeGreaterThan(0); expect(total.aniosRechazados).toBeGreaterThan(0); expect(total.cierresDeAnioRevisados).toBeGreaterThan(0); expect(total.aniosConInformePrevio).toBeGreaterThan(0); expect(total.aniosConMetaNueva).toBeGreaterThan(0);
      expect(total.exportacionesRevisadas).toBeGreaterThan(0); expect(total.celdasExportadas).toBeGreaterThan(0); expect(total.textosNeutralizados).toBeGreaterThan(0);
      expect(total.informesEmitidos).toBeGreaterThan(0); expect(total.informesSinCambio).toBeGreaterThan(0); expect(total.informesRechazados).toBeGreaterThan(0); expect(total.informesConciliados).toBeGreaterThan(0);
      expect(total.escenariosGuardados).toBeGreaterThan(0); expect(total.escenariosCambiados).toBeGreaterThan(0); expect(total.escenariosArchivados).toBeGreaterThan(0); expect(total.escenariosRevisados).toBeGreaterThan(0);
      expect(total.objetivosConInicio).toBeGreaterThan(0); expect(total.proyeccionesTopadas).toBeGreaterThan(0);
      expect(total.curvasFijadas).toBeGreaterThan(0); expect(total.proyeccionesRevisadas).toBeGreaterThan(0); expect(total.proyeccionesConCurva).toBeGreaterThan(0);
      // H04.3: se definieron y cambiaron hitos, se aceptaron y se les quitó la aceptación.
      expect(total.hitosGuardados).toBeGreaterThan(0); expect(total.hitosAceptados).toBeGreaterThan(0); expect(total.hitosReabiertos).toBeGreaterThan(0);
      // H04.4: se crearon y cambiaron proyectos, cambiaron de situación, y se pusieron y quitaron vínculos de fichas.
      expect(total.proyectosCreados).toBeGreaterThan(0); expect(total.proyectosCambiados).toBeGreaterThan(0); expect(total.situacionesDeProyecto).toBeGreaterThan(0);
      expect(total.vinculosPuestos).toBeGreaterThan(0); expect(total.vinculosQuitados).toBeGreaterThan(0);
      // H04.5: se registraron, cambiaron y evaluaron decisiones.
      expect(total.decisionesRegistradas).toBeGreaterThan(0); expect(total.decisionesCambiadas).toBeGreaterThan(0); expect(total.decisionesEvaluadas).toBeGreaterThan(0);
      expect(total.resumenesArmados).toBeGreaterThan(0); expect(total.resumenesEditados).toBeGreaterThan(0);
      // H05.1: los indicadores se miraron con datos y sin datos.
      expect(total.indicadoresConDatos).toBeGreaterThan(0); expect(total.indicadoresSinDatos).toBeGreaterThan(0);
      // H05.2: el avance de proveedores se miró con etapas que ya tenían historia.
      expect(total.etapasConHistoria).toBeGreaterThan(0);
      expect(total.tiemposIniciados).toBeGreaterThan(0); expect(total.tiemposDetenidos).toBeGreaterThan(0); expect(total.tiemposAnotados).toBeGreaterThan(0);
      expect(total.tiemposCorregidos).toBeGreaterThan(0); expect(total.tiemposAnulados).toBeGreaterThan(0); expect(total.diasConTraslape).toBeGreaterThan(0);
      expect(total.puntajesPuestos).toBeGreaterThan(0); expect(total.puntajeEncendido).toBeGreaterThan(0); expect(total.listasPorPuntaje).toBeGreaterThan(0);
    }
  });

  afterAll(() => {
    console.log(`Simulaciones: ${HISTORIAS} historias de ${PASOS} acciones · ${total.guardadas} guardados · ${total.rechazos} rechazos · ${total.fichas} fichas · ` +
      `${total.eventos} movimientos en el historial · ${total.avisos} avisos en la PC · ${total.reinicios} reinicios · ${total.dias} días simulados · ` +
      `${total.solicitudes} solicitudes · ${total.gestiones} gestiones · ${total.incumplidas} promesas incumplidas · ` +
      `${total.entregas} entregas (${total.devueltas} devueltas, ${total.aceptadas} aceptadas) · ${total.descartadas} solicitudes descartadas · ` +
      `${total.bloqueos} bloqueos · ${total.vinculos} vínculos entre fichas (${total.liberadas} liberados al cerrar la previa) · ` +
      `${total.tareas360} ligas al 360 · ${total.folios360} folios anotados (${total.cerradasCon360} tareas del 360 completadas) · ` +
      `${total.prontosPago} cambios de pronto pago (${total.recalculadas} avisos recalculados por el calendario) · ` +
      `${total.rutinas} rutinas · ${total.ocurrencias} fichas de rutina (${total.canceladasPorRutina} canceladas al cambiar o terminar la rutina) · ` +
      `${total.bloques} bloques en la agenda (${total.bloquesMovidos} movidos, ${total.bloquesQuitados} quitados; ${total.diasConExceso} días revisados con exceso) · ` +
      `${total.cambiosDeResultados} cambios en los resultados del día (${total.diasConResultados} días con resultados) · ` +
      `${total.cierres} días cerrados (${total.decisionesDeCierre} decisiones guardadas, ${total.cierresRechazados} cierres rechazados enteros) · ` +
      `${total.mediciones} mediciones de crédito (${total.correcciones} correcciones con versión nueva, ${total.metasFijadas} cambios de meta) · ` +
      `${total.vistasGuardadas} vistas guardadas o cambiadas (${total.vistasQuitadas} quitadas) · ` +
      `${total.objetivosCreados} objetivos (${total.objetivosCambiados} cambios, ${total.objetivosArchivados} archivados, ${total.objetivosRegresados} regresados; ${total.lecturasAnotadas} valores anotados, ${total.lecturasCorregidas} correcciones) · ` +
      `${total.hitosGuardados} cambios de hitos (${total.hitosAceptados} aceptados, ${total.hitosReabiertos} con la aceptación retirada) · ` +
      `${total.proyectosCreados} proyectos (${total.proyectosCambiados} cambios, ${total.situacionesDeProyecto} de situación; ${total.vinculosPuestos} vínculos puestos, ${total.vinculosQuitados} quitados) · ` +
      `${total.decisionesRegistradas} decisiones (${total.decisionesCambiadas} cambios, ${total.decisionesEvaluadas} evaluadas) · ` +
      `${total.resumenesArmados} resúmenes armados (${total.resumenesEditados} ediciones) · ` +
      `${total.indicadoresConDatos} indicadores con datos y ${total.indicadoresSinDatos} «sin datos» · ${total.etapasConHistoria} etapas con historia revisadas en el avance · ` +
      `tiempo: ${total.tiemposIniciados} relojes iniciados, ${total.tiemposDetenidos} detenidos, ${total.tiemposAnotados} tramos a mano, ${total.tiemposCorregidos} corregidos, ${total.tiemposAnulados} anulados, ${total.diasConTraslape} días vistos con traslape, ${total.diasEncimadosConOtro} encimados con otro día, ${total.relojesSeguidos} relojes seguidos en el mismo minuto, ${total.tramosHastaMedianoche} tramos hasta la medianoche, ${total.relojesOlvidadosEnCerradas} veces un reloj olvidado en ficha cerrada · ` +
      `cambio de año: ${total.aniosCerrados} años cerrados (${total.aniosConInformePrevio} con informe ya emitido, ${total.aniosConMetaNueva} con meta nueva), ${total.aniosRechazados} rechazados, ${total.cierresDeAnioRevisados} cierres revisados · ` +
      `exportaciones: ${total.exportacionesRevisadas} revisadas, ${total.celdasExportadas} celdas comparadas, ${total.textosNeutralizados} textos neutralizados · ` +
      `informes: ${total.informesEmitidos} emitidos, ${total.informesSinCambio} sin cambios, ${total.informesRechazados} rechazados, ${total.informesConciliados} conciliados · ` +
      `escenarios: ${total.escenariosGuardados} guardados, ${total.escenariosCambiados} cambiados, ${total.escenariosArchivados} archivados o regresados, ${total.escenariosRevisados} revisados · ` +
      `proyecciones: ${total.proyeccionesRevisadas} revisadas (${total.proyeccionesTopadas} topadas en el rango del indicador, ${total.ultimosMesesEnCurso} en su último mes sin resultado final, ${total.objetivosConInicio} objetivos con fecha de inicio), ${total.proyeccionesConCurva} con curva, ${total.curvasFijadas} curvas escritas, ${total.curvasQuitadas} quitadas · ` +
      `puntaje: ${total.puntajeEncendido} veces encendido, ${total.puntajesPuestos} calificaciones guardadas, ${total.listasPorPuntaje} listas vistas por puntaje · ` +
      `${total.cambiosDePiloto} cambios en el piloto · ${total.capturasMedidas} capturas con su tiempo medido · ${total.omitidosVistos} seguimientos omitidos contados en el piloto`);
    console.log(`Rechazos por motivo: ${Object.entries(codigos).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(', ')}`);
  });
});
