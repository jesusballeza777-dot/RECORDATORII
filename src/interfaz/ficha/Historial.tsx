import type { DetalleFicha, EstadoFicha, EventoHistorial, Momento, Origen } from '../../compartido/tipos';
import { cuando, cuandoCompleto, dia } from '../formato';
import { textos } from '../textos';

const t = textos.historial;
type Mapa = Record<string, unknown>;
const mapa = (x: unknown): Mapa => (x !== null && typeof x === 'object' ? (x as Mapa) : {});

/** Un valor del historial dicho en palabras: sin codigos ni nombres de columna. */
function valor(campo: string, v: unknown, m: Momento): string {
  if (v === null || v === undefined || v === '') return t.vacio;
  if (campo === 'estado') return textos.estados[v as EstadoFicha] ?? String(v);
  if (campo === 'origen') return textos.origenes[v as Origen] ?? String(v);
  if (campo.startsWith('requiere_') || campo === 'atrasado') return v === 1 || v === true ? t.si : t.no;
  if (campo === 'motivo') return textos.avisosPC.motivos[v as 'revision_exigible'] ?? String(v);
  if (campo === 'resolucion') return t.resoluciones[v as 'reprogramar'] ?? String(v);
  if (campo === 'duracion_min') return textos.minutos(String(v));
  if (campo === 'tipo') return textos.evidencia.tipos[v as 'nota'] ?? String(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:]+Z$/.test(v)) return cuando(v, m);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return dia(v, m);
  return `«${String(v)}»`;
}

const OCULTOS = new Set(['limite_tipo', 'limite_original', 'numero']);

// --- Catalogos de F02: proveedor, contacto, taller y cobertura ---
const DE_CATALOGO = new Set(['proveedor', 'contacto', 'taller', 'cobertura']);
const tp = textos.proveedores;
function valorDeCatalogo(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return t.vacio;
  if (campo === 'tipo') return (tp.tipos as Record<string, string>)[String(v)] ?? String(v);
  if (campo === 'abasto') return (tp.abastos as Record<string, string>)[String(v)] ?? String(v);
  if (campo === 'medio') return (textos.medios as Record<string, string>)[String(v)] ?? String(v);
  if (campo === 'zona') return textos.zonas[String(v)] ?? String(v);
  if (campo === 'activo') return v === true || v === 1 ? t.si : t.no;
  return `«${String(v)}»`;
}
function renglonesDeCatalogo(e: EventoHistorial, antes: Mapa, despues: Mapa): string[] {
  if (e.tipo === 'cobertura') return [(despues.vinculado ? tp.talleres.ahoraAtiende : tp.talleres.yaNoAtiende)(String(despues.taller ?? ''))];
  const campos = tp.campos as Record<string, string>;
  const claves = Object.keys(despues).filter((k) => k in campos);
  // Al dar de alta basta el nombre (ya va en el titulo); al editar se dice que cambio.
  if (Object.keys(antes).length === 0) return claves.filter((k) => k !== 'nombre' && k !== 'activo' && despues[k] !== null).map((k) => `${campos[k]}: ${valorDeCatalogo(k, despues[k])}`);
  return claves.filter((k) => k in antes && antes[k] !== despues[k])
    .map((k) => `${campos[k]}: ${valorDeCatalogo(k, antes[k])} → ${valorDeCatalogo(k, despues[k])}`);
}

/** Los cambios de un evento, dichos en palabras. Lo usan el historial de la ficha y la Bitacora. */
export function renglonesDeEvento(e: EventoHistorial, m: Momento): string[] {
  const antes = mapa(e.antes), despues = mapa(e.despues);
  if (e.tipo === 'capturada') return [];
  if (e.tipo === 'evidencia') return [`${valor('tipo', despues.tipo, m)}: ${valor('contenido', despues.contenido, m)}`];
  if (e.tipo === 'configuracion') return [];                       // el detalle esta en Configuracion; aqui basta saber que cambio
  if (DE_CATALOGO.has(e.tipo)) return renglonesDeCatalogo(e, antes, despues);
  return Object.keys(despues).filter((k) => !OCULTOS.has(k)).map((k) => {
    const nombre = (t.campos as Record<string, string>)[k] ?? k;
    return k in antes ? `${nombre}: ${valor(k, antes[k], m)} → ${valor(k, despues[k], m)}` : `${nombre}: ${valor(k, despues[k], m)}`;
  });
}

export function tituloDeEvento(e: EventoHistorial): string {
  if (e.tipo === 'capturada') return textos.ficha.capturadaDesde(textos.origenes[mapa(e.despues).origen as Origen] ?? '');
  if (e.tipo === 'completada' && e.motivo) return `${t.tipos.completada} · ${e.motivo === 'tarde' ? t.tarde : t.puntual}`;
  if (DE_CATALOGO.has(e.tipo)) {
    const d = mapa(e.despues), nuevo = e.antes === null || e.antes === undefined;
    if (e.tipo === 'proveedor') return (nuevo ? tp.evento.proveedorNuevo : tp.evento.proveedor)(String(d.proveedor ?? ''));
    if (e.tipo === 'taller') return (nuevo ? tp.evento.tallerNuevo : tp.evento.taller)(String(d.nombre ?? ''));
    if (e.tipo === 'contacto') return (nuevo ? tp.evento.contactoNuevo : tp.evento.contacto)(String(d.nombre ?? ''), typeof d.proveedor === 'string' ? d.proveedor : null);
    return tp.evento.cobertura(String(d.proveedor ?? ''));
  }
  return (t.tipos as Record<string, string>)[e.tipo] ?? e.tipo;
}

/** Linea de tiempo (11.4). Lo mas reciente arriba. No se edita ni se borra. */
export function Historial({ d }: { d: DetalleFicha }) {
  return (
    <section className="tarjeta" aria-labelledby="titulo-historial">
      <h2 id="titulo-historial">{t.titulo}</h2>
      <ol className="linea-de-tiempo" data-prueba="historial">
        {d.historial.map((e) => (
          <li key={e.id} data-tipo={e.tipo}>
            <time dateTime={e.ocurridoEn} title={cuandoCompleto(e.ocurridoEn, d)}>{cuando(e.ocurridoEn, d)}</time>
            <div>
              <strong>{tituloDeEvento(e)}</strong>
              {e.actor !== 'francisco' && <span className="tenue sin-margen"> · {t.actores[e.actor]}</span>}
              {renglonesDeEvento(e, d).map((r) => <div key={r} className="cambio">{r}</div>)}
              {e.motivo && e.tipo !== 'completada' && <div className="cambio">{t.motivo}: «{e.motivo}»</div>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
