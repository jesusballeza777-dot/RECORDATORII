import type { DetalleFicha, EstadoFicha, EventoHistorial, Momento, Origen, UnidadDeCondicion } from '../../compartido/tipos';
import { pesosDe } from '../../dominio/condiciones';
import { atajoLegible } from '../../dominio/configuracion';
import { conUnDecimal } from '../../dominio/credito';
import { dineroDeInforme, porcentajeDeInforme } from '../../dominio/informe';
import { cifraDeProyeccion } from '../../dominio/proyeccion';
import { folioDeDecision, recortar } from '../../dominio/decisiones';
import { UNIDADES_DE_OBJETIVO, valorDeObjetivoLegible, type UnidadDeObjetivo } from '../../dominio/plan';
import { lecturasDe } from '../../dominio/solicitudes';
import { ambasHoras, cantidadDeCondicion, cuando, cuandoCompleto, dia, diaCompleto, diaCorto } from '../formato';
import { numeroDeFicha, textos } from '../textos';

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
  if (campo === 'tarea360_tipo') return textos.tarea360.tipos[String(v)] ?? String(v);
  if (campo === 'etapa_clave') return (textos.proveedores.etapas.claves as Record<string, string>)[String(v)] ?? String(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:]+Z$/.test(v)) return cuando(v, m);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return dia(v, m);
  return `«${String(v)}»`;
}

const OCULTOS = new Set(['decision_id', 'decision', 'limite_tipo', 'limite_original', 'numero', 'proveedor_id', 'taller_id', 'solicitud_id', 'contacto_id', 'contacto', 'gestion_id', 'promesa_id', 'entrega_id', 'por_cierre', 'otra_vez', 'promesa_resultado', 'por', 'al_momento', 'revision_id']);
/** Lo que se liga a la ficha se dice con su nombre; el identificador nunca se muestra. */
const LIGAS: [id: string, nombre: string][] = [['proveedor_id', 'proveedor'], ['taller_id', 'taller']];
/** Se leen en este orden: primero con quien, luego en que etapa y para que taller. */
const ORDEN_DE_LIGAS = ['proveedor', 'etapa_clave', 'taller'];

// --- Catalogos de F02: proveedor, contacto, taller y cobertura ---
const DE_CATALOGO = new Set(['proveedor', 'contacto', 'taller', 'cobertura', 'condicion', 'retro', 'etapa']);
const tp = textos.proveedores;
const tcd = tp.condiciones;
const cantidad = (v: unknown, unidad: unknown): string | null =>
  (typeof v === 'number' ? cantidadDeCondicion(v, unidad as UnidadDeCondicion) : null);
/** Una condicion: lo acordado y su vigencia; si reemplaza a otra, que decia la anterior y cuando termina. */
function renglonesDeCondicion(antes: Mapa, despues: Mapa, m: Momento): string[] {
  const campos = tcd.campos;
  const r: string[] = [];
  const ahora = cantidad(despues.valor, despues.unidad), previa = cantidad(antes.valor, despues.unidad);
  if (ahora !== null || previa !== null) r.push(`${campos.valor}: ${'version' in antes ? `${previa ?? t.vacio} → ` : ''}${ahora ?? t.vacio}`);
  const dAhora = typeof despues.detalle === 'string' && despues.detalle !== '' ? despues.detalle : null;
  const dPrevio = typeof antes.detalle === 'string' && antes.detalle !== '' ? antes.detalle : null;
  if (dAhora !== null || dPrevio !== null) r.push(`${campos.detalle}: ${dPrevio !== null && dPrevio !== dAhora ? `«${dPrevio}» → ` : ''}${dAhora === null ? t.vacio : `«${dAhora}»`}`);
  if (typeof despues.vigente_desde === 'string') r.push(`${campos.vigente_desde}: ${dia(despues.vigente_desde, m)}`);
  if (typeof despues.vigente_hasta === 'string') r.push(`${campos.vigente_hasta}: ${dia(despues.vigente_hasta, m)}`);
  if (typeof despues.anterior_termina === 'string') r.push(`${campos.anterior_termina}: ${dia(despues.anterior_termina, m)}`);
  return r;
}
function valorDeCatalogo(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return t.vacio;
  if (campo === 'tipo') return (tp.tipos as Record<string, string>)[String(v)] ?? String(v);
  if (campo === 'abasto') return (tp.abastos as Record<string, string>)[String(v)] ?? String(v);
  if (campo === 'medio') return (textos.medios as Record<string, string>)[String(v)] ?? String(v);
  if (campo === 'zona') return textos.zonas[String(v)] ?? String(v);
  if (campo === 'activo') return v === true || v === 1 ? t.si : t.no;
  return `«${String(v)}»`;
}
function renglonesDeCatalogo(e: EventoHistorial, antes: Mapa, despues: Mapa, m: Momento): string[] {
  if (e.tipo === 'condicion') return renglonesDeCondicion(antes, despues, m);
  if (e.tipo === 'retro') return [`«${String(despues.nota ?? '')}»`];
  if (e.tipo === 'etapa') {
    const situaciones = tp.etapas.situaciones as Record<string, string>;
    return [
      `${tp.evento.situacion}: ${situaciones[String(antes.situacion)] ?? t.vacio} → ${situaciones[String(despues.situacion)] ?? t.vacio}`,
      ...(typeof despues.evidencia === 'string' ? [`${tp.evento.evidencia}: «${despues.evidencia}»`] : []),
      ...(typeof despues.motivo === 'string' ? [`${tp.evento.motivo}: «${despues.motivo}»`] : []),
    ];
  }
  if (e.tipo === 'cobertura') return [(despues.vinculado ? tp.talleres.ahoraAtiende : tp.talleres.yaNoAtiende)(String(despues.taller ?? ''))];
  const campos = tp.campos as Record<string, string>;
  const claves = Object.keys(despues).filter((k) => k in campos);
  // Al dar de alta basta el nombre (ya va en el titulo); al editar se dice que cambio.
  if (Object.keys(antes).length === 0) return claves.filter((k) => k !== 'nombre' && !(k === 'activo' && (despues[k] === true || despues[k] === 1)) && despues[k] !== null).map((k) => `${campos[k]}: ${valorDeCatalogo(k, despues[k])}`);
  return claves.filter((k) => k in antes && antes[k] !== despues[k])
    .map((k) => `${campos[k]}: ${valorDeCatalogo(k, antes[k])} → ${valorDeCatalogo(k, despues[k])}`);
}

