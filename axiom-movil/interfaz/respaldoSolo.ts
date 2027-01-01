// El respaldo de la semana, hecho sin preguntar: cifra todo con la contraseña guardada en el almacén seguro, comprueba
// que el archivo abre y lo deja en la carpeta elegida. Si algo falla lo anota (para no insistir en cada apertura) y
// devuelve el motivo; los datos no se tocan. No sube nada a ningún lado y nunca borra respaldos anteriores.
import { marcaDeArchivo } from "../dominio/fechas";
import type { Base } from "../datos/base";
import { guardarAjuste, leerAjustes } from "../datos/consultas";
import { exportar } from "../datos/respaldo";
import { abrir, cerrar } from "../nucleo/cofre";
import { nombreDeRespaldoAuto, type FalloDeRespaldo } from "../nucleo/respaldoAuto";
import { VERSION_DE_AXIOM } from "../nucleo/textos";
import { azar, guardarEnCarpeta } from "../nativo/archivos";
import { ahora as leerReloj } from "../nativo/reloj";
import { leerClaveDeRespaldo } from "../nativo/secreto";

export type RespaldoSolo = { ok: true; nombre: string } | { ok: false; fallo: FalloDeRespaldo };

export async function respaldarSolo(base: Base, zona: string): Promise<RespaldoSolo> {
  const fallar = (fallo: FalloDeRespaldo): RespaldoSolo => {
    const instante = leerReloj();
    guardarAjuste(base, "intentoDeRespaldo", instante, instante);
    guardarAjuste(base, "falloDeRespaldo", fallo, instante);
    return { ok: false, fallo };
  };
  try {
    const clave = leerClaveDeRespaldo();
    if (!clave) return fallar("clave");
    const carpeta = leerAjustes(base).carpetaDeRespaldo;
    if (!carpeta) return fallar("carpeta");
    const instante = leerReloj();
    const original = JSON.stringify(exportar(base, instante, zona, VERSION_DE_AXIOM));
    const texto = await cerrar(original, clave, azar, instante);
    // Igual que el respaldo a mano: antes de entregarlo se vuelve a abrir; si no regresa idéntico, no se entrega.
    if ((await abrir(texto, clave)).texto !== original) return fallar("otro");
    const r = await guardarEnCarpeta(carpeta, nombreDeRespaldoAuto(marcaDeArchivo(instante, zona)), texto);
    if (!r.ok) return fallar("carpeta");
    guardarAjuste(base, "ultimoRespaldo", instante, instante);
    guardarAjuste(base, "intentoDeRespaldo", "", instante);
    guardarAjuste(base, "falloDeRespaldo", "", instante);
    return { ok: true, nombre: r.nombre };
  } catch {
    try {
      return fallar("otro");
    } catch {
      return { ok: false, fallo: "otro" };
    }
  }
}
