import { instanteDe } from '../../dominio/fechas';
import type { EntradaRegistro, TipoRegistro } from '../../compartido/tipos';

const MAXIMO = 60;

/**
 * Registro de diagnostico en memoria (apartado 12.6): codigos y tiempos, nunca datos del negocio.
 * Se pierde al salir del programa. Sirve para ver que respondio Windows a un aviso.
 */
export function crearRegistro(alAnotar: () => void = () => {}) {
  const entradas: EntradaRegistro[] = [];
  return {
    anotar(tipo: TipoRegistro, detalle: string | null = null, reloj: Date = new Date()): void {
      entradas.unshift({ en: instanteDe(reloj), tipo, detalle });
      if (entradas.length > MAXIMO) entradas.length = MAXIMO;
      alAnotar();
    },
    leer: (): EntradaRegistro[] => entradas.map((e) => ({ ...e })),
  };
}

export type Registro = ReturnType<typeof crearRegistro>;
