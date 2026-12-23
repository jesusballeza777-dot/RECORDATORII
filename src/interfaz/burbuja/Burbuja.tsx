import { useEffect, useRef, useState } from 'react';
import type { EstadoDeBurbuja, ModoDeBurbuja, Proximo, Proximos } from '../../compartido/tipos';
import { minutosHasta, mostrarEn, sumarMinutos } from '../../dominio/fechas';
import { faltaDe, hitoCruzado, porcionDelAnillo, urgenciaDe, type Hito } from '../../dominio/proximos';
import { consultar, nuevoId, ordenar, useConsulta } from '../api';
import { Anillo, Icono } from '../componentes/Iconos';
import { cuando, dia } from '../formato';
import { numeroDeFicha, textos } from '../textos';

const t = textos.burbuja;
const CADA_MS = 20_000;               // cada cuanto se vuelve a preguntar la hora
const HITO_MS = 20_000;               // cuanto dura a la vista "Falta 1 hora"
const NOTA_MS = 5_000;
const CANDADO_MS = 700;               // tras «Hecho» o «+1 h» los botones descansan: un doble clic no alcanza al siguiente pendiente
interface Cruzado { hito: Hito; p: Proximo; min: number; otros: number }

const claveDe = (p: Proximo): string => `${p.fichaId ?? p.bloque?.id}:${p.tipo}:${p.cuando}`;
/** De quien se habla: el numero de la ficha o, en un bloque sin ficha, que clase de bloque es. */
const quien = (p: Proximo): string => (p.numero !== null ? numeroDeFicha(p.numero) : textos.agenda.tipos[p.bloque?.tipo ?? 'ocupado'] ?? '');

/**
 * Burbuja flotante (ventana aparte, siempre encima). Dice lo que viene y cuanto falta, y lo recuerda
 * a 2 horas, 1 hora, 30, 15 y 5 minutos. No crea avisos de Windows: esos siguen con sus propias reglas.
 */