// --- Notas ---
const tn = textos.notas;
function valorDeNota(campo: string, v: unknown): string {
  if (campo === 'fijada') return v ? t.si : t.no;
  if (campo === 'color') return (tn.colores as Record<string, string>)[String(v)] ?? String(v);
  if (campo === 'ficha') return typeof v === 'number' ? numeroDeFicha(v) : tn.sinFicha;
  return `«${String(v)}»`;
}
function renglonesDeNota(antes: Mapa, despues: Mapa): string[] {
  const campos = tn.campos as Record<string, string>;
  if (Object.keys(antes).length === 0) {                              // nueva: el texto; el color solo si no es el de siempre
    return [`«${String(despues.texto ?? '')}»`, ...(despues.fijada ? [`${campos.fijada}: ${t.si}`] : []), ...(typeof despues.ficha === 'number' ? [`${campos.ficha}: ${numeroDeFicha(despues.ficha)}`] : [])];
  }
  if ('archivada' in antes) return [`«${String(despues.texto ?? '')}»`];
  return Object.keys(antes).filter((k) => k in campos).map((k) => `${campos[k]}: ${valorDeNota(k, antes[k])} → ${valorDeNota(k, despues[k])}`);
}
function tituloDeNota(antes: unknown, despues: Mapa): string {
  if (antes === null || antes === undefined) return tn.evento.nueva;
  if (typeof despues.convertida_en === 'number') return tn.evento.convertida(numeroDeFicha(despues.convertida_en));
  if ('archivada' in despues) return despues.archivada ? tn.evento.archivada : tn.evento.restaurada;
  return tn.evento.editada;
}

// --- Configuracion: que grupo cambio y de que valor a cual (H01.7: valor anterior y nuevo) ---
const tc = t.configuracion;
function valorDeConfiguracion(campo: string, v: unknown, lado: Mapa = {}): string {
  if (v === null || v === undefined || v === '') return t.vacio;
  if (typeof v === 'boolean') return v ? t.si : t.no;
  if (campo === 'tema') return (textos.configuracion.programa.temas as Record<string, string>)[String(v)] ?? String(v);
  if (campo === 'atajo') return atajoLegible(String(v));
  if (campo === 'dias' && Array.isArray(v)) return v.map((d) => tc.dias[Number(d) - 1] ?? '').join(', ') || t.vacio;
  if (campo === 'inhabiles' && Array.isArray(v)) {
    // Cada dia con su nombre, si lo tiene: «mié 6 ene (Día de Reyes)».
    const nombres = mapa(lado.nombres);
    const dia = (d: unknown): string => (typeof nombres[String(d)] === 'string' && nombres[String(d)] !== '' ? tc.diaConNombre(diaCorto(String(d)), String(nombres[String(d)])) : diaCorto(String(d)));
    return v.length === 0 ? tc.ningunDia : v.length <= 3 ? v.map(dia).join(', ') : tc.variosDias(v.length);
  }
  if (campo === 'reservaMin' || campo === 'comidaMin') return textos.minutos(String(v));
  // H10.5: las pantallas ocultas del menú, con el nombre que se ve en él.
  if (campo === 'ocultas' && Array.isArray(v)) return v.length === 0 ? tc.ningunaOculta : v.map((s) => (textos.nav as Record<string, string>)[String(s)] ?? String(s)).join(', ');
  if (campo === 'diasProntoPago') return tc.diasHabiles(Number(v));
  if (campo === 'gestionesParaEscalar') return tc.gestiones(Number(v));
  return `«${String(v)}»`;
}
function renglonesDeConfiguracion(antes: Mapa, despues: Mapa): string[] {
  const grupo = Object.keys(despues)[0];
  if (!grupo) return [];
  const a = mapa(antes[grupo]), d = mapa(despues[grupo]);
  const nombre = (tc.grupos as Record<string, string>)[grupo] ?? grupo;
  const distinto = (k: string): boolean => JSON.stringify(a[k]) !== JSON.stringify(d[k]);
  // El nombre de un dia inhabil se cuenta en el renglon de los dias inhabiles.
  const cambios = Object.keys(d).filter((k) => (distinto(k) || (k === 'inhabiles' && distinto('nombres'))) && k in tc.campos)
    .map((k) => `${(tc.campos as Record<string, string>)[k]}: ${k in a ? `${valorDeConfiguracion(k, a[k], a)} → ` : ''}${valorDeConfiguracion(k, d[k], d)}`);
  return [nombre, ...cambios];
}

/** Una rutina creada, editada o terminada: su nombre y su regla en una frase (y lo que cambio). */
function renglonesDeRutina(antes: Record<string, unknown>, despues: Record<string, unknown>, m: Momento): string[] {
  const te = textos.rutinas.evento;
  const fecha = (v: unknown): string => (typeof v === 'string' ? valor('plan_fecha', v, m) : te.sinFin);
  const regla = (x: Record<string, unknown>): string => textos.rutinas.describir({
    frecuencia: (x.frecuencia ?? 'diaria') as 'diaria' | 'semanal' | 'mensual', diasSemana: Array.isArray(x.dias_semana) ? x.dias_semana as number[] : null,
    diaMes: typeof x.dia_mes === 'number' ? x.dia_mes : null, ...(typeof x.inhabil === 'string' ? { inhabil: x.inhabil } : {}),
  });
  const titulo = `«${String(despues.titulo ?? '')}»`;
  if (despues.accion === 'creada') return [titulo, `${te.regla}: ${regla(despues)}`, `${te.empieza}: ${fecha(despues.inicia)}`, ...(despues.termina ? [`${te.termina}: ${fecha(despues.termina)}`] : [])];
  if (despues.accion === 'terminada') return [titulo];
  const cambioDeRegla = ['frecuencia', 'dias_semana', 'dia_mes', 'inhabil'].some((k) => k in despues);
  return [
    'titulo' in antes ? `${te.nombre}: «${String(antes.titulo)}» → ${titulo}` : titulo,
    // La regla nueva completa no viene en el evento (solo lo que cambio): se dice lo que cambio con lo que hay.
    ...(cambioDeRegla ? [`${te.regla}: ${regla({ ...antes, ...despues })}`] : []),
    ...('termina' in despues ? [`${te.termina}: ${fecha(antes.termina)} → ${fecha(despues.termina)}`] : []),
  ];
}

/** Un bloque de la agenda: que es, y de cuando a cuando (H03.5). Al moverlo, de donde a donde. */
function renglonesDeBloque(antes: Record<string, unknown>, despues: Record<string, unknown>, m: Momento): string[] {
  const te = textos.agenda.evento;
  const rato = (x: Record<string, unknown>): string => `${valor('plan_fecha', x.fecha, m)}, ${String(x.inicio)} – ${String(x.fin)}`;
  const nombre = (v: unknown): string => (typeof v === 'string' && v !== '' ? `«${v}»` : te.sinNombre);
  const tipo = textos.agenda.tipos[String(despues.tipo)] ?? '';
  const cabeza = typeof despues.titulo === 'string' && despues.titulo !== '' ? `${tipo}: «${despues.titulo}»` : tipo;
  if (despues.accion === 'creado') return [cabeza, rato(despues)];
  if (despues.accion === 'quitado') return [cabeza, rato(antes)];
  return [
    'titulo' in antes ? `${te.nombre}: ${nombre(antes.titulo)} → ${nombre(despues.titulo)}` : cabeza,
    ...(despues.accion === 'movido' ? [`${rato(antes)} → ${rato(despues)}`] : []),
  ];
}

