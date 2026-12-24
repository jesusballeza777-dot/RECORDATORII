import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { textoDeError, textos } from '../../src/interfaz/textos';

// Auditoría de F05. Todo rechazo que el programa puede dar tiene que poder decirse en la pantalla con palabras propias:
// si a un código le falta su texto, la persona solo vería «Algo falló», sin saber qué hacer.
const RAIZ = resolve(__dirname, '../../src/principal');
/** Los que a propósito se dicen con el texto general. */
const GENERALES = new Set(['ERROR_INTERNO']);

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => { const r = join(dir, n); return statSync(r).isDirectory() ? archivos(r) : /\.tsx?$/.test(n) ? [r] : []; });
}

describe('textos de los rechazos', () => {
  it('T144 cada código que el programa puede responder tiene un texto propio para la pantalla', () => {
    const codigos = new Set<string>();
    for (const a of archivos(RAIZ)) for (const m of readFileSync(a, 'utf8').matchAll(/ErrorOperacion\('([A-Z0-9_]+)'/g)) codigos.add(m[1]!);
    expect(codigos.size).toBeGreaterThan(80);                      // si el patrón dejara de encontrar códigos, la prueba no serviría
    const sinTexto = [...codigos].filter((c) => !GENERALES.has(c) && textoDeError(c) === textos.errores.porDefecto).sort();
    expect(sinTexto).toEqual([]);
    // Y ninguno se dice con el código mismo: los textos no llevan códigos (CLAUDE.md).
    const conCodigo = [...codigos].filter((c) => textoDeError(c).includes(c)).sort();
    expect(conCodigo).toEqual([]);
  });
});
