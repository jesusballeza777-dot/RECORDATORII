import { deflateRawSync } from 'node:zlib';

// Un archivo .zip minimo (lo que por dentro es un .xlsx), escrito aqui para no agregar dependencias.
// Solo lo necesario: nombres en UTF-8, compresion «deflate» y sin cifrado.

export interface ArchivoDeZip { nombre: string; contenido: Buffer }
/** La fecha que llevan los archivos por dentro. Se pasa (no se lee el reloj): el mismo contenido da el mismo archivo, byte por byte. */
export interface FechaDeZip { anio: number; mes: number; dia: number; hora: number; minuto: number }

const TABLA_CRC = ((): Uint32Array => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(datos: Buffer): number {
  let c = 0xffffffff;
  for (const b of datos) c = TABLA_CRC[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function armarZip(archivos: ArchivoDeZip[], f: FechaDeZip): Buffer {
  const hora = (f.hora << 11) | (f.minuto << 5), fecha = ((Math.max(1980, f.anio) - 1980) << 9) | (f.mes << 5) | f.dia;
  const partes: Buffer[] = [], indice: Buffer[] = [];
  let posicion = 0;
  for (const a of archivos) {
    const nombre = Buffer.from(a.nombre, 'utf8'), comprimido = deflateRawSync(a.contenido, { level: 9 }), crc = crc32(a.contenido);
    const cabeza = Buffer.alloc(30);
    cabeza.writeUInt32LE(0x04034b50, 0); cabeza.writeUInt16LE(20, 4); cabeza.writeUInt16LE(0x0800, 6); cabeza.writeUInt16LE(8, 8);
    cabeza.writeUInt16LE(hora, 10); cabeza.writeUInt16LE(fecha, 12); cabeza.writeUInt32LE(crc, 14);
    cabeza.writeUInt32LE(comprimido.length, 18); cabeza.writeUInt32LE(a.contenido.length, 22); cabeza.writeUInt16LE(nombre.length, 26); cabeza.writeUInt16LE(0, 28);
    partes.push(cabeza, nombre, comprimido);
    const entrada = Buffer.alloc(46);
    entrada.writeUInt32LE(0x02014b50, 0); entrada.writeUInt16LE(20, 4); entrada.writeUInt16LE(20, 6); entrada.writeUInt16LE(0x0800, 8); entrada.writeUInt16LE(8, 10);
    entrada.writeUInt16LE(hora, 12); entrada.writeUInt16LE(fecha, 14); entrada.writeUInt32LE(crc, 16);
    entrada.writeUInt32LE(comprimido.length, 20); entrada.writeUInt32LE(a.contenido.length, 24); entrada.writeUInt16LE(nombre.length, 28);
    entrada.writeUInt32LE(posicion, 42);
    indice.push(entrada, nombre);
    posicion += cabeza.length + nombre.length + comprimido.length;
  }
  const largoDelIndice = indice.reduce((s, b) => s + b.length, 0), fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(archivos.length, 8); fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(largoDelIndice, 12); fin.writeUInt32LE(posicion, 16);
  return Buffer.concat([...partes, ...indice, fin]);
}