/** Los resultados del dia (H03.6): para que dia, como estaban y como quedaron. */
function renglonesDePrioridades(antes: Record<string, unknown>, despues: Record<string, unknown>, m: Momento): string[] {
  const te = textos.resultados.evento;
  const lista = (v: unknown): string => {
    const filas = Array.isArray(v) ? v as { numero?: unknown; titulo?: unknown }[] : [];
    return filas.length === 0 ? te.ninguno : filas.map((x, i) => `${i + 1}. ${numeroDeFicha(Number(x.numero))} ${String(x.titulo ?? '')}`.trim()).join(' · ');
  };
  return [te.para(valor('plan_fecha', despues.fecha, m)), `${te.antes}: ${lista(antes.resultados)}`, `${te.ahora}: ${lista(despues.resultados)}`];
}

/** El cierre de un dia (H03.7): que dia y cuanto quedo hecho, movido y abierto. */
function renglonesDeCierre(despues: Record<string, unknown>, m: Momento): string[] {
  const te = textos.cierre.evento, n = (k: string): number => (typeof despues[k] === 'number' ? despues[k] as number : 0);
  return [
    te.para(valor('plan_fecha', despues.fecha, m)),
    te.cuentas({ hecho: n('hecho'), movido: n('movido'), delegado: n('delegado'), cancelado: n('cancelado'), abierto: n('abierto') }),
    ...(n('resultados') > 0 ? [te.resultados(n('logrados'), n('resultados'))] : []),
  ];
}

/** Una medicion de compras a credito (H03.8): el mes, los montos y, si se corrigio, lo que decia antes. */
function renglonesDeMedicion(antes: Record<string, unknown>, despues: Record<string, unknown>): string[] {
  const te = textos.credito.evento;
  const n = (v: unknown): number => (typeof v === 'number' ? v : 0);
  const montos = (x: Record<string, unknown>): string => te.montos(`$${pesosDe(n(x.total_centavos))}`, `$${pesosDe(n(x.credito_centavos))}`);
  const mes = String(despues.mes ?? ''), nombre = `${textos.credito.meses[Number(mes.slice(5)) - 1] ?? mes} ${mes.slice(0, 4)}`;
  return 'version' in antes
    ? [te.correccion(nombre, n(despues.version)), `${te.antes}: ${montos(antes)}`, `${te.ahora}: ${montos(despues)}`, te.fuente(String(despues.fuente ?? ''))]
    : [te.medicion(nombre), montos(despues), te.fuente(String(despues.fuente ?? ''))];
}

/** La meta de credito de un año (H03.8). */
function renglonesDeMeta(antes: Record<string, unknown>, despues: Record<string, unknown>): string[] {
  const te = textos.credito.evento;
  const dicha = (x: Record<string, unknown>): string => te.meta(conUnDecimal(typeof x.objetivo_pb === 'number' ? x.objetivo_pb : 0), typeof x.estimado_centavos === 'number' ? `$${pesosDe(x.estimado_centavos)}` : null);
  return [te.anio(Number(despues.anio)), ...('objetivo_pb' in antes ? [`${te.antes}: ${dicha(antes)}`, `${te.ahora}: ${dicha(despues)}`] : [dicha(despues)])];
}

/** Una vista guardada de Pendientes o del Archivo (H03.9): qué filtro lleva, con nombres. */
function renglonesDeVista(antes: Mapa, despues: Mapa): string[] {
  const tf = textos.filtros, te = tf.evento;
  const lista = (x: Mapa): string => textos.fichas[x.grupo === 'cerradas' ? 'cerradas' : 'abiertas'].titulo;
  const dicho = (x: Mapa): string => Object.entries(mapa(x.filtro)).map(([campo, v]) => {
    const valor = String(v);
    const texto = campo === 'estado' ? (textos.estados as Record<string, string>)[valor] : campo === 'etapa' ? (textos.proveedores.etapas.claves as Record<string, string>)[valor]
      : campo === 'tipo' ? (textos.proveedores.tipos as Record<string, string>)[valor] : campo === 'fecha' ? (tf.fechas as Record<string, string>)[valor]
      : campo === 'tarea360' ? (tf.tareas as Record<string, string>)[valor] : `«${valor}»`;
    return `${(te.campos as Record<string, string>)[campo] ?? campo}: ${texto ?? valor}`;
  }).join(' · ');
  const nombre = String(despues.nombre ?? '');
  if (despues.accion === 'quitada') return [te.quitada(nombre, lista(despues)), dicho(antes)];
  if (despues.accion === 'cambiada') return [te.cambiada(nombre, lista(despues)), `${te.antes}: «${String(antes.nombre ?? '')}» · ${dicho(antes)}`, `${te.ahora}: ${dicho(despues)}`];
  return [te.guardada(nombre, lista(despues)), dicho(despues)];
}

/** El piloto (H03.10): qué punto se marcó, cuándo empieza o qué se anotó de una jornada. */
function renglonesDePiloto(antes: Mapa, despues: Mapa): string[] {
  const te = textos.piloto.evento;
  if (despues.accion === 'requisito') {
    const nombre = (textos.piloto.requisitos.nombres as Record<string, string>)[String(despues.requisito)] ?? String(despues.requisito);
    return [despues.cumplido === true ? te.requisitoListo(nombre) : te.requisitoQuitado(nombre)];
  }
  if (despues.accion === 'inicio') {
    const jornadas = Array.isArray(despues.jornadas) ? (despues.jornadas as unknown[]).map(String) : [];
    return [
      typeof despues.inicio === 'string' ? te.inicio(diaCompleto(despues.inicio)) : te.sinInicio,
      ...(jornadas.length > 0 ? [te.termina(diaCompleto(jornadas[jornadas.length - 1]!))] : []),
      ...(typeof antes.inicio === 'string' ? [te.inicioAntes(diaCompleto(antes.inicio))] : []),
    ];
  }
  return [
    te.jornada(diaCompleto(String(despues.fecha ?? ''))),
    typeof despues.revision_min === 'number' ? te.revision(despues.revision_min) : te.sinRevision,
    ...(typeof despues.nota === 'string' && despues.nota !== '' ? [`«${despues.nota}»`] : []),
  ];
}

