import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EstadoDelPiloto, ResultadoCapturar, ResultadoPiloto } from '../../src/compartido/tipos';
import { REQUISITOS } from '../../src/dominio/piloto';
import { crearProgramador } from '../../src/principal/programador/programador';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.10 · Preparar el piloto: la lista del 17.1, las diez jornadas y las seis medidas del 16.6. Datos ficticios.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });
const ord = <T,>(nombre: string, entrada: unknown): T => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const piloto = (): EstadoDelPiloto => b.datos.consultas.piloto(undefined) as EstadoDelPiloto;
const medida = (m: string) => piloto().resumen.medidas.find((x) => x.medida === m)!;
const cuenta = (sql: string, ...p: unknown[]) => b.db.prepare(sql).pluck().get(...p) as number;
const eventos = () => cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'piloto'");
const capturar = (texto: string, segundos?: number) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual', ...(segundos === undefined ? {} : { segundos }) });
const LUNES = '2027-01-04';

describe('H03.10 piloto', () => {
  it('PL06 la lista del 17.1 empieza sin marcar; marcar guarda cuándo, repetir no escribe y desmarcar queda en el historial', () => {
    expect(piloto()).toMatchObject({ faltan: 7, inicio: null, jornadas: [] });
    expect(piloto().requisitos.map((r) => r.requisito)).toEqual([...REQUISITOS]);
    expect(ord<ResultadoPiloto>('marcarRequisito', { requisito: 'disco_cifrado', cumplido: true })).toEqual({ cambio: true });
    expect(ord<ResultadoPiloto>('marcarRequisito', { requisito: 'disco_cifrado', cumplido: true })).toEqual({ cambio: false });
    expect(piloto().faltan).toBe(6);
    expect(piloto().requisitos.find((r) => r.requisito === 'disco_cifrado')!.desde).toBe('2027-01-04T14:00:00Z');
    expect(eventos()).toBe(1);
    ord('marcarRequisito', { requisito: 'disco_cifrado', cumplido: false });
    expect(piloto().faltan).toBe(7);
    expect(eventos()).toBe(2);
    expect(codigoDe(() => ord('marcarRequisito', { requisito: 'otro', cumplido: true }))).toBe('ENTRADA_INVALIDA');
    for (const requisito of REQUISITOS) ord('marcarRequisito', { requisito, cumplido: true });
    expect(piloto().faltan).toBe(0);
  });

  it('PL07 empezar el piloto da diez jornadas de trabajo: se salta fines de semana y días inhábiles', () => {
    expect(ord<ResultadoPiloto>('empezarPiloto', { inicio: LUNES })).toEqual({ cambio: true });
    expect(ord<ResultadoPiloto>('empezarPiloto', { inicio: LUNES })).toEqual({ cambio: false });
    const fechas = () => piloto().jornadas.map((j) => j.fecha);
    expect(fechas()).toEqual(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15']);
    expect(piloto().jornadas.map((j) => j.llego)).toEqual([true, false, false, false, false, false, false, false, false, false]);
    expect(piloto().resumen).toMatchObject({ transcurridas: 1, terminado: false });
    // Un sábado como inicio empieza el lunes siguiente; un día inhábil se salta.
    ord('empezarPiloto', { inicio: '2027-01-09' });
    expect(fechas()[0]).toBe('2027-01-11');
    const c = b.datos.consultas.configuracion(undefined) as { jornada: Record<string, unknown> };
    ord('guardarConfiguracion', { clave: 'jornada', valor: { ...c.jornada, inhabiles: ['2027-01-12'] } });
    expect(fechas().slice(0, 3)).toEqual(['2027-01-11', '2027-01-13', '2027-01-14']);
    expect(fechas()).toHaveLength(10);
    // Fechas absurdas no entran; quitar el inicio sí se puede.
    expect(codigoDe(() => ord('empezarPiloto', { inicio: '2026-06-01' }))).toBe('INICIO_DE_PILOTO_INVALIDO');
    expect(codigoDe(() => ord('empezarPiloto', { inicio: '2027-06-01' }))).toBe('INICIO_DE_PILOTO_INVALIDO');
    expect(codigoDe(() => ord('empezarPiloto', { inicio: '2027-02-30' }))).not.toBeNull();
    ord('empezarPiloto', { inicio: null });
    expect(piloto()).toMatchObject({ inicio: null, jornadas: [] });
  });

  it('PL08 anotar una jornada: solo días del piloto que ya llegaron, minutos de 0 a 600; lo anotado se conserva al mover el inicio', () => {
    expect(codigoDe(() => ord('anotarJornada', { fecha: LUNES, revisionMin: 4 }))).toBe('PILOTO_SIN_EMPEZAR');
    ord('empezarPiloto', { inicio: LUNES });
    expect(codigoDe(() => ord('anotarJornada', { fecha: '2027-01-05', revisionMin: 4 }))).toBe('JORNADA_FUTURA');
    expect(codigoDe(() => ord('anotarJornada', { fecha: '2027-01-09', revisionMin: 4 }))).toBe('JORNADA_FUERA_DEL_PILOTO');
    expect(codigoDe(() => ord('anotarJornada', { fecha: LUNES, revisionMin: -1 }))).toBe('MINUTOS_INVALIDOS');
    expect(codigoDe(() => ord('anotarJornada', { fecha: LUNES, revisionMin: 601 }))).toBe('MINUTOS_INVALIDOS');
    const antes = eventos();
    expect(ord<ResultadoPiloto>('anotarJornada', { fecha: LUNES, revisionMin: 4, nota: '  La Bandeja tenía mucho  ' })).toEqual({ cambio: true });
    expect(ord<ResultadoPiloto>('anotarJornada', { fecha: LUNES, revisionMin: 4, nota: 'La Bandeja tenía mucho' })).toEqual({ cambio: false });
    expect(eventos()).toBe(antes + 1);
    expect(piloto().jornadas[0]).toMatchObject({ revisionMin: 4, nota: 'La Bandeja tenía mucho' });
    expect(medida('revision')).toMatchObject({ valor: 4, estado: 'cumple' });
    // Mover el inicio y regresarlo no pierde lo anotado.
    ord('empezarPiloto', { inicio: '2027-01-05' });
    expect(piloto().jornadas.some((j) => j.revisionMin !== null)).toBe(false);
    ord('empezarPiloto', { inicio: LUNES });
    expect(piloto().jornadas[0]!.revisionMin).toBe(4);
    // Borrar lo anotado también se puede y queda escrito.
    ord('anotarJornada', { fecha: LUNES, revisionMin: null, nota: null });
    expect(piloto().jornadas[0]).toMatchObject({ revisionMin: null, nota: null });
  });

  it('PL09 el tiempo de captura se guarda con la ficha y la medida usa la mediana; una captura sin medida no cuenta', () => {
    ord('empezarPiloto', { inicio: LUNES });
    expect(medida('captura')).toMatchObject({ valor: null, estado: 'sin_datos' });
    const f = capturar('Pedir lista de precios', 6);
    capturar('Llamar a Carlos', 8);
    capturar('Dejé la ventana abierta', 1800);                        // el dato raro no mueve la mediana
    capturar('Capturada desde otra parte del programa');             // sin medida
    expect(JSON.parse(b.db.prepare("SELECT despues FROM evento WHERE ficha_id = ? AND tipo = 'capturada'").pluck().get(f.fichaId) as string)).toMatchObject({ captura_s: 6 });
    expect(piloto().jornadas[0]).toMatchObject({ capturas: 3, medianaS: 8, usada: true });
    expect(medida('captura')).toMatchObject({ valor: 8, estado: 'cumple' });
    expect(codigoDe(() => capturar('Tiempo imposible', 3601))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => capturar('Tiempo negativo', -1))).toBe('ENTRADA_INVALIDA');
    // Repetir la misma orden (mismo identificador, misma medida) no crea otra ficha.
    const id = uuid(), entrada = { texto: 'Una sola vez', origen: 'manual', segundos: 5 };
    const una = b.datos.ordenar('capturar', id, entrada as never) as ResultadoCapturar, otra = b.datos.ordenar('capturar', id, entrada as never) as ResultadoCapturar;
    expect(otra.fichaId).toBe(una.fichaId);
    expect(cuenta("SELECT COUNT(*) FROM ficha WHERE texto_original = 'Una sola vez'")).toBe(1);
    // Si el programa se cerró justo después de guardar, el reintento llega sin la medida (o con otra): sigue siendo la misma
    // orden y responde la misma ficha. La medida que vale es la primera. Con otro texto, en cambio, es otra orden.
    const sinMedida = b.datos.ordenar('capturar', id, { texto: 'Una sola vez', origen: 'manual' } as never) as ResultadoCapturar;
    const conOtra = b.datos.ordenar('capturar', id, { texto: 'Una sola vez', origen: 'manual', segundos: 40 } as never) as ResultadoCapturar;
    expect([sinMedida.fichaId, conOtra.fichaId]).toEqual([una.fichaId, una.fichaId]);
    expect(cuenta("SELECT COUNT(*) FROM ficha WHERE texto_original = 'Una sola vez'")).toBe(1);
    expect(JSON.parse(b.db.prepare("SELECT despues FROM evento WHERE ficha_id = ? AND tipo = 'capturada'").pluck().get(una.fichaId) as string)).toMatchObject({ captura_s: 5 });
    expect(codigoDe(() => b.datos.ordenar('capturar', id, { texto: 'Otra cosa', origen: 'manual', segundos: 5 } as never))).toBe('OPERACION_REUTILIZADA');
  });

  it('PL10 jornadas usadas: cuenta el día en que Francisco hizo algo; anotar el piloto o lo que hace el reloj no cuenta', () => {
    ord('empezarPiloto', { inicio: LUNES });
    ord('anotarJornada', { fecha: LUNES, revisionMin: 3 });
    expect(piloto().jornadas[0]!.usada).toBe(false);
    capturar('Algo del lunes', 5);
    expect(piloto().jornadas[0]!.usada).toBe(true);
    b.reloj.poner('2027-01-06T09:00');                                 // el martes no se abrió AXIOM
    capturar('Algo del miércoles', 7);
    const p = piloto();
    expect(p.jornadas.slice(0, 3).map((j) => j.usada)).toEqual([true, false, true]);
    expect(p.resumen).toMatchObject({ transcurridas: 3, usadas: 2, terminado: false });
    expect(medida('jornadas')).toMatchObject({ valor: 2, estado: 'en_curso' });   // todavía se puede llegar a 9 de 10
    b.reloj.poner('2027-01-08T09:00');                                 // tampoco el jueves: ya no se llega a 9
    expect(medida('jornadas')).toMatchObject({ valor: 2, estado: 'no_cumple' });
  });

  it('PL11 seguimiento omitido: un aviso de seguimiento mostrado que ese día nadie atendió cuenta; si se tocó la ficha, no', () => {
    ord('empezarPiloto', { inicio: LUNES });
    const pedir = (texto: string) => {
      const c = ord<{ contactoId: string }>('guardarContacto', { proveedorId: null, nombre: `Persona de ${texto}`, zona: 'America/Monterrey' }).contactoId;
      const f = capturar(texto, 5);
      ord('solicitar', { fichaId: f.fichaId, version: 1, queSePide: 'La cotización', revision: { dia: LUNES, hora: '10:00' }, personas: [{ contactoId: c }] });
      return f.fichaId;
    };
    const atendida = pedir('Atendida'), olvidada = pedir('Olvidada');
    const prog = crearProgramador({
      datos: b.datos, textos: { numero: (n: number) => `P-${n}`, motivos: { revision_exigible: 'a', promesa_incumplida: 'b', limite_vencido: 'c' }, varios: (n: number) => `${n}`, repasoTitulo: 'r', repaso: () => 'r' },
      mostrar: (a, s) => { s.resultado(a.avisoIds, 'enviado'); }, retirar: () => undefined, abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
    });
    b.reloj.poner('2027-01-04T10:01');
    prog.revisar();                                                   // el reloj muestra los dos avisos
    expect(cuenta("SELECT COUNT(*) FROM aviso WHERE mostrado_en IS NOT NULL AND motivo = 'revision_exigible'")).toBe(2);
    b.reloj.poner('2027-01-04T11:00');
    ord('agregarEvidencia', { fichaId: atendida, tipo: 'nota', contenido: 'Ya le marqué' });
    expect(medida('omitidos').valor).toBe(0);                          // el lunes no ha terminado: todavía no cuenta
    b.reloj.poner('2027-01-05T09:00');
    expect(medida('omitidos')).toMatchObject({ valor: 1, estado: 'no_cumple' });
    expect(olvidada).not.toBe(atendida);
    expect(medida('duplicados')).toMatchObject({ valor: 0, estado: 'cumple' });
    expect(medida('perdidas')).toMatchObject({ valor: 0, estado: 'cumple' });
    // Lo que pase después no borra la omisión del lunes: ni posponer el aviso el martes, ni que vuelva a salir, ni atenderlo.
    const aviso = b.db.prepare("SELECT id FROM aviso WHERE ficha_id = ? AND motivo = 'revision_exigible'").pluck().get(olvidada) as string;
    ord('posponerAviso', { avisoId: aviso, hasta: { minutos: 60 } });
    expect(medida('omitidos').valor).toBe(1);
    b.reloj.poner('2027-01-05T10:01');
    prog.revisar();                                                   // vuelve a salir: cambia la última vez, no la primera
    const horas = b.db.prepare('SELECT primera_vez_en, mostrado_en FROM aviso WHERE id = ?').get(aviso) as { primera_vez_en: string; mostrado_en: string };
    expect(horas.primera_vez_en < horas.mostrado_en).toBe(true);
    expect(medida('omitidos').valor).toBe(1);
    ord('agregarEvidencia', { fichaId: olvidada, tipo: 'nota', contenido: 'Ya le marqué, un día tarde' });
    b.reloj.poner('2027-01-06T09:00');
    expect(medida('omitidos')).toMatchObject({ valor: 1, estado: 'no_cumple' });
  });

  it('PL12 fichas perdidas y avisos duplicados se detectan si alguna vez pasaran (se provoca a mano en la base de prueba)', () => {
    ord('empezarPiloto', { inicio: LUNES });
    const a = capturar('Uno', 5); capturar('Dos', 5); capturar('Tres', 5);
    expect(medida('perdidas').valor).toBe(0);
    // Pedir lo mismo a dos personas con la misma hora de revisión son dos hechos (R14), no un aviso duplicado.
    // Tampoco lo es un recordatorio puesto a esa misma hora en la misma ficha.
    const persona = (nombre: string) => ord<{ contactoId: string }>('guardarContacto', { proveedorId: null, nombre, zona: 'America/Monterrey' }).contactoId;
    ord('solicitar', { fichaId: a.fichaId, version: 1, queSePide: 'La cotización', revision: { dia: LUNES, hora: '10:00' },
      personas: [{ contactoId: persona('Carlos') }, { contactoId: persona('Finanzas') }] });
    ord('programarRevision', { fichaId: a.fichaId, motivo: 'manual', cuando: { dia: LUNES, hora: '10:00' } });
    const prog = crearProgramador({
      datos: b.datos, textos: { numero: (n: number) => `P-${n}`, motivos: { revision_exigible: 'a', promesa_incumplida: 'b', limite_vencido: 'c' }, varios: (n: number) => `${n}`, repasoTitulo: 'r', repaso: () => 'r' },
      mostrar: (x, s) => { s.resultado(x.avisoIds, 'enviado'); }, retirar: () => undefined, abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
    });
    b.reloj.poner('2027-01-04T10:01');
    prog.revisar();
    expect(cuenta("SELECT COUNT(*) FROM aviso WHERE mostrado_en IS NOT NULL AND programado_en = (SELECT MIN(programado_en) FROM aviso)")).toBe(3);
    expect(medida('duplicados')).toMatchObject({ valor: 0, estado: 'cumple' });
    // Solo en la prueba, y fuera del programa: se fabrica el doble que la base impide (la misma revisión dos veces, las dos
    // con su aviso mostrado). Hay que quitar el candado que lo prohíbe para poder simular el daño.
    const r = b.db.prepare("SELECT * FROM revision WHERE ficha_id = ? AND motivo = 'manual' AND estado = 'activa'").get(a.fichaId) as Record<string, string | null>;
    expect(() => b.db.prepare('INSERT INTO revision (id, ficha_id, motivo, vence_en, estado, creada_en) VALUES (?,?,?,?,?,?)')
      .run('doble', a.fichaId, 'manual', r['vence_en'], 'activa', r['creada_en'])).toThrow(/UNIQUE/);
    b.db.exec('DROP INDEX ux_revision_activa');
    b.db.prepare('INSERT INTO revision (id, ficha_id, motivo, vence_en, estado, creada_en) VALUES (?,?,?,?,?,?)').run('doble', a.fichaId, 'manual', r['vence_en'], 'activa', r['creada_en']);
    b.db.prepare(`INSERT INTO aviso (id, ficha_id, motivo, clave, programado_en, estado, mostrar_desde, mostrado_en, primera_vez_en, canal_pc)
      VALUES ('aviso-doble', ?, 'revision_exigible', 'rev:doble', ?, 'mostrado', ?, ?, ?, 'enviado')`).run(a.fichaId, r['vence_en'], b.datos.ahora(), b.datos.ahora(), b.datos.ahora());
    expect(medida('duplicados')).toMatchObject({ valor: 1, estado: 'no_cumple' });
    // Solo en la prueba, y fuera del programa: se desaparece la ficha 2 para ver que la medida lo nota.
    // El programa lo impide con un candado en la base (FICHA_NO_SE_BORRA): aquí se quita el candado para simular el daño.
    expect(() => b.db.prepare('DELETE FROM ficha WHERE numero = 2').run()).toThrow('FICHA_NO_SE_BORRA');
    b.db.pragma('foreign_keys = OFF');
    b.db.exec('DROP TRIGGER tg_ficha_sin_borrado');
    b.db.prepare('DELETE FROM ficha WHERE numero = 2').run();
    expect(medida('perdidas')).toMatchObject({ valor: 1, estado: 'no_cumple' });
    expect(a.numero).toBe(1);
  });

  it('PL13 al terminar las diez jornadas cada medida dice si cumple; una base anterior a F03 también responde', () => {
    ord('empezarPiloto', { inicio: LUNES });
    for (const [i, fecha] of piloto().jornadas.map((j) => j.fecha).entries()) {
      b.reloj.poner(`${fecha}T09:00`);
      if (i !== 4) capturar(`Pendiente del día ${i + 1}`, 6 + (i % 3));    // un día sin uso: 9 de 10
      ord('anotarJornada', { fecha, revisionMin: 4 });
    }
    b.reloj.poner('2027-01-18T09:00');
    const p = piloto();
    expect(p.resumen).toMatchObject({ transcurridas: 10, usadas: 9, terminado: true });
    expect(Object.fromEntries(p.resumen.medidas.map((m) => [m.medida, m.estado]))).toEqual({ captura: 'cumple', revision: 'cumple', omitidos: 'cumple', duplicados: 'cumple', perdidas: 'cumple', jornadas: 'cumple' });
    const vieja = crearBaseDePrueba({ hasta: 1 });
    try { expect((vieja.datos.consultas.piloto(undefined) as EstadoDelPiloto).faltan).toBe(7); } finally { vieja.cerrar(); }
  });
});
