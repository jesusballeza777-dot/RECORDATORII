// Codigo de referencia del apartado 21.12. Cambios respecto al PDF: la salida opcional "activacion",
// que entrega el texto crudo de Windows para poder anotarlo (10.5), y el titulo opcional del aviso
// resumen, para el repaso de la mañana ("AXIOM: buenos días", 10.3).
import { textos } from '../../interfaz/textos';
import { Notification } from 'electron';

export interface AvisoPC {
  avisoIds: string[]; fichaId: string | null; numero: string; motivos: string[]; atrasado: boolean;
  /** Extension de AXIOM: titulo de un aviso sin ficha. Si falta, "AXIOM: varios pendientes". */
  titulo?: string;
}
export interface Salidas {
  abrir(clave: string): void;                                        // clave = "ficha-<id>" o "resumen"
  posponer(clave: string, minutos: number): void;
  resultado(avisoIds: string[], canal: 'enviado' | 'fallido', error?: string): void;
  /** Extension de AXIOM: lo que Windows entrego al activar un aviso, sin interpretar. */
  activacion?(d: { tipo: string; indice: number | null; argumentos: string }): void;
}
const t = textos.escritorio;
const vivos = new Map<string, Notification>();                       // evita que el recolector los pierda

export function mostrarEnPC(a: AvisoPC, s: Salidas): void {
  if (!Notification.isSupported()) { s.resultado(a.avisoIds, 'fallido', 'NO_SOPORTADO'); return; }
  const clave = a.fichaId ? `ficha-${a.fichaId}` : 'resumen';
  const n = new Notification({
    id: clave, groupId: 'axiom',                                     // id repetido: reemplaza al anterior
    title: a.fichaId ? (a.atrasado ? t.avisoAtrasado(a.numero) : a.numero) : (a.titulo ?? t.avisoVarios),
    body: a.motivos.join('\n'),                                      // sin montos ni condiciones
    actions: a.fichaId ? [{ type: 'button', text: t.avisoAbrir }, { type: 'button', text: t.avisoPosponer }] : [],
  });
  n.on('click', () => s.abrir(clave));
  n.on('action', (e) => (e.actionIndex === 0 ? s.abrir(clave) : s.posponer(clave, 15)));
  n.on('show', () => s.resultado(a.avisoIds, 'enviado'));
  n.on('failed', (_e, error) => { vivos.delete(clave); s.resultado(a.avisoIds, 'fallido', error); });
  vivos.set(clave, n);
  n.show();
}

export function retirarDePC(fichaId: string): void {                 // al cerrar o atender la ficha
  vivos.get(`ficha-${fichaId}`)?.close();
  vivos.delete(`ficha-${fichaId}`);
  if (process.platform === 'win32') Notification.remove(`ficha-${fichaId}`);
}

/** Clic en un aviso viejo o con el programa cerrado. Llamar una vez, tras app.whenReady(). */
export function atenderActivaciones(s: Salidas): void {
  if (process.platform !== 'win32') return;
  let ultima = { texto: '', en: 0 };
  Notification.handleActivation((d) => {
    s.activacion?.({ tipo: d.type, indice: d.actionIndex ?? null, argumentos: d.arguments });
    const clave = /ficha-[0-9a-f-]{36}/.exec(d.arguments)?.[0] ?? 'resumen';
    if (vivos.has(clave)) return;                                    // ya lo atendio el evento directo
    if (d.arguments === ultima.texto && Date.now() - ultima.en < 2000) return;
    ultima = { texto: d.arguments, en: Date.now() };
    if (d.type === 'action' && d.actionIndex === 1 && clave !== 'resumen') s.posponer(clave, 15);
    else s.abrir(clave);                                             // sin clave: centro de avisos
  });
}