/** El plan (F04): que cambio de un objetivo, con cada valor en su unidad, y los valores que se van anotando. */
const tpl = textos.plan.objetivos;
function valorDePlan(campo: string, v: unknown, unidad: UnidadDeObjetivo | null): string {
  if (v === null || v === undefined || v === '') return tpl.evento.vacio;
  if ((campo === 'base' || campo === 'meta') && typeof v === 'number' && unidad) return valorDeObjetivoLegible(v, unidad);
  if ((campo === 'corte' || campo === 'inicio') && typeof v === 'string') return diaCompleto(v);
  if (campo === 'fuente') return (tpl.fuentes as Record<string, string>)[String(v)] ?? String(v);
  if (campo === 'unidad') return (tpl.unidades as Record<string, string>)[String(v)] ?? String(v);
  return `«${String(v)}»`;
}
const unidadDe = (d: Mapa): UnidadDeObjetivo | null => ((UNIDADES_DE_OBJETIVO as readonly string[]).includes(String(d.unidad)) ? d.unidad as UnidadDeObjetivo : null);
function renglonesDeObjetivo(antes: Mapa, despues: Mapa): string[] {
  const unidad = unidadDe(despues), campos = tpl.evento.campos as Record<string, string>;
  if (despues.accion === 'creado') {
    return Object.keys(campos).filter((c) => c !== 'nombre' && c !== 'unidad' && despues[c] !== null && despues[c] !== undefined)
      .map((c) => `${campos[c]}: ${valorDePlan(c, despues[c], unidad)}`);
  }
  if (despues.accion === 'curva_fijada' || despues.accion === 'curva_quitada') {
    const lista = (x: unknown): string | null => (Array.isArray(x) ? x.map((p) => `${conUnDecimal(Number(p)).replace(/\.0$/, '')}%`).join(' · ') : null);
    const ahora = lista(despues.curva), habia = lista(antes.curva);
    return [...(ahora ? [tpl.evento.curva(ahora)] : []), ...(habia ? [tpl.evento.curvaAntes(habia)] : [])];
  }
  if (despues.accion !== 'editado') return [];
  return Object.keys(campos).filter((c) => c in antes).map((c) => `${campos[c]}: ${valorDePlan(c, antes[c], unidad)} → ${valorDePlan(c, despues[c], unidad)}`);
}
const tes = textos.plan.proyecciones.escenarios;
/** Un escenario (H06.2): que supuestos cambio contra los datos reales y a donde llega. Nunca toca un dato real, y se dice. */
function renglonesDeEscenario(antes: Mapa, despues: Mapa): string[] {
  if (despues.accion === 'archivado' || despues.accion === 'restaurado') return [];
  const unidad = unidadDe(despues), s = mapa(despues.supuestos), cambiados = Array.isArray(despues.cambiados) ? despues.cambiados.map(String) : [];
  const valor = (x: unknown): string => (typeof x !== 'number' || !unidad ? tpl.evento.vacio : `${cifraDeProyeccion(x, unidad)}${unidad === 'porcentaje' ? '%' : ''}`);
  const campos = tes.campos as Record<string, string>;
  const dicho = (c: string): string => (c === 'transcurridos' || c === 'totales' ? String(s[c] ?? '') : c === 'ritmoFuturo' && s[c] === null ? tes.ritmoVacio : valor(s[c]));
  return [
    ...cambiados.filter((c) => c in campos).map((c) => tes.evento.supuesto(campos[c]!.toLowerCase(), dicho(c))),
    ...(typeof despues.proyectado === 'number' ? [tes.evento.proyectado(valor(despues.proyectado), despues.alcanza === true ? tes.llega : despues.alcanza === false ? tes.noLlega : tes.veredicto.sin_datos.toLowerCase())] : []),
    ...(typeof antes.proyectado === 'number' && antes.proyectado !== despues.proyectado ? [tes.evento.antes(valor(antes.proyectado))] : []),
    tes.evento.noTocaDatos,
  ];
}
function renglonesDeLectura(antes: Mapa, despues: Mapa): string[] {
  const unidad = unidadDe(despues);
  const v = (x: unknown): string => (typeof x === 'number' && unidad ? valorDeObjetivoLegible(x, unidad) : String(x ?? ''));
  return [
    ...(typeof despues.corrige === 'number' ? [tpl.evento.corrige(v(despues.corrige))] : typeof antes.valor === 'number' && typeof antes.fecha === 'string' ? [tpl.evento.antes(v(antes.valor), diaCompleto(antes.fecha))] : []),
    ...(typeof despues.nota === 'string' && despues.nota !== '' ? [`«${despues.nota}»`] : []),
  ];
}

/** Hitos (H04.3): como quedo el conjunto, que se quito y cuanto avanza el objetivo con cada aceptacion. */
const tph = textos.plan.hitos.evento;
const pct = (v: unknown): string => (typeof v === 'number' ? `${conUnDecimal(v)}%` : tph.sinAvance);
function renglonesDeHitos(despues: Mapa): string[] {
  const lista = Array.isArray(despues.hitos) ? despues.hitos as Mapa[] : [], quitados = Array.isArray(despues.quitados) ? despues.quitados as unknown[] : [];
  return [
    ...lista.map((h) => tph.renglon(String(h.nombre ?? ''), pct(h.peso), typeof h.fecha === 'string' ? diaCompleto(h.fecha) : null)),
    ...quitados.map((n) => tph.quitado(String(n))),
    ...(typeof despues.fichas_pasadas === 'number' ? [textos.plan.hitos.editor.fichasPasadas(despues.fichas_pasadas)] : []),
  ];
}
function renglonesDeHito(antes: Mapa, despues: Mapa): string[] {
  return [
    tph.peso(pct(despues.peso)),
    tph.avance(pct(antes.avance), pct(despues.avance)),
    ...(typeof despues.nota === 'string' && despues.nota !== '' ? [`«${despues.nota}»`] : []),
  ];
}

/** Proyectos y vinculos con el plan (H04.4). */
const tpp = textos.plan.proyectos, tpv = textos.plan.vinculos.evento;
function renglonesDeProyecto(antes: Mapa, despues: Mapa): string[] {
  const campos = tpp.evento.campos as Record<string, string>;
  const v = (c: string, x: unknown): string => (x === null || x === undefined || x === '' ? tpp.evento.vacio : (c === 'inicio' || c === 'fin') && typeof x === 'string' ? diaCompleto(x) : `«${String(x)}»`);
  if (despues.accion === 'creado') return Object.keys(campos).filter((c) => c !== 'nombre' && despues[c] !== null && despues[c] !== undefined).map((c) => `${campos[c]}: ${v(c, despues[c])}`);
  if (despues.accion === 'editado') return Object.keys(campos).filter((c) => c in antes).map((c) => `${campos[c]}: ${v(c, antes[c])} → ${v(c, despues[c])}`);
  return [
    ...(typeof antes.situacion === 'string' ? [tpp.evento.estaba((tpp.situacion as Record<string, string>)[antes.situacion] ?? antes.situacion)] : []),
    ...(despues.situacion === 'terminado' && typeof despues.fichas_abiertas === 'number' && despues.fichas_abiertas > 0 ? [tpp.evento.abiertas(despues.fichas_abiertas)] : []),
  ];
}
const tituloDeVinculo = (d: Mapa): string => {
  if (d.por === 'hito_quitado') return d.accion === 'desvinculada' ? tpv.hitoQuitado(String(d.nombre ?? ''), String(d.de ?? '')) : tpv.pasoAlObjetivo(String(d.nombre ?? ''));
  const grupo = d.accion === 'desvinculada' ? tpv.desvinculada : tpv.vinculada, nombre = String(d.nombre ?? '');
  return d.destino === 'hito' ? grupo.hito(nombre, String(d.de ?? '')) : d.destino === 'objetivo' ? grupo.objetivo(nombre) : grupo.proyecto(nombre);
};

