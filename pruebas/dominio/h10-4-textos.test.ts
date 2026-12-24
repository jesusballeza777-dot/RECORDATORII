import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * H10.4 · Revisión de textos. Regla del proyecto: los textos visibles viven en `src/interfaz/textos.ts`, en español de
 * México, cortos y sin códigos. Aquí se lee ese archivo tal cual está escrito y se revisa cada frase; y se revisa que
 * ninguna pantalla traiga frases escritas a mano por fuera de él.
 */
const INTERFAZ = resolve(__dirname, '../../src/interfaz');
const fuente = readFileSync(join(INTERFAZ, 'textos.ts'), 'utf8');

/** Cada frase entre comillas del archivo, sin comentarios y con las partes calculadas (${…}) cambiadas por una X. */
function frases(): { linea: number; texto: string }[] {
  const sinComentarios = fuente.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/^\s*\/\/.*$/gm, '');
  const lista: { linea: number; texto: string }[] = [];
  for (const m of sinComentarios.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
    // Una frase con otra frase dentro de su parte calculada (${a ? `…` : ''}) se corta donde empieza el cálculo.
    const texto = (m[1] ?? m[2] ?? '').replace(/\$\{[^}]*\}/g, 'X').replace(/\$\{.*$/s, '').replace(/^[^`]*\}/, '');
    lista.push({ linea: sinComentarios.slice(0, m.index).split('\n').length, texto });
  }
  return lista;
}
const TODAS = frases();
const conFalta = (regla: RegExp, salvo: (t: string) => boolean = () => false): string[] =>
  TODAS.filter((f) => regla.test(f.texto) && !salvo(f.texto)).map((f) => `textos.ts:${f.linea} «${f.texto.slice(0, 90)}»`);

describe('H10.4 textos visibles', () => {
  it('T254 el archivo de textos se leyó completo: miles de frases', () => {
    expect(TODAS.length).toBeGreaterThan(3000);
    expect(TODAS.some((f) => f.texto === 'Atajos del teclado')).toBe(true);
  });

  it('T255 ninguna frase enseña un código del programa (palabras en MAYÚSCULAS_CON_GUION)', () => {
    // «ETAPA_PENDIENTE:» no es una frase: es el prefijo con el que se reconoce un código para traducirlo.
    expect(conFalta(/\b[A-Z]{2,}_[A-Z_]+\b/, (t) => t === 'ETAPA_PENDIENTE:')).toEqual([]);
  });

  it('T256 ninguna frase trae palabras en inglés ni palabras de programador', () => {
    const INGLES = /(?<!\p{L})(save|cancel|delete|loading|warning|settings|click|submit|search|close|update|undefined|null|NaN|backup|deadline|dashboard|feedback|password|login|e-?mail|link|online|offline|reset|default|status|checkbox|item|ticket|bug|file|folder|error code)(?!\p{L})/iu;
    expect(conFalta(INGLES)).toEqual([]);
    // Las dos únicas menciones técnicas están en Diagnóstico, que es la pantalla para pedir ayuda.
    const JERGA = /\b(SQLite|UUID|IPC|hash|token|timestamp|UTC|backend|query|string|booleano|migraci[oó]n|stack|payload|script|cach[eé]|buffer|renderer|Electron|Node|API)\b/;
    expect(conFalta(JERGA, (t) => t === 'Electron y Node' || t.startsWith('Lista (SQLite'))).toEqual([]);
  });

  it('T257 se habla de «tú», en español de México: sin «usted», sin giros de España', () => {
    expect(conFalta(/\b(Elija|Escriba|Ingrese|Seleccione|Haga|Presione|Oprima|Pulse|Indique|Verifique|Introduzca|usted|Ud\.)\b/)).toEqual([]);
    expect(conFalta(/\b(ordenador|fichero|vosotros|vuestr[oa]s?|móvil|pinchar?|enhorabuena|habéis|tenéis|podéis|ratón)\b/i)).toEqual([]);
    // Para teclas y botones se dice «presiona» o «haz clic», no «pulsa».
    expect(conFalta(/\b[Pp]ulsa\b/)).toEqual([]);
  });

  it('T258 ortografía que se escapa fácil: acentos y eñes en palabras frecuentes, puntos suspensivos y espacios', () => {
    const SIN_ACENTO = /(?<!\p{L})(dia|dias|ultimo|ultima|numero|numeros|accion|configuracion|informacion|tambien|despues|todavia|aqui|asi|ningun|segun|razon|revision|sesion|version|opcion|telefono|minimo|maximo|codigo|exito|valido|invalido|automatico|proximo|proxima|unico|unica|facil|dificil|rapido|rapida|limite|credito|linea|pagina|titulo|calculo|analisis|categoria|garantia|bitacora|sabado|miercoles|ano|anos|manana|senal|tamano|espanol|dueno|pequeno|diseno|mas que|ademas|quiza|jamas|atras|detras)(?!\p{L})/iu;
    expect(conFalta(SIN_ACENTO)).toEqual([]);
    expect(conFalta(/\.\.\./)).toEqual([]);                           // se escribe «…»
    // Dos espacios seguidos solo en la pista de teclas de la Bandeja («↑ ↓  ·  1 a 5  ·  Enter»).
    expect(conFalta(/\S {2,}\S/, (t) => t.startsWith('↑ ↓'))).toEqual([]);
    expect(conFalta(/\s[,;.!?](\s|$)/)).toEqual([]);                  // un signo no lleva espacio antes
    expect(conFalta(/¿[^?]*$|^[^¿]*\?$/, (t) => !/[¿?]/.test(t) || t.includes('X') || t === '?')).toEqual([]);   // las preguntas abren y cierran
  });

  it('T259 ninguna pantalla trae frases escritas a mano: todo sale del archivo de textos', () => {
    const archivos: string[] = [];
    const juntar = (carpeta: string): void => {
      for (const n of readdirSync(carpeta)) {
        const ruta = join(carpeta, n);
        if (statSync(ruta).isDirectory()) juntar(ruta); else if (n.endsWith('.tsx')) archivos.push(ruta);
      }
    };
    juntar(INTERFAZ);
    expect(archivos.length).toBeGreaterThan(60);
    const hallazgos: string[] = [];
    for (const ruta of archivos) {
      readFileSync(ruta, 'utf8').split('\n').forEach((linea, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(linea)) return;
        const entreEtiquetas = />[^<>{}=()]*[A-Za-zÁÉÍÓÚáéíóúñ]{3,}[^<>{}=()]*<\//.test(linea);
        const enAtributo = /\b(placeholder|title|aria-label|alt)="[^"]*[a-záéíóúñ]{3,}[^"]*"/.test(linea);
        if (entreEtiquetas || enAtributo) hallazgos.push(`${ruta.slice(INTERFAZ.length + 1)}:${i + 1} ${linea.trim().slice(0, 100)}`);
      });
    }
    expect(hallazgos).toEqual([]);
  });
});
