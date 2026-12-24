import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { esquemaRegistroDeUso, esquemasDeConfiguracion } from '../../src/compartido/esquemas';
import { sumarDias } from '../../src/dominio/fechas';
import {
  anotarUso, DIAS_PARA_DECIDIR, ORDEN_EN_PANTALLA, OTRAS_PARTES, REGISTRO_VACIO, resumirUso, SECCIONES_DEL_MENU, SECCIONES_FIJAS, SECCIONES_OCULTABLES,
  seccionesVisibles, type ParteDeUso, type RegistroDeUso,
} from '../../src/dominio/uso';
import { crearUso } from '../../src/principal/escritorio/uso';

const D1 = '2027-01-04';
/** Abre `parte` en los días dados (contados desde D1: 0 es el primer día). */
const abrir = (r: RegistroDeUso, parte: ParteDeUso, ...dias: number[]): RegistroDeUso => dias.reduce((a, d) => anotarUso(a, parte, sumarDias(D1, d)), r);
const fila = (r: RegistroDeUso, parte: string, dia: number, ocultas: string[] = []) => {
  const x = resumirUso(r, ocultas, sumarDias(D1, dia));
  const f = [...x.secciones, ...x.otras].find((s) => s.parte === parte);
  if (!f) throw new Error(parte);
  return f;
};

