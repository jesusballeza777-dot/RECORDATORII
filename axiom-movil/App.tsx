// El marco de AXIOM Personal: abre la base, pinta el fondo vivo, el encabezado, la pantalla activa,
// el mensaje de confirmación y la barra flotante con el orbe de voz al centro (todo al alcance del pulgar).
import React, { useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { CalendarDays, Mic, Plus, Search, Settings, Sun, Target, Trophy, X } from "lucide-react-native";
import { horaLocal } from "./dominio/fechas";
import type { Base } from "./datos/base";
import { abrirBase, apartarBaseIlegible, type Arranque } from "./nativo/base";
import { Boton, Nota } from "./interfaz/piezas";
import { ANCHO_MAXIMO, color, faseDe, s } from "./interfaz/tema";
import { PESTANAS, Proveedor, useAxiom, type Pestana } from "./interfaz/tienda";
import { Bruma, Emblema, Entrada, Orbe, Toque, Velo } from "./interfaz/vivo";
import { Hoy } from "./pantallas/Hoy";
import { Agenda } from "./pantallas/Agenda";
import { Voz } from "./pantallas/Voz";
import { Metas, DetalleDeMeta } from "./pantallas/Metas";
import { Logros } from "./pantallas/Logros";
import { DetalleDeFicha } from "./pantallas/DetalleDeFicha";
import { NuevaTarea } from "./pantallas/NuevaTarea";
import { Ajustes, Buscar, Canceladas } from "./pantallas/Ajustes";
import { Respaldo } from "./pantallas/Respaldo";
import { Diagnostico } from "./pantallas/Diagnostico";
import { Recuperar } from "./pantallas/Recuperar";
import { DetalleDeHabito, Habitos, NuevoHabito } from "./pantallas/Habitos";
import { Notas } from "./pantallas/Notas";
import { Reporte } from "./pantallas/Reporte";

const ICONO: Record<Pestana, typeof Sun> = { Hoy: Sun, Agenda: CalendarDays, Voz: Mic, Metas: Target, Logros: Trophy };
/** Una sombra muy suave para lo que flota. En tema oscuro no hace falta. */
const SOMBRA = color.oscura ? undefined : "0px 8px 24px rgba(16, 37, 44, 0.10)";
const LEMA: Record<Pestana, string> = { Hoy: "Lo que sigue y cómo va tu día", Agenda: "Tu tiempo y lo que viene", Voz: "Dilo y queda guardado", Metas: "Lo que quieres lograr, medido", Logros: "Lo que ya conseguiste" };

function Contenido() {
  const a = useAxiom();
  const v = a.vista;
  if (v?.tipo === "ficha") return <DetalleDeFicha key={v.id} id={v.id} />;
  if (v?.tipo === "meta") return <DetalleDeMeta key={v.id} id={v.id} />;
  if (v?.tipo === "nueva") return <NuevaTarea meta={v.meta} titulo={v.titulo} />;
  if (v?.tipo === "ajustes") return <Ajustes />;
  if (v?.tipo === "buscar") return <Buscar />;
  if (v?.tipo === "canceladas") return <Canceladas />;
  if (v?.tipo === "respaldo") return <Respaldo />;
  if (v?.tipo === "diagnostico") return <Diagnostico />;
  if (v?.tipo === "habitos") return <Habitos />;
  if (v?.tipo === "habito") return <DetalleDeHabito key={v.id} id={v.id} />;
  if (v?.tipo === "habito_nuevo") return <NuevoHabito inicial={v.inicial} />;
  if (v?.tipo === "notas") return <Notas />;
  if (v?.tipo === "reporte") return <Reporte periodo={v.periodo} atras={v.atras} />;
  switch (a.pestana) {
    case "Hoy":
      return <Hoy />;
    case "Agenda":
      return <Agenda />;
    case "Voz":
      return <Voz />;
    case "Metas":
      return <Metas />;
    case "Logros":
      return <Logros />;
  }
}

/** true mientras el teclado está abierto: la barra flotante se quita para dejar sitio a lo que escribes. */
function useTeclado(): boolean {
  const [abierto, poner] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener("keyboardDidShow", () => poner(true));
    const b = Keyboard.addListener("keyboardDidHide", () => poner(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return abierto;
}

function Marco() {
  const a = useAxiom();
  const margen = useSafeAreaInsets();
  const teclado = useTeclado();
  const scroll = useRef<ScrollView>(null);
  const clave = a.vista ? `${a.vista.tipo}:${"id" in a.vista ? a.vista.id : ""}` : a.pestana;
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [clave]);
  const m = a.mensaje;
  // La confirmación va invertida (tinta sobre claro) para distinguirse de todo; la advertencia y el error llevan su color y su borde.
  const mensaje =
    m?.tono === "error"
      ? { fondo: color.rojoFondo, borde: color.rojo, letra: color.tinta }
      : m?.tono === "alerta"
        ? { fondo: color.ambarFondo, borde: color.ambar, letra: color.tinta }
        : { fondo: color.inverso, borde: color.inverso, letra: color.sobreInverso };
  return (
    <View style={s.fondo}>
      <Bruma fase={faseDe(horaLocal(a.ahora, a.zona))} />
      <SafeAreaView style={{ flex: 1 }}>
        <StatusBar barStyle={color.oscura ? "light-content" : "dark-content"} backgroundColor={color.fondo} />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.pagina}>
            {!a.vista && (
              <>
                <View style={[s.linea, { justifyContent: "space-between" }]}>
                  <View accessible accessibilityLabel="AXIOM Personal" style={[s.linea, { gap: 9, flexShrink: 1 }]}>
                    <Emblema tamano={32} />
                    <View style={{ flexShrink: 1 }}>
                      <Text numberOfLines={1} style={[s.marca, { color: color.tinta, fontSize: 14, letterSpacing: 4 }]}>
                        AXIOM
                      </Text>
                      <Text numberOfLines={1} style={[s.marca, { color: color.suave, fontSize: 10, letterSpacing: 2 }]}>
                        PERSONAL
                      </Text>
                    </View>
                  </View>
                  <View style={[s.linea, { gap: 6 }]}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Buscar" testID="buscar" onPress={() => a.abrir({ tipo: "buscar" })} style={({ pressed }) => [s.redondo, { opacity: pressed ? 0.5 : 1 }]}>
                      <Search size={21} color={color.tinta} />
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" testID="ajustes" onPress={() => a.abrir({ tipo: "ajustes" })} style={({ pressed }) => [s.redondo, { opacity: pressed ? 0.5 : 1 }]}>
                      <Settings size={21} color={color.tinta} />
                    </Pressable>
                    <Toque accessibilityRole="button" accessibilityLabel="Nuevo pendiente con el teclado" testID="nuevo" onPress={() => a.abrir({ tipo: "nueva" })} style={[s.redondo, { borderColor: color.acento, backgroundColor: color.acento }]}>
                      <Plus size={24} color={color.sobre} strokeWidth={2.6} />
                    </Toque>
                  </View>
                </View>
                <View style={{ gap: 2, marginTop: 6 }}>
                  <Text accessibilityRole="header" style={s.titulo}>
                    {a.pestana}
                  </Text>
                  <Text style={s.txt}>{LEMA[a.pestana]}</Text>
                </View>
              </>
            )}
            <Entrada key={clave} style={{ gap: 14 }}>
              <Contenido />
            </Entrada>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Todo lo que se toca seguido vive abajo, al alcance del pulgar: el mensaje con «Deshacer» y la barra flotante. */}
      {!teclado && <Velo alto={margen.bottom + 140} />}
      <View style={{ pointerEvents: "box-none", position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: margen.bottom + 10, paddingHorizontal: 12, alignItems: "center" }}>
        <View style={{ pointerEvents: "box-none", width: "100%", maxWidth: ANCHO_MAXIMO - 24, gap: 10 }}>
          {m && (
            <View accessibilityRole="alert" accessibilityLiveRegion="polite" testID="mensaje" style={{ borderRadius: 26, backgroundColor: mensaje.fondo, borderWidth: 1.5, borderColor: mensaje.borde, padding: 8, paddingLeft: 18, flexDirection: "row", alignItems: "center", gap: 8, boxShadow: SOMBRA }}>
              <Text testID="mensaje-texto" style={{ flex: 1, color: mensaje.letra, fontSize: 16, fontWeight: "600", lineHeight: 22 }}>
                {m.texto}
              </Text>
              {m.accion && (
                <Pressable accessibilityRole="button" accessibilityLabel={m.accion.t} testID="mensaje-accion" onPress={() => { const fn = m.accion!.fn; a.decir(null); fn(); }} style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: color.acentoSuave, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
                  <Text style={{ color: color.acento, fontSize: 16, fontWeight: "700" }}>{m.accion.t}</Text>
                </Pressable>
              )}
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar mensaje" testID="mensaje-cerrar" onPress={() => a.decir(null)} style={{ width: 44, height: 48, alignItems: "center", justifyContent: "center" }}>
                <X size={22} color={mensaje.letra} />
              </Pressable>
            </View>
          )}

          {!teclado && (
            <View accessibilityRole="tablist" style={{ flexDirection: "row", alignItems: "flex-end", backgroundColor: color.panel, borderRadius: 36, borderWidth: 1, borderColor: color.riel, paddingHorizontal: 6, paddingVertical: 6, boxShadow: SOMBRA }}>
              {PESTANAS.map((p) => {
                const Icono = ICONO[p];
                const activa = !a.vista && p === a.pestana;
                const central = p === "Voz";
                return (
                  <Pressable key={p} accessibilityRole="tab" accessibilityLabel={central ? "Voz: dictar o escribir un pendiente" : p} accessibilityState={{ selected: activa }} testID={"pestana-" + p} onPress={() => { a.decir(null); a.ir(p); }} style={({ pressed }) => ({ flex: 1, paddingVertical: 6, paddingHorizontal: 2, alignItems: "center", gap: 3, minHeight: 56, justifyContent: "center", borderRadius: 28, backgroundColor: activa && !central ? color.acentoSuave : "transparent", opacity: pressed ? 0.6 : 1 })}>
                    {central ? (
                      <View style={{ marginTop: -34 }}>
                        <Orbe tamano={66} estado={activa ? "activo" : "reposo"}>
                          <Icono size={25} color="#FFFFFF" strokeWidth={2.2} />
                        </Orbe>
                      </View>
                    ) : (
                      <Icono size={22} color={activa ? color.acento : color.suave} strokeWidth={activa ? 2.3 : 2} />
                    )}
                    <Text numberOfLines={1} style={{ color: activa ? color.acento : color.suave, fontSize: 12, fontWeight: activa ? "800" : "600" }}>
                      {p}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

export default function App() {
  const [arranque, ponerArranque] = useState<Arranque | null>(null);
  const [error, ponerError] = useState<string | null>(null);
  const [intento, reintentar] = useState(0);
  // Después de «empezar de nuevo» se abre directo en Respaldo, para restaurar.
  const [restaurar, ponerRestaurar] = useState(false);
  useEffect(() => {
    let vivo = true;
    ponerError(null);
    abrirBase().then(
      (r) => vivo && ponerArranque(r),
      (e: unknown) => vivo && ponerError(e instanceof Error ? e.message : "No se pudo abrir la base."),
    );
    return () => {
      vivo = false;
    };
  }, [intento]);
  const base: Base | null = arranque?.tipo === "lista" ? arranque.base : null;
  const empezarDeNuevo = () => {
    try {
      apartarBaseIlegible();
      ponerRestaurar(true);
      ponerArranque(null);
      reintentar(intento + 1);
    } catch {
      ponerError("No se pudo apartar la base. No se cambió nada.");
    }
  };
  return (
    <SafeAreaProvider>
      {base ? (
        <Proveedor base={base} vistaInicial={restaurar ? { tipo: "respaldo" } : undefined}>
          <Marco />
        </Proveedor>
      ) : arranque?.tipo === "recuperar" && !error ? (
        <SafeAreaView style={[s.fondo, { padding: 24, justifyContent: "center" }]}>
          <StatusBar barStyle={color.oscura ? "light-content" : "dark-content"} backgroundColor={color.fondo} />
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", gap: 16, maxWidth: ANCHO_MAXIMO, width: "100%", alignSelf: "center" }}>
            <Text style={s.marca}>AXIOM / PERSONAL</Text>
            <Recuperar motivo={arranque.motivo} alReintentar={() => { ponerArranque(null); reintentar(intento + 1); }} alEmpezarDeNuevo={empezarDeNuevo} />
          </ScrollView>
        </SafeAreaView>
      ) : (
        <SafeAreaView style={[s.fondo, { padding: 24, gap: 16, justifyContent: "center" }]}>
          <StatusBar barStyle={color.oscura ? "light-content" : "dark-content"} backgroundColor={color.fondo} />
          <View style={{ alignItems: "center", paddingBottom: 12 }}>
            <Orbe tamano={96} />
          </View>
          <Text style={[s.marca, { textAlign: "center" }]}>AXIOM / PERSONAL</Text>
          {error ? (
            <>
              <Nota tono="error" t={"No pude abrir tus datos. No se cambió ni se borró nada.\n\n" + error} />
              <Boton t="Intentar otra vez" fn={() => reintentar(intento + 1)} />
            </>
          ) : (
            <Text style={[s.txt, { textAlign: "center" }]}>Abriendo tus datos…</Text>
          )}
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}
