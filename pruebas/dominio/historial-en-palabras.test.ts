import { describe, expect, it } from 'vitest';
import type { EventoHistorial, Momento } from '../../src/compartido/tipos';
import { renglonesDeEvento, tituloDeEvento } from '../../src/interfaz/ficha/Historial';

const M: Momento = { ahora: '2027-01-04T14:00:00Z', hoy: '2027-01-04', zona: 'America/Monterrey' };
const evento = (tipo: string, antes: unknown, despues: unknown): EventoHistorial =>
  ({ id: 1, tipo, actor: 'francisco', antes, despues, motivo: null, ocurridoEn: M.ahora });

describe('El historial dicho en palabras', () => {
  it('RV10 un cambio en la configuracion dice el grupo y de que valor a cual', () => {
    const antes = { avisos: { mostrarTitulo: false, silencioDesde: '21:00', silencioHasta: '07:00', repasoManana: true } };
    const despues = { avisos: { mostrarTitulo: true, silencioDesde: '22:00', silencioHasta: '07:00', repasoManana: true } };
    expect(renglonesDeEvento(evento('configuracion', antes, despues), M)).toEqual(['Avisos', 'Título en el aviso: no → sí', 'Silencio desde: «21:00» → «22:00»']);
    expect(renglonesDeEvento(evento('configuracion', { burbuja: { activa: true, mostrarTexto: true } }, { burbuja: { activa: false, mostrarTexto: true } }), M))
      .toEqual(['Burbuja flotante', 'Burbuja a la vista: sí → no']);
    expect(renglonesDeEvento(evento('configuracion', { programa: { iniciarConWindows: true, atajo: 'Control+Alt+A', tema: 'sistema' } },
      { programa: { iniciarConWindows: true, atajo: 'Control+Alt+A', tema: 'oscuro' } }), M)).toEqual(['Programa', 'Tema: El de Windows → Oscuro']);
    const j = { dias: [1, 2, 3, 4, 5], inicio: '09:00', fin: '18:00', reservaMin: 60, inhabiles: [] as string[] };
    expect(renglonesDeEvento(evento('configuracion', { jornada: j }, { jornada: { ...j, dias: [1, 2, 3, 4, 5, 6], inhabiles: ['2027-02-01'] } }), M))
      .toEqual(['Jornada', 'Días de trabajo: lun, mar, mié, jue, vie → lun, mar, mié, jue, vie, sáb', 'Días inhábiles: ninguno → lun 1 feb']);
    // H03.1: ponerle nombre a un día inhábil se cuenta en el mismo renglón; quitarlo deja «ninguno».
    const f = { ...j, inhabiles: ['2027-02-01'] };
    expect(renglonesDeEvento(evento('configuracion', { jornada: f }, { jornada: { ...f, nombres: { '2027-02-01': 'Inventario' } } }), M))
      .toEqual(['Jornada', 'Días inhábiles: lun 1 feb → lun 1 feb (Inventario)']);
    expect(renglonesDeEvento(evento('configuracion', { jornada: { ...f, nombres: { '2027-02-01': 'Inventario' } } }, { jornada: j }), M))
      .toEqual(['Jornada', 'Días inhábiles: lun 1 feb (Inventario) → ninguno']);
    // La primera vez que se guarda un grupo no hay valor anterior.
    expect(renglonesDeEvento(evento('configuracion', undefined, { respaldo: { carpeta: 'D:\\Respaldos' } }), M)).toEqual(['Respaldos', 'Carpeta de respaldos: «D:\\Respaldos»']);
    for (const r of renglonesDeEvento(evento('configuracion', antes, despues), M)) expect(r).not.toMatch(/mostrarTitulo|silencioDesde|_/);
  });

  it('RV15 un renglon que no cambia no se muestra', () => {
    expect(renglonesDeEvento(evento('completada', { estado: 'en_curso', resultado_real: null }, { estado: 'completada', resultado_real: null }), M))
      .toEqual(['Estado: En curso → Completada']);
    expect(renglonesDeEvento(evento('reabierta', { estado: 'completada', motivo_cierre: null, resultado_real: null }, { estado: 'lista', motivo_cierre: null, resultado_real: null }), M))
      .toEqual(['Estado: Completada → Lista']);
  });

  it('RV06 el alta de un proveedor inactivo lo dice; activo no hace falta', () => {
    expect(renglonesDeEvento(evento('proveedor', undefined, { proveedor_id: 'x', proveedor: 'Llantas Muestra', nombre: 'Llantas Muestra', tipo: 'llantas', activo: 0 }), M))
      .toEqual(['Qué vende: Llantas', 'Activo: no']);
    expect(tituloDeEvento(evento('proveedor', undefined, { proveedor: 'Llantas Muestra' }))).toBe('Proveedor nuevo · Llantas Muestra');
  });
  it('RU15 una rutina se cuenta con su nombre y su regla en una frase; el pronto pago y las reglas, con sus palabras', () => {
    const creada = evento('rutina', null, { accion: 'creada', serie_id: 'x', titulo: 'Enviar reporte', frecuencia: 'mensual', dias_semana: null, dia_mes: 31, inicia: '2027-01-04', termina: null, inhabil: 'anterior' });
    expect(tituloDeEvento(creada)).toBe('Rutina nueva');
    expect(renglonesDeEvento(creada, M)).toEqual(['«Enviar reporte»', 'Se repite: Cada mes, el día 31 (o el último del mes) · si es inhábil, el día hábil anterior', 'Empieza: hoy']);
    const editada = evento('rutina', { titulo: 'Revisar pagos', frecuencia: 'diaria', dias_semana: null }, { accion: 'editada', serie_id: 'x', titulo: 'Pagos', frecuencia: 'semanal', dias_semana: [2, 5] });
    expect(tituloDeEvento(editada)).toBe('Rutina editada');
    expect(renglonesDeEvento(editada, M)).toEqual(['Nombre: «Revisar pagos» → «Pagos»', 'Se repite: Cada semana: martes y viernes']);
    const fin = evento('rutina', { termina: null }, { accion: 'editada', serie_id: 'x', titulo: 'Pagos', termina: '2027-01-29' });
    expect(renglonesDeEvento(fin, M)).toEqual(['«Pagos»', 'Termina: sin fecha de fin → vie 29 ene']);
    const terminada = evento('rutina', { termina: null }, { accion: 'terminada', serie_id: 'x', titulo: 'Pagos', termina: '2027-01-04' });
    expect(tituloDeEvento(terminada)).toBe('Rutina terminada');
    expect(renglonesDeEvento(terminada, M)).toEqual(['«Pagos»']);
    // La ficha que nace de una rutina lo dice en su primer renglón.
    const nacida = evento('capturada', null, { origen: 'manual', numero: 7, serie_id: 'x', rutina: 'Pagos', fecha: '2027-01-08', plan_fecha: '2027-01-08' });
    expect(tituloDeEvento(nacida)).toBe('Creada por la rutina «Pagos»');
    expect(renglonesDeEvento(nacida, M)).toEqual(['Fecha de la rutina: vie 8 ene']);
    // H03.3: el aviso de pronto pago y su recálculo; las reglas con sus unidades.
    expect(tituloDeEvento(evento('revision', null, { vence_en: '2027-01-12T15:00:00Z', por: 'pronto_pago', descuento: '2027-01-15', revision_id: 'r' }))).toBe('Aviso de pronto pago');
    expect(tituloDeEvento(evento('revision', { vence_en: '2027-01-12T15:00:00Z' }, { vence_en: '2027-01-11T15:00:00Z', por: 'calendario', descuento: '2027-01-15', revision_id: 'r' }))).toBe('Aviso de pronto pago recalculado');
    expect(renglonesDeEvento(evento('configuracion', { reglas: { diasProntoPago: 3, gestionesParaEscalar: 2 } }, { reglas: { diasProntoPago: 5, gestionesParaEscalar: 2 } }), M))
      .toEqual(['Reglas', 'Anticipación de pronto pago: 3 días hábiles → 5 días hábiles']);
  });
  it('AG17 un bloque de la agenda se cuenta con su tipo, su nombre y su horario; al moverlo, de dónde a dónde', () => {
    const creado = evento('bloque', null, { accion: 'creado', bloque_id: 'b', tipo: 'reunion', titulo: 'Junta con Finanzas', fecha: '2027-01-04', inicio: '15:00', fin: '16:00' });
    expect(tituloDeEvento(creado)).toBe('Bloque en la agenda');
    expect(renglonesDeEvento(creado, M)).toEqual(['Reunión: «Junta con Finanzas»', 'hoy, 15:00 – 16:00']);
    const movido = evento('bloque', { fecha: '2027-01-04', inicio: '10:00', fin: '11:30' }, { accion: 'movido', bloque_id: 'b', tipo: 'trabajo', titulo: null, fecha: '2027-01-06', inicio: '10:00', fin: '11:30' });
    expect(tituloDeEvento(movido)).toBe('Bloque movido');
    expect(renglonesDeEvento(movido, M)).toEqual(['Trabajo', 'hoy, 10:00 – 11:30 → mié 6 ene, 10:00 – 11:30']);
    const renombrado = evento('bloque', { fecha: '2027-01-05', inicio: '17:00', fin: '18:00', titulo: 'Dentista' }, { accion: 'renombrado', bloque_id: 'b', tipo: 'ocupado', titulo: 'Dentista (revisión)', fecha: '2027-01-05', inicio: '17:00', fin: '18:00' });
    expect(tituloDeEvento(renombrado)).toBe('Bloque con otro nombre');
    expect(renglonesDeEvento(renombrado, M)).toEqual(['Nombre: «Dentista» → «Dentista (revisión)»']);
    const quitado = evento('bloque', { fecha: '2027-01-05', inicio: '16:30', fin: '18:00', titulo: 'Dentista' }, { accion: 'quitado', bloque_id: 'b', tipo: 'ocupado', titulo: 'Dentista' });
    expect(tituloDeEvento(quitado)).toBe('Bloque quitado de la agenda');
    expect(renglonesDeEvento(quitado, M)).toEqual(['Ocupado: «Dentista»', 'mañana, 16:30 – 18:00']);
    // H03.6: los resultados del día, cómo estaban y cómo quedaron.
    const pr = evento('prioridades', { fecha: '2027-01-04', resultados: [{ numero: 41, titulo: 'Solicitud para Finanzas' }] },
      { fecha: '2027-01-04', resultados: [{ numero: 38, titulo: 'Lista de precios' }, { numero: 41, titulo: 'Solicitud para Finanzas' }] });
    expect(tituloDeEvento(pr)).toBe('Resultados del día');
    expect(renglonesDeEvento(pr, M)).toEqual(['Para hoy', 'Antes: 1. P-041 Solicitud para Finanzas', 'Ahora: 1. P-038 Lista de precios · 2. P-041 Solicitud para Finanzas']);
    expect(renglonesDeEvento(evento('prioridades', { fecha: '2027-01-05', resultados: [] }, { fecha: '2027-01-05', resultados: [{ numero: 7, titulo: 'Uno' }] }), M)).toEqual(['Para mañana', 'Antes: ninguno', 'Ahora: 1. P-007 Uno']);
    // La comida de la jornada (H03.5) se dice en minutos.
    const j = { dias: [1, 2, 3, 4, 5], inicio: '09:00', fin: '18:00', reservaMin: 60, inhabiles: [] as string[] };
    expect(renglonesDeEvento(evento('configuracion', { jornada: { ...j, comidaMin: 60 } }, { jornada: { ...j, comidaMin: 30 } }), M)).toEqual(['Jornada', 'Comida: 60 min → 30 min']);
  });
});
