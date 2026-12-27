import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet as S,
  TextInput,
  ScrollView,
  Platform,
  PermissionsAndroid,
  Alert,
  KeyboardAvoidingView,
  AppState,
  StatusBar,
} from "react-native";
import { SafeAreaView, SafeAreaProvider } from "react-native-safe-area-context";
import {
  Mic,
  CalendarDays,
  Target,
  Sun,
  Plus,
  Circle,
  CheckCircle2,
  AudioLines,
  Trophy,
} from "lucide-react-native";
import { openDatabaseSync } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import * as N from "expo-notifications";
import { EntityTypes } from "expo-calendar";
import * as Cal from "expo-calendar/next";
import {
  ExpoSpeechRecognitionModule as Voz,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";
import {
  altaDirecta,
  ejecutar,
  leer,
  preparar,
  interpretar,
  porcentaje,
  detalle,
  type Ficha,
  type Captura,
} from "./motor";
import {
  hoyLocal,
  instanteDe,
  horaLocal,
  inicioDelDia,
  sumarDias,
  textoDeDiaCompleto,
  diaValido,
} from "./dominio/fechas";
import { huecoLibre } from "./dominio/agenda";
import { aHora, aMinutosDelDia } from "./dominio/calculos";
import { nombreNormalizado } from "./dominio/texto";
const db = openDatabaseSync("personal-piloto-v1.db");
preparar(db);
const ahora = () => instanteDe(new Date());
const tinta = "#14273B",
  menta = "#B8F4D3",
  verde = "#11674F",
  suave = "#536579";
const s = S.create({
  fondo: { backgroundColor: "#F3F6F7", flex: 1 },
  pagina: { padding: 20, gap: 15, paddingBottom: 65 },
  marca: { fontSize: 12, fontWeight: "800", letterSpacing: 2, color: verde },
  titulo: { color: tinta, fontSize: 32, fontWeight: "800", letterSpacing: -1 },
  h: { color: tinta, fontSize: 19, fontWeight: "700" },
  txt: { color: suave, fontSize: 15, lineHeight: 22 },
  linea: { flexDirection: "row", gap: 11, alignItems: "center" },
  panel: { borderRadius: 21, padding: 17, gap: 10, backgroundColor: "white" },
  boton: {
    backgroundColor: tinta,
    minHeight: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  campo: {
    padding: 13,
    borderWidth: 1,
    borderColor: "#C6D2D9",
    borderRadius: 13,
    fontSize: 16,
    color: tinta,
    backgroundColor: "white",
    minHeight: 49,
  },
  pie: {
    flexDirection: "row",
    backgroundColor: "white",
    padding: 7,
    alignItems: "center",
    justifyContent: "space-around",
  },
  tab: {
    padding: 6,
    alignItems: "center",
    gap: 4,
    minWidth: 60,
    minHeight: 54,
    justifyContent: "center",
  },
});
const Boton = ({
  t,
  fn,
  claro = false,
}: {
  t: string;
  fn: () => void;
  claro?: boolean;
}) => (
  <Pressable
    accessibilityRole="button"
    onPress={fn}
    style={({ pressed }) => [
      s.boton,
      claro && { backgroundColor: menta },
      { opacity: pressed ? 0.65 : 1 },
    ]}
  >
    <Text
      style={{
        fontSize: 16,
        fontWeight: "700",
        color: claro ? tinta : "white",
      }}
    >
      {t}
    </Text>
  </Pressable>
);
const Barra = ({
  p,
  oscura = false,
}: {
  p: number | null;
  oscura?: boolean;
}) => (
  <View
    accessible
    accessibilityLabel={
      p === null ? "Sin datos" : Math.floor(p / 100) + " por ciento"
    }
    style={{
      height: 9,
      borderRadius: 6,
      backgroundColor: oscura ? "#3A4F63" : "#E2E9ED",
    }}
  >
    <View
      style={{
        height: 9,
        borderRadius: 6,
        backgroundColor: oscura ? menta : verde,
        width: `${(p ?? 0) / 100}%`,
      }}
    />
  </View>
);
const avisoError = () =>
  Alert.alert(
    "No se pudo guardar",
    "Verifica los datos y vuelve a intentarlo.",
  );
N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
async function notificar(id: string, fecha: string) {
  if (Platform.OS === "android")
    await N.setNotificationChannelAsync("avisos", {
      name: "Mis recordatorios",
      importance: N.AndroidImportance.HIGH,
    });
  if (
    !(await N.getPermissionsAsync()).granted &&
    !(await N.requestPermissionsAsync()).granted
  )
    throw Error();
  const date = new Date(fecha);
  if (date.getTime() <= Date.now()) throw Error();
  await N.scheduleNotificationAsync({
    identifier: id,
    content: {
      title: "AXIOM",
      body: "Tienes un pendiente por revisar.",
      data: { id },
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date,
      channelId: "avisos",
    },
  });
}
const tabs = ["Hoy", "Agenda", "Asistente", "Metas", "Logros"] as const;
type Tab = (typeof tabs)[number];
function Principal() {
  const [tab, ponerTab] = useState<Tab>("Hoy"),
    [datos, refrescar] = useState(() => leer(db)),
    [instante, reloj] = useState(ahora);
  const zona =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Monterrey";
  const hoy = hoyLocal(instante, zona),
    [texto, escribir] = useState(""),
    [oyendo, escucha] = useState(false);
  const [borrador, ver] = useState<
      (Captura & { id: string; zona: string; hoy: string }) | null
    >(null),
    [motivo, decir] = useState(""),
    [meta, elegir] = useState<string | null>(null);
  const [nombre, nom] = useState(""),
    [unidad, uni] = useState(""),
    [fin, objetivo] = useState(""),
    [corte, fecha] = useState(""),
    [form, mostrar] = useState(false);
  const [totales, valores] = useState<Record<string, string>>({}),
    [calendarios, listar] = useState<{ id: string; title: string }[]>([]);
  const [agenda, ponerAgenda] = useState<{
    dia: string;
    zona: string;
    nombre: string;
    tramos: { inicio: number; fin: number }[];
  } | null>(null);
  const [calMsg, info] = useState(""),
    [respuesta, responder] = useState("");
  const [ultimo, reciente] = useState("");
  const bloqueo = useRef(false),
    scroll = useRef<ScrollView>(null),
    activo = useRef(false);
  const actualizar = () => {
    refrescar(leer(db));
    reloj(ahora());
  };
  function ir(t: Tab) {
    if (t !== "Asistente" && activo.current) {
      activo.current = false;
      Voz.abort();
      escucha(false);
    }
    ponerTab(t);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  useEffect(() => {
    const relojId = setInterval(() => reloj(ahora()), 15000);
    const sub = AppState.addEventListener("change", (v) => {
      if (v === "active") actualizar();
      else if (v === "background") {
        ponerAgenda(null);
        listar([]);
        if (activo.current) {
          activo.current = false;
          Voz.abort();
          escucha(false);
        }
      }
    });
    const n = N.addNotificationResponseReceivedListener(() => {
      actualizar();
      ir("Hoy");
    });
    return () => {
      clearInterval(relojId);
      sub.remove();
      n.remove();
    };
  }, []);
  const dia = datos.fichas.filter((f) => f.dia === hoy),
    hechas = dia.filter((f) => f.hecha).length;
  const activas = datos.fichas.filter((f) => !f.hecha && f.dia <= hoy);
  function analizar(t: string, voz = false) {
    const a = ahora(),
      p = interpretar(t, a, zona);
    ver(null);
    decir("");
    escribir(t);
    if (p.tipo === "duda") decir(p.mensaje);
    if (
      voz &&
      !meta &&
      p.tipo === "alta" &&
      altaDirecta(t, p, datos.fichas, hoyLocal(a, zona))
    ) {
      const id = randomUUID();
      try {
        ejecutar(db, id, { ...p, meta: null }, a);
        actualizar();
        reciente(id);
        ir("Hoy");
        responder("Guardado en Hoy · " + p.titulo);
        escribir("");
        return;
      } catch {
        decir("No se pudo guardar automáticamente. Revisa la captura.");
      }
    }
    if (p.tipo === "alta")
      ver({ ...p, id: randomUUID(), zona, hoy: hoyLocal(a, zona) });
    if (p.tipo === "hoy") {
      responder(
        dia.length
          ? "Hoy te quedan " +
              (dia.length - hechas) +
              " de " +
              dia.length +
              " pendientes."
          : "Hoy no tienes pendientes planeados.",
      );
      ir("Hoy");
    }
    if (p.tipo === "metas") {
      responder(
        "Tienes " +
          datos.metas.length +
          " metas y " +
          datos.metas.filter((m) => porcentaje(m) === 10000).length +
          " logradas.",
      );
      ir("Metas");
    }
  }
  useSpeechRecognitionEvent("result", (ev) => {
    if (activo.current && ev.isFinal && ev.results[0]) {
      activo.current = false;
      escucha(false);
      analizar(ev.results[0].transcript, true);
    }
  });
  useSpeechRecognitionEvent("end", () => {
    activo.current = false;
    escucha(false);
  });
  useSpeechRecognitionEvent("error", () => {
    if (activo.current)
      decir(
        "No se entendió el dictado. Revisa el idioma sin conexión o usa el teclado.",
      );
    activo.current = false;
    escucha(false);
  });
  async function dictar() {
    if (activo.current) {
      Voz.stop();
      return;
    }
    try {
      if (
        (Platform.OS === "android" && Number(Platform.Version) < 33) ||
        !Voz.supportsOnDeviceRecognition()
      )
        return decir(
          "Este equipo no ofrece dictado local compatible. Puedes escribir.",
        );
      if (!(await Voz.requestPermissionsAsync()).granted)
        return decir("Sin permiso de voz. Usa el teclado.");
      ver(null);
      decir("");
      activo.current = true;
      escucha(true);
      Voz.start({
        lang: "es-MX",
        requiresOnDeviceRecognition: true,
        continuous: false,
        interimResults: false,
      });
    } catch {
      activo.current = false;
      escucha(false);
      decir("Voz no disponible. Usa texto.");
    }
  }
  async function canal(id: string, utc: string, quitar = false) {
    let ok = false;
    try {
      if (quitar) await N.cancelScheduledNotificationAsync(id);
      else await notificar(id, utc);
      ok = true;
    } catch {}
    try {
      const actual = leer(db).fichas.find((f) => f.id === id);
      if (actual?.hecha && !quitar && ok)
        await N.cancelScheduledNotificationAsync(id);
      if (!quitar && !actual?.hecha)
        ejecutar(
          db,
          randomUUID(),
          { tipo: "canal", id, valor: ok ? "programado" : "falló" },
          ahora(),
        );
      actualizar();
    } catch {
      ok = false;
    }
    if (!ok)
      Alert.alert(
        "El pendiente quedó guardado",
        quitar
          ? "No se confirmó la cancelación del aviso."
          : "No se pudo programar el aviso. Revisa permisos y hora.",
      );
  }
  function guardar() {
    if (!borrador || bloqueo.current) return;
    const b = borrador;
    if (
      b.hoy !== hoyLocal(ahora(), zona) ||
      b.zona !== zona ||
      (b.aviso && b.aviso <= ahora())
    ) {
      ver(null);
      decir("Cambió la fecha, zona u hora. Vuelve a interpretar.");
      return;
    }
    const alta = () => {
      if (bloqueo.current) return;
      bloqueo.current = true;
      try {
        ejecutar(
          db,
          b.id,
          { tipo: "alta", titulo: b.titulo, dia: b.dia, aviso: b.aviso, meta },
          ahora(),
        );
        actualizar();
        reciente("");
        escribir("");
        ver(null);
        elegir(null);
        ir(b.dia === hoy ? "Hoy" : "Agenda");
        responder("Guardado · " + b.titulo + " · " + b.dia);
        if (b.aviso) void canal(b.id, b.aviso);
      } catch {
        avisoError();
      } finally {
        bloqueo.current = false;
      }
    };
    if (
      datos.fichas.some(
        (f) =>
          f.dia === b.dia &&
          nombreNormalizado(f.titulo) === nombreNormalizado(b.titulo),
      )
    )
      Alert.alert("Ya tienes uno parecido", b.titulo, [
        { text: "Volver" },
        { text: "Crear otro", onPress: alta },
      ]);
    else alta();
  }
  function cambiar(f: Ficha) {
    try {
      ejecutar(
        db,
        randomUUID(),
        { tipo: f.hecha ? "abrir" : "cerrar", id: f.id },
        ahora(),
      );
      actualizar();
      if (f.id === ultimo) reciente("");
      responder("");
      if (f.aviso && f.aviso > ahora()) void canal(f.id, f.aviso, !f.hecha);
    } catch {
      avisoError();
    }
  }
  function nuevaMeta() {
    try {
      if (diaValido(corte) < hoy || !/^\d+$/.test(fin)) throw Error();
      ejecutar(
        db,
        randomUUID(),
        { tipo: "meta", nombre, unidad, fin: Number(fin), corte },
        ahora(),
      );
      nom("");
      uni("");
      objetivo("");
      fecha("");
      mostrar(false);
      actualizar();
      responder("");
    } catch {
      Alert.alert(
        "Revisa la meta",
        "Indica nombre, unidad, una cantidad entera positiva y fecha futura o de hoy en formato AAAA-MM-DD.",
      );
    }
  }
  async function conectar() {
    ponerAgenda(null);
    listar([]);
    info("");
    try {
      const permiso =
        Platform.OS === "android"
          ? (await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.READ_CALENDAR,
            )) === "granted"
          : (await Cal.requestCalendarPermissions()).granted;
      if (!permiso)
        return info("Sin permiso. Tus pendientes siguen disponibles.");
      const cs = await Cal.getCalendars(EntityTypes.EVENT);
      listar(cs.map((c) => ({ id: c.id, title: c.title })));
      info(
        cs.length
          ? "Elige un calendario para ver sus horarios."
          : "Sin calendarios visibles.",
      );
    } catch {
      info("No se pudo leer el calendario del dispositivo.");
    }
  }
  async function consultar(c: { id: string; title: string }) {
    ponerAgenda(null);
    info("Leyendo horarios…");
    try {
      const ini = Date.parse(inicioDelDia(hoy, zona)),
        fin = Date.parse(inicioDelDia(sumarDias(hoy, 1), zona));
      const eventos = await Cal.listEvents(
        [c.id],
        new Date(ini),
        new Date(fin),
      );
      const tramos = eventos
        .filter((e) => e.availability !== "free" && e.status !== "canceled")
        .map((e) => {
          const a = new Date(e.startDate),
            b = new Date(e.endDate);
          return {
            inicio:
              e.allDay || a.getTime() <= ini
                ? 0
                : aMinutosDelDia(horaLocal(instanteDe(a), zona)),
            fin:
              e.allDay || b.getTime() >= fin
                ? 1440
                : aMinutosDelDia(horaLocal(instanteDe(b), zona)),
          };
        })
        .filter((t) => t.inicio < t.fin)
        .sort((a, b) => a.inicio - b.inicio);
      ponerAgenda({ dia: hoy, zona, nombre: c.title, tramos });
      info("");
      listar([]);
    } catch {
      info("No pude consultar hoy. Prueba de nuevo.");
    }
  }
  const actual = agenda?.dia === hoy && agenda.zona === zona ? agenda : null;
  const hueco = actual
    ? huecoLibre(
        { inicio: 420, fin: 1320 },
        actual.tramos,
        30,
        aMinutosDelDia(horaLocal(instante, zona)) + 1,
      )
    : null;
  const fila = (f: Ficha) => (
    <View style={s.panel} key={f.id}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: !!f.hecha }}
        onPress={() => cambiar(f)}
        style={[s.linea, { minHeight: 48 }]}
      >
        {f.hecha ? <CheckCircle2 color={verde} /> : <Circle color={suave} />}
        <View style={{ flex: 1 }}>
          <Text
            style={[
              s.h,
              { fontSize: 17 },
              !!f.hecha && { textDecorationLine: "line-through", color: suave },
            ]}
          >
            {f.titulo}
          </Text>
          <Text style={s.txt}>
            {f.dia === hoy ? "Hoy" : f.dia}
            {f.meta
              ? " · " + datos.metas.find((m) => m.id === f.meta)?.nombre
              : ""}
            {f.aviso && !f.hecha
              ? " · " +
                horaLocal(f.aviso, zona) +
                " · " +
                (f.aviso <= instante ? "hora pasada" : f.canal)
              : ""}
          </Text>
        </View>
      </Pressable>
      {!!f.aviso &&
        !f.hecha &&
        f.aviso > instante &&
        f.canal !== "programado" && (
          <Boton
            claro
            t="Reintentar aviso"
            fn={() => void canal(f.id, f.aviso!)}
          />
        )}
    </View>
  );
  return (
    <SafeAreaView style={s.fondo}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.pagina}
        >
          <View style={[s.linea, { justifyContent: "space-between" }]}>
            <Text style={s.marca}>AXIOM / PERSONAL</Text>
            <Pressable
              accessibilityLabel="Nuevo pendiente"
              onPress={() => {
                ir("Asistente");
                responder("");
              }}
              style={[
                s.tab,
                { backgroundColor: menta, borderRadius: 20, minHeight: 44 },
              ]}
            >
              <Plus size={23} color={tinta} />
            </Pressable>
          </View>
          <Text style={s.titulo}>{tab}</Text>
          {!!respuesta && (
            <Pressable onPress={() => responder("")}>
              <Text style={[s.txt, { color: verde }]}>{respuesta} ×</Text>
            </Pressable>
          )}
          {tab === "Hoy" && (
            <>
              <View
                style={[
                  s.panel,
                  { backgroundColor: tinta, padding: 22, gap: 15 },
                ]}
              >
                <Text style={[s.txt, { color: menta }]}>
                  {textoDeDiaCompleto(hoy)}
                </Text>
                <Text style={[s.h, { color: "white", fontSize: 26 }]}>
                  {dia.length
                    ? hechas + " de " + dia.length + " completados"
                    : "Día por planear"}
                </Text>
                <Barra
                  oscura
                  p={dia.length ? (10000 * hechas) / dia.length : null}
                />
                <Boton claro t="Agregar pendiente" fn={() => ir("Asistente")} />
              </View>
              {!!ultimo &&
                datos.fichas.some((f) => f.id === ultimo && !f.hecha) && (
                  <Boton
                    claro
                    t="Deshacer último dictado"
                    fn={() => {
                      try {
                        ejecutar(
                          db,
                          randomUUID(),
                          { tipo: "deshacer", id: ultimo },
                          ahora(),
                        );
                        reciente("");
                        actualizar();
                        responder("Dictado deshecho");
                      } catch {
                        avisoError();
                      }
                    }}
                  />
                )}
              <Text style={s.h}>Por hacer</Text>
              {!activas.length && (
                <Text style={s.txt}>
                  Sin pendientes abiertos para hoy o días anteriores.
                </Text>
              )}
              {activas.map(fila)}
              {!!hechas && <Text style={s.h}>Completados del plan de hoy</Text>}
              {dia.filter((f) => f.hecha).map(fila)}
            </>
          )}
          {tab === "Asistente" && (
            <>
              <Text style={s.txt}>
                Di “Agrega a mis pendientes de hoy…” para guardar una acción
                simple al instante. Puedes deshacerla. Revisa los demás dictados
                antes de guardar.
              </Text>
              <Pressable
                onPress={dictar}
                style={{
                  alignSelf: "center",
                  padding: 24,
                  backgroundColor: oyendo ? tinta : menta,
                  borderRadius: 90,
                }}
                accessibilityLabel={oyendo ? "Terminar dictado" : "Dictar"}
              >
                {oyendo ? (
                  <AudioLines size={42} color={menta} />
                ) : (
                  <Mic size={42} color={tinta} />
                )}
              </Pressable>
              <Text style={[s.txt, { textAlign: "center" }]}>
                {oyendo ? "Escuchando…" : "Voz local · Español de México"}
              </Text>
              <TextInput
                style={[s.campo, { minHeight: 86 }]}
                multiline
                placeholderTextColor={suave}
                placeholder="Agrega a mis pendientes de hoy llamar a mamá"
                value={texto}
                onChangeText={(t) => {
                  escribir(t);
                  ver(null);
                  decir("");
                }}
              />
              {!!motivo && <Text style={s.txt}>{motivo}</Text>}
              {borrador ? (
                <View style={s.panel}>
                  <Text style={s.marca}>VISTA PREVIA</Text>
                  <Text style={s.h}>{borrador.titulo}</Text>
                  <Text style={s.txt}>{detalle(borrador, zona)}</Text>
                  {!!datos.metas.length && (
                    <>
                      <Text style={s.txt}>Vincular meta · Opcional</Text>
                      {datos.metas.map((m) => (
                        <Boton
                          key={m.id}
                          claro={meta === m.id}
                          t={(meta === m.id ? "✓ " : "") + m.nombre}
                          fn={() => elegir(meta === m.id ? null : m.id)}
                        />
                      ))}
                    </>
                  )}
                  <Boton
                    t={
                      borrador.dia === hoy
                        ? "Guardar en Hoy"
                        : "Guardar en Agenda"
                    }
                    fn={guardar}
                  />
                </View>
              ) : (
                <Boton t="Interpretar" fn={() => analizar(texto)} />
              )}
              <Text style={s.h}>Prueba una frase</Text>
              {[
                "¿Qué tengo hoy?",
                "¿Cómo voy con mis metas?",
                "Recuérdame en 20 minutos leer",
                "Agrega a mis pendientes de hoy caminar 30 minutos",
              ].map((t) => (
                <Pressable style={s.panel} key={t} onPress={() => analizar(t)}>
                  <Text style={s.txt}>{t}</Text>
                </Pressable>
              ))}
            </>
          )}
          {tab === "Agenda" && (
            <>
              <View style={s.panel}>
                <Text style={s.h}>Tu calendario de hoy</Text>
                <Text style={s.txt}>
                  Consulta los horarios de un calendario del teléfono. Solo
                  lectura, sin guardar títulos. Se actualiza al consultar.
                </Text>
                <Boton
                  t={actual ? "Actualizar o cambiar" : "Consultar calendario"}
                  fn={conectar}
                />
                {!!calMsg && <Text style={s.txt}>{calMsg}</Text>}
                {calendarios.map((c) => (
                  <Boton claro t={c.title} fn={() => consultar(c)} key={c.id} />
                ))}
                {actual && (
                  <>
                    <Text style={s.marca}>{actual.nombre}</Text>
                    {actual.tramos.map((o, i) => (
                      <Text key={i} style={s.txt}>
                        {aHora(o.inicio)} –{" "}
                        {o.fin === 1440 ? "24:00" : aHora(o.fin)} Ocupado
                      </Text>
                    ))}
                    <Text style={s.h}>
                      {hueco
                        ? "30 min libres · " +
                          aHora(hueco.inicio) +
                          " – " +
                          aHora(hueco.fin)
                        : "Sin hueco de 30 min hasta las 22:00"}
                    </Text>
                    <Text style={s.txt}>
                      Estimación entre 07:00 y 22:00, solo con este calendario.
                    </Text>
                    <Boton
                      claro
                      t="Ocultar horarios"
                      fn={() => ponerAgenda(null)}
                    />
                  </>
                )}
              </View>
              <Text style={s.h}>Pendientes abiertos</Text>
              {datos.fichas.filter((f) => !f.hecha).map(fila)}
              {!datos.fichas.some((f) => !f.hecha) && (
                <Text style={s.txt}>Tu lista está vacía.</Text>
              )}
            </>
          )}
          {tab === "Metas" && (
            <>
              <Boton
                t={form ? "Cerrar formulario" : "+ Crear meta"}
                fn={() => mostrar(!form)}
              />
              {form && (
                <View style={s.panel}>
                  <Text style={s.h}>Desde cero hasta tu objetivo</Text>
                  <TextInput
                    style={s.campo}
                    placeholderTextColor={suave}
                    placeholder="Nombre de la meta"
                    maxLength={64}
                    value={nombre}
                    onChangeText={nom}
                  />
                  <TextInput
                    style={s.campo}
                    placeholderTextColor={suave}
                    placeholder="Unidad, por ejemplo páginas"
                    value={unidad}
                    maxLength={24}
                    onChangeText={uni}
                  />
                  <TextInput
                    style={s.campo}
                    placeholderTextColor={suave}
                    placeholder="Objetivo en números enteros"
                    value={fin}
                    keyboardType="number-pad"
                    onChangeText={objetivo}
                  />
                  <TextInput
                    style={s.campo}
                    placeholderTextColor={suave}
                    placeholder="Fecha límite AAAA-MM-DD"
                    value={corte}
                    onChangeText={fecha}
                  />
                  <Boton claro t="Guardar meta" fn={nuevaMeta} />
                </View>
              )}
              {datos.metas.map((m) => {
                const p = porcentaje(m);
                return (
                  <View style={s.panel} key={m.id}>
                    <Text style={s.marca}>
                      {p === 10000
                        ? "LOGRADA"
                        : m.corte < hoy
                          ? "REVISAR META"
                          : "OBJETIVO"}{" "}
                      / {m.corte}
                    </Text>
                    <Text style={s.h}>{m.nombre}</Text>
                    <Text style={s.txt}>
                      {p === null
                        ? "Sin datos"
                        : Math.floor(p / 100) + " % · " + m.valor + " de"}{" "}
                      {m.fin} {m.unidad}
                    </Text>
                    <Barra p={p} />
                    <Text style={s.txt}>
                      {
                        datos.fichas.filter((f) => f.meta === m.id && !f.hecha)
                          .length
                      }{" "}
                      pendientes vinculados. Registra el total acumulado.
                    </Text>
                    <TextInput
                      style={s.campo}
                      placeholderTextColor={suave}
                      placeholder="Total hasta ahora"
                      keyboardType="number-pad"
                      value={totales[m.id] ?? ""}
                      onChangeText={(v) => valores({ ...totales, [m.id]: v })}
                    />
                    <Boton
                      t="Actualizar total"
                      claro
                      fn={() => {
                        try {
                          const v = totales[m.id] ?? "";
                          if (!/^\d+$/.test(v)) throw Error();
                          ejecutar(
                            db,
                            randomUUID(),
                            { tipo: "lectura", id: m.id, valor: Number(v) },
                            ahora(),
                          );
                          valores({ ...totales, [m.id]: "" });
                          actualizar();
                          responder("");
                        } catch {
                          avisoError();
                        }
                      }}
                    />
                  </View>
                );
              })}
              {!datos.metas.length && (
                <Text style={s.txt}>
                  Define una meta medible. Por ejemplo, leer 240 páginas en
                  enero.
                </Text>
              )}
            </>
          )}
          {tab === "Logros" && (
            <>
              <Text style={s.txt}>
                Tu siguiente logro se desbloquea al llegar al 25, 50, 75 o 100 %
                de cada meta.
              </Text>
              {!datos.metas.length && (
                <Boton t="Ver metas" fn={() => ir("Metas")} />
              )}
              {datos.metas.map((m) => {
                const p = porcentaje(m);
                return (
                  <View key={m.id} style={s.panel}>
                    <Text style={s.h}>{m.nombre}</Text>
                    <View style={[s.linea, { justifyContent: "space-around" }]}>
                      {[25, 50, 75, 100].map((h) => {
                        const hecho = p !== null && p >= 100 * h;
                        return (
                          <View
                            key={h}
                            accessible
                            accessibilityLabel={
                              (hecho ? "Logrado " : "Pendiente ") +
                              h +
                              " por ciento"
                            }
                            style={{
                              alignItems: "center",
                              padding: 7,
                              borderRadius: 12,
                              backgroundColor: hecho ? menta : "#EFF2F5",
                            }}
                          >
                            <Trophy color={hecho ? verde : suave} />
                            <Text style={s.txt}>{h}%</Text>
                          </View>
                        );
                      })}
                    </View>
                    <Barra p={p} />
                    <Text style={s.txt}>
                      {p === null
                        ? "Sin datos"
                        : p === 10000
                          ? "Meta alcanzada"
                          : "Faltan " +
                            (m.fin - m.valor!) +
                            " " +
                            m.unidad +
                            " para terminar"}
                    </Text>
                  </View>
                );
              })}
              <Text style={s.h}>Historial de tareas terminadas</Text>
              {datos.fichas.filter((f) => f.hecha).map(fila)}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={s.pie}>
        {tabs.map((t, i) => {
          const Icon = [Sun, CalendarDays, Mic, Target, Trophy][i];
          const color = t === tab ? verde : suave;
          return (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityState={{ selected: t === tab }}
              style={[
                s.tab,
                t === tab && { backgroundColor: menta, borderRadius: 16 },
              ]}
              onPress={() => {
                responder("");
                ir(t);
              }}
            >
              <Icon size={22} color={color} />
              <Text style={{ color, fontSize: 11, fontWeight: "700" }}>
                {i === 2 ? "Voz" : t}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Principal />
    </SafeAreaProvider>
  );
}
