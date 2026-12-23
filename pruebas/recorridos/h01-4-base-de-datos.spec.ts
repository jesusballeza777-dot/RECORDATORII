import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DetalleFicha, Respuesta, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirEnDiagnostico } from './ayuda';

test('H01.4 la base se crea en la carpeta de datos y el diagnostico la reporta lista', async () => {
  const p = await abrirEnDiagnostico();
  try {
    await expect(p.ventana.locator('[data-prueba="base"]')).toContainText('Bien');
    expect(existsSync(join(p.datos, 'axiom.db'))).toBe(true);
  } finally {
    await p.cerrar();
  }
});

test('T01 (programa) un doble envio con el mismo identificador crea una sola ficha', async () => {
  const p = await abrirEnDiagnostico();
  try {
    const [a, b, c] = await p.ventana.evaluate(async () => {
      const id = crypto.randomUUID();
      const entrada = { texto: 'Pedir carta a Carlos', origen: 'whatsapp' };
      return [
        await window.axiom.ordenar('capturar', id, entrada),
        await window.axiom.ordenar('capturar', id, entrada),
        await window.axiom.ordenar('capturar', id, { texto: 'Otro texto', origen: 'correo' }),
      ];
    }) as [Respuesta<ResultadoCapturar>, Respuesta<ResultadoCapturar>, Respuesta<ResultadoCapturar>];
    expect(a.ok && a.datos.numero).toBe(1);
    expect(b).toEqual(a);
    expect(c).toEqual({ ok: false, codigo: 'OPERACION_REUTILIZADA' });
  } finally {
    await p.cerrar();
  }
});

test('H01.4 los datos persisten al salir y volver a abrir el programa', async () => {
  const p = await abrirEnDiagnostico();
  let fichaId = '';
  try {
    const r = await p.ventana.evaluate(() =>
      window.axiom.ordenar('capturar', crypto.randomUUID(), { texto: 'Preguntar por el taller nuevo', origen: 'junta' })) as Respuesta<ResultadoCapturar>;
    expect(r.ok).toBe(true);
    if (r.ok) fichaId = r.datos.fichaId;
  } finally {
    await p.cerrar({ conservarDatos: true });
  }
  const q = await abrirEnDiagnostico([], p.datos);
  try {
    const d = await q.ventana.evaluate((id) => window.axiom.consultar('ficha', { fichaId: id }), fichaId) as Respuesta<DetalleFicha>;
    expect(d.ok && d.datos.ficha).toMatchObject({ numero: 1, textoOriginal: 'Preguntar por el taller nuevo', estado: 'bandeja' });
    expect(d.ok && d.datos.historial.map((e) => e.tipo)).toEqual(['capturada']);
  } finally {
    await q.cerrar();
  }
});

test('T14 (programa) el puente devuelve CONFLICTO_VERSION con la ficha vigente', async () => {
  const p = await abrirEnDiagnostico();
  try {
    const r = await p.ventana.evaluate(async () => {
      const c = await window.axiom.ordenar<{ fichaId: string }>('capturar', crypto.randomUUID(), { texto: 'uno', origen: 'manual' });
      if (!c.ok) return c;
      const id = c.datos.fichaId;
      await window.axiom.ordenar('editarFicha', crypto.randomUUID(), { fichaId: id, version: 1, campos: { titulo: 'Guardado primero' } });
      return window.axiom.ordenar('editarFicha', crypto.randomUUID(), { fichaId: id, version: 1, campos: { titulo: 'Pantalla vieja' } });
    });
    expect(r).toMatchObject({ ok: false, codigo: 'CONFLICTO_VERSION', detalle: { vigente: { version: 2, titulo: 'Guardado primero' } } });
  } finally {
    await p.cerrar();
  }
});

test('H01.4 el puente rechaza campos que no estan permitidos', async () => {
  const p = await abrirEnDiagnostico();
  try {
    const r = await p.ventana.evaluate(() => window.axiom.ordenar('editarFicha', crypto.randomUUID(),
      { fichaId: crypto.randomUUID(), version: 1, campos: { estado: 'completada', textoOriginal: 'cambiado' } }));
    expect(r).toEqual({ ok: false, codigo: 'ENTRADA_INVALIDA' });
  } finally {
    await p.cerrar();
  }
});
