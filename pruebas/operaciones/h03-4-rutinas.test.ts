import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DetalleFicha, ResultadoCapturar, ResultadoSerie, Rutinas } from '../../src/compartido/tipos';
import { CONFIGURACION_INICIAL } from '../../src/dominio/configuracion';
import type { AvisoPC } from '../../src/principal/escritorio/notificador';
import { crearProgramador } from '../../src/principal/programador/programador';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.4 · Rutinas (R10). Datos ficticios (18.3). El reloj empieza el lunes 4 de enero de 2027, 08:00 de Monterrey.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const rutinas = () => b.datos.consultas.rutinas(undefined) as Rutinas;
const MOTIVO = 'La rutina cambió';
const contar = (_db: unknown, tabla: string, donde = '1 = 1'): number => b.db.prepare(`SELECT COUNT(*) FROM ${tabla} WHERE ${donde}`).pluck().get() as number;
/** Las fichas de una rutina: fecha de la rutina, día planeado y estado. */
const fichasDe = (serieId: string) => b.db.prepare(`SELECT o.fecha, f.plan_fecha AS plan, f.estado, f.titulo, f.numero, f.id FROM serie_ocurrencia o JOIN ficha f ON f.id = o.ficha_id
  WHERE o.serie_id = ? ORDER BY o.fecha`).all(serieId) as { fecha: string; plan: string; estado: string; titulo: string; numero: number; id: string }[];
const generar = (hasta?: string) => ord<{ creadas: number; fichas: string[] }>('generarOcurrencias', hasta ? { hasta } : {});
const mensual31 = (extra: object = {}) => ord<ResultadoSerie>('crearSerie', { titulo: 'Enviar reporte mensual de compras', frecuencia: 'mensual', diaMes: 31, inicia: '2027-01-04', ...extra });

function programador() {
  const enPC: AvisoPC[] = [], cambios: string[][] = [];
  const prog = crearProgramador({
    datos: b.datos, mostrar: (a, s) => { enPC.push(a); s.resultado(a.avisoIds, 'enviado'); }, retirar: () => undefined,
    abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: (f) => { cambios.push(f); },
    textos: {
      numero: (n) => `P-${String(n).padStart(3, '0')}`, motivos: { revision_exigible: 'Toca dar seguimiento', promesa_incumplida: 'No llegó lo prometido', limite_vencido: 'Venció el límite' },
      varios: (n) => `Tienes ${n} asuntos por atender`, repasoTitulo: 'AXIOM: buenos días', repaso: (v, s) => `${v} vencidos, ${s} por dar seguimiento`,
    },
  });
  return { prog, enPC, cambios };
}

