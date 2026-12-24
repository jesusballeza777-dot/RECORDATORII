import { expect, test, type Locator, type Page } from '@playwright/test';
import type { DetalleFicha, ResultadoCapturar, ResultadoGuardarProveedor, ResultadoSolicitar } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H05.1 · Indicadores del 15.3, vistos en el programa abierto. Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const INDICADORES = ['puntualidad', 'promesas', 'aceptacion', 'seguimiento', 'arrastre', 'sin_control'];
const cifra = (v: Page, clave: string) => x(x(v, `indicador-${clave}`), 'indicador-cifra');

test('T18 (programa) un periodo sin compromisos dice «Sin datos» en cada indicador: nunca 0 % ni error', async () => {
  const p = await abrirConReloj('2027-03-01T08:00');
  try {
    const v = p.ventana;
    // Una persona no pulsa un atajo antes de ver el menú: en una máquina lenta la ventana aparece antes de estar lista.
    await expect(x(v, 'nav-rendimiento')).toBeVisible();
    await v.keyboard.press('Alt+r');
    await expect(x(v, 'rendimiento-titulo')).toHaveText('Rendimiento · Indicadores');
    await expect(x(v, 'indicadores')).toHaveAttribute('data-tipo', 'semana');
    await expect(x(v, 'indicadores-periodo')).toHaveText('Semana del lun 1 mar al dom 7 mar');
    for (const clave of INDICADORES) {
      await expect(cifra(v, clave)).toHaveText('Sin datos');
      await expect(x(v, `indicador-${clave}`)).toHaveAttribute('data-pb', 'sin-datos');
    }
    // Ni un «0%» en toda la pantalla, ni una franja de error; los botones de las cifras vacías no abren nada.
    await expect(x(v, 'indicadores')).not.toContainText('0%');
    await expect(v.locator('.franja-roja')).toHaveCount(0);
    await expect(x(v, 'grupo-puntualidad-a_tiempo')).toBeDisabled();
    await expect(x(v, 'indicador-lista')).toHaveCount(0);
    await expect(x(x(v, 'indicador-promesas'), 'indicador-de')).toHaveText('Ninguna primera promesa vencía en este periodo.');
    // Por mes, igual. Y en un mes anterior, igual.
    await x(v, 'indicadores-por-mes').click();
    await expect(x(v, 'indicadores-periodo')).toHaveText('Marzo de 2027');
    for (const clave of INDICADORES) await expect(cifra(v, clave)).toHaveText('Sin datos');
    await x(v, 'indicadores-anterior').click();
    await expect(x(v, 'indicadores-periodo')).toHaveText('Febrero de 2027');
    for (const clave of INDICADORES) await expect(cifra(v, clave)).toHaveText('Sin datos');
    await expect(x(v, 'indicadores')).not.toContainText('0%');
    // El periodo actual no tiene «siguiente»: no se miran periodos que no han empezado.
    await x(v, 'indicadores-actual').click();
    await expect(x(v, 'indicadores-siguiente')).toBeDisabled();
    // Con trabajo pero sin compromisos: los cinco porcentajes siguen sin datos; «Sin control» ya tiene qué contar y su cero es un resultado.
    const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Ordenar la carpeta de cotizaciones', origen: 'manual' })).fichaId;
    await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Empezar por enero', planFecha: '2027-03-02' } });
    await expect(cifra(v, 'sin_control')).toHaveText('0');
    await expect(x(x(v, 'indicador-sin_control'), 'indicador-de')).toHaveText('0 de 1 fichas abiertas');
    for (const clave of INDICADORES.slice(0, 5)) await expect(cifra(v, clave)).toHaveText('Sin datos');
  } finally { await p.cerrar(); }
});