/** Decisiones (H04.5). */
const tpd = textos.plan.decisiones.evento;
function renglonesDeDecision(antes: Mapa, despues: Mapa): string[] {
  const campos = tpd.campos as Record<string, string>;
  const v = (c: string, x: unknown): string => (x === null || x === undefined || x === '' ? tpd.vacio : (c === 'tomada_el' || c === 'evaluar_el') && typeof x === 'string' ? diaCompleto(x) : `«${String(x)}»`);
  const ficha = (n: unknown): string => numeroDeFicha(Number(n));
  if (despues.accion === 'registrada') return [
    ...Object.keys(campos).filter((c) => c !== 'decision' && despues[c] !== null && despues[c] !== undefined).map((c) => `${campos[c]}: ${v(c, despues[c])}`),
    ...(typeof despues.recordatorio === 'number' ? [tpd.recordatorio(ficha(despues.recordatorio))] : []),
  ];
  if (despues.accion === 'editada') return [
    ...Object.keys(campos).filter((c) => c in antes).map((c) => `${campos[c]}: ${v(c, antes[c])} → ${v(c, despues[c])}`),
    ...(typeof despues.recordatorio === 'number' ? [tpd.recordatorioNuevo(ficha(despues.recordatorio))] : []),
  ];
  return [
    ...(typeof despues.aprendizaje === 'string' ? [tpd.aprendizaje(despues.aprendizaje)] : []),
    ...(typeof despues.dias === 'number' ? [tpd.enSuDia(despues.dias)] : []),
    ...(typeof despues.recordatorio === 'number' ? [despues.recordatorio_cerrado === true ? tpd.recordatorioCerrado(ficha(despues.recordatorio)) : tpd.recordatorioAbierto(ficha(despues.recordatorio))] : []),
  ];
}
const tituloDeDecision = (d: Mapa): string => {
  const folio = folioDeDecision(Number(d.numero));
  if (d.accion === 'evaluada') return tpd.evaluada(folio, (textos.plan.decisiones.valoracion as Record<string, string>)[String(d.valoracion)] ?? '');
  return d.accion === 'registrada' ? tpd.registrada(folio, recortar(String(d.decision ?? ''))) : tpd.editada(folio);
};

/** Resumen semanal (H04.6). */
const tpr = textos.plan.resumen;
const SECCIONES_DEL_RESUMEN = ['logros', 'desvios', 'bloqueos', 'decisiones'] as const;
/** Cierre de año (H06.5): qué informe quedó, que los pendientes siguen igual y qué pasó con la meta del año que se abre. */
function renglonesDeCierreAnual(despues: Mapa): string[] {
  const tc = textos.plan.informes.cierre.evento, anio = Number(despues.anio), siguiente = Number(despues.siguiente ?? anio + 1), pb = despues.objetivo_pb;
  return [
    tc.informe(anio, Number(despues.version), despues.informe_nuevo === true),
    tc.abiertos(Number(despues.abiertos ?? 0)),
    despues.meta_siguiente === 'creada' && typeof pb === 'number' ? tc.metaCreada(siguiente, porcentajeDeInforme(pb)) : despues.meta_siguiente === 'ya_estaba' ? tc.metaYaEstaba(siguiente) : tc.sinMeta(siguiente),
  ];
}
function renglonesDeInforme(antes: Mapa, despues: Mapa): string[] {
  if (despues.accion === 'emitido') {
    const tie = textos.plan.informes.evento, pb = despues.credito_pb;
    return [
      typeof pb === 'number' ? tie.credito(porcentajeDeInforme(pb), dineroDeInforme(Number(despues.credito_centavos ?? 0)), dineroDeInforme(Number(despues.total_centavos ?? 0))) : tie.creditoSinDatos,
      ...(despues.en_curso === true ? [tie.parcial] : []), ...(despues.con_nota === true ? [tie.conNota] : []),
    ];
  }
  const ahora = mapa(despues.renglones), previo = mapa(antes.renglones);
  if (despues.accion === 'generado') return [SECCIONES_DEL_RESUMEN.map((s) => tpr.evento.cuenta(tpr.secciones[s], Number(ahora[s] ?? 0))).join(' · ')];
  const cambios = SECCIONES_DEL_RESUMEN.filter((s) => Number(previo[s] ?? 0) !== Number(ahora[s] ?? 0))
    .map((s) => tpr.evento.cambio(tpr.secciones[s], Number(previo[s] ?? 0), Number(ahora[s] ?? 0)));
  const nota = (antes.nota ?? null) !== (despues.nota ?? null) ? [tpr.evento.nota] : [];
  return cambios.length + nota.length > 0 ? [...cambios, ...nota] : [tpr.evento.sinCambioDeCuenta];
}
const tituloDeInforme = (d: Mapa): string => {
  if (d.accion === 'emitido') {
    const ti = textos.plan.informes, periodo = String(d.periodo ?? '');
    return d.clase === 'anual' ? ti.evento.anual(periodo, Number(d.version)) : ti.evento.mensual(ti.mesDe((textos.credito.meses[Number(periodo.slice(5)) - 1] ?? '').toLowerCase(), periodo.slice(0, 4)), Number(d.version));
  }
  const semana = tpr.evento.semana(diaCorto(String(d.periodo ?? '')), diaCorto(String(d.domingo ?? d.periodo ?? '')));
  return d.accion === 'editado' ? tpr.evento.editado(semana, Number(d.version)) : tpr.evento.generado(semana, Number(d.version));
};

