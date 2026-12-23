import { aMilisegundos, localAUTC } from '../../dominio/fechas';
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
  /** Lo que en el programa instalado contesta Windows: inicio de sesion y el dialogo de carpetas. */
  simulacion: { inicioConWindows: boolean | null; carpetaElegida: string | null; archivoElegido: string | null };
}

export function crearBancoDePruebas(zona: string): BancoDePruebas {
  // ms sumados al reloj real. AXIOM_RELOJ ("2027-01-04T08:00") fija la hora desde el primer instante del arranque.
  const desfaseDe = (local: string): number => aMilisegundos(localAUTC(local, zona)) - Date.now();
  let desfase = process.env.AXIOM_RELOJ ? desfaseDe(process.env.AXIOM_RELOJ) : 0;
  let salidas: Salidas | null = null;
  let despertar: () => void = () => undefined;
  const simulacion = { inicioConWindows: null as boolean | null, carpetaElegida: null as string | null, archivoElegido: null as string | null };
  const estado = { avisos: [] as AvisoPC[], retirados: [] as string[], fallar: false, simulacion };
  const reloj = (): Date => new Date(Date.now() + desfase);

  // Las ordenes de la prueba llegan por el inspector y pueden caer a media consulta de la base.
  // Por eso cada una espera a que el programa termine lo que esta haciendo (setImmediate).
  const enCalma = (hacer: () => void): Promise<void> =>
    new Promise((listo, fallo) => setImmediate(() => { try { hacer(); listo(); } catch (e) { fallo(e as Error); } }));

  const banco = {
    estado,
    /** Pone el reloj en una hora local ("2027-01-04T08:00") y revisa, como al reanudar la PC. */
    poner: (local: string) => enCalma(() => { desfase = desfaseDe(local); despertar(); }),
    avanzar: (minutos: number) => enCalma(() => { desfase += minutos * 60_000; despertar(); }),
    /** El tiempo pasa sin que nadie revise ni avise a las pantallas (una ventana que se quedo abierta). */
    pasar: (minutos: number) => enCalma(() => { desfase += minutos * 60_000; }),
    revisar: () => enCalma(() => despertar()),
    /** Lo que haria Francisco sobre el aviso de Windows. */
    pulsar: (clave: string, que: 'abrir' | 'posponer') => enCalma(() => {
      if (que === 'abrir') salidas?.abrir(clave); else salidas?.posponer(clave, 15);
    }),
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
    simulacion,
  };
}
