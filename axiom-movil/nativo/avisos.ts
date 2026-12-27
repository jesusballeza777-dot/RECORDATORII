// Avisos en el teléfono. Primero se guarda la intención (datos/ordenes.ts); aquí solo se cumple lo que ya quedó guardado.
import { Platform } from "react-native";
import * as N from "expo-notifications";
import { conciliar, enFila, textoDeAviso, type Telefono } from "../datos/conciliar";
import { fichaDeAviso, fichaPorId } from "../datos/consultas";
import type { Base } from "../datos/base";
import { ahora } from "./reloj";

const CANAL = "avisos";

N.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export type PermisoDeAvisos = "concedido" | "denegado" | "sin_preguntar";

export async function permisoDeAvisos(): Promise<PermisoDeAvisos> {
  const p = await N.getPermissionsAsync();
  return p.granted ? "concedido" : p.canAskAgain ? "sin_preguntar" : "denegado";
}

async function asegurarPermiso(): Promise<void> {
  if (Platform.OS === "android")
    await N.setNotificationChannelAsync(CANAL, {
      name: "Mis recordatorios",
      importance: N.AndroidImportance.HIGH,
      // En la pantalla bloqueada el sistema oculta el contenido si así lo pide el teléfono.
      lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE,
    });
  if ((await N.getPermissionsAsync()).granted) return;
  if (!(await N.requestPermissionsAsync()).granted) throw new Error("Sin permiso de notificaciones");
}

const telefono: Telefono = {
  programados: async () => (await N.getAllScheduledNotificationsAsync()).map((n) => n.identifier),
  async programar({ id, instante, ficha, ocultar }) {
    await asegurarPermiso();
    const fecha = new Date(instante);
    if (fecha.getTime() <= Date.now()) throw new Error("La hora ya pasó");
    const texto = textoDeAviso(ficha, ocultar);
    await N.scheduleNotificationAsync({
      identifier: id,
      content: { title: texto.titulo, body: texto.cuerpo, data: { aviso: id, ficha: ficha?.id ?? null } },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: fecha, channelId: CANAL },
    });
  },
  retirar: (id) => N.cancelScheduledNotificationAsync(id),
};

const filas = new WeakMap<Base, () => Promise<void>>();

/**
 * Deja el teléfono igual que la cola guardada. Se llama al abrir, al volver al frente, cuando cambia el día o la zona
 * y después de cada cambio. Las llamadas se forman en fila: nunca corren dos a la vez.
 */
export function conciliarAvisos(b: Base): Promise<void> {
  let fila = filas.get(b);
  if (!fila) filas.set(b, (fila = enFila(() => conciliar(b, telefono, ahora))));
  return fila();
}

/** De un aviso tocado a su ficha. Entiende también los avisos que dejó el piloto (traían `id`). */
function fichaDe(b: Base, r: N.NotificationResponse | null): string | null {
  const datos = r?.notification.request.content.data as Record<string, unknown> | undefined;
  const clave = r?.notification.request.identifier;
  const directa = typeof datos?.ficha === "string" ? datos.ficha : typeof datos?.id === "string" ? datos.id : null;
  const id = directa ?? (clave ? fichaDeAviso(b, clave) : null);
  return id && fichaPorId(b, id) ? id : null;
}

/**
 * Tocar un aviso abre su ficha, también si la app estaba cerrada. No cambia nada: ver un aviso no es atenderlo.
 * Devuelve cómo dejar de escuchar.
 */
export function alTocarAviso(b: Base, abrir: (ficha: string) => void): () => void {
  const inicial = fichaDe(b, N.getLastNotificationResponse());
  if (inicial) {
    N.clearLastNotificationResponse();
    abrir(inicial);
  }
  const sub = N.addNotificationResponseReceivedListener((r) => {
    const id = fichaDe(b, r);
    N.clearLastNotificationResponse();
    if (id) abrir(id);
  });
  return () => sub.remove();
}