describe('H03.4 rutinas', () => {
  it('T12 rutina mensual del día 31: generar febrero dos veces y marzo da una el 28 de febrero y una el 31 de marzo', () => {
    const r = mensual31();
    expect(r.creadas).toBe(0);                                                       // el 31 de enero queda fuera de los 7 días
    b.reloj.poner('2027-02-22T09:00');                                               // lunes 22 de febrero
    expect(generar('2027-02-28').creadas).toBe(1);
    expect(generar('2027-02-28').creadas).toBe(0);                                   // la segunda vez no crea nada
    expect(generar().creadas).toBe(0);
    b.reloj.poner('2027-03-25T09:00');                                               // jueves 25 de marzo
    expect(generar('2027-03-31').creadas).toBe(1);
    expect(generar('2027-03-31').creadas).toBe(0);
    expect(fichasDe(r.serieId).map((f) => [f.fecha, f.plan, f.estado])).toEqual([
      ['2027-02-28', '2027-02-28', 'lista'], ['2027-03-31', '2027-03-31', 'lista'],
    ]);
    // La base misma lo impide: la pareja rutina + fecha es única.
    const [feb] = fichasDe(r.serieId);
    expect(() => b.db.prepare('INSERT INTO serie_ocurrencia (serie_id, fecha, ficha_id) VALUES (?,?,?)').run(r.serieId, '2027-02-28', feb!.id)).toThrow(/UNIQUE|PRIMARY/);
  });

  it('RU05 la ficha nace lista para hacerse, dice de qué rutina viene y queda en el historial', () => {
    const r = ord<ResultadoSerie>('crearSerie', { titulo: 'Revisar pagos de la semana', frecuencia: 'semanal', diasSemana: [5, 1, 5], inicia: '2027-01-04' });
    expect(r.creadas).toBe(3);                                                       // lunes 4, viernes 8 y lunes 11
    const fs = fichasDe(r.serieId);
    expect(fs.map((f) => f.fecha)).toEqual(['2027-01-04', '2027-01-08', '2027-01-11']);
    const d = detalle(fs[0]!.id);
    expect(d.ficha).toMatchObject({ estado: 'lista', titulo: 'Revisar pagos de la semana', siguienteAccion: 'Revisar pagos de la semana', planFecha: '2027-01-04', version: 1 });
    expect(d.rutina).toEqual({ serieId: r.serieId, titulo: 'Revisar pagos de la semana', fecha: '2027-01-04', activa: true });
    expect(d.historial).toHaveLength(1);
    expect(d.historial[0]).toMatchObject({ tipo: 'capturada', actor: 'sistema', despues: { rutina: 'Revisar pagos de la semana', fecha: '2027-01-04' } });
    // La rutina se ve con sus próximas fechas y lo que ya creó.
    const [una] = rutinas().activas;
    expect(una).toMatchObject({ titulo: 'Revisar pagos de la semana', frecuencia: 'semanal', diasSemana: [1, 5], creadas: 3, activa: true });
    expect(una!.proximas.map((p) => p.fecha)).toEqual(['2027-01-04', '2027-01-08', '2027-01-11']);
    expect(una!.abiertas).toHaveLength(3);
    expect(contar(b.db, 'evento', "tipo = 'rutina'")).toBe(1);
    // Una ficha normal no viene de ninguna rutina.
    const otra = ord<ResultadoCapturar>('capturar', { texto: 'Llamar a Carlos', origen: 'manual' }).fichaId;
    expect(detalle(otra).rutina).toBeNull();
  });

  it('RU06 abrir el programa varias veces no duplica; al cambiar el día nace solo lo nuevo', () => {
    const r = ord<ResultadoSerie>('crearSerie', { titulo: 'Revisar la bandeja de correo', frecuencia: 'diaria', inicia: '2027-01-04' });
    expect(fichasDe(r.serieId).map((f) => f.fecha)).toEqual(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-11']);
    const operaciones = contar(b.db, 'operacion');
    for (let i = 0; i < 4; i++) { const { prog, cambios } = programador(); prog.revisar(); prog.revisar(); expect(cambios).toEqual([]); }
    expect(fichasDe(r.serieId)).toHaveLength(6);
    expect(contar(b.db, 'operacion')).toBe(operaciones);                              // sin nada que crear, ni siquiera se ordena
    // Martes 5: entra a la ventana el martes 12, y solo ese.
    b.reloj.poner('2027-01-05T08:00');
    const { prog, cambios } = programador();
    prog.revisar(); prog.revisar();
    expect(fichasDe(r.serieId).map((f) => f.fecha).slice(-2)).toEqual(['2027-01-11', '2027-01-12']);
    expect(cambios).toHaveLength(1);
    // Tras dos semanas con el programa cerrado no nace nada atrasado: solo hoy y los 7 días siguientes.
    b.reloj.poner('2027-01-25T08:00');
    programador().prog.revisar();
    const fechas = fichasDe(r.serieId).map((f) => f.fecha);
    expect(fechas.filter((f) => f > '2027-01-12' && f < '2027-01-25')).toEqual([]);
    expect(fechas.slice(-6)).toEqual(['2027-01-25', '2027-01-26', '2027-01-27', '2027-01-28', '2027-01-29', '2027-02-01']);
  });

  it('RU07 generar solo acepta hoy y los 7 días siguientes', () => {
    mensual31();
    expect(codigoDe(() => generar('2027-01-12'))).toBe('FUERA_DE_VENTANA');
    expect(codigoDe(() => generar('2027-01-03'))).toBe('FUERA_DE_VENTANA');
    expect(codigoDe(() => generar('2027-02-30'))).toBe('FECHA_INVALIDA');
    expect(generar('2027-01-11').creadas).toBe(0);
    expect(generar('2027-01-04').creadas).toBe(0);
  });

  it('RU08 una rutina incompleta no se guarda', () => {
    const base = { titulo: 'Rutina de prueba', inicia: '2027-01-04' };
    expect(codigoDe(() => ord('crearSerie', { ...base, frecuencia: 'semanal', diasSemana: [] }))).toBe('FALTAN_DIAS_DE_RUTINA');
    expect(codigoDe(() => ord('crearSerie', { ...base, frecuencia: 'semanal' }))).toBe('FALTAN_DIAS_DE_RUTINA');
    expect(codigoDe(() => ord('crearSerie', { ...base, frecuencia: 'mensual' }))).toBe('FALTA_DIA_DEL_MES');
    expect(codigoDe(() => ord('crearSerie', { ...base, frecuencia: 'diaria', termina: '2027-01-03' }))).toBe('FIN_ANTES_DE_INICIO');
    expect(codigoDe(() => ord('crearSerie', { ...base, frecuencia: 'diaria', inicia: '2027-02-30' }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => ord('crearSerie', { ...base, titulo: '   ', frecuencia: 'diaria' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('crearSerie', { ...base, frecuencia: 'mensual', diaMes: 32 }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('crearSerie', { ...base, frecuencia: 'quincenal' }))).toBe('ENTRADA_INVALIDA');
    expect(contar(b.db, 'serie')).toBe(0);
    expect(contar(b.db, 'ficha')).toBe(0);
    // Lo que no aplica a la frecuencia se guarda vacío.
    const r = ord<ResultadoSerie>('crearSerie', { ...base, frecuencia: 'diaria', diasSemana: [1, 2], diaMes: 5, inhabil: 'anterior' });
    expect(b.db.prepare('SELECT dias_semana, dia_mes, inhabil FROM serie WHERE id = ?').get(r.serieId)).toEqual({ dias_semana: null, dia_mes: null, inhabil: 'respetar' });
  });

  it('RU09 si cae en día inhábil: se queda, se adelanta o se atrasa; la fecha de la rutina no cambia', () => {
    ord('guardarConfiguracion', { clave: 'jornada', valor: { ...CONFIGURACION_INICIAL.jornada, inhabiles: ['2027-01-06'], nombres: { '2027-01-06': 'Día de Reyes' } } });
    const miercoles = (inhabil: string) => ord<ResultadoSerie>('crearSerie', { titulo: `Corte de caja (${inhabil})`, frecuencia: 'semanal', diasSemana: [3], inicia: '2027-01-04', inhabil });
    expect(fichasDe(miercoles('respetar').serieId).map((f) => [f.fecha, f.plan])).toEqual([['2027-01-06', '2027-01-06']]);
    expect(fichasDe(miercoles('anterior').serieId).map((f) => [f.fecha, f.plan])).toEqual([['2027-01-06', '2027-01-05']]);
    expect(fichasDe(miercoles('siguiente').serieId).map((f) => [f.fecha, f.plan])).toEqual([['2027-01-06', '2027-01-07']]);
    // Un día adelantado que ya pasó se planea para hoy: nada nace atrasado.
    b.reloj.poner('2027-01-10T09:00');                                               // domingo 10
    const domingo = ord<ResultadoSerie>('crearSerie', { titulo: 'Cierre semanal', frecuencia: 'semanal', diasSemana: [7], inicia: '2027-01-10', inhabil: 'anterior' });
    expect(fichasDe(domingo.serieId).map((f) => [f.fecha, f.plan])).toEqual([['2027-01-10', '2027-01-10'], ['2027-01-17', '2027-01-15']]);
  });

  it('RU10 editar una: es editar esa ficha; las demás y la rutina no cambian', () => {
    const r = ord<ResultadoSerie>('crearSerie', { titulo: 'Revisar pagos de la semana', frecuencia: 'semanal', diasSemana: [1, 5], inicia: '2027-01-04' });
    const [, viernes] = fichasDe(r.serieId);
    ord('editarFicha', { fichaId: viernes!.id, version: 1, campos: { titulo: 'Revisar pagos y anticipos', planFecha: '2027-01-07' } });
    expect(fichasDe(r.serieId).map((f) => [f.fecha, f.plan, f.titulo])).toEqual([
      ['2027-01-04', '2027-01-04', 'Revisar pagos de la semana'], ['2027-01-08', '2027-01-07', 'Revisar pagos y anticipos'], ['2027-01-11', '2027-01-11', 'Revisar pagos de la semana'],
    ]);
    expect(rutinas().activas[0]!.titulo).toBe('Revisar pagos de la semana');
    // Completar o cancelar una tampoco la vuelve a crear.
    ord('completar', { fichaId: fichasDe(r.serieId)[0]!.id, version: 1, resultado: 'Hecho' });
    ord('cancelar', { fichaId: fichasDe(r.serieId)[2]!.id, version: 1, motivo: 'Esa semana no hay pagos' });
    expect(generar().creadas).toBe(0);
    expect(fichasDe(r.serieId)).toHaveLength(3);
  });

  it('RU11 editar las futuras: las que nadie ha tocado siguen a la rutina; las de hoy, las hechas y las tocadas se quedan', () => {
    const r = ord<ResultadoSerie>('crearSerie', { titulo: 'Revisar pagos', frecuencia: 'diaria', inicia: '2027-01-04' });
    const antes = fichasDe(r.serieId);                                                // 4, 5, 6, 7, 8 y 11
    ord('editarFicha', { fichaId: antes[2]!.id, version: 1, campos: { resultadoEsperado: 'Sin pagos atrasados' } });     // el miércoles 6 ya lo tocó Francisco
    ord('moverEstado', { fichaId: antes[3]!.id, version: 1, destino: 'en_curso', datos: {} });                           // el jueves 7 ya va en curso
    const e = ord<ResultadoSerie>('editarSerie', { serieId: r.serieId, titulo: 'Revisar pagos y anticipos', frecuencia: 'semanal', diasSemana: [2, 5], motivo: MOTIVO });
    expect(e.canceladas).toBe(1);                                                     // solo el lunes 11: futura, intacta y ya no toca
    expect(fichasDe(r.serieId).map((f) => [f.fecha, f.estado, f.titulo])).toEqual([
      ['2027-01-04', 'lista', 'Revisar pagos'],                                       // hoy: se queda
      ['2027-01-05', 'lista', 'Revisar pagos y anticipos'],                           // martes: sigue tocando, cambia de nombre
      ['2027-01-06', 'lista', 'Revisar pagos'],                                       // tocada: se queda aunque ya no toque
      ['2027-01-07', 'en_curso', 'Revisar pagos'],                                    // en curso: se queda
      ['2027-01-08', 'lista', 'Revisar pagos y anticipos'],
      ['2027-01-11', 'cancelada', 'Revisar pagos'],
    ]);
    expect(detalle(antes[5]!.id).ficha.motivoCierre).toBe(MOTIVO);
    expect(detalle(antes[1]!.id).ficha).toMatchObject({ siguienteAccion: 'Revisar pagos y anticipos', version: 2 });
    // El historial de la rutina dice qué cambió.
    const ev = b.db.prepare("SELECT antes, despues FROM evento WHERE tipo = 'rutina' ORDER BY id DESC LIMIT 1").get() as { antes: string; despues: string };
    expect(JSON.parse(ev.antes)).toEqual({ titulo: 'Revisar pagos', frecuencia: 'diaria', dias_semana: null });
    expect(JSON.parse(ev.despues)).toMatchObject({ accion: 'editada', titulo: 'Revisar pagos y anticipos', frecuencia: 'semanal', dias_semana: [2, 5] });
    // Guardar lo mismo no escribe nada. Una segunda edición vuelve a alcanzar a las que siguen intactas.
    const eventos = contar(b.db, 'evento');
    expect(ord<ResultadoSerie>('editarSerie', { serieId: r.serieId, titulo: 'Revisar pagos y anticipos', frecuencia: 'semanal', diasSemana: [5, 2], motivo: MOTIVO }))
      .toMatchObject({ creadas: 0, canceladas: 0, fichas: [] });
    expect(contar(b.db, 'evento')).toBe(eventos);
    ord('editarSerie', { serieId: r.serieId, titulo: 'Pagos', frecuencia: 'semanal', diasSemana: [2, 5], motivo: MOTIVO });
    expect(fichasDe(r.serieId).filter((f) => f.titulo === 'Pagos').map((f) => f.fecha)).toEqual(['2027-01-05', '2027-01-08']);
    // Cambiar de días crea lo que ahora falta en la ventana, sin repetir lo que ya existe.
    const m = ord<ResultadoSerie>('editarSerie', { serieId: r.serieId, titulo: 'Pagos', frecuencia: 'semanal', diasSemana: [2, 5, 1], motivo: MOTIVO });
    expect(m).toMatchObject({ creadas: 0, canceladas: 0 });                           // el lunes 11 ya tiene su ficha (cancelada): no se repite
    expect(fichasDe(r.serieId)).toHaveLength(6);
  });

  it('RU12 terminar: deja de crear, cancela las futuras intactas con su motivo y conserva lo demás', () => {
    const r = ord<ResultadoSerie>('crearSerie', { titulo: 'Revisar pagos', frecuencia: 'diaria', inicia: '2027-01-04' });
    const fs = fichasDe(r.serieId);
    ord('editarFicha', { fichaId: fs[1]!.id, version: 1, campos: { criterio: 'Todo conciliado' } });
    const t = ord<ResultadoSerie>('terminarSerie', { serieId: r.serieId, motivo: 'La rutina terminó' });
    expect(t.canceladas).toBe(4);                                                     // 6, 7, 8 y 11; hoy y la tocada se quedan
    expect(fichasDe(r.serieId).map((f) => f.estado)).toEqual(['lista', 'lista', 'cancelada', 'cancelada', 'cancelada', 'cancelada']);
    expect(rutinas()).toMatchObject({ activas: [], terminadas: [{ titulo: 'Revisar pagos', activa: false, termina: '2027-01-04', proximas: [] }] });
    expect(detalle(fs[0]!.id).rutina).toMatchObject({ activa: false });
    // Ya no crea nada, ni mañana ni con el programador.
    b.reloj.poner('2027-01-12T08:00');
    programador().prog.revisar();
    expect(generar().creadas).toBe(0);
    expect(fichasDe(r.serieId)).toHaveLength(6);
    // Terminar otra vez no hace nada; editarla ya no se puede.
    expect(ord<ResultadoSerie>('terminarSerie', { serieId: r.serieId, motivo: 'Otra vez' }).canceladas).toBe(0);
    expect(codigoDe(() => ord('editarSerie', { serieId: r.serieId, titulo: 'X', frecuencia: 'diaria', motivo: MOTIVO }))).toBe('RUTINA_TERMINADA');
    expect(codigoDe(() => ord('terminarSerie', { serieId: uuid(), motivo: 'X' }))).toBe('NO_ENCONTRADA');
  });

  it('RU13 una rutina con fin deja de tocar después de su último día; una que aún no empieza espera', () => {
    const r = ord<ResultadoSerie>('crearSerie', { titulo: 'Inventario de enero', frecuencia: 'diaria', inicia: '2027-01-06', termina: '2027-01-08' });
    expect(fichasDe(r.serieId).map((f) => f.fecha)).toEqual(['2027-01-06', '2027-01-07', '2027-01-08']);
    const futura = ord<ResultadoSerie>('crearSerie', { titulo: 'Arranca en febrero', frecuencia: 'diaria', inicia: '2027-02-01' });
    expect(futura.creadas).toBe(0);
    expect(rutinas().activas.find((x) => x.id === futura.serieId)!.proximas[0]).toEqual({ fecha: '2027-02-01', plan: '2027-02-01' });
    b.reloj.poner('2027-01-26T08:00');
    programador().prog.revisar();
    expect(fichasDe(futura.serieId).map((f) => f.fecha)).toEqual(['2027-02-01', '2027-02-02']);
    expect(fichasDe(r.serieId)).toHaveLength(3);
  });

  it('RU14 una base de F02 (sin tablas de rutinas) no truena: no hay rutinas ni nada que generar', () => {
    const vieja = crearBaseDePrueba({ hasta: 4 });
    try {
      expect(vieja.datos.consultas.rutinas(undefined)).toMatchObject({ activas: [], terminadas: [] });
      expect(vieja.datos.ordenar('generarOcurrencias', uuid(), {})).toEqual({ creadas: 0, fichas: [] });
      const f = (vieja.datos.ordenar('capturar', uuid(), { texto: 'Algo', origen: 'manual' }) as ResultadoCapturar).fichaId;
      expect((vieja.datos.consultas.ficha({ fichaId: f }) as DetalleFicha).rutina).toBeNull();
    } finally { vieja.cerrar(); }
  });

  it('RU16 cambiar un día inhábil mueve las fichas de rutina que ya existían; las tocadas y las de hoy se quedan', () => {
    const jornada = (inhabiles: string[]) => ord('guardarConfiguracion', { clave: 'jornada', valor: { ...CONFIGURACION_INICIAL.jornada, inhabiles, nombres: Object.fromEntries(inhabiles.map((d) => [d, 'Asueto'])) } });
    const semanal = (inhabil: string, dia = 5) => ord<ResultadoSerie>('crearSerie', { titulo: `Corte (${inhabil})`, frecuencia: 'semanal', diasSemana: [dia], inicia: '2027-01-04', inhabil }).serieId;
    const sigue = semanal('siguiente'), antes = semanal('anterior'), queda = semanal('respetar'), tocada = semanal('siguiente');
    const diaria = ord<ResultadoSerie>('crearSerie', { titulo: 'Revisar pagos del día', frecuencia: 'diaria', inicia: '2027-01-04' }).serieId;
    const plan = (serieId: string) => fichasDe(serieId).map((f) => [f.fecha, f.plan, f.estado]);
    expect(plan(sigue)).toEqual([['2027-01-08', '2027-01-08', 'lista']]);
    // Francisco ya movió una a mano: esa no la toca el calendario.
    const suya = fichasDe(tocada)[0]!;
    ord('editarFicha', { fichaId: suya.id, version: detalle(suya.id).ficha.version, campos: { planFecha: '2027-01-07' } });
    const eventos = contar(b.db, 'evento');
    jornada(['2027-01-08']);                                                         // el viernes 8 ya no se trabaja
    expect(plan(sigue)).toEqual([['2027-01-08', '2027-01-11', 'lista']]);             // pasa al lunes
    expect(plan(antes)).toEqual([['2027-01-08', '2027-01-07', 'lista']]);             // pasa al jueves
    expect(plan(queda)).toEqual([['2027-01-08', '2027-01-08', 'lista']]);             // se queda en su fecha
    expect(plan(tocada)).toEqual([['2027-01-08', '2027-01-07', 'lista']]);            // donde él la puso
    // La diaria es «cada día de trabajo»: la del viernes se cancela con su motivo; las demás siguen.
    const delViernes = fichasDe(diaria).find((f) => f.fecha === '2027-01-08')!;
    expect(delViernes.estado).toBe('cancelada');
    expect(detalle(delViernes.id).ficha.motivoCierre).toBe('Ese día dejó de ser de trabajo');
    expect(fichasDe(diaria).filter((f) => f.estado === 'cancelada')).toHaveLength(1);
    expect(fichasDe(diaria).find((f) => f.fecha === '2027-01-04')!.estado).toBe('lista');   // la de hoy no se toca
    // Cada cambio deja su renglón en el historial de la ficha; lo que dice «Próximas» coincide con la ficha.
    expect(contar(b.db, 'evento')).toBe(eventos + 1 + 3);                             // configuración + dos movidas + una cancelada
    expect(rutinas().activas.find((r) => r.id === sigue)!.proximas[0]).toMatchObject({ fecha: '2027-01-08', plan: '2027-01-11' });
    // Guardar otra vez lo mismo no mueve nada; regresar el día devuelve las fichas a su fecha (la cancelada se queda cancelada).
    const quieto = contar(b.db, 'evento');
    jornada(['2027-01-08']);
    expect(contar(b.db, 'evento')).toBe(quieto + 1);                                  // solo el renglón de la configuración: ninguna ficha se movió
    jornada([]);
    expect(plan(sigue)).toEqual([['2027-01-08', '2027-01-08', 'lista']]);
    expect(plan(antes)).toEqual([['2027-01-08', '2027-01-08', 'lista']]);
    expect(plan(tocada)).toEqual([['2027-01-08', '2027-01-07', 'lista']]);
    expect(fichasDe(diaria).find((f) => f.fecha === '2027-01-08')!.estado).toBe('cancelada');
    // Editar la rutina después sigue reconociendo como intactas las que movió el calendario.
    jornada(['2027-01-08']);
    ord('editarSerie', { serieId: sigue, titulo: 'Corte semanal', frecuencia: 'semanal', diasSemana: [5], inhabil: 'anterior', motivo: MOTIVO });
    expect(fichasDe(sigue).map((f) => [f.plan, f.titulo])).toEqual([['2027-01-07', 'Corte semanal']]);
  });
});