const tti = textos.rendimiento.tiempo;
/** Un movimiento del registro de tiempo (H05.3): el rato, de qué pendiente y, al corregir, cómo estaba. */
/** Puntaje (H05.4): los puntos de antes y de ahora, y cada valor que cambio. */
const tpu = textos.puntaje;
function renglonesDeValoracion(antes: Mapa, despues: Mapa): string[] {
  const puntos = (x: Mapa): string => (typeof x.puntos === 'number' ? tpu.puntos(x.puntos)
    : tpu.evento.sinCalificar(typeof x.puestos === 'number' ? x.puestos : Object.values(mapa(x.valores)).filter((v) => typeof v === 'number').length));
  const va = mapa(antes.valores), vd = mapa(despues.valores);
  const dicho = (v: unknown): string => (typeof v === 'number' ? String(v) : tpu.evento.vacio);
  const hayAntes = Object.keys(va).length > 0;
  const cambios = (Object.keys(tpu.criterios) as (keyof typeof tpu.criterios)[])
    .filter((k) => (hayAntes ? (va[k] ?? null) !== (vd[k] ?? null) : typeof vd[k] === 'number'))
    .map((k) => tpu.evento.valor(tpu.criterios[k], hayAntes ? `${dicho(va[k])} → ${dicho(vd[k])}` : dicho(vd[k])));
  return [hayAntes ? `${puntos(antes)} → ${puntos(despues)}` : puntos(despues), ...cambios];
}

function renglonesDeTiempo(antes: Mapa, despues: Mapa, m: Momento): string[] {
  const te = tti.evento;
  const categoria = (x: Mapa): string => (tti.categorias as Record<string, string>)[String(x.categoria)] ?? '';
  const rato = (x: Mapa): string => (typeof x.fin === 'string'
    ? te.rato(categoria(x), cuando(String(x.inicio), m), cuando(x.fin, m), tti.duracion(Number(x.minutos ?? 0)))
    : te.desde(categoria(x), cuando(String(x.inicio), m)));
  const pendiente = (x: Mapa): string => (typeof x.ficha_numero === 'number' ? te.pendiente(numeroDeFicha(x.ficha_numero)) : te.sinPendiente);
  const extra = [
    ...(typeof despues.nota === 'string' && despues.nota !== antes.nota ? [te.nota(despues.nota)] : []),
    ...(despues.por === 'otro_reloj' ? [te.detenidoPorOtro] : []),
    ...(despues.por === 'ficha_cerrada' ? [te.detenidoAlCerrar] : []),
    ...(despues.corria === true ? [te.corria] : []),
  ];
  if (despues.accion !== 'corregido') return [rato(despues), ...(typeof despues.ficha_numero === 'number' ? [pendiente(despues)] : []), ...extra];
  return [
    `${rato(antes)} → ${rato(despues)}`,
    ...((antes.ficha_numero ?? null) !== (despues.ficha_numero ?? null) ? [`${pendiente(antes)} → ${pendiente(despues)}`] : []),
    ...extra,
  ];
}

