import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, DetalleFicha, ObjetivoDetalle, Plan, ProyectoDetalle, Proyectos, ResultadoCapturar, ResultadoObjetivo, ResultadoProyecto, ResultadoVinculo, VinculosDeFicha,
} from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H04.4 · Proyecto con lista y tablero de sus fichas. Aceptación (16.7): «Una ficha en varios vínculos cuenta una sola vez».
// Datos ficticios.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const proyectos = () => b.datos.consultas.proyectos(undefined) as Proyectos;
const proyecto = (proyectoId: string) => b.datos.consultas.proyecto({ proyectoId }) as ProyectoDetalle;
const objetivo = (objetivoId: string) => b.datos.consultas.objetivo({ objetivoId }) as ObjetivoDetalle;
const vinculos = (fichaId: string) => b.datos.consultas.vinculosDeFicha({ fichaId }) as VinculosDeFicha;
const ficha = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const cuenta = (tabla: string) => b.db.prepare(`SELECT COUNT(*) FROM ${tabla}`).pluck().get() as number;
const capturar = (texto: string) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
const crear = (extra: Record<string, unknown> = {}) => ord<ResultadoProyecto>('crearProyecto', { nombre: 'Crédito con Llantas Muestra', ...extra }).proyectoId;
const vincular = (fichaId: string, tipo: string, id: string) => ord<ResultadoVinculo>('vincularFicha', { fichaId, destino: { tipo, id } });
const desvincular = (fichaId: string, tipo: string, id: string) => ord<ResultadoVinculo>('desvincularFicha', { fichaId, destino: { tipo, id } });
const POR_HITOS = { nombre: 'Compras a crédito al 70 %', indicador: 'Pasos cumplidos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-06-30' };

