// El marco de AXIOM Personal: abre la base, muestra el encabezado, la pantalla activa, el mensaje de confirmación y las cinco pestañas.
import React, { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { CalendarDays, Mic, Plus, Search, Settings, Sun, Target, Trophy, X } from "lucide-react-native";
import type { Base } from "./datos/base";
import { abrirBase } from "./nativo/base";
import { Boton, Nota } from "./interfaz/piezas";
import { color, s } from "./interfaz/tema";
import { PESTANAS, Proveedor, useAxiom, type Pestana } from "./interfaz/tienda";
import { Hoy } from "./pantallas/Hoy";
import { Agenda } from "./pantallas/Agenda";
import { Voz } from "./pantallas/Voz";
import { Metas, DetalleDeMeta } from "./pantallas/Metas";
import { Logros } from "./pantallas/Logros";
import { DetalleDeFicha } from "./pantallas/DetalleDeFicha";
import { NuevaTarea } from "./pantallas/NuevaTarea";
import { Ajustes, Buscar, Canceladas } from "./pantallas/Ajustes";

const ICONO: Record<Pestana, typeof Sun> = { Hoy: Sun, Agenda: CalendarDays, Voz: Mic, Metas: Target, Logros: Trophy };

function Contenido() {
  const a = useAxiom();
  const v = a.vista;
  if (v?.tipo === "ficha") return <DetalleDeFicha key={v.id} id={v.id} />;
  if (v?.tipo === "meta") return <DetalleDeMeta key={v.id} id={v.id} />;
  if (v?.tipo === "nueva") return <NuevaTarea meta={v.meta} titulo={v.titulo} />;
  if (v?.tipo === "ajustes") return <Ajustes />;
  if (v?.tipo === "buscar") return <Buscar />;
  if (v?.tipo === "canceladas") return <Canceladas />;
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

function Marco() {
  const a = useAxiom();
  const scroll = useRef<ScrollView>(null);
  const clave = a.vista ? `${a.vista.tipo}:${"id" in a.vista ? a.vista.id : ""}` : a.pestana;
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [clave]);
  const m = a.mensaje;
  const fondoDelMensaje = m?.tono === "error" ? color.rojo : m?.tono === "alerta" ? color.ambar : color.tinta;
  return (
    <SafeAreaView style={s.fondo}>
      <StatusBar barStyle="dark-content" backgroundColor={color.fondo} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.pagina}>
          {!a.vista && (
            <>
              <View style={[s.linea, { justifyContent: "space-between" }]}>
                <Text style={s.marca}>AXIOM / PERSONAL</Text>
                <View style={[s.linea, { gap: 4 }]}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Buscar" testID="buscar" onPress={() => a.abrir({ tipo: "buscar" })} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
                    <Search size={23} color={color.tinta} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" testID="ajustes" onPress={() => a.abrir({ tipo: "ajustes" })} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
                    <Settings size={23} color={color.tinta} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Nuevo pendiente con el teclado" testID="nuevo" onPress={() => a.abrir({ tipo: "nueva" })} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center", backgroundColor: color.menta, borderRadius: 24 }}>
                    <Plus size={24} color={color.tinta} />
                  </Pressable>
                </View>
              </View>
              <Text accessibilityRole="header" style={s.titulo}>
                {a.pestana}
              </Text>
            </>
          )}
          <Contenido />
        </ScrollView>

        {m && (
          <View accessibilityRole="alert" accessibilityLiveRegion="polite" testID="mensaje" style={{ marginHorizontal: 12, marginBottom: 8, borderRadius: 16, backgroundColor: fondoDelMensaje, padding: 10, paddingLeft: 16, flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text testID="mensaje-texto" style={{ flex: 1, color: "white", fontSize: 16, fontWeight: "700", lineHeight: 22 }}>
              {m.texto}
            </Text>
            {m.accion && (
              <Pressable accessibilityRole="button" accessibilityLabel={m.accion.t} testID="mensaje-accion" onPress={() => { const fn = m.accion!.fn; a.decir(null); fn(); }} style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 14, backgroundColor: color.menta, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: color.tinta, fontSize: 16, fontWeight: "800" }}>{m.accion.t}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar mensaje" testID="mensaje-cerrar" onPress={() => a.decir(null)} style={{ width: 44, height: 48, alignItems: "center", justifyContent: "center" }}>
              <X size={22} color="white" />
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>

      <View style={s.pie} accessibilityRole="tablist">
        {PESTANAS.map((p) => {
          const Icono = ICONO[p];
          const activa = !a.vista && p === a.pestana;
          const central = p === "Voz";
          return (
            <Pressable key={p} accessibilityRole="tab" accessibilityLabel={central ? "Voz: dictar o escribir un pendiente" : p} accessibilityState={{ selected: activa }} testID={"pestana-" + p} onPress={() => { a.decir(null); a.ir(p); }} style={[s.tab, activa && !central && { backgroundColor: color.mentaSuave }]}>
              {central ? (
                <View style={{ width: 54, height: 54, borderRadius: 27, marginTop: -22, alignItems: "center", justifyContent: "center", backgroundColor: activa ? color.tinta : color.verde, borderWidth: 3, borderColor: color.panel }}>
                  <Icono size={26} color="white" />
                </View>
              ) : (
                <Icono size={23} color={activa ? color.verde : color.suave} />
              )}
              <Text style={{ color: activa ? color.verde : color.suave, fontSize: 12, fontWeight: "800" }}>{p}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  const [base, ponerBase] = useState<Base | null>(null);
  const [error, ponerError] = useState<string | null>(null);
  const [intento, reintentar] = useState(0);
  useEffect(() => {
    let vivo = true;
    ponerError(null);
    abrirBase().then(
      (b) => vivo && ponerBase(b),
      (e: unknown) => vivo && ponerError(e instanceof Error ? e.message : "No se pudo abrir la base."),
    );
    return () => {
      vivo = false;
    };
  }, [intento]);
  return (
    <SafeAreaProvider>
      {base ? (
        <Proveedor base={base}>
          <Marco />
        </Proveedor>
      ) : (
        <SafeAreaView style={[s.fondo, { padding: 24, gap: 16, justifyContent: "center" }]}>
          <Text style={s.marca}>AXIOM / PERSONAL</Text>
          {error ? (
            <>
              <Nota tono="error" t={"No pude abrir tus datos. No se cambió ni se borró nada.\n\n" + error} />
              <Boton t="Intentar otra vez" fn={() => reintentar(intento + 1)} />
            </>
          ) : (
            <Text style={s.txt}>Abriendo tus datos…</Text>
          )}
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}