/** La semana del 1 al 7 de marzo de la prueba T116, hecha con órdenes de verdad. Devuelve las fichas que se van a buscar. */
async function sembrarSemana(p: Programa): Promise<{ c: string; ana: string; beto: string }> {
  const capturar = async (texto: string) => (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
  const version = async (f: string) => (await consultar<DetalleFicha>(p, 'ficha', { fichaId: f })).ficha.version;
  const clasificar = async (f: string, accion: string) => ordenar(p, 'moverEstado', { fichaId: f, version: await version(f), destino: 'lista', datos: { siguienteAccion: accion, planFecha: '2027-03-01' } });
  const limite = async (f: string, dia: string, motivo?: string) => ordenar(p, 'fijarLimite', { fichaId: f, version: await version(f), limite: { tipo: 'dia', dia }, ...(motivo ? { motivo } : {}) });
  const a = await capturar('Renovar la póliza de la camioneta 3'), b = await capturar('Enviar comprobante de domicilio'), c = await capturar('Pedir estado de cuenta a Llantas Muestra');
  const d = await capturar('Cotizar rines nuevos'), e = await capturar('Contar las cajas de balatas');
  await clasificar(a, 'Llamar a la aseguradora'); await clasificar(b, 'Escanear el recibo'); await clasificar(c, 'Escribir al contacto'); await clasificar(e, 'Ir al almacén');
  await limite(a, '2027-03-02'); await limite(b, '2027-03-03'); await limite(c, '2027-03-04'); await limite(d, '2027-03-05');
  await ordenar(p, 'programarRevision', { fichaId: c, motivo: 'manual', cuando: { dia: '2027-03-03', hora: '10:00' } });
  await ordenar(p, 'fijarPrioridades', { fecha: '2027-03-01', fichas: [e, a, b] });
  const proveedor = (await ordenar<ResultadoGuardarProveedor>(p, 'guardarProveedor', { nombre: 'Neumáticos Ejemplo' })).proveedorId;
  const pedir = async (texto: string, nombre: string, promesa: object, revision: object) => {
    const f = await capturar(texto);
    const contactoId = (await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: proveedor, nombre, zona: 'America/Monterrey' })).contactoId;
    const r = await ordenar<ResultadoSolicitar>(p, 'solicitar', { fichaId: f, version: 1, personas: [{ contactoId, promesa: { cuando: promesa, de: 'mia' } }], queSePide: texto, revision });
    return { f, s: r.solicitudes[0]! };
  };
  const porRevisar = async (f: string) => (await consultar<DetalleFicha>(p, 'ficha', { fichaId: f })).solicitudes[0]!.entregas.find((z) => z.resultado === 'por_revisar')!.id;
  await ponerReloj(p, '2027-03-01T08:30');
  const ana = await pedir('Carta de crédito', 'Ana', { dia: '2027-03-02', hora: '10:00' }, { dia: '2027-03-01', hora: '16:00' });
  const beto = await pedir('Lista de precios', 'Beto', { dia: '2027-03-03', hora: '10:00' }, { dia: '2027-03-03', hora: '10:05' });
  await ponerReloj(p, '2027-03-01T15:00');
  await ordenar(p, 'completar', { fichaId: e, version: await version(e), resultado: 'Son 4 cajas' });
  await ponerReloj(p, '2027-03-01T16:30');
  await ordenar(p, 'registrarGestion', { fichaId: ana.f, version: await version(ana.f), solicitudId: ana.s, medio: 'whatsapp', respuesta: 'acuse', resumen: 'Dice que mañana la manda', revision: { dia: '2027-03-02', hora: '10:05' } });
  await ponerReloj(p, '2027-03-02T09:00');
  await ordenar(p, 'registrarEntrega', { fichaId: ana.f, version: await version(ana.f), solicitudId: ana.s, descripcion: 'Carta firmada' });
  await ponerReloj(p, '2027-03-02T09:30');
  await ordenar(p, 'aceptarEntrega', { fichaId: ana.f, version: await version(ana.f), entregaId: await porRevisar(ana.f) });
  await ordenar(p, 'cancelar', { fichaId: d, version: await version(d), motivo: 'El taller ya no los necesita' });
  await ordenar(p, 'reabrir', { fichaId: e, version: await version(e), motivo: 'Faltó contar una caja', siguienteAccion: 'Contar de nuevo', planFecha: '2027-03-03' });
  await ponerReloj(p, '2027-03-02T17:00');
  await ordenar(p, 'completar', { fichaId: a, version: await version(a), resultado: 'Póliza pagada' });
  await ponerReloj(p, '2027-03-03T10:30');
  await limite(c, '2027-03-05', 'El proveedor pidió dos días más');
  await ponerReloj(p, '2027-03-04T10:00');
  await ordenar(p, 'completar', { fichaId: b, version: await version(b), resultado: 'Enviado' });
  await ponerReloj(p, '2027-03-04T11:00');
  await ordenar(p, 'registrarEntrega', { fichaId: beto.f, version: await version(beto.f), solicitudId: beto.s, descripcion: 'Lista sin fletes' });
  await ponerReloj(p, '2027-03-04T12:00');
  await ordenar(p, 'devolver', { fichaId: beto.f, version: await version(beto.f), entregaId: await porRevisar(beto.f), motivo: 'Falta el flete', promesa: { cuando: { dia: '2027-03-05', hora: '10:00' }, de: 'mia' } });
  await ponerReloj(p, '2027-03-08T09:00');
  return { c, ana: ana.f, beto: beto.f };
}

