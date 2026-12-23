// Datos ficticios del apartado 18.3. Crea siempre lo mismo, con el reloj en lunes 4 de enero de 2027, 08:00 de Monterrey.
// Solo para pruebas y demostraciones: vive en pruebas/ y el programa instalado nunca la incluye. Todo entra por las
// operaciones del programa (nada escribe directo en la base).

/** Cómo mandar una orden y hacer una consulta. Sirve igual con el núcleo (Vitest) que con el programa abierto (recorridos). */
export interface PuenteDeSemilla {
  ordenar<T = unknown>(nombre: string, entrada: unknown): T | Promise<T>;
  consultar<T = unknown>(nombre: string, entrada: unknown): T | Promise<T>;
}
export interface Sembrado {
  proveedores: Record<'suspensiones' | 'frenos' | 'llantas' | 'motor' | 'baterias' | 'servicios', string>;
  contactos: Record<'carlos' | 'laura' | 'raul' | 'finanzas' | 'tesoreria', string>;
  talleres: Record<'norte' | 'centro' | 'caribe' | 'desierto', string>;
  /** Las veinte fichas por su número (la 1 es fichas[1]). */
  fichas: Record<number, string>;
}

export const LUNES_DE_SEMILLA = '2027-01-04';
/** Lo planeado para el lunes en la semilla: cinco fichas en Lista que suman 360 minutos. */
export const MINUTOS_PLANEADOS_EL_LUNES = 360;

/**
 * Seis proveedores, cinco contactos, cuatro talleres y veinte fichas: tres en Bandeja (1 a 3), cinco en Lista (4 a 8),
 * cuatro En espera (9 a 12), dos Bloqueadas (13 y 14), dos Por validar (15 y 16), tres Completadas (17 a 19) y una Cancelada (20).
 */
