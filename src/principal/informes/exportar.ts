import { randomUUID } from 'node:crypto';
import { existsSync, renameSync, rmSync, statSync, writeFileSync, accessSync, constants } from 'node:fs';
import { join } from 'node:path';
import type { InformeDePeriodo, ResultadoExportarInforme } from '../../compartido/tipos';
import { nombreDeArchivoDeInforme, nombreSinEncimar, type FormatoDeInforme } from '../../dominio/exportacion';
import { horaLocal, hoyLocal, textoDeInstanteCompleto } from '../../dominio/fechas';
import { hojaDeConciliacion, hojasDeInforme, nombreDePeriodo, type HojaDeInforme } from '../../interfaz/informes/hojas';
import { textos } from '../../interfaz/textos';
import { ErrorOperacion } from '../datos/ejecutar';
import { libroDeExcel } from './excel';
import { paginaDeInforme } from './pagina';
import type { FechaDeZip } from './zip';

// F06 · Exportar una version emitida de un informe (H06.4). Solo lee: no escribe en la base ni crea versiones.

const t = textos.plan.informes;

export interface PiezasDeInforme {
  titulo: string;
  /** Los renglones de arriba del PDF: cuando se emitio, version y estado, y la nota si la hay. */
  sello: string[];
  /** Todas las tablas: la de datos del informe, las cinco del contenido y la conciliacion. */
  hojas: HojaDeInforme[];
  pie: string;
  /** La fecha del corte, en la hora local: la llevan por dentro los archivos del libro. */
  fecha: FechaDeZip;
}

/** Lo que se exporta, armado con las mismas funciones que la pantalla. */
export function piezasDeInforme(p: InformeDePeriodo): PiezasDeInforme {
  const i = p.informe;
  if (!i) throw new ErrorOperacion('INFORME_NO_ENCONTRADO');
  const c = i.contenido, emitido = textoDeInstanteCompleto(i.corte, p.zona), nombre = nombreDePeriodo(c.tipo, c.periodo);
  const [anio, mes, dia] = hoyLocal(i.corte, p.zona).split('-').map(Number) as [number, number, number];
  const [hora, minuto] = horaLocal(i.corte, p.zona).split(':').map(Number) as [number, number];
  return {
    titulo: c.tipo === 'mensual' ? t.tituloMensual(nombre) : t.tituloAnual(nombre),
    sello: [t.exportar.emitido(emitido), t.exportar.estado(i.version, c.enCurso ? t.parcial : t.cerrado), ...(c.nota === null ? [] : [t.exportar.nota(c.nota)])],
    hojas: [...hojasDeInforme(c, emitido, i.version), ...(p.conciliacion ? [hojaDeConciliacion(c, p.conciliacion, p.hoy)] : [])],
    pie: t.exportar.pie,
    fecha: { anio, mes, dia, hora, minuto },
  };
}

/** El archivo, como bytes. El PDF lo imprime quien llama (hace falta una ventana); aqui solo se arma la pagina. */
export async function contenidoDeExportacion(p: InformeDePeriodo, formato: FormatoDeInforme, imprimir: (pagina: string) => Promise<Buffer>): Promise<Buffer> {
  const x = piezasDeInforme(p);
  if (formato === 'xlsx') return libroDeExcel(x.hojas, x.titulo, x.fecha);
  // En el PDF los datos del informe van en el sello de arriba, no como tabla.
  return imprimir(paginaDeInforme(x.titulo, x.sello, x.hojas.filter((h) => h.clave !== 'resumen'), x.pie));
}

/** Guarda el archivo en la carpeta elegida sin encimar otro y sin dejar uno a medias. */
export function guardarExportacion(p: InformeDePeriodo, formato: FormatoDeInforme, carpeta: string, contenido: Buffer): ResultadoExportarInforme {
  const i = p.informe;
  if (!i) throw new ErrorOperacion('INFORME_NO_ENCONTRADO');
  try {
    if (!statSync(carpeta).isDirectory()) throw new Error('no es carpeta');
    accessSync(carpeta, constants.W_OK);
  } catch { throw new ErrorOperacion('CARPETA_NO_DISPONIBLE'); }
  const nombre = nombreSinEncimar(nombreDeArchivoDeInforme(i.contenido.tipo, i.contenido.periodo, i.version, formato), (n) => existsSync(join(carpeta, n)));
  // El archivo a medias lleva un nombre propio de este intento: uno viejo que haya quedado de un apagon no estorba ni se borra.
  const destino = join(carpeta, nombre), parcial = `${destino}.${randomUUID().slice(0, 8)}.parcial`;
  let creado = false;
  try {
    writeFileSync(parcial, contenido, { flag: 'wx' });
    creado = true;
    renameSync(parcial, destino);
  } catch {
    if (creado) try { rmSync(parcial, { force: true }); } catch { /* no quedo nada que quitar */ }
    throw new ErrorOperacion('CARPETA_NO_DISPONIBLE');
  }
  return { archivo: destino, nombre, carpeta, bytes: contenido.length };
}