export function Burbuja() {
  const { datos, recargar } = useConsulta<Proximos>('proximos');
  const [modo, setModo] = useState<ModoDeBurbuja>('normal');
  const [hito, setHito] = useState<Cruzado | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const [nota, setNota] = useState<string | null>(null);
  const previos = useRef(new Map<string, { min: number; p: Proximo }>());

  useEffect(() => { document.body.classList.add('cuerpo-burbuja'); }, []);
  useEffect(() => { void consultar<EstadoDeBurbuja>('burbuja').then((r) => { if (r.ok) setModo(r.datos.modo); }); }, []);
  useEffect(() => { const reloj = setInterval(recargar, CADA_MS); return () => clearInterval(reloj); }, [recargar]);

  // Hitos: se compara cuanto faltaba la vez anterior con cuanto falta ahora.
  useEffect(() => {
    if (!datos) return;
    const vistos = new Map<string, { min: number; p: Proximo }>();
    const cruzados: Cruzado[] = [];
    for (const p of datos.proximos) {
      const min = minutosHasta(datos.ahora, p.cuando);
      const antes = previos.current.get(claveDe(p));
      if (antes && !p.soloDia) { const h = hitoCruzado(antes.min, min); if (h !== null) cruzados.push({ hito: h, p, min, otros: 0 }); }
      vistos.set(claveDe(p), { min, p });
    }
    // Lo que ya no esta en la lista porque llego su hora: "Es ahora".
    for (const [clave, antes] of previos.current) {
      if (!vistos.has(clave) && !antes.p.soloDia && antes.min > 0 && antes.p.cuando <= datos.ahora
        && minutosHasta(antes.p.cuando, datos.ahora) <= 5) cruzados.unshift({ hito: 0, p: antes.p, min: 0, otros: 0 });
    }
    previos.current = vistos;
    // Si varios cruzaron su marca a la vez se anuncia el mas cercano y se dice cuantos mas hay.
    const primeroCruzado = cruzados[0];
    if (primeroCruzado) setHito({ ...primeroCruzado, otros: cruzados.length - 1 });
  }, [datos]);
  useEffect(() => { if (!hito) return; const x = setTimeout(() => setHito(null), HITO_MS); return () => clearTimeout(x); }, [hito]);
  useEffect(() => { if (!nota) return; const x = setTimeout(() => setNota(null), NOTA_MS); return () => clearTimeout(x); }, [nota]);

  if (!datos) return <div className="burbuja burbuja-normal" data-prueba="burbuja" />;
  const ver = datos.burbuja.mostrarTexto;
  const [primero, ...resto] = datos.proximos;
  const min = primero ? minutosHasta(datos.ahora, primero.cuando) : null;
  const urgencia = min === null ? 'despues' : urgenciaDe(min);

  const cambiar = (nuevo: ModoDeBurbuja): void => { setModo(nuevo); void ordenar('burbuja', nuevoId(), { modo: nuevo }); };
  const config = (cambio: Partial<Proximos['burbuja']>): void => {
    void ordenar('guardarConfiguracion', nuevoId(), { clave: 'burbuja', valor: { ...datos.burbuja, ...cambio } });
  };
  const abrir = (p: Proximo): void => {
    if (p.fichaId) void ordenar('abrirFicha', nuevoId(), { fichaId: p.fichaId }); else void ordenar('abrirPrincipal', nuevoId(), { ir: 'agenda' });
  };
  const textoDe = (p: Proximo): string => (ver ? p.texto : t.tipos[p.tipo]);
  const horaDe = (p: Proximo): string => (p.soloDia ? t.venceEl(dia(mostrarEn(sumarMinutos(p.cuando, -1), datos.zona).slice(0, 10), datos)) : cuando(p.cuando, datos));

  // Un clic a la vez: mientras se guarda (y un momento despues, cuando la lista ya cambio) los botones no responden.
  async function unaVez(hacer: () => Promise<void>): Promise<void> {
    if (enCurso.current) return;
    enCurso.current = true; setOcupado(true);
    try { await hacer(); } finally { setTimeout(() => { enCurso.current = false; setOcupado(false); }, CANDADO_MS); }
  }
  // Si la computadora estuvo dormida y la marca quedo lejos, se dice lo que falta de verdad.
  const tituloDelHito = (c: Cruzado): string => (c.hito - c.min > 2 ? t.viene(textos.falta(faltaDe(c.min))) : t.hitos[c.hito]!);
  async function completar(p: Proximo): Promise<void> {
    if (!p.fichaId) return;
    const r = await ordenar('completar', nuevoId(), { fichaId: p.fichaId, version: p.version });
    if (r.ok) setNota(t.listo(quien(p))); else { setNota(t.noSePudo); abrir(p); }
  }
  async function unaHoraMas(p: Proximo): Promise<void> {
    if (!p.fichaId) return;
    const local = mostrarEn(sumarMinutos(p.cuando, 60), datos!.zona);          // "AAAA-MM-DD HH:mm"
    const r = await ordenar('programarRevision', nuevoId(), { fichaId: p.fichaId, motivo: 'manual', cuando: { dia: local.slice(0, 10), hora: local.slice(11, 16) } });
    if (r.ok) setNota(t.movido(quien(p), cuando(sumarMinutos(p.cuando, 60), datos!))); else { setNota(t.noSePudo); abrir(p); }
  }

  const aviso = hito && (
    <div className="burbuja-hito" role="status" data-prueba="burbuja-hito" data-hito={hito.hito}>
      <strong>{tituloDelHito(hito)}</strong>
      <span>{quien(hito.p)}{ver ? ` · ${hito.p.texto}` : ''}{hito.otros > 0 ? ` · ${t.yOtros(hito.otros)}` : ''}</span>
    </div>
  );

  if (modo === 'mini') {
    return (
      <div className={`burbuja burbuja-mini urgencia-${urgencia}${hito ? ' con-hito' : ''}`} data-prueba="burbuja" data-modo="mini">
        <span className="burbuja-asa" title={t.mover}><Icono nombre="mover" tamano={14} /></span>
        <button type="button" className="burbuja-mini-texto" data-prueba="burbuja-mini" onClick={() => cambiar('normal')} title={t.agrandar}>
          {hito
            ? <span data-prueba="burbuja-hito" data-hito={hito.hito}><strong>{tituloDelHito(hito)}</strong> · {quien(hito.p)}</span>
            : primero && min !== null
              ? <span><strong data-prueba="burbuja-falta">{textos.falta(faltaDe(min))}</strong> · {quien(primero)}</span>
              : <span>{t.vacioCorto}</span>}
        </button>
        {datos.vencidos > 0 && <span className="burbuja-globo" data-prueba="burbuja-vencidos" title={t.vencidos(datos.vencidos)}>{datos.vencidos}</span>}
      </div>
    );
  }

  return (
    <div className={`burbuja burbuja-${modo} urgencia-${urgencia}`} data-prueba="burbuja" data-modo={modo}>
      <header className="burbuja-cabeza">
        <span className="burbuja-asa" title={t.mover}><Icono nombre="mover" tamano={14} /></span>
        <span className="burbuja-titulo">{t.titulo}</span>
        <button type="button" className="burbuja-boton" data-prueba="burbuja-ojo" aria-pressed={!ver} title={ver ? t.ocultarTexto : t.mostrarTexto} aria-label={ver ? t.ocultarTexto : t.mostrarTexto}
          onClick={() => config({ mostrarTexto: !ver })}><Icono nombre={ver ? 'ojo' : 'ojoCerrado'} tamano={15} /></button>
        <button type="button" className="burbuja-boton" data-prueba="burbuja-lista" title={modo === 'lista' ? t.verMenos : t.verLista} aria-label={modo === 'lista' ? t.verMenos : t.verLista}
          onClick={() => cambiar(modo === 'lista' ? 'normal' : 'lista')}><Icono nombre={modo === 'lista' ? 'arriba' : 'abajo'} tamano={15} /></button>
        <button type="button" className="burbuja-boton" data-prueba="burbuja-achicar" title={t.achicar} aria-label={t.achicar} onClick={() => cambiar('mini')}><Icono nombre="menos" tamano={15} /></button>
        <button type="button" className="burbuja-boton" data-prueba="burbuja-ocultar" title={t.ocultar} aria-label={t.ocultar} onClick={() => config({ activa: false })}><Icono nombre="cerrar" tamano={15} /></button>
      </header>

      {aviso}
      {nota && <div className="burbuja-nota" role="status" data-prueba="burbuja-nota">{nota}</div>}

      {primero && min !== null ? (
        <div className="burbuja-principal" data-prueba="burbuja-siguiente">
          <Anillo porcion={porcionDelAnillo(min)} tamano={62}><span data-prueba="burbuja-anillo">{textos.faltaCorta(faltaDe(min))}</span></Anillo>
          <div className="burbuja-datos">
            <span className="burbuja-etiqueta" data-prueba="burbuja-etiqueta">{t.tipos[primero.tipo]} · {quien(primero)}</span>
            <button type="button" className="burbuja-texto" data-prueba="burbuja-abrir" title={t.abrir} onClick={() => abrir(primero)}>{textoDe(primero)}</button>
            <span className="burbuja-cuando"><strong data-prueba="burbuja-falta">{textos.falta(faltaDe(min))}</strong> · {horaDe(primero)}</span>
          </div>
          <div className="burbuja-acciones">
            {/* Lo que prometio otra persona, o lo que toca preguntarle, no se da por hecho con un clic: se abre la ficha (R06). */}
            {primero.tipo !== 'promesa' && primero.tipo !== 'seguimiento' && primero.tipo !== 'pronto_pago' && primero.tipo !== 'bloque' && (
              <button type="button" className="burbuja-accion" data-prueba="burbuja-hecho" title={t.hechoTitulo} disabled={ocupado} onClick={() => void unaVez(() => completar(primero))}><Icono nombre="listo" tamano={14} />{t.hecho}</button>
            )}
            {primero.tipo === 'recordatorio' && (
              <button type="button" className="burbuja-accion" data-prueba="burbuja-mas-hora" title={t.masUnaHoraTitulo} disabled={ocupado} onClick={() => void unaVez(() => unaHoraMas(primero))}>{t.masUnaHora}</button>
            )}
          </div>
        </div>
      ) : (
        <div className="burbuja-vacia" data-prueba="burbuja-vacia">
          <strong>{t.vacio}</strong>
          {datos.enBandeja > 0 && <span>{t.libre}</span>}
        </div>
      )}

      {modo === 'lista' && (
        <ol className="burbuja-siguientes" data-prueba="burbuja-siguientes" aria-label={t.luego}>
          {resto.map((p) => {
            const m = minutosHasta(datos.ahora, p.cuando);
            return (
              <li key={claveDe(p)}>
                <button type="button" className={`burbuja-fila urgencia-${urgenciaDe(m)}`} onClick={() => abrir(p)} title={t.abrir}>
                  <span className="burbuja-fila-falta">{m <= 120 ? textos.falta(faltaDe(m)) : horaDe(p)}</span>
                  <span className="burbuja-fila-texto">
                    {p.tipo !== 'recordatorio' && ver && <span className="burbuja-fila-tipo">{t.tipos[p.tipo]}</span>}
                    <strong>{quien(p)}</strong> {textoDe(p)}
                  </span>
                </button>
              </li>
            );
          })}
          {datos.total > datos.proximos.length && <li className="burbuja-mas">{t.mas(datos.total - datos.proximos.length)}</li>}
          {ver && datos.notas.map((n) => (
            <li key={n.id}>
              <button type="button" className={`burbuja-papelito nota-${n.color}`} data-prueba="burbuja-nota-fijada" title={textos.notas.verTodas}
                onClick={() => void ordenar('abrirPrincipal', nuevoId(), { ir: 'notas' })}><Icono nombre="alfiler" tamano={13} />{n.texto}</button>
            </li>
          ))}
        </ol>
      )}

      <footer className="burbuja-pie">
        {datos.vencidos > 0 && (
          <button type="button" className="burbuja-chip chip-rojo" data-prueba="burbuja-vencidos" onClick={() => void ordenar('abrirPrincipal', nuevoId(), { ir: 'avisos' })}>{t.vencidos(datos.vencidos)}</button>
        )}
        {/* Cerca del fin de la jornada, el boton de «hoy» invita a cerrar el dia (H03.7). */}
        {datos.cierre && datos.ahora >= datos.cierre.desde ? (
          <button type="button" className="burbuja-chip chip-cierre" data-prueba="burbuja-cierre" onClick={() => void ordenar('abrirPrincipal', nuevoId(), { ir: 'cierre' })}>
            {textos.cierre.burbuja(datos.cierre.porDecidir)}
          </button>
        ) : (
          <button type="button" className="burbuja-chip" data-prueba="burbuja-hoy" onClick={() => void ordenar('abrirPrincipal', nuevoId(), { ir: 'hoy' })}>
            {datos.paraHoy > 0 ? t.paraHoy(datos.paraHoy) : datos.hechasHoy > 0 ? t.hechasHoy(datos.hechasHoy) : t.abrirAxiom}
          </button>
        )}
        <button type="button" className="burbuja-chip chip-accion" data-prueba="burbuja-capturar" title={t.capturar} aria-label={t.capturar} onClick={() => void ordenar('abrirCaptura', nuevoId())}>
          <Icono nombre="mas" tamano={14} />{t.capturar}
        </button>
      </footer>
    </div>
  );
}