export async function sembrar(p: PuenteDeSemilla): Promise<Sembrado> {
  const version = async (fichaId: string): Promise<number> => (await p.consultar<{ ficha: { version: number } }>('ficha', { fichaId })).ficha.version;
  const proveedor = async (nombre: string, tipo: string): Promise<string> => (await p.ordenar<{ proveedorId: string }>('guardarProveedor', { nombre, tipo })).proveedorId;
  const taller = async (nombre: string, estadoMx: string): Promise<string> => (await p.ordenar<{ tallerId: string }>('guardarTaller', { nombre, estadoMx })).tallerId;
  const contacto = async (nombre: string, zona: string, proveedorId: string | null, puesto: string): Promise<string> =>
    (await p.ordenar<{ contactoId: string }>('guardarContacto', { proveedorId, nombre, zona, puesto })).contactoId;
  const capturar = async (texto: string, origen = 'manual'): Promise<string> => (await p.ordenar<{ fichaId: string }>('capturar', { texto, origen })).fichaId;
  const editar = async (f: string, campos: object): Promise<void> => { await p.ordenar('editarFicha', { fichaId: f, version: await version(f), campos }); };
  const enLista = async (texto: string, siguienteAccion: string, planFecha: string, campos: object = {}): Promise<string> => {
    const f = await capturar(texto);
    await p.ordenar('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion, planFecha } });
    if (Object.keys(campos).length > 0) await editar(f, campos);
    return f;
  };

  const proveedores = {
    suspensiones: await proveedor('Suspensiones Ejemplo', 'suspension'), frenos: await proveedor('Frenos Prueba', 'refacciones_motor'),
    llantas: await proveedor('Llantas Muestra', 'llantas'), motor: await proveedor('Motor Ficticio', 'refacciones_motor'),
    baterias: await proveedor('Baterías Demo', 'baterias'), servicios: await proveedor('Servicios Modelo', 'servicios'),
  };
  const talleres = {
    norte: await taller('Norte', 'Nuevo León'), centro: await taller('Centro', 'Nuevo León'),
    caribe: await taller('Caribe', 'Quintana Roo'), desierto: await taller('Desierto', 'Sonora'),
  };
  const contactos = {
    carlos: await contacto('Carlos', 'America/Monterrey', proveedores.frenos, 'Ventas'),
    laura: await contacto('Laura', 'America/Cancun', proveedores.llantas, 'Ventas'),
    raul: await contacto('Raúl', 'America/Hermosillo', proveedores.suspensiones, 'Crédito y cobranza'),
    finanzas: await contacto('Finanzas', 'America/Monterrey', null, 'Área interna'),
    tesoreria: await contacto('Tesorería', 'America/Monterrey', null, 'Área interna'),
  };
  const fichas: Record<number, string> = {};

  // 1 a 3 · Bandeja: recién capturadas, sin clasificar.
  fichas[1] = await capturar('Carlos pide confirmar el pedido de balatas de la semana', 'whatsapp');
  fichas[2] = await capturar('Llegó correo de Llantas Muestra con nueva lista de precios', 'correo');
  fichas[3] = await capturar('Raúl llamó: quiere revisar el límite de crédito', 'llamada');

  // 4 a 8 · Lista, planeadas para el lunes: 120 + 90 + 90 + 30 + 30 = 360 minutos.
  fichas[4] = await enLista('Revisar la lista de precios de Frenos Prueba', 'Comparar contra la lista anterior', LUNES_DE_SEMILLA,
    { duracionMin: 120, proveedorId: proveedores.frenos, etapaClave: 'lista_precios', tallerId: talleres.norte });
  fichas[5] = await enLista('Comparar cotizaciones de llantas para el taller Caribe', 'Armar la tabla comparativa', LUNES_DE_SEMILLA,
    { duracionMin: 90, proveedorId: proveedores.llantas, tallerId: talleres.caribe });
  fichas[6] = await enLista('Preparar la propuesta de crédito para Suspensiones Ejemplo', 'Escribir plazo y límite propuestos', LUNES_DE_SEMILLA,
    { duracionMin: 90, proveedorId: proveedores.suspensiones, etapaClave: 'credito' });
  fichas[7] = await enLista('Alta en el 360 · Baterías Demo', 'Darlo de alta en el 360', LUNES_DE_SEMILLA, { duracionMin: 30, proveedorId: proveedores.baterias });
  await p.ordenar('ligar360', { fichaId: fichas[7], version: await version(fichas[7]), tipo: 'alta_proveedor' });
  fichas[8] = await enLista('Llamar a Servicios Modelo por el contrato', 'Marcar y pedir el borrador', LUNES_DE_SEMILLA,
    { duracionMin: 30, proveedorId: proveedores.servicios, etapaClave: 'contrato', tallerId: talleres.centro });

  // 9 a 12 · En espera: algo se le pidió a alguien.
  const pedir = async (texto: string, queSePide: string, personas: object[], revision: { dia: string; hora: string }, campos: object, minimo?: number): Promise<string> => {
    const f = await capturar(texto, 'whatsapp');
    await p.ordenar('solicitar', { fichaId: f, version: 1, queSePide, personas, revision, ...(minimo ? { minimo } : {}) });
    if (Object.keys(campos).length > 0) await editar(f, campos);
    return f;
  };
  const promesa = (dia: string, hora: string) => ({ promesa: { cuando: { dia, hora }, de: 'contacto' } });
  fichas[9] = await pedir('Cotización de amortiguadores', 'Cotización por escrito', [{ contactoId: contactos.raul, ...promesa('2027-01-07', '17:00') }],
    { dia: '2027-01-06', hora: '10:00' }, { proveedorId: proveedores.suspensiones, etapaClave: 'lista_precios', tallerId: talleres.desierto });
  fichas[10] = await pedir('Lista de precios de llantas 2027', 'La lista en Excel', [{ contactoId: contactos.laura, ...promesa('2027-01-05', '12:00') }],
    { dia: '2027-01-05', hora: '13:00' }, { proveedorId: proveedores.llantas, etapaClave: 'lista_precios', tallerId: talleres.caribe });
  fichas[11] = await pedir('Estado de cuenta de Frenos Prueba', 'Estado de cuenta al cierre de diciembre', [{ contactoId: contactos.carlos }, { contactoId: contactos.finanzas }],
    { dia: '2027-01-06', hora: '09:30' }, { proveedorId: proveedores.frenos, etapaClave: 'credito' }, 2);
  fichas[12] = await pedir('Confirmar la fecha de pago de enero', 'Fecha de pago confirmada', [{ contactoId: contactos.tesoreria }],
    { dia: '2027-01-05', hora: '09:30' }, {});

  // 13 y 14 · Bloqueadas: no dependen de Francisco.
  const bloquear = async (texto: string, causa: string, responsable: string, dia: string, campos: object): Promise<string> => {
    const f = await capturar(texto);
    await p.ordenar('bloquear', { fichaId: f, version: 1, causa, responsable, revision: { dia, hora: '10:00' } });
    if (Object.keys(campos).length > 0) await editar(f, campos);
    return f;
  };
  fichas[13] = await bloquear('Firmar el convenio con Motor Ficticio', 'Falta la autorización de Dirección', 'Dirección', '2027-01-08', { proveedorId: proveedores.motor, etapaClave: 'contrato' });
  fichas[14] = await bloquear('Incluir al taller Desierto en la cobertura de Baterías Demo', 'El proveedor todavía no surte en Sonora', 'Baterías Demo', '2027-01-11',
    { proveedorId: proveedores.baterias, tallerId: talleres.desierto });

  // 15 y 16 · Por validar: ya hay entrega, falta revisarla.
  const porValidar = async (texto: string, entrega: string, campos: object): Promise<string> => {
    const f = await enLista(texto, 'Revisar lo entregado', '2027-01-05', campos);
    await p.ordenar('agregarEvidencia', { fichaId: f, tipo: 'nota', contenido: entrega });
    await p.ordenar('moverEstado', { fichaId: f, version: await version(f), destino: 'por_validar', datos: {} });
    return f;
  };
  fichas[15] = await porValidar('Descuento por volumen de Frenos Prueba', 'Propuesta recibida: 3 % arriba de 200 piezas', { proveedorId: proveedores.frenos, etapaClave: 'descuento_volumen' });
  fichas[16] = await porValidar('Corrección de precios de Suspensiones Ejemplo', 'Lista corregida recibida por correo', { proveedorId: proveedores.suspensiones, etapaClave: 'lista_precios' });

  // 17 a 19 · Completadas.
  const completada = async (texto: string, resultado: string, campos: object): Promise<string> => {
    const f = await enLista(texto, 'Terminarlo', LUNES_DE_SEMILLA, campos);
    await p.ordenar('completar', { fichaId: f, version: await version(f), resultado });
    return f;
  };
  fichas[17] = await completada('Actualizar contactos de Llantas Muestra', 'Contactos al día', { proveedorId: proveedores.llantas });
  fichas[18] = await completada('Enviar calendario de pagos a Tesorería', 'Enviado', {});
  fichas[19] = await completada('Primera llamada con Servicios Modelo', 'Interesados; pidieron propuesta', { proveedorId: proveedores.servicios, etapaClave: 'acercamiento' });

  // 20 · Cancelada.
  fichas[20] = await enLista('Cotizar rines con Motor Ficticio', 'Pedir cotización', LUNES_DE_SEMILLA, { proveedorId: proveedores.motor });
  await p.ordenar('cancelar', { fichaId: fichas[20], version: await version(fichas[20]), motivo: 'Motor Ficticio no vende rines' });

  return { proveedores, contactos, talleres, fichas };
}

/**
 * Crédito de la semilla: año 4,000,000; enero 300,000 y 90,000; febrero 300,000 y 120,000; marzo 400,000 y 210,000.
 * Un mes que no ha empezado no se mide: llama a esta función con el reloj en abril de 2027 o después.
 */
export async function sembrarCredito(p: PuenteDeSemilla): Promise<void> {
  const PESO = 100;
  await p.ordenar('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 4_000_000 * PESO });
  for (const [mes, total, credito] of [['2027-01', 300_000, 90_000], ['2027-02', 300_000, 120_000], ['2027-03', 400_000, 210_000]] as const) {
    await p.ordenar('registrarMedicion', { mes, totalCentavos: total * PESO, creditoCentavos: credito * PESO, fuente: 'Reporte mensual de compras (ficticio)' });
  }
}