describe('H04.4 proyectos', () => {
  it('T75 un proyecto se crea, se cambia y deja escrito lo que pasó; lo que le falta se dice sin guardar nada', () => {
    const o = ord<ResultadoObjetivo>('crearObjetivo', POR_HITOS).objetivoId;
    expect(proyectos()).toMatchObject({ disponible: true, proyectos: [], cerrados: [] });
    // Rechazos: nada se guarda.
    expect(codigoDe(() => crear({ nombre: '   ' }))).toBe('FALTA_NOMBRE_DE_PROYECTO');
    expect(codigoDe(() => crear({ inicio: '2027-02-30' }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => crear({ inicio: '2027-03-01', fin: '2027-02-28' }))).toBe('FIN_ANTES_DE_INICIO');
    expect(codigoDe(() => crear({ objetivoId: uuid() }))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect(cuenta('proyecto')).toBe(0);

    const id = crear({ alcance: 'Solo llantas de camión.', resultado: 'Contrato firmado con crédito a 45 días.', inicio: '2027-01-04', fin: '2027-03-31', objetivoId: o });
    expect(proyectos().proyectos).toHaveLength(1);
    expect(proyectos().proyectos[0]).toMatchObject({
      id, version: 1, nombre: 'Crédito con Llantas Muestra', situacion: 'activo', motivo: null, cerradoEn: null, atrasado: false,
      objetivo: { id: o, nombre: 'Compras a crédito al 70 %', archivado: false }, fichas: { total: 0, abiertas: 0, completadas: 0, canceladas: 0, avancePb: null },
    });
    // El mismo nombre (aunque cambien mayúsculas, acentos o espacios) no se repite entre los que siguen.
    expect(codigoDe(() => crear({ nombre: '  credito con  LLANTAS muestra ' }))).toBe('PROYECTO_REPETIDO');

    // Editar: lo que no llega se queda; null lo deja vacío; sin cambios no escribe.
    expect(ord<ResultadoProyecto>('editarProyecto', { proyectoId: id, version: 1, fin: '2027-04-30', alcance: null })).toMatchObject({ version: 2, cambio: true });
    expect(proyecto(id).proyecto).toMatchObject({ fin: '2027-04-30', alcance: null, resultado: 'Contrato firmado con crédito a 45 días.', inicio: '2027-01-04' });
    expect(ord<ResultadoProyecto>('editarProyecto', { proyectoId: id, version: 2, fin: '2027-04-30' })).toMatchObject({ version: 2, cambio: false });
    expect(codigoDe(() => ord('editarProyecto', { proyectoId: id, version: 1, nombre: 'Otro' }))).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('editarProyecto', { proyectoId: id, version: 2, fin: '2027-01-01' }))).toBe('FIN_ANTES_DE_INICIO');
    expect(codigoDe(() => ord('editarProyecto', { proyectoId: uuid(), version: 1, nombre: 'Otro' }))).toBe('PROYECTO_NO_ENCONTRADO');
    // Quitarle el objetivo también es un cambio.
    expect(ord<ResultadoProyecto>('editarProyecto', { proyectoId: id, version: 2, objetivoId: null })).toMatchObject({ version: 3, cambio: true });
    expect(proyecto(id).proyecto.objetivo).toBeNull();
    expect(objetivo(o).proyectos).toEqual([]);
    ord('editarProyecto', { proyectoId: id, version: 3, objetivoId: o });
    expect(objetivo(o).proyectos.map((p) => p.nombre)).toEqual(['Crédito con Llantas Muestra']);

    // El historial lo cuenta todo, del más nuevo al más viejo, y aparece en la Bitácora dentro de «Plan».
    expect(proyecto(id).historial.map((e) => (e.despues as { accion: string }).accion)).toEqual(['editado', 'editado', 'editado', 'creado']);
    const bit = b.datos.consultas.bitacora({ grupo: 'plan' }) as Bitacora;
    expect(bit.eventos.filter((e) => e.tipo === 'proyecto')).toHaveLength(4);
  });

  it('T76 pausar y cancelar piden motivo; terminar y cancelar cierran; reabrir exige el nombre libre; las fichas no se tocan', () => {
    const id = crear(), f = capturar('Pedir estado de cuenta ficticio');
    vincular(f, 'proyecto', id);
    const antes = JSON.stringify(ficha(f).ficha);
    expect(codigoDe(() => ord('cambiarSituacionDeProyecto', { proyectoId: id, version: 1, situacion: 'en_pausa' }))).toBe('FALTA_MOTIVO');
    expect(codigoDe(() => ord('cambiarSituacionDeProyecto', { proyectoId: id, version: 1, situacion: 'cancelado', motivo: '   ' }))).toBe('FALTA_MOTIVO');
    expect(codigoDe(() => ord('cambiarSituacionDeProyecto', { proyectoId: id, version: 1, situacion: 'archivado' }))).toBe('ENTRADA_INVALIDA');
    expect(ord<ResultadoProyecto>('cambiarSituacionDeProyecto', { proyectoId: id, version: 1, situacion: 'activo' })).toMatchObject({ version: 1, cambio: false });

    expect(ord<ResultadoProyecto>('cambiarSituacionDeProyecto', { proyectoId: id, version: 1, situacion: 'en_pausa', motivo: 'El proveedor pidió un mes' })).toMatchObject({ version: 2, cambio: true });
    expect(proyecto(id).proyecto).toMatchObject({ situacion: 'en_pausa', motivo: 'El proveedor pidió un mes', cerradoEn: null });
    expect(proyectos().proyectos).toHaveLength(1);                      // en pausa sigue entre los que siguen
    expect(codigoDe(() => ord('cambiarSituacionDeProyecto', { proyectoId: id, version: 1, situacion: 'activo' }))).toBe('CONFLICTO_VERSION');

    // Terminar: cierra, sin motivo, y avisa cuántas fichas quedaron abiertas. La ficha sigue igual.
    ord('cambiarSituacionDeProyecto', { proyectoId: id, version: 2, situacion: 'terminado' });
    const terminado = proyecto(id);
    expect(terminado.proyecto).toMatchObject({ situacion: 'terminado', motivo: null, cerradoEn: '2027-01-04T14:00:00Z' });
    expect(terminado.historial[0]).toMatchObject({ tipo: 'proyecto', antes: { situacion: 'en_pausa' }, despues: { accion: 'situacion', situacion: 'terminado', fichas_abiertas: 1 } });
    expect(proyectos()).toMatchObject({ proyectos: [], cerrados: [{ id }] });
    expect(JSON.stringify(ficha(f).ficha)).toBe(antes);
    // Cerrado: no se edita ni recibe fichas nuevas; las que tenía se quedan y se pueden quitar.
    expect(codigoDe(() => ord('editarProyecto', { proyectoId: id, version: 3, nombre: 'Otro' }))).toBe('PROYECTO_CERRADO');
    expect(codigoDe(() => vincular(capturar('Otra ficha ficticia'), 'proyecto', id))).toBe('PROYECTO_CERRADO');
    expect(vincular(f, 'proyecto', id)).toMatchObject({ cambio: false });
    expect(terminado.fichas.map((x) => x.id)).toEqual([f]);

    // Con el nombre libre se puede crear otro igual; entonces el viejo ya no puede reabrirse.
    const otro = crear();
    expect(codigoDe(() => ord('cambiarSituacionDeProyecto', { proyectoId: id, version: 3, situacion: 'activo' }))).toBe('PROYECTO_REPETIDO');
    ord('cambiarSituacionDeProyecto', { proyectoId: otro, version: 1, situacion: 'cancelado', motivo: 'Se duplicó por error' });
    expect(proyecto(otro).proyecto).toMatchObject({ situacion: 'cancelado', motivo: 'Se duplicó por error', cerradoEn: '2027-01-04T14:00:00Z' });
    expect(ord<ResultadoProyecto>('cambiarSituacionDeProyecto', { proyectoId: id, version: 3, situacion: 'activo' })).toMatchObject({ version: 4, cambio: true });
    expect(proyecto(id).proyecto).toMatchObject({ situacion: 'activo', motivo: null, cerradoEn: null });
    // La base no deja borrar un proyecto.
    expect(() => b.db.prepare('DELETE FROM proyecto').run()).toThrow(/PROYECTO_NO_SE_BORRA/);
  });

  it('T77 una ficha ligada al objetivo, a uno de sus hitos y a su proyecto cuenta UNA sola vez', () => {
    const o = ord<ResultadoObjetivo>('crearObjetivo', POR_HITOS).objetivoId;
    ord('guardarHitos', { objetivoId: o, version: 1, hitos: [{ nombre: 'Diagnóstico', pesoPb: 2000 }, { nombre: 'Negociación', pesoPb: 8000 }] });
    const [h1, h2] = objetivo(o).hitos.map((h) => h.id) as [string, string];
    const p = crear({ objetivoId: o });
    const f1 = capturar('Pedir condiciones de crédito (ficticio)'), f2 = capturar('Comparar tres cotizaciones'), f3 = capturar('Agendar visita al proveedor');

    // f1 llega por los TRES caminos; f2 por el hito y el proyecto; f3 solo por el proyecto.
    expect(vincular(f1, 'objetivo', o)).toMatchObject({ fichaId: f1, cambio: true });
    vincular(f1, 'hito', h1); vincular(f1, 'proyecto', p);
    vincular(f2, 'hito', h2); vincular(f2, 'proyecto', p);
    vincular(f3, 'proyecto', p);
    expect(cuenta('vinculo_plan')).toBe(6);

    const d = objetivo(o);
    expect(d.objetivo.fichas).toEqual({ total: 3, abiertas: 3, completadas: 0, canceladas: 0, avancePb: 0 });     // 6 vínculos, 3 fichas
    expect(d.fichas.map((x) => x.numero)).toEqual([1, 2, 3]);
    expect(d.fichas[0]!.por.map((x) => x.tipo)).toEqual(['objetivo', 'hito', 'proyecto']);
    expect(d.fichas[0]!.por[1]).toMatchObject({ nombre: 'Diagnóstico', de: 'Compras a crédito al 70 %' });
    expect(d.fichas[1]!.por.map((x) => `${x.tipo}:${x.nombre}`)).toEqual(['hito:Negociación', 'proyecto:Crédito con Llantas Muestra']);
    expect(d.hitos.map((h) => h.fichas)).toEqual([1, 1]);
    expect((b.datos.consultas.objetivos(undefined) as Plan).objetivos[0]!.fichas.total).toBe(3);
    expect(proyecto(p).proyecto.fichas).toMatchObject({ total: 3, abiertas: 3 });
    expect(proyectos().proyectos[0]!.fichas.total).toBe(3);

    // Vincular otra vez lo mismo no escribe nada.
    expect(vincular(f1, 'hito', h1)).toMatchObject({ cambio: false });
    expect(cuenta('vinculo_plan')).toBe(6);

    // Al completar una y cancelar otra: el avance son las completadas entre las que no se cancelaron.
    ord('completar', { fichaId: f1, version: 1 });
    ord('cancelar', { fichaId: f3, version: 1, motivo: 'Ya no hace falta' });
    expect(objetivo(o).objetivo.fichas).toEqual({ total: 3, abiertas: 1, completadas: 1, canceladas: 1, avancePb: 5000 });
    expect(proyecto(p).fichas.map((x) => [x.numero, x.estado])).toEqual([[2, 'bandeja'], [1, 'completada'], [3, 'cancelada']]);
    // Las fichas del plan NO mueven el número del objetivo: ese sale de sus hitos aceptados.
    expect(objetivo(o).objetivo).toMatchObject({ actual: 0, avancePb: 0 });

    // Quitar un vínculo: la ficha sigue contando mientras le quede otro camino.
    expect(desvincular(f1, 'objetivo', o)).toMatchObject({ cambio: true });
    expect(desvincular(f1, 'objetivo', o)).toMatchObject({ cambio: false });
    expect(objetivo(o).objetivo.fichas.total).toBe(3);
    desvincular(f1, 'hito', h1); desvincular(f1, 'proyecto', p);
    expect(objetivo(o).objetivo.fichas).toEqual({ total: 2, abiertas: 1, completadas: 0, canceladas: 1, avancePb: 0 });
    expect(objetivo(o).hitos.map((h) => h.fichas)).toEqual([0, 1]);
    // El vínculo no se borra: queda con su fecha. Y se puede volver a poner (es un renglón nuevo).
    expect(cuenta('vinculo_plan')).toBe(6);
    expect(b.db.prepare('SELECT COUNT(*) FROM vinculo_plan WHERE quitado_en IS NOT NULL').pluck().get()).toBe(3);
    vincular(f1, 'proyecto', p);
    expect(cuenta('vinculo_plan')).toBe(7);
    expect(() => b.db.prepare('DELETE FROM vinculo_plan').run()).toThrow(/VINCULO_NO_SE_BORRA/);
  });

  it('T78 «Pertenece a»: la ficha dice a qué sirve, a dónde más se puede ligar, y su historial lo cuenta sin cambiar la ficha', () => {
    const o = ord<ResultadoObjetivo>('crearObjetivo', POR_HITOS).objetivoId;
    ord('guardarHitos', { objetivoId: o, version: 1, hitos: [{ nombre: 'Diagnóstico', pesoPb: 2000 }, { nombre: 'Negociación', pesoPb: 8000 }] });
    const h1 = objetivo(o).hitos[0]!.id, p = crear(), f = capturar('Pedir condiciones de crédito (ficticio)');
    expect(vinculos(f)).toMatchObject({ disponible: true, vinculos: [] });
    expect(vinculos(f).opciones.map((x) => `${x.tipo}:${x.nombre}`)).toEqual([
      'proyecto:Crédito con Llantas Muestra', 'objetivo:Compras a crédito al 70 %', 'hito:Diagnóstico', 'hito:Negociación']);
    const antes = JSON.stringify(ficha(f).ficha);
    vincular(f, 'hito', h1); vincular(f, 'proyecto', p);
    expect(vinculos(f).vinculos).toEqual([
      { tipo: 'hito', id: h1, nombre: 'Diagnóstico', de: 'Compras a crédito al 70 %', objetivoId: o, vigente: true },
      { tipo: 'proyecto', id: p, nombre: 'Crédito con Llantas Muestra', de: null, objetivoId: null, vigente: true },
    ]);
    expect(vinculos(f).opciones.map((x) => x.nombre)).toEqual(['Compras a crédito al 70 %', 'Negociación']);
    // La ficha no cambió (ni su versión): vincular no es editarla. Pero su historial sí lo cuenta.
    expect(JSON.stringify(ficha(f).ficha)).toBe(antes);
    expect(ficha(f).historial.filter((e) => e.tipo === 'vinculo_plan').map((e) => e.despues)).toMatchObject([
      { accion: 'vinculada', destino: 'hito', nombre: 'Diagnóstico', de: 'Compras a crédito al 70 %' },
      { accion: 'vinculada', destino: 'proyecto', nombre: 'Crédito con Llantas Muestra' },
    ].reverse());
    // También queda en el historial del proyecto y en el del objetivo.
    expect(proyecto(p).historial[0]).toMatchObject({ tipo: 'vinculo_plan', despues: { accion: 'vinculada', numero: 1 } });
    expect(objetivo(o).historial[0]).toMatchObject({ tipo: 'vinculo_plan', despues: { accion: 'vinculada', destino: 'hito', numero: 1 } });

    // Rechazos.
    expect(codigoDe(() => vincular(uuid(), 'proyecto', p))).toBe('NO_ENCONTRADA');
    expect(codigoDe(() => vincular(f, 'proyecto', uuid()))).toBe('PROYECTO_NO_ENCONTRADO');
    expect(codigoDe(() => vincular(f, 'hito', uuid()))).toBe('HITO_NO_ENCONTRADO');
    expect(codigoDe(() => vincular(f, 'objetivo', uuid()))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect(codigoDe(() => vincular(f, 'decision', p))).toBe('ENTRADA_INVALIDA');

    // Un hito que se quita deja de aparecer en la ficha; un objetivo archivado ya no recibe fichas.
    vincular(f, 'objetivo', o);
    ord('guardarHitos', { objetivoId: o, version: objetivo(o).objetivo.version, hitos: [{ id: objetivo(o).hitos[1]!.id, nombre: 'Negociación', pesoPb: 10_000 }] });
    expect(vinculos(f).vinculos.map((x) => x.tipo)).toEqual(['proyecto', 'objetivo']);
    expect(objetivo(o).objetivo.fichas.total).toBe(1);
    ord('archivarObjetivo', { objetivoId: o, version: objetivo(o).objetivo.version, archivar: true });
    expect(vinculos(f).vinculos.find((x) => x.tipo === 'objetivo')).toMatchObject({ vigente: false });
    expect(codigoDe(() => vincular(capturar('Otra ficha ficticia'), 'objetivo', o))).toBe('OBJETIVO_ARCHIVADO');
    expect(vinculos(f).opciones).toEqual([]);
    // Quitar el vínculo sí se puede aunque el objetivo esté archivado.
    expect(desvincular(f, 'objetivo', o)).toMatchObject({ cambio: true });
  });

  it('T79 un proyecto cancelado deja de contar para su objetivo; una base de antes de F04 contesta sin romperse', () => {
    const o = ord<ResultadoObjetivo>('crearObjetivo', POR_HITOS).objetivoId, p = crear({ objetivoId: o }), f = capturar('Pedir estado de cuenta ficticio');
    vincular(f, 'proyecto', p);
    expect(objetivo(o).objetivo.fichas.total).toBe(1);
    ord('cambiarSituacionDeProyecto', { proyectoId: p, version: 1, situacion: 'cancelado', motivo: 'Cambió la prioridad' });
    expect(objetivo(o).objetivo.fichas.total).toBe(0);
    expect(objetivo(o).proyectos.map((x) => x.situacion)).toEqual(['cancelado']);
    expect(proyecto(p).proyecto.fichas.total).toBe(1);                   // el proyecto conserva su lista

    const vieja = crearBaseDePrueba({ hasta: 7 });
    try {
      expect(vieja.datos.consultas.proyectos(undefined)).toMatchObject({ disponible: false, proyectos: [], cerrados: [] });
      const id = (vieja.datos.ordenar('capturar', uuid(), { texto: 'Ficha de antes', origen: 'manual' }) as ResultadoCapturar).fichaId;
      expect(vieja.datos.consultas.vinculosDeFicha({ fichaId: id })).toEqual({ disponible: false, vinculos: [], opciones: [] });
      expect(codigoDe(() => vieja.datos.ordenar('crearProyecto', uuid(), { nombre: 'No se puede todavía' }))).toBe('NO_ENCONTRADA');
      expect(codigoDe(() => vieja.datos.ordenar('vincularFicha', uuid(), { fichaId: id, destino: { tipo: 'proyecto', id: uuid() } }))).toBe('NO_ENCONTRADA');
    } finally { vieja.cerrar(); }
  });
});
