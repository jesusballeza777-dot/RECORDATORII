import type { ResultadoProbarAviso } from '../../compartido/tipos';
import type { AvisoPC, Salidas } from './notificador';
import type { Registro } from './registro';

/** Ficha ficticia fija: no existe en ninguna base. Solo sirve para el aviso de prueba. */
export const FICHA_DE_PRUEBA = '00000000-0000-4000-8000-000000000041';

export interface PiezasDePrueba {
  registro: Registro;
  mostrar: (a: AvisoPC, s: Salidas) => void;                 // mostrarEnPC del notificador
  abrirVentana: () => void;
  textos: { numero: string; motivos: string[] };
  esperar?: (fn: () => void, ms: number) => void;            // se sustituye en las pruebas
}

/**
 * H01.3: aviso de prueba con el mismo camino que usaran los avisos reales (21.12).
 * No guarda nada: es un diagnostico (ESTADO.md, contradiccion C2).
 * "Posponer" solo registra el clic, como pide la historia H01.3.
 */
export function crearPruebaDeAviso(p: PiezasDePrueba) {
  const esperar = p.esperar ?? ((fn, ms) => { setTimeout(fn, ms); });
  const atendidas = new Map<string, ResultadoProbarAviso>();   // R01: un mismo id no avisa dos veces

  const salidas: Salidas = {
    abrir: (clave) => { p.registro.anotar('abrir', clave); p.abrirVentana(); },
    posponer: (clave, minutos) => p.registro.anotar('posponer', `${clave} · ${minutos} min`),
    resultado: (_avisoIds, canal, error) => p.registro.anotar(canal, error ?? null),
    activacion: (d) => p.registro.anotar('activacion', JSON.stringify(d)),
  };

  function probar(operacionId: string, esperaSegundos: number): ResultadoProbarAviso {
    const previa = atendidas.get(operacionId);
    if (previa) return previa;
    const resultado: ResultadoProbarAviso = { esperaSegundos };
    atendidas.set(operacionId, resultado);
    p.registro.anotar('solicitado', `${esperaSegundos} s`);
    const lanzar = (): void => p.mostrar({
      avisoIds: ['prueba'], fichaId: FICHA_DE_PRUEBA, numero: p.textos.numero,
      motivos: p.textos.motivos, atrasado: false,
    }, salidas);
    if (esperaSegundos > 0) esperar(lanzar, esperaSegundos * 1000); else lanzar();
    return resultado;
  }

  return { salidas, probar };
}
