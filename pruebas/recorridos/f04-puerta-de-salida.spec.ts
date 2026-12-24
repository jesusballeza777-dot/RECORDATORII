import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Plan, ResultadoCapturar, ResultadoProyecto } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, type Programa } from './ayuda';

// Puerta de salida de F04 (16.7): «partir de la meta del 70% y llegar hasta la evidencia de una ficha sin buscar a mano».
// Todo el camino se hace con clics sobre lo que la pantalla ofrece: ni el buscador ni el teclado. Datos ficticios.
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const OBJETIVO = '70 % de compras a crédito en 2027', PROYECTO = 'Crédito con Llantas Muestra';
const NOTA = 'Estado de cuenta recibido por correo (ficticio).', REFERENCIA = 'Carpeta Compras 2027 › Llantas Muestra (ficticia)';
const P = 100;
const medir = (p: Programa, mes: string, total: number, credito: number) =>
  ordenar(p, 'registrarMedicion', { mes, totalCentavos: total * P, creditoCentavos: credito * P, fuente: 'Reporte mensual de compras (ficticio)' });

test('T96 (programa) puerta de salida de F04: de la meta del 70 % a la evidencia de una ficha, solo con clics, por el proyecto, por el objetivo, por una decisión y por el resumen de la semana', async () => {
  const p = await abrirConReloj('2027-04-05T09:00');                  // lunes
  try {
    const v = p.ventana;
    // La meta del 70 % se crea como lo haría Francisco: con la sugerencia de la pantalla. Las compras de tres meses dan 42 %.
    await x(v, 'nav-plan').click();
    await x(v, 'sugerencia-usar-credito').click();
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Objetivo guardado.');
    await medir(p, '2027-01', 300_000, 90_000);
    await medir(p, '2027-02', 300_000, 120_000);
    await medir(p, '2027-03', 400_000, 210_000);
    const objetivoId = (await consultar<Plan>(p, 'objetivos')).objetivos[0]!.id;
    // El trabajo de la semana: un proyecto del objetivo, tres fichas, dos evidencias en la primera y una decisión nacida en la segunda.
    const proyectoId = (await ordenar<ResultadoProyecto>(p, 'crearProyecto', { nombre: PROYECTO, resultado: 'Contrato firmado con crédito a 45 días.', objetivoId })).proyectoId;
    const fichas: string[] = [];
    for (const texto of ['Pedir estado de cuenta a Llantas Muestra', 'Comparar tres cotizaciones de llantas', 'Agendar visita con el gerente']) {
      const fichaId = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
      fichas.push(fichaId);
      await ordenar(p, 'vincularFicha', { fichaId, destino: { tipo: 'proyecto', id: proyectoId } });
    }
    await ordenar(p, 'vincularFicha', { fichaId: fichas[2]!, destino: { tipo: 'objetivo', id: objetivoId } });
    await ordenar(p, 'agregarEvidencia', { fichaId: fichas[0]!, tipo: 'nota', contenido: NOTA });
    await ordenar(p, 'agregarEvidencia', { fichaId: fichas[0]!, tipo: 'referencia', contenido: REFERENCIA });
    await ordenar(p, 'completar', { fichaId: fichas[0]!, version: 1, resultado: 'Con el estado de cuenta, Llantas Muestra ofrece 45 días' });
    await ordenar(p, 'registrarDecision', {
      problema: 'Llantas Muestra solo vendía de contado.', decision: 'Pedir crédito a 45 días con el estado de cuenta', razon: 'Sube el porcentaje de compras a crédito.',
      evaluarEl: '2027-04-09', objetivoId, sobreFichaId: fichas[1]!,
    });
    const enLaFicha = async (folio: string): Promise<void> => {
      await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText(folio);
    };
    const conSuEvidencia = async (): Promise<void> => {
      await enLaFicha('P-001');
      await expect(x(v, 'evidencias')).toContainText(NOTA);
      await expect(x(v, 'evidencias')).toContainText(REFERENCIA);
    };

    // CAMINO 1 · La puerta: Plan › la meta del 70 % › su proyecto › la ficha › su evidencia. Cuatro clics.
    await x(v, 'nav-hoy').click();
    await x(v, 'nav-plan').click();                                                        // clic 1
    const tarjeta = x(v, `objetivo-${OBJETIVO}`);
    await expect(x(tarjeta, 'objetivo-cifras')).toHaveText('42.0% meta 70.0% · Dato de marzo');
    await tarjeta.click();                                                                 // clic 2
    await expect(x(v, 'objetivo-titulo')).toHaveText(OBJETIVO);
    await expect(x(v, 'cifra-meta')).toContainText('70.0%');
    await expect(x(v, 'cifra-hoy')).toContainText('42.0%');
    const proyecto = x(x(v, 'objetivo-proyectos'), `proyecto-${PROYECTO}`);
    await expect(proyecto).toHaveAttribute('data-fichas', '3');
    await proyecto.click();                                                                // clic 3
    await expect(x(v, 'proyecto-titulo')).toHaveText(PROYECTO);
    await expect(x(x(v, 'plan-ficha-1'), 'plan-ficha-evidencias')).toHaveText('2 evidencias');   // la lista ya dice cuál tiene evidencia
    await expect(x(x(v, 'plan-ficha-2'), 'plan-ficha-evidencias')).toHaveText('Sin evidencias');
    await x(v, 'plan-ficha-1').click();                                                    // clic 4
    await conSuEvidencia();
    await expect(x(v, 'estado-ficha')).toHaveText('Completada');
    // Y de regreso por donde se vino, también sin buscar: ficha › proyecto › objetivo.
    await x(v, 'volver').click();
    await expect(x(v, 'proyecto-titulo')).toHaveText(PROYECTO);
    await x(v, 'proyecto-ir-a-objetivo').click();
    await expect(x(v, 'objetivo-titulo')).toHaveText(OBJETIVO);

    // CAMINO 2 · Directo desde el objetivo: sus fichas (las del proyecto y la ligada a mano) cuentan una vez cada una.
    await expect(x(v, 'objetivo-fichas')).toHaveAttribute('data-fichas', '3');
    await expect(x(x(x(v, 'objetivo-fichas'), 'plan-ficha-1'), 'plan-ficha-por')).toHaveText(`Llega por: Proyecto «${PROYECTO}»`);
    await expect(x(x(x(v, 'objetivo-fichas'), 'plan-ficha-3'), 'plan-ficha-por')).toHaveText(`Llega por: Proyecto «${PROYECTO}» · Objetivo «${OBJETIVO}»`);
    await x(x(v, 'objetivo-fichas'), 'plan-ficha-1').click();
    await conSuEvidencia();
    // La ficha dice a qué pertenece y lleva de vuelta al proyecto.
    await x(x(v, 'pertenece-proyecto'), 'pertenece-ir').click();
    await expect(x(v, 'proyecto-titulo')).toHaveText(PROYECTO);
    await x(v, 'proyecto-ir-a-objetivo').click();

    // CAMINO 3 · Por la decisión que se tomó por este objetivo: decisión › la ficha donde nació.
    await expect(x(v, 'plan-decisiones')).toHaveAttribute('data-decisiones', '1');
    await x(x(v, 'plan-decisiones'), 'decision-1').click();
    await expect(x(v, 'decision-titulo')).toHaveText('D-001 · Pedir crédito a 45 días con el estado de cuenta');
    await x(v, 'decision-ir-a-origen').click();
    await enLaFicha('P-002');
    await expect(x(v, 'ficha-decisiones')).toContainText('D-001');
    await x(v, 'volver').click();
    await x(v, 'decision-ir-a-objetivo').click();
    await expect(x(v, 'objetivo-titulo')).toHaveText(OBJETIVO);

    // CAMINO 4 · Por el resumen de la semana: el logro abre su ficha, con su evidencia.
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-resumen').click();
    await x(v, 'resumen-armar').click();
    const logro = x(x(v, 'resumen-seccion-logros'), 'resumen-renglon');
    await expect(logro).toHaveText(['P-001Pedir estado de cuenta a Llantas Muestra · Resultado: Con el estado de cuenta, Llantas Muestra ofrece 45 días→']);
    await x(logro.first(), 'resumen-abrir-ficha').click();
    await conSuEvidencia();
    await x(v, 'volver').click();
    await expect(x(v, 'plan-titulo')).toHaveText('Plan · Resumen semanal');

    // En todo el camino no se escribió nada en el buscador.
    await expect(x(v, 'buscador')).toHaveValue('');
  } finally { await p.cerrar(); }
});
