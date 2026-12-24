import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import type { Agenda, Bitacora, CierreDelDia, EstadoDelPiloto, ListaDeFichas } from '../../src/compartido/tipos';
import { LUNES_DE_SEMILLA, sembrar, type PuenteDeSemilla } from '../semilla';
import { RAIZ, abrirConReloj, capturar, consultar, ordenar, ponerReloj, reabrir, type Programa } from './ayuda';

// H03.10 · Preparar el piloto (16.6, 17.1) y demostración del día saturado con la semilla del 18.3. Datos ficticios.
const x = (pagina: Page, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const puente = (p: Programa): PuenteDeSemilla => ({ ordenar: (nombre, entrada) => ordenar(p, nombre, entrada), consultar: (nombre, entrada) => consultar(p, nombre, entrada) });

test('PL14 (programa) Piloto: se marca la lista, se empieza, la captura rápida se mide sola y lo anotado sobrevive a cerrar AXIOM', async () => {
  let p = await abrirConReloj('2027-01-04T08:00');
  try {
    let v = p.ventana;
    await expect(x(v, 'nav-piloto')).toBeVisible();                  // el atajo vale cuando la pantalla ya está dibujada
    await v.keyboard.press('Alt+p');
    await expect(x(v, 'piloto-titulo')).toHaveText('Piloto de diez jornadas');
    await expect(x(v, 'nav-piloto')).toHaveAttribute('aria-current', 'page');
    // La lista del 17.1: siete puntos, ninguno marcado. Marcar uno dice cuándo.
    await expect(x(v, 'piloto-lista-estado')).toHaveText('Faltan los 7 puntos. Mientras tanto, usa solo datos ficticios.');
    await expect(x(v, 'piloto-requisitos').locator('input[type="checkbox"]')).toHaveCount(7);
    // La casilla se guarda al instante y se pinta marcada cuando el programa contesta: se pulsa y se espera a verla marcada
    // (check() revisa en el mismo instante del clic y a veces llegaba antes que la respuesta).
    await x(v, 'requisito-disco_cifrado').click();
    await expect(x(v, 'requisito-disco_cifrado')).toBeChecked();
    await expect(x(v, 'piloto-lista-estado')).toHaveText('Faltan 6 puntos. Mientras tanto, usa solo datos ficticios.');
    await expect(x(v, 'requisito-desde-disco_cifrado')).toContainText('Lo marcaste');

    // Empezar: diez jornadas de trabajo, del lunes 4 al viernes 15 de enero.
    await expect(x(v, 'piloto-inicio')).toHaveValue('2027-01-04');
    await x(v, 'piloto-inicio').fill('2026-06-01');
    await x(v, 'piloto-empezar').click();
    await expect(x(v, 'piloto-inicio-falla')).toHaveText('Elige un día de inicio cercano: no más de un mes atrás ni dos meses adelante.');
    await x(v, 'piloto-inicio').fill('2027-01-04');
    await x(v, 'piloto-empezar').click();
    await expect(x(v, 'piloto-jornadas').locator('button')).toHaveCount(10);
    await expect(x(v, 'piloto-periodo')).toContainText('Va 1 jornada.');
    await expect(x(v, 'jornada-1')).toHaveAttribute('data-estado', 'hoy');
    await expect(x(v, 'jornada-2')).toBeDisabled();
    await expect(x(v, 'medida-captura')).toHaveAttribute('data-estado', 'sin_datos');

    // Una captura de verdad, por la ventana de captura rápida: se mide sola y el día cuenta como usado.
    await capturar(p, 'Pedir lista de precios a Frenos Prueba');
    await expect(x(v, 'jornada-1')).toHaveAttribute('data-estado', 'usada');
    await expect(x(v, 'jornada-1')).toContainText('1 captura');
    await expect(x(v, 'medida-valor-captura')).toHaveText(/^\d+(\.\d)? s$/);
    await expect(x(v, 'medida-captura')).toHaveAttribute('data-estado', 'cumple');
    const medido = (await consultar<EstadoDelPiloto>(p, 'piloto')).jornadas[0]!;
    expect(medido.capturas).toBe(1);
    expect(medido.medianaS).toBeLessThan(60);

    // Lo que solo Francisco sabe: minutos de la revisión de la mañana y qué estorbó.
    await x(v, 'jornada-1').click();
    await expect(x(v, 'jornada-medido')).toContainText('1 captura medida');
    await x(v, 'jornada-minutos').fill('mucho');
    await x(v, 'jornada-guardar').click();
    await expect(x(v, 'jornada-falla')).toHaveText('Escribe los minutos con un número entero, de 0 a 600.');
    await x(v, 'jornada-minutos').fill('4');
    await x(v, 'jornada-nota').fill('La Bandeja tenía mucho');
    await x(v, 'jornada-guardar').click();
    await expect(x(v, 'jornada-forma')).toHaveCount(0);
    await expect(x(v, 'jornada-1')).toContainText('1 captura · 4 min');
    await expect(x(v, 'medida-valor-revision')).toHaveText('4 min');
    await expect(x(v, 'medida-valor-jornadas')).toHaveText('1 de 1');
    for (const m of ['omitidos', 'duplicados', 'perdidas']) await expect(x(v, `medida-valor-${m}`)).toHaveText('0');

    // Todo queda en el historial, dicho en palabras.
    const eventos = (await consultar<Bitacora>(p, 'bitacora', { grupo: 'cambios' })).eventos.filter((e) => e.tipo === 'piloto');
    expect(eventos).toHaveLength(3);
    await x(v, 'nav-bitacora').click();
    await expect(v.getByText('Marcaste como listo: El disco está cifrado y la sesión pide contraseña')).toBeVisible();
    await expect(v.getByText('Revisión de la mañana: 4 min')).toBeVisible();

    // Cerrar y volver a abrir dos semanas después: nada se perdió y el piloto ya terminó.
    const datos = p.datos;
    await p.cerrar({ conservarDatos: true });
    p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-18T09:00', AXIOM_SIN_BURBUJA: '1' });
    v = p.ventana;
    await x(v, 'nav-piloto').click();
    await expect(x(v, 'piloto-lista-estado')).toHaveText('Faltan 6 puntos. Mientras tanto, usa solo datos ficticios.');
    await expect(x(v, 'jornada-1')).toContainText('1 captura · 4 min');
    await expect(x(v, 'jornada-2')).toHaveAttribute('data-estado', 'sin_uso');
    await expect(x(v, 'piloto-terminado')).toBeVisible();
    await expect(x(v, 'medida-valor-jornadas')).toHaveText('1 de 10');
    await expect(x(v, 'medida-jornadas')).toHaveAttribute('data-estado', 'no_cumple');
    await expect(x(v, 'medida-accion-jornadas')).toHaveText('Si sigue así: preguntar qué estorbó y recortar.');
    await expect(x(v, 'medida-captura')).toHaveAttribute('data-estado', 'cumple');
    await expect(x(v, 'piloto-guia')).toContainText('Guía de uso en una página');
  } finally { await p.cerrar(); }
});

test('PL15 (programa) día saturado con la semilla: 360 minutos planeados y 300 disponibles; se ordena, se cierra y todo sigue localizable', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const s = await sembrar(puente(p));
    await ordenar(p, 'moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: LUNES_DE_SEMILLA, inicio: '10:00', fin: '11:00' });
    await ordenar(p, 'moverBloque', { tipo: 'reunion', titulo: 'Junta con Finanzas', fecha: LUNES_DE_SEMILLA, inicio: '12:00', fin: '13:00' });
    await v.keyboard.press('Alt+a');
    // La Agenda lo dice con números: no cabe, y sugiere qué mover sin mover nada.
    await expect(x(v, 'cap-disponible')).toHaveText('Disponible 300 min');
    await expect(x(v, 'cap-planeado')).toContainText('Planeado 360 min');
    await expect(x(v, 'cap-exceso')).toHaveText('Te pasas por 60 min. AXIOM no mueve nada: tú decides.');
    await expect(x(v, 'cap-sugerencia')).toBeVisible();
    expect((await consultar<Agenda>(p, 'agenda', { fecha: LUNES_DE_SEMILLA })).capacidad).toMatchObject({ utiles: 480, ocupado: 120, reserva: 60, disponibles: 300, planeados: 360, exceso: 60 });

    // Se ordena: tres resultados, la de llantas se pasa al martes y a lo demás se le da horario.
    const version = async (f: string) => (await consultar<{ ficha: { version: number } }>(p, 'ficha', { fichaId: f })).ficha.version;
    await ordenar(p, 'fijarPrioridades', { fecha: LUNES_DE_SEMILLA, fichas: [s.fichas[4], s.fichas[6], s.fichas[7]] });
    await ordenar(p, 'editarFicha', { fichaId: s.fichas[5], version: await version(s.fichas[5]!), campos: { planFecha: '2027-01-05' } });
    await ordenar(p, 'moverBloque', { tipo: 'trabajo', fichaId: s.fichas[4], fecha: LUNES_DE_SEMILLA, inicio: '08:00', fin: '10:00' });
    await ordenar(p, 'moverBloque', { tipo: 'trabajo', fichaId: s.fichas[6], fecha: LUNES_DE_SEMILLA, inicio: '14:00', fin: '15:30' });
    await ordenar(p, 'moverBloque', { tipo: 'trabajo', fichaId: s.fichas[7], fecha: LUNES_DE_SEMILLA, inicio: '15:30', fin: '16:00' });
    await expect(x(v, 'cap-exceso')).toHaveCount(0);
    await expect(x(v, 'cap-planeado')).toContainText('Planeado 270 min');
    await expect(x(v, 'cap-libres')).toHaveText('Te quedan 30 min libres.');

    // Se trabaja y, antes de salir, se cierra el día en la pantalla: lo que quedó en Lista se pasa a mañana.
    await ponerReloj(p, '2027-01-04T15:30');
    await ordenar(p, 'completar', { fichaId: s.fichas[6], version: await version(s.fichas[6]!), resultado: 'Propuesta enviada' });
    await ponerReloj(p, '2027-01-04T17:50');
    const cierre = await consultar<CierreDelDia>(p, 'cierre');
    expect(cierre.fichas.length).toBeGreaterThan(0);
    await ordenar(p, 'cerrarJornada', { fecha: LUNES_DE_SEMILLA, decisiones: cierre.fichas.map((f) => ({
      fichaId: f.fichaId, version: f.version, decision: f.opciones.includes('reprogramar') ? { tipo: 'reprogramar', planFecha: '2027-01-05' } : { tipo: 'dejar' },
    })) });
    expect((await consultar<CierreDelDia>(p, 'cierre')).cerrado).not.toBeNull();

    // Al día siguiente todo sigue localizable: veinte fichas, ninguna abierta planeada para ayer.
    await ponerReloj(p, '2027-01-05T08:00');
    const abiertas = (await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' })).fichas, cerradas = (await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'cerradas' })).fichas;
    expect(abiertas.length + cerradas.length + 3).toBe(20);                    // más las tres de la Bandeja
    expect(abiertas.filter((f) => (f.estado === 'lista' || f.estado === 'en_curso') && f.planFecha !== null && f.planFecha < '2027-01-05')).toHaveLength(0);
    await x(v, 'nav-abiertas').click();
    await expect(v.getByText('Comparar cotizaciones de llantas para el taller Caribe')).toBeVisible();
    await x(v, 'nav-cerradas').click();
    await expect(v.getByText('Preparar la propuesta de crédito para Suspensiones Ejemplo')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('PL16 la demostración (npm run demo) abre AXIOM en una carpeta aparte, carga los datos ficticios y muestra el lunes saturado', () => {
  // El mismo archivo que usa «npm run demo», en modo de revisión: carga, cuenta, lo dice y cierra.
  const salida = execFileSync(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', '--disable-warning=ExperimentalWarning', 'pruebas/demostracion.mjs'],
    { cwd: RAIZ, env: { ...process.env, AXIOM_DEMO_REVISAR: '1', AXIOM_SIN_BURBUJA: '1' }, encoding: 'utf8', timeout: 90_000 });
  expect(salida).toContain('13 pendientes abiertos · lunes con 360 min planeados y 300 disponibles (te pasas por 60).');
  expect(salida).toContain('Tus datos reales no se tocan.');
});

test('PL17 (programa) Piloto: sin fecha lo dice claro; con inicio futuro el resumen dice cuándo empieza y las medidas no cuentan nada todavía', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await x(v, 'nav-piloto').click();
    await x(v, 'piloto-inicio').fill('');
    await x(v, 'piloto-empezar').click();
    await expect(x(v, 'piloto-inicio-falla')).toHaveText('Elige el día en que empiezas.');
    expect((await consultar<EstadoDelPiloto>(p, 'piloto')).inicio).toBeNull();
    await x(v, 'piloto-inicio').fill('2027-01-11');
    await x(v, 'piloto-empezar').click();
    await expect(x(v, 'resumen-jornadas')).toContainText('Empieza el lun 11 ene');
    await expect(x(v, 'jornada-1')).toHaveAttribute('data-estado', 'futura');
    await expect(x(v, 'medida-jornadas')).toHaveAttribute('data-estado', 'sin_datos');
    // El lunes 11 ya es la jornada 1 y la medida de uso dice «En curso».
    await ponerReloj(p, '2027-01-11T09:00');
    await capturar(p, 'Pedir lista de precios a Frenos Prueba');
    await x(v, 'nav-hoy').click();
    await x(v, 'nav-piloto').click();
    await expect(x(v, 'resumen-jornadas')).toContainText('Jornada 1 de 10');
    await expect(x(v, 'medida-jornadas')).toHaveAttribute('data-estado', 'en_curso');
    await expect(x(v, 'medida-jornadas')).toContainText('En curso');
  } finally { await p.cerrar(); }
});
