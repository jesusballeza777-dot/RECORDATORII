import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  CentroDeAvisos, DetalleFicha, Hoy, ResultadoCapturar, ResultadoCierre, ResultadoGuardarProveedor, ResultadoSolicitar, Seguimiento,
} from '../../src/compartido/tipos';
import { crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H02.10 · T22: el caso P-041 de principio a fin (7.4), con base vacía y reloj controlado. Datos ficticios (18.3).
// «Obtener condiciones de crédito de Suspensiones Ejemplo». Límite: viernes 8 de enero de 2027, 13:00.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const cuando = (x: string) => ({ dia: x.slice(0, 10), hora: x.slice(11) });
const contar = (sql: string): number => b.db.prepare(sql).pluck().get() as number;
const lista = (sql: string): string[] => b.db.prepare(sql).pluck().all() as string[];

describe('H02.10 caso P-041 (7.4)', () => {
  it('T22 P-041 completo: cada paso deja lo que dice el mapa 4 y al final se cumplen todos los conteos', () => {
    let fichaId = '';
    const detalle = () => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
    const version = () => detalle().ficha.version;
    const avisos = () => (b.datos.consultas.avisos(undefined as never) as CentroDeAvisos).avisos;
    const hoy = () => b.datos.consultas.hoy(undefined as never) as Hoy;
    const seguimiento = () => b.datos.consultas.seguimiento(undefined as never) as Seguimiento;
    const reloj = (local: string) => { b.reloj.poner(local); return (ord<{ creados: number }>('revisarReloj', {})).creados; };
    const resultados = () => lista('SELECT resultado FROM promesa ORDER BY version');

    // 1 · Lun 4, 08:15 · pega «Pedir carta a Carlos».
    b.reloj.poner('2027-01-04T08:15');
    fichaId = ord<ResultadoCapturar>('capturar', { texto: 'Pedir carta a Carlos', origen: 'whatsapp' }).fichaId;
    expect(detalle().ficha).toMatchObject({ numero: 1, estado: 'bandeja' });

    // 2 · 08:25 · solicitud, promesa jue 7 17:00, revisión mié 6 10:00. Límite: vie 8, 13:00.
    b.reloj.poner('2027-01-04T08:25');
    const proveedorId = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Suspensiones Ejemplo' }).proveedorId;
    const carlos = ord<{ contactoId: string }>('guardarContacto', { proveedorId, nombre: 'Carlos', puesto: 'Ventas', medio: 'whatsapp', zona: 'America/Monterrey' }).contactoId;
    ord('editarFicha', { fichaId, version: version(), campos: { titulo: 'Obtener condiciones de crédito de Suspensiones Ejemplo' } });
    const pedido = ord<ResultadoSolicitar>('solicitar', {
      fichaId, version: version(), queSePide: 'Carta de crédito con plazo, límite y flete', revision: cuando('2027-01-06 10:00'),
      personas: [{ contactoId: carlos, promesa: { cuando: cuando('2027-01-07 17:00'), de: 'mia' } }],
    });
    const solicitudId = pedido.solicitudes[0]!;
    ord('fijarLimite', { fichaId, version: version(), limite: { tipo: 'instante', dia: '2027-01-08', hora: '13:00' } });
    expect(detalle()).toMatchObject({ ficha: { estado: 'en_espera', limiteVigente: '2027-01-08T19:00:00Z' }, solicitudes: [{ estado: 'abierta', promesas: [{ version: 1, resultado: 'vigente', venceEn: '2027-01-07T23:00:00Z' }] }] });
    expect(seguimiento().filas).toMatchObject([{ quien: 'Carlos', pestana: 'proximo' }]);

    // 3 · Mié 6, 10:00 · aviso: toca dar seguimiento. Un segundo antes, nada.
    expect(reloj('2027-01-06T09:59')).toBe(0);
    expect(reloj('2027-01-06T10:00')).toBe(1);
    expect(avisos().map((a) => a.motivo)).toEqual(['revision_exigible']);
    expect(hoy().intervenir.map((x) => x.motivos.map((m) => m.motivo))).toEqual([['revision_exigible']]);

    // 4 y 5 · «¿Cómo va?» · gestión 1: «aún en preparación», revisar jue 17:00. El aviso queda atendido.
    b.reloj.poner('2027-01-06T10:05');
    ord('registrarGestion', { fichaId, version: version(), solicitudId, medio: 'whatsapp', respuesta: 'acuse', resumen: 'Aún en preparación', revision: cuando('2027-01-07 17:00') });
    expect(avisos()).toEqual([]);
    expect(detalle()).toMatchObject({ ficha: { estado: 'en_espera' }, solicitudes: [{ revision: { venceEn: '2027-01-07T23:00:00Z', exigible: false } }] });

    // 6 · Jue 7, 17:01 · un aviso de la ficha con dos renglones: promesa 1 incumplida y revisión.
    expect(reloj('2027-01-07T16:59')).toBe(0);
    expect(reloj('2027-01-07T17:01')).toBe(2);
    expect(avisos().map((a) => a.motivo).sort()).toEqual(['promesa_incumplida', 'revision_exigible']);
    expect(new Set(avisos().map((a) => a.fichaId)).size).toBe(1);
    expect(hoy().intervenir).toHaveLength(1);
    expect(hoy().intervenir[0]!.motivos.map((m) => m.motivo)).toEqual(['promesa_incumplida', 'revision_exigible']);
    expect(seguimiento().filas).toMatchObject([{ pestana: 'vencido', promesa: { incumplida: true } }]);
    expect(resultados()).toEqual(['incumplida']);

    // 7 y 8 · «¿Qué pasó?» · 17:10 · gestión 2, promesa 2: vie 09:00. La promesa 1 se conserva, incumplida.
    b.reloj.poner('2027-01-07T17:10');
    ord('registrarGestion', { fichaId, version: version(), solicitudId, medio: 'llamada', respuesta: 'promesa', resumen: 'Se atrasó su jefe', promesa: { cuando: cuando('2027-01-08 09:00'), de: 'mia' }, revision: cuando('2027-01-08 09:00') });
    expect(resultados()).toEqual(['incumplida', 'vigente']);
    expect(avisos()).toEqual([]);

    // 9 y 10 · Vie 8, 08:45 · carta sin flete · entrega 1 · Por validar. La promesa 2 se cumplió.
    expect(reloj('2027-01-08T08:45')).toBe(0);
    ord('registrarEntrega', { fichaId, version: version(), solicitudId, descripcion: 'Carta de crédito sin flete' });
    expect(detalle()).toMatchObject({ ficha: { estado: 'por_validar' }, solicitudes: [{ estado: 'recibida', entregas: [{ numero: 1, resultado: 'por_revisar' }] }] });
    expect(resultados()).toEqual(['incumplida', 'cumplida']);
    expect(seguimiento().filas).toMatchObject([{ pestana: 'por_validar' }]);

    // 11 · 09:00 · devuelve «falta flete», promesa 3: 11:30. Vuelve a En espera y la entrega 1 sigue ahí.
    b.reloj.poner('2027-01-08T09:00');
    ord('devolver', { fichaId, version: version(), entregaId: detalle().solicitudes[0]!.entregas[0]!.id, motivo: 'falta flete', promesa: { cuando: cuando('2027-01-08 11:30'), de: 'mia' }, revision: cuando('2027-01-08 11:30') });
    expect(detalle()).toMatchObject({ ficha: { estado: 'en_espera' }, solicitudes: [{ estado: 'abierta', entregas: [{ numero: 1, resultado: 'devuelta', motivo: 'falta flete' }] }] });
    expect(resultados()).toEqual(['incumplida', 'cumplida', 'vigente']);

    // 12 y 13 · 11:15 · carta corregida · entrega 2 aceptada · Lista: obtener autorización.
    expect(reloj('2027-01-08T11:15')).toBe(0);
    ord('registrarEntrega', { fichaId, version: version(), solicitudId, descripcion: 'Carta corregida, con flete' });
    const entrega2 = detalle().solicitudes[0]!.entregas[0]!;
    expect(entrega2).toMatchObject({ numero: 2, resultado: 'por_revisar' });
    ord('aceptarEntrega', { fichaId, version: version(), entregaId: entrega2.id, siguienteAccion: 'Obtener autorización de Finanzas', planFecha: '2027-01-08' });
    expect(detalle()).toMatchObject({ ficha: { estado: 'lista', siguienteAccion: 'Obtener autorización de Finanzas' }, solicitudes: [{ estado: 'aceptada' }] });
    expect(resultados()).toEqual(['incumplida', 'cumplida', 'cumplida']);
    expect(seguimiento().filas).toEqual([]);

    // 14 y 15 · 12:15 · adjunta autorización y confirma · Completada a tiempo, sin avisos activos.
    b.reloj.poner('2027-01-08T12:15');
    ord('agregarEvidencia', { fichaId, tipo: 'referencia', contenido: 'Autorización de Finanzas, oficio de ejemplo F-0001' });
    const cierre = ord<ResultadoCierre>('completar', { fichaId, version: version(), resultado: 'Carta con plazo, límite y flete, autorizada por Finanzas' });
    expect(cierre.puntual).toBe(true);
    expect(detalle().ficha).toMatchObject({ estado: 'completada', cerradaEn: '2027-01-08T18:15:00Z', limiteVigente: '2027-01-08T19:00:00Z' });

    // Conteo obligatorio (7.4): 1 ficha; 1 cierre puntual; 2 gestiones; 3 promesas (incumplida, cumplida, cumplida);
    // 2 entregas (devuelta, aceptada); 0 avisos y 0 revisiones activas.
    expect(contar('SELECT COUNT(*) FROM ficha')).toBe(1);
    expect(contar("SELECT COUNT(*) FROM ficha WHERE estado = 'completada' AND cerrada_en <= limite_original")).toBe(1);
    expect(contar('SELECT COUNT(*) FROM gestion')).toBe(2);
    expect(resultados()).toEqual(['incumplida', 'cumplida', 'cumplida']);
    expect(lista('SELECT resultado FROM entrega ORDER BY numero')).toEqual(['devuelta', 'aceptada']);
    expect(contar("SELECT COUNT(*) FROM aviso WHERE estado = 'activo'")).toBe(0);
    expect(contar("SELECT COUNT(*) FROM revision WHERE estado = 'activa'")).toBe(0);
    // El límite original nunca cambió y, pase el tiempo que pase, P-041 ya no avisa.
    expect(contar("SELECT COUNT(*) FROM ficha WHERE limite_original = limite_vigente AND limite_original = '2027-01-08T19:00:00Z'")).toBe(1);
    expect(reloj('2027-01-08T13:01')).toBe(0);
    expect(reloj('2027-01-11T09:00')).toBe(0);
    expect(hoy().intervenir).toEqual([]);
    expect(avisos()).toEqual([]);
    // Todo quedó en el historial, en orden, y nada se borró.
    const tipos = detalle().historial.map((e) => e.tipo).reverse();
    expect(tipos[0]).toBe('capturada');
    expect(tipos.at(-1)).toBe('completada');
    for (const t of ['solicitud', 'gestion', 'entrega', 'entrega_devuelta', 'entrega_aceptada', 'evidencia']) expect(tipos.join(' ')).toContain(t);
  });
});