/** Los cambios de un evento, dichos en palabras. Lo usan el historial de la ficha y la Bitacora. */
export function renglonesDeEvento(e: EventoHistorial, m: Momento): string[] {
  const antes = { ...mapa(e.antes) }, despues = { ...mapa(e.despues) };          // copias: abajo se completan sin tocar el evento
  // Un pendiente sugerido nace ligado: se dice con quien y en que etapa.
  if (e.tipo === 'rutina') return renglonesDeRutina(antes, despues, m);
  if (e.tipo === 'bloque') return renglonesDeBloque(antes, despues, m);
  if (e.tipo === 'prioridades') return renglonesDePrioridades(antes, despues, m);
  if (e.tipo === 'cierre') return renglonesDeCierre(despues, m);
  if (e.tipo === 'medicion_credito') return renglonesDeMedicion(antes, despues);
  if (e.tipo === 'meta_credito') return renglonesDeMeta(antes, despues);
  if (e.tipo === 'vista') return renglonesDeVista(antes, despues);
  if (e.tipo === 'piloto') return renglonesDePiloto(antes, despues);
  if (e.tipo === 'objetivo') return renglonesDeObjetivo(antes, despues);
  if (e.tipo === 'escenario') return renglonesDeEscenario(antes, despues);
  if (e.tipo === 'cierre_anual') return renglonesDeCierreAnual(despues);
  if (e.tipo === 'lectura_objetivo') return renglonesDeLectura(antes, despues);
  if (e.tipo === 'hitos') return renglonesDeHitos(despues);
  if (e.tipo === 'hito') return renglonesDeHito(antes, despues);
  if (e.tipo === 'proyecto') return renglonesDeProyecto(antes, despues);
  if (e.tipo === 'decision') return renglonesDeDecision(antes, despues);
  if (e.tipo === 'informe') return renglonesDeInforme(antes, despues);
  if (e.tipo === 'tiempo') return renglonesDeTiempo(antes, despues, m);
  if (e.tipo === 'valoracion') return renglonesDeValoracion(antes, despues);
  if (e.tipo === 'vinculo_plan') return typeof despues.numero === 'number' ? [tpv.ficha(numeroDeFicha(despues.numero))] : [];
  if (e.tipo === 'capturada') {
    return [
      ...(typeof despues.rutina === 'string' && typeof despues.fecha === 'string' ? [textos.rutinas.evento.toca(valor('plan_fecha', despues.fecha, m))] : []),
      ...(typeof despues.proveedor === 'string' ? [`${t.campos.proveedor}: «${despues.proveedor}»`] : []),
      ...(typeof despues.etapa_clave === 'string' ? [`${t.campos.etapa_clave}: ${valor('etapa_clave', despues.etapa_clave, m)}`] : []),
      ...(typeof despues.captura_s === 'number' ? [textos.piloto.evento.capturaEn(despues.captura_s)] : []),
    ];
  }
  if (e.tipo === 'evidencia') return [`${valor('tipo', despues.tipo, m)}: ${valor('contenido', despues.contenido, m)}`];
  // Una gestion: que dijo y, si dio fecha, la promesa nueva con su hora en las dos zonas.
  if (e.tipo === 'gestion') {
    const tg = textos.gestion;
    const r = typeof despues.resumen === 'string' && despues.resumen !== '' ? [`«${despues.resumen}»`] : [];
    if (typeof despues.promesa === 'string') {
      const zona = typeof despues.zona_contacto === 'string' ? despues.zona_contacto : m.zona;
      const l = lecturasDe(despues.promesa, m.zona, zona);
      r.push(`${tg.evento.promesa(Number(despues.promesa_version ?? 1))}: ${cuando(despues.promesa, m)}${l.distintas ? ` (${ambasHoras(l, m.zona, zona)})` : ''}`);
    }
    return r;
  }
  // Entregas: lo que llego, si cumplio la promesa, y al devolver, que falto y la promesa nueva.
  if (e.tipo === 'entrega') {
    const te = textos.entrega.evento;
    const r = typeof despues.descripcion === 'string' ? [`«${despues.descripcion}»`] : [];
    if (despues.promesa_resultado === 'cumplida') r.push(te.aTiempo(Number(despues.promesa_version ?? 1)));
    if (despues.promesa_resultado === 'incumplida') r.push(te.tarde(Number(despues.promesa_version ?? 1)));
    return r;
  }
  if (e.tipo === 'entrega_devuelta') {
    const r = typeof despues.motivo === 'string' ? [`${textos.entrega.falto}: ${despues.motivo}`] : [];
    if (typeof despues.promesa === 'string') {
      const zona = typeof despues.zona_contacto === 'string' ? despues.zona_contacto : m.zona;
      const l = lecturasDe(despues.promesa, m.zona, zona);
      r.push(`${textos.gestion.evento.promesa(Number(despues.promesa_version ?? 1))}: ${cuando(despues.promesa, m)}${l.distintas ? ` (${ambasHoras(l, m.zona, zona)})` : ''}`);
    }
    return r;
  }
  if (e.tipo === 'entrega_aceptada') return despues.por_cierre === true ? [textos.entrega.evento.alCompletar] : [];
  if (e.tipo === 'solicitud_descartada') {
    return despues.por_cierre === true ? [textos.entrega.evento.porCierre] : typeof despues.motivo === 'string' ? [despues.motivo] : [];
  }
  if (e.tipo === 'promesa_incumplida') return typeof despues.vence_en === 'string' ? [`${textos.gestion.evento.eraPara}: ${cuando(despues.vence_en, m)}`] : [];
  // Una solicitud: que se pidio y, si la hay, la promesa con su hora en las dos zonas (R19).
  if (e.tipo === 'solicitud') {
    const ts = textos.solicitudes;
    const r = [`«${String(despues.que_se_pide ?? '')}»`];
    if (typeof despues.promesa === 'string') {
      const zona = typeof despues.zona_contacto === 'string' ? despues.zona_contacto : m.zona;
      const l = lecturasDe(despues.promesa, m.zona, zona);
      r.push(`${ts.evento.prometio}: ${cuando(despues.promesa, m)}${l.distintas ? ` (${ambasHoras(l, m.zona, zona)})` : ''}`);
    } else r.push(ts.sinPromesa);
    return r;
  }
  // Bloqueo: que la detiene y quien lo resuelve; al cambiarlo, de que a que.
  if (e.tipo === 'bloqueada') {
    const tb = textos.bloqueo.evento;
    const par = (nombre: string, k: string): string | null => {
      const [a, d] = [antes[k], despues[k]];
      if (typeof d !== 'string') return null;
      return typeof a === 'string' && a !== d ? `${nombre}: «${a}» → «${d}»` : typeof a === 'string' ? null : `${nombre}: «${d}»`;
    };
    return [par(tb.causa, 'bloqueo_causa'), par(tb.responsable, 'bloqueo_responsable')].filter((x): x is string => x !== null);
  }
  if (e.tipo === 'dependencia' || e.tipo === 'dependencia_quitada' || e.tipo === 'dependencia_liberada') {
    return [
      ...(typeof despues.previa_texto === 'string' ? [`«${despues.previa_texto}»`] : []),
      ...(typeof despues.condicion === 'string' ? [`${textos.dependencias.necesita}: «${despues.condicion}»`] : []),
    ];
  }
  // Al salir de un bloqueo se dice que era lo que la detenia, en un solo renglon.
  let yaNoDetiene: string | null = null;
  if ('bloqueo_causa' in despues && despues.bloqueo_causa === null) {
    if (typeof antes.bloqueo_causa === 'string') yaNoDetiene = `${textos.bloqueo.evento.yaNo}: «${antes.bloqueo_causa}»`;
    for (const k of ['bloqueo_causa', 'bloqueo_responsable']) { delete antes[k]; delete despues[k]; }
  }
  if (e.tipo === 'configuracion') return renglonesDeConfiguracion(antes, despues);
  if (e.tipo === 'nota') return renglonesDeNota(antes, despues);
  if (DE_CATALOGO.has(e.tipo)) return renglonesDeCatalogo(e, antes, despues, m);
  // Al quitar un proveedor o un taller, el nombre solo viene en «antes»: se completa para que salga «Nombre → vacío».
  for (const [id, nombre] of LIGAS) {
    if (id in despues && !(nombre in despues)) despues[nombre] = null;
    if (id in despues && !(nombre in antes)) antes[nombre] = null;
  }
  // Un renglon que dice "vacío → vacío" no informa nada: se omite.
  const lugar = (k: string): number => { const i = ORDEN_DE_LIGAS.indexOf(k); return i === -1 ? ORDEN_DE_LIGAS.length : i; };
  const generales = Object.keys(despues).sort((x, y) => lugar(x) - lugar(y)).filter((k) => !OCULTOS.has(k) && !(k in antes && JSON.stringify(antes[k]) === JSON.stringify(despues[k]))).map((k) => {
    const nombre = (t.campos as Record<string, string>)[k] ?? k;
    return k in antes ? `${nombre}: ${valor(k, antes[k], m)} → ${valor(k, despues[k], m)}` : `${nombre}: ${valor(k, despues[k], m)}`;
  });
  return yaNoDetiene ? [...generales, yaNoDetiene] : generales;
}

