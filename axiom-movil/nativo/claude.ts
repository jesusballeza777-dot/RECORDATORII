// La única puerta de Nemi hacia internet: la API de Claude (Anthropic). Solo existe en la variante «nube»; la variante
// «local» se compila sin permiso de internet y aquí se contesta «sin_red» sin intentar nada.
// Nada sale si el dueño no encendió Claude en Ajustes y no guardó su llave. No hay telemetría ni otro destino.
import type { Contestacion, Llamar } from "../nucleo/orquesta";
import type { Modelo } from "../nucleo/modelos";
import { cabecerasDe, cuerpoDe, cuerpoDeLectura, DIRECCION_DE_CLAUDE, leerContestacion, type ArchivoParaLeer } from "../nucleo/peticion";
import { variante } from "./diagnostico";
import { leerLlaveDeClaude } from "./secreto";

/** false en la variante sin internet: ahí Claude no se puede encender. */
export const hayInternetEnEstaInstalacion = (): boolean => variante() !== "local";

async function enviar(llave: string, modelo: Modelo, cuerpo: (minimo: boolean) => Record<string, unknown>, plazo: number): Promise<Contestacion> {
  if (!hayInternetEnEstaInstalacion()) return { ok: false, motivo: "sin_red" };
  const intento = async (minimo: boolean): Promise<Contestacion> => {
    const control = new AbortController();
    const corte = setTimeout(() => control.abort(), Math.max(1000, plazo));
    try {
      const r = await fetch(DIRECCION_DE_CLAUDE, { method: "POST", headers: cabecerasDe(llave, modelo, minimo), body: JSON.stringify(cuerpo(minimo)), signal: control.signal });
      let json: unknown = null;
      try {
        json = await r.json();
      } catch {
        json = null;
      }
      return leerContestacion(r.status, json);
    } catch {
      return { ok: false, motivo: control.signal.aborted ? "tiempo" : "sin_red" };
    } finally {
      clearTimeout(corte);
    }
  };
  const primero = await intento(false);
  // Si la API no aceptó algo opcional del cuerpo, se intenta una sola vez con lo mínimo.
  return !primero.ok && primero.motivo === "pedido" ? intento(true) : primero;
}

/** Una vuelta de plática. Sin llave guardada no se intenta. */
export const llamarAClaude: Llamar = (l) => {
  const llave = leerLlaveDeClaude();
  if (!llave) return Promise.resolve({ ok: false, motivo: "llave" });
  return enviar(llave, l.modelo, (minimo) => cuerpoDe(l, minimo), l.plazo);
};

/** Copia a texto un PDF o una foto. Solo se llama después de que la persona aprobó mandar ese papel. */
export function leerConClaude(archivo: ArchivoParaLeer, modelo: Modelo, plazo: number): Promise<Contestacion> {
  const llave = leerLlaveDeClaude();
  if (!llave) return Promise.resolve({ ok: false, motivo: "llave" });
  return enviar(llave, modelo, (minimo) => cuerpoDeLectura(modelo, archivo, minimo), plazo);
}

/** Prueba una llave con la pregunta más chica posible (cuesta una fracción de centavo). No la guarda. */
export function probarLlave(llave: string): Promise<Contestacion> {
  const modelo: Modelo = "claude-haiku-5-5";
  return enviar(llave, modelo, (minimo) => cuerpoDe({ modelo, sistema: "Contesta solo con la palabra: listo", mensajes: [{ role: "user", content: "¿Listo?" }], herramientas: [], salidaMaxima: 64, esfuerzo: "low", plazo: 20_000 }, minimo), 20_000);
}
