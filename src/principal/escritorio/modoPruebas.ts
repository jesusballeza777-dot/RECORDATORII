import { DateTime } from 'luxon';
import type { AvisoPC, Salidas } from './notificador';

/**
 * Banco de pruebas de los recorridos automaticos (18.4): reloj controlado y un "Windows" de mentira
 * que anota los avisos en lugar de mostrarlos. Solo existe al abrir desde el codigo con AXIOM_PRUEBAS=1;
 * el programa instalado nunca lo carga.
 */
export interface BancoDePruebas {
  reloj(): Date;
  mostrar(a: AvisoPC, s: Salidas): void;
  retirar(fichaId: string): void;
  conectar(despertar: () => void): void;
}

export function crearBancoDePruebas(zona: string): BancoDePruebas {
  let desfase = 0;                                              // ms sumados al reloj real
  let salidas: Salidas | null = null;
  let despertar: () => void = () => undefined;
  const estado = { avisos: [] as AvisoPC[], retirados: [] as string[], fallar: false };
  const reloj = (): Date => new Date(Date.now() + desfase);

  const banco = {
    estado,
    /** Pone el reloj en una hora local ("2027-01-04T08:00") y revisa, como al reanudar la PC. */
    poner(local: string): void { desfase = DateTime.fromISO(local, { zone: zona }).toMillis() - Date.now(); despertar(); },
    avanzar(minutos: number): void { desfase += minutos * 60_000; despertar(); },
    revisar(): void { despertar(); },
    /** Lo que haria Francisco sobre el aviso de Windows. */
    pulsar(clave: string, que: 'abrir' | 'posponer'): void {
      if (que === 'abrir') salidas?.abrir(clave); else salidas?.posponer(clave, 15);
    },
  };
  (globalThis as unknown as { axiomPruebas: typeof banco }).axiomPruebas = banco;

  return {
    reloj,
    mostrar(a, s) {
      salidas = s;
      estado.avisos.push(a);
      s.resultado(a.avisoIds, estado.fallar ? 'fallido' : 'enviado', estado.fallar ? 'NO_SOPORTADO' : undefined);
    },
    retirar(fichaId) { estado.retirados.push(fichaId); },
    conectar(fn) { despertar = fn; },
  };
}