export function tituloDeEvento(e: EventoHistorial): string {
  if (e.tipo === 'decision') return tituloDeDecision(mapa(e.despues));
  if (e.tipo === 'informe') return tituloDeInforme(mapa(e.despues));
  if (e.tipo === 'tiempo') return (tti.evento as unknown as Record<string, unknown>)[String(mapa(e.despues).accion)] as string | undefined ?? t.tipos.tiempo;
  if (e.tipo === 'valoracion') return e.antes === null || e.antes === undefined ? tpu.evento.calificada : Number(mapa(e.despues).puestos ?? 0) === 0 ? tpu.evento.quitada : tpu.evento.cambiada;
  if (e.tipo === 'capturada' && typeof mapa(e.despues).decision === 'string') return tpd.recordatorioCreado(String(mapa(e.despues).decision));
  if (e.tipo === 'revision' && mapa(e.despues).por === 'decision') return tpd.revision(String(mapa(e.despues).decision ?? ''));
  if (e.tipo === 'revision' && mapa(e.despues).por === 'decision_evaluada') return tpd.revisionAtendida(String(mapa(e.despues).decision ?? ''));
  if (e.tipo === 'capturada' && typeof mapa(e.despues).rutina === 'string') return textos.rutinas.evento.creadaPor(String(mapa(e.despues).rutina));
  if (e.tipo === 'capturada') return textos.ficha.capturadaDesde(textos.origenes[mapa(e.despues).origen as Origen] ?? '');
  if (e.tipo === 'rutina') return (textos.rutinas.evento as unknown as Record<string, string>)[String(mapa(e.despues).accion)] ?? t.tipos.rutina;
  if (e.tipo === 'bloque') return (textos.agenda.evento as unknown as Record<string, string>)[String(mapa(e.despues).accion)] ?? t.tipos.bloque;
  if (e.tipo === 'nota') return tituloDeNota(e.antes, mapa(e.despues));
  if (e.tipo === 'cierre_anual') { const d = mapa(e.despues); return textos.plan.informes.cierre.evento.titulo(Number(d.anio), Number(d.siguiente ?? Number(d.anio) + 1)); }
  if (e.tipo === 'escenario') {
    const d = mapa(e.despues), accion = (tes.evento as unknown as Record<string, unknown>)[String(d.accion)];
    return typeof accion === 'function' && ['creado', 'cambiado', 'recalculado', 'archivado', 'restaurado'].includes(String(d.accion))
      ? (accion as (n: string, o: string) => string)(String(d.nombre ?? ''), String(d.objetivo ?? '')) : t.tipos.escenario;
  }
  if (e.tipo === 'objetivo') {
    const d = mapa(e.despues), accion = (tpl.evento as unknown as Record<string, unknown>)[String(d.accion)];
    return typeof accion === 'function' ? (accion as (n: string) => string)(String(d.nombre ?? '')) : t.tipos.objetivo;
  }
  if (e.tipo === 'hitos') {
    const d = mapa(e.despues), a = mapa(e.antes), nombre = String(d.nombre ?? '');
    const habia = Array.isArray(a.hitos) && a.hitos.length > 0, hay = Array.isArray(d.hitos) && d.hitos.length > 0;
    return !hay ? tph.sinHitos(nombre) : habia ? tph.cambiados(nombre) : tph.definidos(nombre);
  }
  if (e.tipo === 'proyecto') {
    const d = mapa(e.despues), nombre = String(d.nombre ?? '');
    if (d.accion === 'situacion') return ((tpp.evento.situacion as Record<string, (n: string) => string>)[String(d.situacion)] ?? tpp.evento.editado)(nombre);
    return d.accion === 'creado' ? tpp.evento.creado(nombre) : tpp.evento.editado(nombre);
  }
  if (e.tipo === 'vinculo_plan') return tituloDeVinculo(mapa(e.despues));
  if (e.tipo === 'hito') {
    const d = mapa(e.despues);
    return (d.accion === 'reabierto' ? tph.reabierto : tph.aceptado)(String(d.hito ?? ''), String(d.nombre ?? ''));
  }
  if (e.tipo === 'lectura_objetivo') {
    const d = mapa(e.despues), unidad = unidadDe(d);
    return tpl.evento.lectura(String(d.nombre ?? ''), typeof d.valor === 'number' && unidad ? valorDeObjetivoLegible(d.valor, unidad) : String(d.valor ?? ''), diaCompleto(String(d.fecha ?? '')));
  }
  // El recordatorio de una solicitud dice a quien hay que volver a preguntarle.
  if (e.tipo === 'revision' && typeof mapa(e.despues).contacto === 'string') return textos.solicitudes.evento.volver(String(mapa(e.despues).contacto));
  // La revision que pone el pronto pago (R17) dice de donde sale; si la movio un cambio de calendario, tambien.
  if (e.tipo === 'revision' && mapa(e.despues).por === 'pronto_pago') return textos.prontoPago.evento.revision;
  if (e.tipo === 'revision' && mapa(e.despues).por === 'calendario') return textos.prontoPago.evento.recalculada;
  if (e.tipo === 'gestion') {
    const d = mapa(e.despues), tg = textos.gestion;
    return tg.evento.titulo(Number(d.numero ?? 1), String(d.contacto ?? ''), (textos.medios as Record<string, string>)[String(d.medio)] ?? '',
      (tg.respuestasCortas as Record<string, string>)[String(d.respuesta)] ?? '');
  }
  if (e.tipo === 'entrega' || e.tipo === 'entrega_devuelta' || e.tipo === 'entrega_aceptada') {
    const d = mapa(e.despues), te = textos.entrega.evento;
    const [numero, nombre] = [Number(d.numero ?? 1), String(d.contacto ?? '')];
    return e.tipo === 'entrega' ? te.entrega(numero, nombre) : e.tipo === 'entrega_devuelta' ? te.devuelta(numero, nombre) : te.aceptada(numero, nombre);
  }
  if (e.tipo === 'solicitud_descartada') return textos.entrega.evento.descartada(String(mapa(e.despues).contacto ?? ''));
  if (e.tipo === 'bloqueada') return mapa(e.antes).estado === 'bloqueada' ? textos.bloqueo.evento.cambio : textos.bloqueo.evento.bloqueada;
  if (e.tipo === 'dependencia' || e.tipo === 'dependencia_quitada' || e.tipo === 'dependencia_liberada') {
    const d = mapa(e.despues), te = textos.dependencias.evento, numero = numeroDeFicha(Number(d.previa ?? 0));
    if (e.tipo === 'dependencia') return te.depende(numero);
    if (e.tipo === 'dependencia_quitada') return te.quitada(numero);
    return d.como === 'cancelada' ? te.cancelada(numero) : te.completada(numero);
  }
  if (e.tipo === 'promesa_incumplida') {
    const d = mapa(e.despues);
    return textos.gestion.evento.incumplida(Number(d.version ?? 1), String(d.contacto ?? ''));
  }
  if (e.tipo === 'solicitud') {
    const d = mapa(e.despues);
    return textos.solicitudes.evento.titulo(String(d.contacto ?? ''), typeof d.proveedor === 'string' ? d.proveedor : null);
  }
  if (e.tipo === 'completada' && e.motivo) return `${t.tipos.completada} · ${e.motivo === 'tarde' ? t.tarde : t.puntual}`;
  if (DE_CATALOGO.has(e.tipo)) {
    const d = mapa(e.despues), nuevo = e.antes === null || e.antes === undefined;
    if (e.tipo === 'proveedor') return (nuevo ? tp.evento.proveedorNuevo : tp.evento.proveedor)(String(d.proveedor ?? ''));
    if (e.tipo === 'taller') return (nuevo ? tp.evento.tallerNuevo : tp.evento.taller)(String(d.nombre ?? ''));
    if (e.tipo === 'contacto') return (nuevo ? tp.evento.contactoNuevo : tp.evento.contacto)(String(d.nombre ?? ''), typeof d.proveedor === 'string' ? d.proveedor : null);
    if (e.tipo === 'condicion') return `${tp.evento.condicion((tcd.tipos as Record<string, string>)[String(d.condicion)] ?? '', typeof d.version === 'number' ? d.version : 1)} · ${String(d.proveedor ?? '')}`;
    if (e.tipo === 'etapa') {
      return `${tp.evento.etapa((tp.etapas.claves as Record<string, string>)[String(d.etapa)] ?? '', (tp.etapas.situaciones as Record<string, string>)[String(d.situacion)] ?? '')} · ${String(d.proveedor ?? '')}`;
    }
    if (e.tipo === 'retro') return `${tp.evento.retro((tp.retro.temas as Record<string, string>)[String(d.tema)] ?? '')} · ${String(d.proveedor ?? '')}`;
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
