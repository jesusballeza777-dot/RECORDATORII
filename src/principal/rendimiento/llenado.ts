import { randomUUID } from 'node:crypto';
import { hoyLocal, sumarDias } from '../../dominio/fechas';
import type { Datos } from '../datos/nucleo';
import { crearProgramador } from '../programador/programador';

/**
 * H10.3 · Llena una base con datos FICTICIOS en volumen, usando solo las órdenes del programa (nada de INSERT a mano):
 * un año de trabajo exagerado, con la mayoría de los pendientes ya cerrados y unos cientos abiertos, como se vería después
 * de mucho uso. Con la misma semilla sale siempre la misma base.
 *
 * Nunca se usa sobre la base de la persona: quien la llama le entrega una base aparte, creada para medir.
 */
export interface Volumen { fichas: number; eventos: number }
export interface Llenado { fichas: number; eventos: number; abiertas: number; avisos: number; avisosPendientes: number; rechazos: number; segundos: number }
export interface PiezasDeLlenado {
  datos: Datos;
  /** Adelanta el reloj con el que se crearon `datos`. */
  avanzar(minutos: number): void;
}

const PROVEEDORES = ['Aceros del Norte', 'Tornillos Regio', 'Empaques Sultana', 'Pinturas Cerro', 'Bandas y Poleas MX', 'Soldaduras Río', 'Cartón del Bravo',
  'Químicos Saltillo', 'Herrajes Mitras', 'Plásticos Obispado', 'Fletes Huasteca', 'Rodamientos Topo', 'Cables Apodaca', 'Lubricantes Santa', 'Maderas Chipinque'];
const VERBOS = ['Pedir cotización de', 'Confirmar entrega de', 'Revisar factura de', 'Negociar precio de', 'Dar seguimiento a', 'Reclamar faltante de', 'Validar muestra de', 'Programar visita por'];
const COSAS = ['lámina calibre 14', 'tornillo hexagonal', 'caja corrugada', 'esmalte gris', 'banda en V', 'electrodo 6013', 'tarima', 'solvente', 'bisagra', 'película estirable'];
const ORIGENES = ['whatsapp', 'correo', 'llamada', 'junta', 'sistema360', 'manual'] as const;
/** Cada cuántas fichas se devuelve el control a quien llama (para que el programa siga respondiendo mientras se llena). */
const FICHAS_POR_PARTE = 10;

/** Azar con semilla (mulberry32): el mismo número da la misma secuencia. */
function azar(semilla: number) {
  let a = semilla >>> 0;
  const sig = (): number => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { si: (p: number): boolean => sig() < p, uno: <T>(l: readonly T[]): T => l[Math.floor(sig() * l.length)]!, entre: (a0: number, b0: number): number => a0 + Math.floor(sig() * (b0 - a0 + 1)) };
}

