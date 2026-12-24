import { inflateRawSync } from 'node:zlib';

// Un lector de .xlsx hecho aparte del que los escribe, para las pruebas (H06.4): abre el .zip leyendo su indice,
// descomprime cada archivo y saca las celdas de cada hoja. Si el programa escribe mal el libro, aqui no se lee.

export interface CeldaLeida { tipo: 'numero' | 'texto'; valor: string; estilo: number }
export interface HojaLeida { nombre: string; celdas: Map<string, CeldaLeida>; anchos: number }
export interface LibroLeido { archivos: string[]; hojas: HojaLeida[]; formatos: Map<number, string> }

/** Los archivos de un .zip, leidos desde su indice (al final del archivo). */
export function leerZip(zip: Buffer): Map<string, Buffer> {
  const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (fin < 0) throw new Error('no es un zip: falta el final');
  const cuantos = zip.readUInt16LE(fin + 10), largoDelIndice = zip.readUInt32LE(fin + 12);
  let p = zip.readUInt32LE(fin + 16);
  if (p + largoDelIndice !== fin) throw new Error('el índice del zip no termina donde dice');
  const archivos = new Map<string, Buffer>();
  for (let n = 0; n < cuantos; n++) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error('índice del zip dañado');
    const metodo = zip.readUInt16LE(p + 10), crc = zip.readUInt32LE(p + 16), comprimido = zip.readUInt32LE(p + 20), tamano = zip.readUInt32LE(p + 24);
    const largoNombre = zip.readUInt16LE(p + 28), extra = zip.readUInt16LE(p + 30), comentario = zip.readUInt16LE(p + 32), donde = zip.readUInt32LE(p + 42);
    const nombre = zip.subarray(p + 46, p + 46 + largoNombre).toString('utf8');
    if (zip.readUInt32LE(donde) !== 0x04034b50) throw new Error(`«${nombre}» no empieza donde dice el índice`);
    const inicio = donde + 30 + zip.readUInt16LE(donde + 26) + zip.readUInt16LE(donde + 28);
    const datos = zip.subarray(inicio, inicio + comprimido), contenido = metodo === 8 ? inflateRawSync(datos) : Buffer.from(datos);
    if (contenido.length !== tamano) throw new Error(`«${nombre}» mide ${contenido.length} y el índice dice ${tamano}`);
    if (crcDe(contenido) !== crc) throw new Error(`«${nombre}» no pasa su suma de comprobación`);
    archivos.set(nombre, contenido);
    p += 46 + largoNombre + extra + comentario;
  }
  return archivos;
}
/** CRC-32 bit por bit (lento y sin tabla: es otra cuenta que la del programa). */
function crcDe(datos: Buffer): number {
  let c = 0xffffffff;
  for (const b of datos) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return (c ^ 0xffffffff) >>> 0;
}
const sinEntidades = (x: string): string => x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** Los formatos de numero que trae Excel de fabrica y que el libro usa. */
const DE_FABRICA: Record<number, string> = { 0: 'General', 3: '#,##0', 4: '#,##0.00', 10: '0.00%' };

export function leerLibro(xlsx: Buffer): LibroLeido {
  const zip = leerZip(xlsx);
  const texto = (n: string): string => { const b = zip.get(n); if (!b) throw new Error(`al libro le falta ${n}`); return b.toString('utf8'); };
  const tipos = texto('[Content_Types].xml'), relaciones = texto('xl/_rels/workbook.xml.rels'), estilos = texto('xl/styles.xml');
  texto('_rels/.rels');
  // El formato de numero de cada estilo de celda.
  const propios = new Map([...estilos.matchAll(/<numFmt numFmtId="(\d+)" formatCode="([^"]*)"\/>/g)].map((m) => [Number(m[1]), sinEntidades(m[2]!)] as const));
  const xfs = /<cellXfs[^>]*>(.*?)<\/cellXfs>/s.exec(estilos)?.[1] ?? '';
  const formatos = new Map([...xfs.matchAll(/<xf numFmtId="(\d+)"/g)].map((m, i) => [i, propios.get(Number(m[1])) ?? DE_FABRICA[Number(m[1])] ?? `?${m[1]!}`] as const));
  const hojas: HojaLeida[] = [];
  for (const m of texto('xl/workbook.xml').matchAll(/<sheet name="([^"]*)" sheetId="\d+" r:id="(rId\d+)"\/>/g)) {
    const destino = new RegExp(`<Relationship Id="${m[2]!}" Type="[^"]*/worksheet" Target="([^"]*)"/>`).exec(relaciones)?.[1];
    if (!destino) throw new Error(`la hoja «${m[1]!}» no apunta a ningún archivo`);
    if (!tipos.includes(`PartName="/xl/${destino}"`)) throw new Error(`falta declarar /xl/${destino}`);
    const xml = texto(`xl/${destino}`), celdas = new Map<string, CeldaLeida>();
    for (const c of xml.matchAll(/<c r="([A-Z]+\d+)" s="(\d+)"(?: t="(\w+)")?>(.*?)<\/c>/gs)) {
      const dentro = c[4]!;
      if (dentro.includes('<f')) throw new Error(`la celda ${c[1]!} trae una fórmula`);
      if (c[3] === 'inlineStr') celdas.set(c[1]!, { tipo: 'texto', valor: sinEntidades(/<t[^>]*>(.*?)<\/t>/s.exec(dentro)?.[1] ?? ''), estilo: Number(c[2]) });
      else if (c[3] === undefined) celdas.set(c[1]!, { tipo: 'numero', valor: /<v>(.*?)<\/v>/.exec(dentro)?.[1] ?? '', estilo: Number(c[2]) });
      else throw new Error(`celda ${c[1]!} de un tipo que no se esperaba: ${c[3]}`);
    }
    hojas.push({ nombre: sinEntidades(m[1]!), celdas, anchos: [...xml.matchAll(/<col /g)].length });
  }
  return { archivos: [...zip.keys()], hojas, formatos };
}

/** Como se lee en Excel un numero con ese formato. Otra cuenta, aparte de la del programa. */
export function comoSeLee(valor: string, formato: string): string {
  const n = Number(valor), miles = (x: string): string => x.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const partes = (x: number, decimales: number): string => { const [e, d] = Math.abs(x).toFixed(decimales).split('.'); return `${x < 0 ? '-' : ''}${miles(e!)}${d ? `.${d}` : ''}`; };
  if (formato === '"$"#,##0.00') return `${n < 0 ? '-' : ''}$${partes(Math.abs(n), 2)}`;
  if (formato === '0.00%') return `${(Math.round(n * 1_000_000) / 10_000).toFixed(2)}%`;
  if (formato === '#,##0') return partes(n, 0);
  if (formato === '#,##0.00') return partes(n, 2);
  throw new Error(`formato que no se esperaba: ${formato}`);
}