describe('H10.5 Decidir qué quitar: qué se anota', () => {
  it('T260 se anota la pantalla y el día, una vez por día; el registro guarda 60 días y no retrocede', () => {
    const a = anotarUso(REGISTRO_VACIO, 'plan', D1);
    expect(a).toEqual({ desde: D1, partes: { plan: { ultima: D1, dias: [D1] } } });
    expect(REGISTRO_VACIO).toEqual({ desde: null, partes: {} });                      // no se modifica lo recibido
    expect(anotarUso(a, 'plan', D1)).toBe(a);                                          // el mismo día: nada que guardar
    // El reloj se atrasó: no se anota nada en las pantallas ni se mueve el primer día (solo se apunta que pasó).
    const atrasado = anotarUso(a, 'plan', sumarDias(D1, -1));
    expect(atrasado).toMatchObject({ desde: D1, partes: a.partes });
    expect(anotarUso(a, 'notas', sumarDias(D1, -1))).toMatchObject({ desde: D1, partes: a.partes });      // tampoco una pantalla nueva
    const b = anotarUso(a, 'notas', sumarDias(D1, 3));
    expect(b.desde).toBe(D1);
    expect(b.partes.notas).toEqual({ ultima: '2027-01-07', dias: ['2027-01-07'] });
    // 100 días seguidos: quedan los últimos 60, en orden, y «desde» sigue siendo el primero.
    const c = abrir(REGISTRO_VACIO, 'hoy', ...Array.from({ length: 100 }, (_, i) => i));
    expect(c.partes.hoy?.dias).toHaveLength(DIAS_PARA_DECIDIR);
    expect(c.partes.hoy?.dias[0]).toBe(sumarDias(D1, 40));
    expect(c.partes.hoy?.ultima).toBe(sumarDias(D1, 99));
    expect(c.desde).toBe(D1);
    // Lo único que hay en el registro son nombres de pantallas y días AAAA-MM-DD: ni horas ni textos.
    expect(JSON.stringify(c).replace(/"\d{4}-\d{2}-\d{2}"/g, '').replace(/[\[\]{},:"]/g, '')).toBe('desdeparteshoyultimadias');
  });

  it('T261 límite exacto: con 59 días anotados se espera; con 60 se sugiere ocultar lo que no se abrió; abierta hace 59 días se conserva, hace 60 ya no', () => {
    const r = abrir(REGISTRO_VACIO, 'hoy', 0);
    // Día 59 de registro (D1 + 58): todavía no se puede decir «no se usó en 60 días».
    expect(resumirUso(r, [], sumarDias(D1, 58))).toMatchObject({ diasAnotados: 59, faltan: 1, porOcultar: [] });
    expect(fila(r, 'credito', 58).sugerencia).toBe('esperar');
    // Día 60 (D1 + 59): ya se puede.
    const dia60 = resumirUso(abrir(r, 'hoy', 59), [], sumarDias(D1, 59));
    expect(dia60).toMatchObject({ diasAnotados: 60, faltan: 0 });
    expect(dia60.porOcultar).toEqual(['seguimiento', 'agenda', 'credito', 'plan', 'rendimiento', 'cerradas', 'notas', 'proveedores', 'piloto']);
    expect(dia60.porOcultar).toEqual([...SECCIONES_OCULTABLES]);
    // Las fijas nunca se sugieren, aunque no se hayan abierto.
    for (const f of SECCIONES_FIJAS) expect(fila(r, f, 200)).toMatchObject({ sugerencia: 'conservar', fija: true, oculta: false });
    // Una pantalla abierta el día 10: el día 69 hace 59 días (se conserva); el día 70 hace 60 (se sugiere ocultar).
    const s = abrir(r, 'credito', 10);
    expect(fila(s, 'credito', 69)).toMatchObject({ diasSinAbrir: 59, diasUsados: 1, sugerencia: 'conservar', ultima: sumarDias(D1, 10) });
    expect(fila(s, 'credito', 70)).toMatchObject({ diasSinAbrir: 60, diasUsados: 0, sugerencia: 'ocultar' });
    // Nunca abierta: «última vez» y «días sin abrir» no se inventan.
    expect(fila(s, 'piloto', 70)).toMatchObject({ ultima: null, diasSinAbrir: null, diasUsados: 0 });
    // Los días usados son días distintos dentro de la ventana de 60.
    expect(fila(abrir(r, 'agenda', 5, 20, 21, 64), 'agenda', 64).diasUsados).toBe(4);
    expect(fila(abrir(r, 'agenda', 5, 20, 21, 64), 'agenda', 65).diasUsados).toBe(3);          // el día 5 ya salió de la ventana
  });

  it('T262 sin registro no se sugiere nada; lo ya oculto no se vuelve a sugerir; las pestañas y herramientas solo informan', () => {
    const vacio = resumirUso(REGISTRO_VACIO, [], D1);
    expect(vacio).toMatchObject({ desde: null, diasAnotados: 0, faltan: 60, porOcultar: [] });
    expect(vacio.secciones.map((s) => s.parte)).toEqual([...ORDEN_EN_PANTALLA]);
    expect([...ORDEN_EN_PANTALLA].sort()).toEqual([...SECCIONES_DEL_MENU].sort());
    expect(vacio.otras.map((s) => s.parte)).toEqual([...OTRAS_PARTES]);
    const r = abrir(REGISTRO_VACIO, 'hoy', 0);
    const x = resumirUso(r, ['credito', 'piloto', 'hoy', 'inventada'], sumarDias(D1, 90));
    expect(x.porOcultar).not.toContain('credito');
    expect(x.porOcultar).toContain('plan');
    expect(x.secciones.filter((s) => s.oculta).map((s) => s.parte)).toEqual(['credito', 'piloto']);    // «hoy» es fija: no se oculta aunque venga en la lista
    expect(fila(r, 'plan:proyecciones', 90).sugerencia).toBe('ocultar');
    // Un reloj atrasado (hoy anterior al primer día) no da días negativos.
    expect(resumirUso(r, [], sumarDias(D1, -3))).toMatchObject({ diasAnotados: 1, faltan: 59 });
    expect(fila(r, 'hoy', -3).diasSinAbrir).toBe(0);
  });

  it('T263 el menú: las fijas y las ocultables suman las 16 pantallas; ocultar respeta el orden y la pantalla abierta se sigue viendo', () => {
    expect([...SECCIONES_FIJAS, ...SECCIONES_OCULTABLES].sort()).toEqual([...SECCIONES_DEL_MENU].sort());
    expect(new Set([...SECCIONES_FIJAS, ...SECCIONES_OCULTABLES]).size).toBe(16);
    expect(seccionesVisibles([], null)).toEqual([...ORDEN_EN_PANTALLA]);
    expect(seccionesVisibles(['credito', 'piloto'], null)).toEqual(ORDEN_EN_PANTALLA.filter((s) => s !== 'credito' && s !== 'piloto'));
    expect(seccionesVisibles(['credito', 'piloto'], 'credito')).toContain('credito');
    expect(seccionesVisibles(['credito', 'piloto'], 'credito')).not.toContain('piloto');
    expect(seccionesVisibles([...SECCIONES_DEL_MENU], null).sort()).toEqual([...SECCIONES_FIJAS].sort());       // ni pidiéndolo se ocultan las fijas
    // La configuración solo acepta pantallas ocultables, sin repetir.
    const valido = (ocultas: unknown) => esquemasDeConfiguracion.menu.safeParse({ ocultas }).success;
    expect(valido([])).toBe(true);
    expect(valido([...SECCIONES_OCULTABLES])).toBe(true);
    for (const f of SECCIONES_FIJAS) expect(valido([f])).toBe(false);
    expect(valido(['credito', 'credito'])).toBe(false);
    expect(valido(['inventada'])).toBe(false);
    expect(esquemasDeConfiguracion.menu.safeParse({ ocultas: [], otra: 1 }).success).toBe(false);
  });
});

describe('H10.5 Decidir qué quitar: el archivo de esta computadora', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'axiom-uso-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('T264 escribe una vez por pantalla y por día, y al volver a abrir el programa sigue donde iba', () => {
    const ruta = join(dir, 'uso.json');
    const uso = crearUso(ruta);
    expect(uso.leer()).toEqual(REGISTRO_VACIO);
    expect(uso.anotar('hoy', D1)).toBe(true);
    expect(uso.anotar('hoy', D1)).toBe(false);
    expect(uso.anotar('plan:resumen', D1)).toBe(true);
    expect(uso.anotar('hoy', sumarDias(D1, 1))).toBe(true);
    const escrito: unknown = JSON.parse(readFileSync(ruta, 'utf8'));
    expect(esquemaRegistroDeUso.safeParse(escrito).success).toBe(true);
    expect(escrito).toEqual({ desde: D1, partes: { hoy: { ultima: '2027-01-05', dias: [D1, '2027-01-05'] }, 'plan:resumen': { ultima: D1, dias: [D1] } } });
    const otraVez = crearUso(ruta);
    expect(otraVez.leer()).toEqual(escrito);
    expect(otraVez.anotar('hoy', sumarDias(D1, 1))).toBe(false);
  });

  it('T265 un archivo ilegible, con otra forma o con una pantalla inventada se descarta entero; si no se puede escribir, el programa sigue', () => {
    const ruta = join(dir, 'uso.json');
    for (const malo of ['esto no es JSON', '{"desde":"ayer","partes":{}}', `{"desde":"${D1}","partes":{"inventada":{"ultima":"${D1}","dias":[]}}}`,
      `{"desde":"${D1}","partes":{"hoy":{"ultima":"${D1}","dias":[],"texto":"algo"}}}`, '[]',
      // Fechas con forma de fecha que no existen: darían cuentas sin sentido.
      '{"desde":"2027-13-45","partes":{}}', `{"desde":"${D1}","partes":{"hoy":{"ultima":"2027-02-30","dias":[]}}}`]) {
      writeFileSync(ruta, malo, 'utf8');
      expect(crearUso(ruta).leer()).toEqual(REGISTRO_VACIO);
    }
    // Una carpeta que no existe: no se puede escribir. No truena y lo anotado se queda en memoria mientras el programa siga abierto.
    const sinCarpeta = crearUso(join(dir, 'no', 'existe', 'uso.json'));
    expect(sinCarpeta.anotar('hoy', D1)).toBe(true);
    expect(sinCarpeta.leer().partes.hoy?.ultima).toBe(D1);
    expect(sinCarpeta.anotar('hoy', D1)).toBe(false);
  });
});