test('T118 (programa) cada cifra abre las fichas que la forman, y de la ficha se vuelve a la misma cifra', async () => {
  const p = await abrirConReloj('2027-03-01T08:00');
  try {
    const v = p.ventana;
    const s = await sembrarSemana(p);
    await x(v, 'nav-rendimiento').click();
    // Hoy es lunes 8: la semana que empieza no tiene nada decidido.
    await expect(x(v, 'indicadores-periodo')).toHaveText('Semana del lun 8 mar al dom 14 mar');
    await expect(cifra(v, 'puntualidad')).toHaveText('Sin datos');
    await x(v, 'indicadores-anterior').click();
    await expect(x(v, 'indicadores')).toHaveAttribute('data-periodo', '2027-03-01');
    await expect(x(v, 'indicadores-periodo')).toHaveText('Semana del lun 1 mar al dom 7 mar');
    // Las seis cifras de la cuenta hecha a mano (prueba T116).
    const esperado: Record<string, [string, string]> = {
      puntualidad: ['33.3%', '1 de 3 fichas con límite'], promesas: ['50.0%', '1 de 2 primeras promesas'], aceptacion: ['50.0%', '1 de 2 primeras entregas revisadas'],
      seguimiento: ['33.3%', '1 de 3 revisiones que tocaban'], arrastre: ['66.7%', '2 de 3 resultados fijados'], sin_control: ['1', '1 de 4 fichas abiertas'],
    };
    for (const [clave, [valor, de]] of Object.entries(esperado)) {
      await expect(cifra(v, clave)).toHaveText(valor);
      await expect(x(x(v, `indicador-${clave}`), 'indicador-de')).toHaveText(de);
    }
    await expect(x(v, 'grupo-puntualidad-cancelada')).toHaveText('1Canceladas');
    await expect(x(v, 'grupo-seguimiento-despues')).toBeDisabled();
    await expect(x(x(v, 'indicador-arrastre'), 'indicador-aparte')).toHaveCount(0);            // nada aparte: no se dibuja el renglón

    // Una cifra abre sus fichas: las dos revisiones sin atender, con la fecha que explica cada una.
    await x(v, 'grupo-seguimiento-sin_atender').click();
    const lista = x(v, 'indicador-lista');
    await expect(x(lista, 'indicador-lista-titulo')).toHaveText('Seguimiento oportuno · Sin atender (2)');
    const renglones = x(lista, 'indicador-renglon');
    await expect(renglones).toHaveCount(2);
    await expect(renglones.nth(0)).toHaveText('P-003Pedir estado de cuenta a Llantas MuestraRecordatorio · Tocaba mié 3 mar, 10:00 · Sigue pendiente');
    await expect(renglones.nth(1)).toHaveText('P-007Lista de preciosSeguimiento · Tocaba vie 5 mar, 10:00 · Con Beto · Sigue pendiente');
    await expect(x(v, 'grupo-seguimiento-sin_atender')).toHaveAttribute('aria-pressed', 'true');
    // El renglón abre su ficha; «volver» regresa a la misma semana con la misma lista abierta.
    await renglones.nth(0).click();
    await expect(x(v, 'detalle-ficha')).toContainText('Pedir estado de cuenta a Llantas Muestra');
    await expect(x(v, 'nav-rendimiento')).toHaveAttribute('aria-current', 'page');
    await x(v, 'volver').click();
    await expect(x(v, 'indicadores')).toHaveAttribute('data-periodo', '2027-03-01');
    await expect(x(x(v, 'indicador-lista'), 'indicador-lista-titulo')).toHaveText('Seguimiento oportuno · Sin atender (2)');
    // Otra cifra cambia la lista; la misma cifra otra vez la cierra.
    await x(v, 'grupo-puntualidad-vencida').click();
    await expect(x(x(v, 'indicador-lista'), 'indicador-lista-titulo')).toHaveText('Puntualidad interna · Vencidas sin cerrar (1)');
    await expect(x(x(v, 'indicador-lista'), 'indicador-renglon')).toHaveText('P-003Pedir estado de cuenta a Llantas MuestraLímite original: jue 4 mar · Sigue abierta');
    await expect(x(x(v, 'indicador-lista'), 'indicador-renglon')).toHaveAttribute('data-ficha', s.c);
    await x(v, 'grupo-puntualidad-vencida').click();
    await expect(x(v, 'indicador-lista')).toHaveCount(0);
    // Lo que va aparte también abre sus fichas, y dice que no entra a la cuenta.
    await x(v, 'grupo-seguimiento-retirada').click();
    await expect(x(v, 'indicador-lista')).toContainText('Estas van aparte: se enseñan, pero no entran a la cuenta.');
    await expect(x(x(v, 'indicador-lista'), 'indicador-renglon')).toHaveText('P-007Lista de preciosSeguimiento · Tocaba mié 3 mar, 10:05 · Con Beto · Se retiró jue 4 mar, 11:00');
    await x(v, 'grupo-promesas-cumplida').click();
    await expect(x(x(v, 'indicador-lista'), 'indicador-renglon')).toHaveText('P-006Carta de créditoAna prometió para mar 2 mar, 10:00 · Se resolvió mar 2 mar, 09:00');
    await expect(x(x(v, 'indicador-lista'), 'indicador-renglon')).toHaveAttribute('data-ficha', s.ana);
    await x(v, 'grupo-aceptacion-devuelta').click();
    await expect(x(x(v, 'indicador-lista'), 'indicador-renglon')).toHaveText('P-007Lista de preciosEntrega de Beto, revisada jue 4 mar, 12:00 · Motivo: Falta el flete');
    await x(v, 'indicador-lista-cerrar').click();
    await expect(x(v, 'indicador-lista')).toHaveCount(0);

    // Por mes: marzo da las mismas cuentas; la fórmula se puede leer en cada tarjeta.
    await x(v, 'indicadores-por-mes').click();
    await expect(x(v, 'indicadores-periodo')).toHaveText('Marzo de 2027');
    for (const [clave, [valor]] of Object.entries(esperado)) await expect(cifra(v, clave)).toHaveText(valor);
    await x(x(v, 'indicador-arrastre'), 'indicador-como').click();
    await expect(x(v, 'indicador-arrastre')).toContainText('Resultados del día que seguían abiertos al terminar ese día');
    // Mirar los indicadores no escribe nada en el historial.
    const antes = (await consultar<{ total: number }>(p, 'bitacora', {})).total;
    await x(v, 'indicadores-anterior').click();
    await expect(x(v, 'indicadores-periodo')).toHaveText('Febrero de 2027');
    expect(antes).toBeGreaterThan(20);
    expect((await consultar<{ total: number }>(p, 'bitacora', {})).total).toBe(antes);
  } finally { await p.cerrar(); }
});
