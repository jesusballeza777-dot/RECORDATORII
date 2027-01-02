// Lo que «Haz que tus avisos lleguen» le pide al teléfono: abrir un ajuste del sistema y encargar el aviso de prueba.
import { Linking, Platform } from "react-native";
import Constants from "expo-constants";
import * as N from "expo-notifications";
import { ID_DE_PRUEBA, TEXTO_DE_PRUEBA, type DestinoDeAjuste } from "../nucleo/llegada";

const CANAL = "avisos";

/** Abre el ajuste pedido. Si ese teléfono no lo tiene, abre los ajustes de Nemi. false = no se pudo abrir nada. */
export async function abrirAjuste(destino: DestinoDeAjuste): Promise<boolean> {
  try {
    if (Platform.OS === "android") {
      const paquete = Constants.expoConfig?.android?.package;
      if (destino === "bateria") return await Linking.sendIntent("android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS").then(() => true);
      if (destino === "avisos" && paquete) return await Linking.sendIntent("android.settings.APP_NOTIFICATION_SETTINGS", [{ key: "android.provider.extra.APP_PACKAGE", value: paquete }]).then(() => true);
    }
    await Linking.openSettings();
    return true;
  } catch {
    try {
      await Linking.openSettings();
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Encarga el aviso de prueba. Solo contesta «sí» cuando el teléfono lo tiene en su lista: aceptar la orden no basta.
 * Lanza un error con el motivo si no hay permiso o si el teléfono no lo confirmó.
 */
export async function programarPrueba(instante: string): Promise<void> {
  if (Platform.OS === "android") await N.setNotificationChannelAsync(CANAL, { name: "Mis recordatorios", importance: N.AndroidImportance.HIGH, lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE });
  if (!(await N.getPermissionsAsync()).granted && !(await N.requestPermissionsAsync()).granted) throw new Error("Sin permiso de notificaciones");
  const fecha = new Date(instante);
  if (fecha.getTime() <= Date.now()) throw new Error("La hora ya pasó");
  await N.cancelScheduledNotificationAsync(ID_DE_PRUEBA).catch(() => undefined);
  await N.scheduleNotificationAsync({
    identifier: ID_DE_PRUEBA,
    content: { title: TEXTO_DE_PRUEBA.titulo, body: TEXTO_DE_PRUEBA.cuerpo, data: { aviso: ID_DE_PRUEBA } },
    trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: fecha, channelId: CANAL },
  });
  if (!(await N.getAllScheduledNotificationsAsync()).some((n) => n.identifier === ID_DE_PRUEBA)) throw new Error("El teléfono no confirmó el aviso.");
}

/** ¿El aviso de prueba está a la vista en la barra de avisos? true = llegó seguro. false = no se sabe (pudo descartarse). */
export async function pruebaALaVista(): Promise<boolean> {
  try {
    return (await N.getPresentedNotificationsAsync()).some((n) => n.request.identifier === ID_DE_PRUEBA);
  } catch {
    return false;
  }
}
