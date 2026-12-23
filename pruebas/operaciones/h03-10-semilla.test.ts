import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Agenda, CierreDelDia, CreditoDelAnio, ListaDeFichas } from '../../src/compartido/tipos';
import { conUnDecimal } from '../../src/dominio/credito';
import { LUNES_DE_SEMILLA, MINUTOS_PLANEADOS_EL_LUNES, sembrar, sembrarCredito, type PuenteDeSemilla } from '../semilla';
import { crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.10 · La semilla del apartado 18.3 y la demostración del día saturado (20.5). Datos ficticios.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });
const puente = (): PuenteDeSemilla => ({
  ordenar: (nombre, entrada) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as never,
  consultar: (nombre, entrada) => (b.datos.consultas as unknown as Record<string, (e: unknown) => unknown>)[nombre]!(entrada) as never,
});
const cuenta = (sql: string, ...p: unknown[]) => b.db.prepare(sql).pluck().get(...p) as number;
const porEstado = () => Object.fromEntries((b.db.prepare('SELECT estado, COUNT(*) AS n FROM ficha GROUP BY estado').all() as { estado: string; n: number }[]).map((x) => [x.estado, x.n]));

describe('H03.10 semilla 18.3 y día saturado', () => {
  it('SM01 la semilla crea lo que dice el 18.3: 6 proveedores, 5 contactos, 4 talleres y 20 fichas en sus estados', async () => {
    const s = await sembrar(puente());
    expect(b.db.prepare('SELECT nombre FROM proveedor ORDER BY rowid').pluck().all()).toEqual(['Suspensiones Ejemplo', 'Frenos Prueba', 'Llantas Muestra', 'Motor Ficticio', 'Baterías Demo', 'Servicios Modelo']);
    expect(b.db.prepare('SELECT nombre, zona, proveedor_id IS NULL AS interno FROM contacto ORDER BY rowid').all()).toEqual([
      { nombre: 'Carlos', zona: 'America/Monterrey', interno: 0 }, { nombre: 'Laura', zona: 'America/Cancun', interno: 0 }, { nombre: 'Raúl', zona: 'America/Hermosillo', interno: 0 },
      { nombre: 'Finanzas', zona: 'America/Monterrey', interno: 1 }, { nombre: 'Tesorería', zona: 'America/Monterrey', interno: 1 },
    ]);
    expect(b.db.prepare('SELECT nombre, estado_mx FROM taller ORDER BY rowid').all()).toEqual([
      { nombre: 'Norte', estado_mx: 'Nuevo León' }, { nombre: 'Centro', estado_mx: 'Nuevo León' }, { nombre: 'Caribe', estado_mx: 'Quintana Roo' }, { nombre: 'Desierto', estado_mx: 'Sonora' },
    ]);
    expect(porEstado()).toEqual({ bandeja: 3, lista: 5, en_espera: 4, bloqueada: 2, por_validar: 2, completada: 3, cancelada: 1 });
    expect(cuenta('SELECT COUNT(*) FROM ficha')).toBe(20);
    expect(Object.keys(s.fichas)).toHaveLength(20);
    expect(cuenta('SELECT numero FROM ficha WHERE id = ?', s.fichas[20])).toBe(20);
    // Dos veces da lo mismo (en otra base): mismos textos, estados y números.
    const foto = () => JSON.stringify(b.db.prepare('SELECT numero, texto_original, estado, plan_fecha, duracion_min FROM ficha ORDER BY numero').all());
    const primera = foto();
    b.cerrar(); b = crearBaseDePrueba();
    await sembrar(puente());
    expect(foto()).toBe(primera);
  });

  it('SM02 el crédito de la semilla da el ejemplo del documento: 42.0 % de avance y 79.3 % de ritmo', async () => {
    await sembrar(puente());
    b.reloj.poner('2027-04-05T09:00');                                 // febrero y marzo ya empezaron
    await sembrarCredito(puente());
    const c = b.datos.consultas.credito(undefined) as CreditoDelAnio;
    expect([conUnDecimal(c.resumen.avancePb!), conUnDecimal(c.resumen.ritmoPb!), c.resumen.situacion]).toEqual(['42.0', '79.3', 'alcanzable']);
  });

  it('SM03 día saturado: con la semilla y dos juntas el lunes hay 360 minutos planeados y 300 disponibles; se ordena y se cierra', async () => {
    const s = await sembrar(puente());
    const p = puente(), ord = <T,>(nombre: string, entrada: unknown) => p.ordenar<T>(nombre, entrada) as T;
    ord('moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: LUNES_DE_SEMILLA, inicio: '10:00', fin: '11:00' });
    ord('moverBloque', { tipo: 'reunion', titulo: 'Junta con Finanzas', fecha: LUNES_DE_SEMILLA, inicio: '12:00', fin: '13:00' });
    const agenda = (fecha = LUNES_DE_SEMILLA) => b.datos.consultas.agenda({ fecha }) as Agenda;
    const a = agenda();
    expect(a.capacidad).toMatchObject({ utiles: 480, ocupado: 120, reserva: 60, disponibles: 300, planeados: MINUTOS_PLANEADOS_EL_LUNES, exceso: 60 });
    expect(a.sugerencia).not.toBeNull();                               // AXIOM sugiere cuál mover; no mueve nada solo

    // Se ordena: tres resultados del día, horario a lo que cabe y lo que no cabe se pasa al martes.
    ord('fijarPrioridades', { fecha: LUNES_DE_SEMILLA, fichas: [s.fichas[4], s.fichas[6], s.fichas[7]] });
    ord('moverBloque', { tipo: 'trabajo', fichaId: s.fichas[4], fecha: LUNES_DE_SEMILLA, inicio: '08:00', fin: '10:00' });
    ord('moverBloque', { tipo: 'trabajo', fichaId: s.fichas[6], fecha: LUNES_DE_SEMILLA, inicio: '14:00', fin: '15:30' });
    ord('moverBloque', { tipo: 'trabajo', fichaId: s.fichas[7], fecha: LUNES_DE_SEMILLA, inicio: '15:30', fin: '16:00' });
    // La de llantas no cabe: se pasa al martes (cambiar su día planeado) y allá se le da horario.
    ord('editarFicha', { fichaId: s.fichas[5], version: cuenta('SELECT version FROM ficha WHERE id = ?', s.fichas[5]), campos: { planFecha: '2027-01-05' } });
    ord('moverBloque', { tipo: 'trabajo', fichaId: s.fichas[5], fecha: '2027-01-05', inicio: '09:00', fin: '10:30' });
    expect(agenda().capacidad).toMatchObject({ disponibles: 300, planeados: 270, exceso: 0 });
    expect(cuenta('SELECT plan_fecha FROM ficha WHERE id = ?', s.fichas[5])).toBe('2027-01-05');

    // Se trabaja: se completa la propuesta de crédito. A las 17:50 se cierra el día decidiendo lo demás.
    b.reloj.poner('2027-01-04T15:30');
    const ver = (f: string) => cuenta('SELECT version FROM ficha WHERE id = ?', f);
    ord('completar', { fichaId: s.fichas[6], version: ver(s.fichas[6]), resultado: 'Propuesta enviada' });
    b.reloj.poner('2027-01-04T17:50');
    const cierre = b.datos.consultas.cierre(undefined) as CierreDelDia;
    expect(cierre.fichas.length).toBeGreaterThan(0);
    // Lo que sigue en Lista se pasa al martes; lo de Bandeja se deja visible. Lo que espera a alguien o está bloqueado no entra al cierre (L214).
    const decisiones = cierre.fichas.map((x) => ({
      fichaId: x.fichaId, version: x.version,
      decision: x.opciones.includes('reprogramar') ? { tipo: 'reprogramar', planFecha: '2027-01-05' } : { tipo: 'dejar' },
    }));
    const r = ord<{ fecha: string }>('cerrarJornada', { fecha: LUNES_DE_SEMILLA, decisiones });
    expect(r.fecha).toBe(LUNES_DE_SEMILLA);
    expect(cuenta('SELECT COUNT(*) FROM cierre_diario WHERE fecha = ?', LUNES_DE_SEMILLA)).toBe(1);

    // Todo sigue localizable: las 20 fichas existen, ninguna abierta quedó planeada para un día que ya pasó.
    b.reloj.poner('2027-01-05T08:00');
    expect(cuenta('SELECT COUNT(*) FROM ficha')).toBe(20);
    expect(cuenta("SELECT COUNT(*) FROM ficha WHERE estado IN ('lista', 'en_curso') AND plan_fecha < '2027-01-05'")).toBe(0);
    const abiertas = (b.datos.consultas.fichas({ grupo: 'abiertas' }) as ListaDeFichas).fichas.length, cerradas = (b.datos.consultas.fichas({ grupo: 'cerradas' }) as ListaDeFichas).fichas.length;
    expect(abiertas + cerradas + cuenta("SELECT COUNT(*) FROM ficha WHERE estado = 'bandeja'")).toBe(20);
    for (const palabra of ['balatas', 'amortiguadores', 'Motor Ficticio', 'Tesorería']) {
      expect((b.datos.consultas.buscar({ texto: palabra, exacto: false }) as unknown[]).length, palabra).toBeGreaterThan(0);
    }
  });
});