/** Llena por partes: entrega el avance (de 0 a 1) cada pocas fichas y, al terminar, el resumen. */
export function* llenarPorPartes(p: PiezasDeLlenado, v: Volumen, semilla = 10_003): Generator<number, Llenado, void> {
  const { datos } = p, db = datos.db;
  const r = azar(semilla), t0 = Date.now();
  let rechazos = 0;
  // El generador arma las órdenes por nombre; el esquema de cada una las revisa al llegar, como a cualquier otra.
  const mandar = datos.ordenar as (nombre: string, operacionId: string, entrada: unknown) => unknown;
  const ordenar = <T>(nombre: string, entrada: unknown): T | null => {
    try { return mandar(nombre, randomUUID(), entrada) as T; } catch { rechazos += 1; return null; }
  };
  // El programador de avisos corre como en el programa: al pasar el tiempo, las revisiones y los límites se vuelven avisos.
  // Aquí «Windows» es una función que solo contesta «enviado».
  const programador = crearProgramador({
    datos,
    textos: { numero: (n) => `P-${n}`, motivos: { revision_exigible: 'Toca dar seguimiento', promesa_incumplida: 'No llegó lo prometido', limite_vencido: 'Venció el límite' },
      varios: (n) => `Tienes ${n} asuntos por atender`, repasoTitulo: 'AXIOM', repaso: (v0, s0) => `${v0} vencidos, ${s0} por dar seguimiento` },
    mostrar: (a, s) => { s.resultado(a.avisoIds, 'enviado'); },
    retirar: () => undefined, abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
  });
  const version = db.prepare('SELECT version FROM ficha WHERE id = ?').pluck();
  const ver = (id: string): number => version.get(id) as number;
  const contar = (sql: string): number => (db.prepare(sql).get() as { n: number }).n;
  const dia = (masDias: number): string => sumarDias(hoyLocal(datos.ahora(), datos.zona), masDias);

  const proveedores = PROVEEDORES.map((nombre) => ordenar<{ proveedorId: string }>('guardarProveedor', { nombre })?.proveedorId).filter((x): x is string => typeof x === 'string');
  // Las fichas se reparten en unos 360 días: con 10,000, una cada 51 minutos.
  const paso = Math.max(1, Math.floor((360 * 24 * 60) / v.fichas));
  const ids: string[] = [];
  // Un pendiente no se cierra en el momento: se cierra días después. Mientras tanto sus revisiones y límites se vuelven avisos.
  const porCerrar = new Map<number, string[]>();
  const cerrar = (id: string): void => {
    if (r.si(0.08)) { ordenar('cancelar', { fichaId: id, version: ver(id), motivo: 'Ya no hace falta' }); return; }
    ordenar('completar', { fichaId: id, version: ver(id), resultado: 'Quedó resuelto', evidencia: { tipo: 'nota', contenido: 'Confirmado por teléfono (dato ficticio)' } });
    if (r.si(0.7)) ordenar('archivar', { fichaId: id, version: ver(id) });
  };
  for (let i = 0; i < v.fichas; i += 1) {
    if (i > 0 && i % FICHAS_POR_PARTE === 0) yield (i / v.fichas) * 0.95;
    p.avanzar(paso);
    programador.revisar();
    for (const id of porCerrar.get(i) ?? []) cerrar(id);
    porCerrar.delete(i);
    const texto = `${r.uno(VERBOS)} ${r.uno(COSAS)} · caso ficticio ${i + 1}`;
    const c = ordenar<{ fichaId: string }>('capturar', { texto, origen: r.uno(ORIGENES), ...(proveedores.length > 0 && r.si(0.6) ? { proveedorId: r.uno(proveedores) } : {}) });
    if (!c) continue;
    const id = c.fichaId;
    ids.push(id);
    if (i >= v.fichas - 60 && r.si(0.5)) continue;                    // lo más reciente: la mitad sigue en la Bandeja
    ordenar('moverEstado', { fichaId: id, version: ver(id), destino: 'lista', datos: { siguienteAccion: `Llamar por ${r.uno(COSAS)}`, planFecha: dia(r.entre(0, 5)) } });
    if (r.si(0.5)) ordenar('fijarLimite', { fichaId: id, version: ver(id), limite: { tipo: 'dia', dia: dia(r.entre(1, 12)) }, motivo: 'Fecha pedida por el área' });
    if (r.si(0.45)) ordenar('programarRevision', { fichaId: id, motivo: 'manual', cuando: { dia: dia(r.entre(1, 6)), hora: `${String(r.entre(8, 17)).padStart(2, '0')}:00` } });
    if (r.si(0.5)) ordenar('moverEstado', { fichaId: id, version: ver(id), destino: 'en_curso', datos: { siguienteAccion: `Esperar respuesta de ${r.uno(COSAS)}`, planFecha: dia(r.entre(0, 3)) } });
    for (let k = r.entre(1, 4); k > 0; k -= 1) ordenar('agregarEvidencia', { fichaId: id, tipo: r.si(0.7) ? 'nota' : 'referencia', contenido: `Avance ficticio ${k}: ${r.uno(VERBOS).toLowerCase()} ${r.uno(COSAS)}` });
    if (r.si(0.015)) continue;                                        // unos pocos se quedan abiertos y olvidados
    // Se cierra entre unas horas y unas dos semanas después (de 5 a 400 pendientes más adelante).
    const cuando = i + r.entre(5, 400);
    porCerrar.set(cuando, [...(porCerrar.get(cuando) ?? []), id]);
  }
  // Hasta llegar a los eventos pedidos: más avances en fichas al azar (así crece el historial, que es lo que más pesa).
  let eventos = contar('SELECT COUNT(*) AS n FROM evento');
  while (eventos < v.eventos && ids.length > 0) {
    yield 0.95 + 0.05 * Math.min(1, eventos / v.eventos);
    for (let k = 0; k < 250; k += 1) ordenar('agregarEvidencia', { fichaId: r.uno(ids), tipo: 'nota', contenido: `Nota ficticia ${eventos + k}` });
    eventos = contar('SELECT COUNT(*) AS n FROM evento');
  }
  return {
    fichas: contar('SELECT COUNT(*) AS n FROM ficha'), eventos,
    abiertas: contar("SELECT COUNT(*) AS n FROM ficha WHERE estado NOT IN ('completada', 'cancelada')"),
    avisos: contar('SELECT COUNT(*) AS n FROM aviso'), avisosPendientes: contar("SELECT COUNT(*) AS n FROM aviso WHERE estado IN ('pendiente', 'mostrado', 'pospuesto')"),
    rechazos, segundos: Math.round((Date.now() - t0) / 100) / 10,
  };
}

/** Lo mismo, de corrido. */
export function llenar(p: PiezasDeLlenado, v: Volumen, semilla = 10_003): Llenado {
  const partes = llenarPorPartes(p, v, semilla);
  for (;;) { const x = partes.next(); if (x.done) return x.value; }
}
