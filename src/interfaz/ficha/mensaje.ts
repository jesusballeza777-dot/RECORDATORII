import type { DetalleFicha, SolicitudDeFicha } from '../../compartido/tipos';
import { hoyLocal, textoDeDiaHablado, textoDeInstanteHablado } from '../../dominio/fechas';
import { casoDeMensaje, promesaQueCuenta, tonoSugerido, type DatosParaMensaje, type TonoDeMensaje } from '../../dominio/mensaje';
import { ciudadDe, textos } from '../textos';

const p = textos.mensaje.plantilla;
/** Termina la frase con punto si lo que escribio la persona no trae uno. */
const conPunto = (x: string): string => (/[.!?…]$/.test(x.trim()) ? x.trim() : `${x.trim()}.`);

/** Lo que el dominio necesita saber de esa persona para elegir el caso y el tono. */
export function datosParaMensaje(s: SolicitudDeFicha): DatosParaMensaje {
  return { promesa: s.promesas[0] ?? null, ultimaEntrega: s.entregas[0] ?? null, sinRespuesta: s.sinRespuesta };
}
export const tonoInicial = (d: DetalleFicha, s: SolicitudDeFicha): TonoDeMensaje => tonoSugerido(datosParaMensaje(s), d.ahora);

/**
 * El mensaje sugerido para una persona (H02.9). Solo usa lo que Francisco ya ve en la ficha: a quién le pidió,
 * qué, cuándo, qué prometió, qué faltó en lo que entregó y el límite. No lleva el número de ficha, ni lo que
 * anotó de sus gestiones, ni teléfonos o correos. Las horas se dicen en la zona de quien lo va a leer.
 */
export function mensajeSugerido(d: DetalleFicha, s: SolicitudDeFicha, tono: TonoDeMensaje): string {
  const datos = datosParaMensaje(s);
  const caso = casoDeMensaje(datos, d.ahora);
  const otraZona = s.zona !== d.zona;
  const hora = (utc: string): string => (otraZona ? p.horaDe(textoDeInstanteHablado(utc, s.zona), ciudadDe(s.zona)) : textoDeInstanteHablado(utc, d.zona));
  const promesa = promesaQueCuenta(datos.promesa);
  const devuelta = s.entregas[0]?.resultado === 'devuelta' ? s.entregas[0] : null;
  const que = s.queSePide.trim().replace(/[.\s]+$/, '');

  const lineas: string[] = [];
  if (caso === 'promesa_incumplida' && promesa) lineas.push(p.cuerpo.promesa_incumplida(que, hora(promesa.venceEn)));
  else if (caso === 'falta_algo' && devuelta) lineas.push(conPunto(p.cuerpo.falta_algo(que, devuelta.motivo ?? '')));
  else if (caso === 'recordar_promesa' && promesa) lineas.push(p.cuerpo.recordar_promesa(que, hora(promesa.venceEn)));
  else if (caso === 'sin_respuesta') lineas.push(p.cuerpo.sin_respuesta(que, s.sinRespuesta));
  else lineas.push(p.cuerpo.primera_vez(que, textoDeDiaHablado(hoyLocal(s.creadaEn, d.zona))));
  // Lo devuelto se recuerda aunque el caso sea la promesa; y la promesa nueva, aunque el caso sea lo devuelto.
  if (caso === 'promesa_incumplida' && devuelta?.motivo) lineas.push(conPunto(p.faltaDeAntes(devuelta.motivo)));
  if (caso === 'falta_algo' && promesa) lineas.push(p.corregido(hora(promesa.venceEn)));
  if (d.limite && d.ficha.limiteTipo && d.ficha.limiteVigente) {
    const cuando = d.ficha.limiteTipo === 'dia' ? textoDeDiaHablado(d.ficha.limiteVigente) : hora(d.limite.venceEn);
    lineas.push(d.limite.vencido ? p.limiteVencido(cuando) : p.limite(cuando));
  }
  lineas.push(p.cierre[tono][caso]);
  return [p.saludo(s.contacto), '', ...lineas, '', p.despedida].join('\n');
}
