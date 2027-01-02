// El marco de Nemi: abre la base, pone el tema y las letras, y pinta la pantalla activa de borde a borde,
// el mensaje de confirmación y la barra de abajo con el micrófono al centro (todo al alcance del pulgar).
import React, { useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { CalendarDays, ChartColumn, LibraryBig, Mic, Plus, Search, Settings, Sun, X } from "lucide-react-native";
import type { Base } from "./datos/base";
import { abrirBase, apartarBaseIlegible, type Arranque } from "./nativo/base";
import { useLetras } from "./nativo/letras";
import { Boton, Nota, Opciones } from "./interfaz/piezas";
import { ALTO_DE_BARRA, ANCHO_MAXIMO, F, letra, MARGEN, ProveedorDeTema, usePaleta, usePreferenciaDeTema, useTema } from "./interfaz/tema";
import { PESTANAS, Proveedor, SECCIONES, useAxiom, type Pestana, type PestanaConSecciones, type Seccion } from "./interfaz/tienda";
import { Chispas, Confeti, Entrada, Orbe, Rebote } from "./interfaz/vivo";
import { Burbuja } from "./interfaz/burbuja";
import { DISCO_DE_BURBUJA, ORILLA_DE_BURBUJA, leerLugar } from "./nucleo/burbuja";
import { Hoy } from "./pantallas/Hoy";
import { Agenda } from "./pantallas/Agenda";
import { Voz } from "./pantallas/Voz";
import { Metas, DetalleDeMeta, MetaNueva } from "./pantallas/Metas";
import { Logros } from "./pantallas/Logros";
import { DetalleDeFicha } from "./pantallas/DetalleDeFicha";
import { NuevaTarea } from "./pantallas/NuevaTarea";
import { Ajustes, Buscar, Canceladas } from "./pantallas/Ajustes";
import { Aprendido } from "./pantallas/Aprendido";
import { Respaldo } from "./pantallas/Respaldo";
import { Diagnostico } from "./pantallas/Diagnostico";
import { Llegada } from "./pantallas/Llegada";
import { Widgets } from "./pantallas/Widgets";
import { Recuperar } from "./pantallas/Recuperar";
import { DetalleDeHabito, Habitos, NuevoHabito } from "./pantallas/Habitos";
import { Notas } from "./pantallas/Notas";
import { Companero, ElegirCompanero } from "./pantallas/Companero";
import { Juego, Juegos } from "./pantallas/Juegos";
import { NuevoObjetivo, Objetivos } from "./pantallas/Objetivos";
import { Repaso } from "./pantallas/Repaso";
import { Avance } from "./pantallas/Avance";
import { Reporte } from "./pantallas/Reporte";
import { Charla } from "./pantallas/Charla";
import { DetalleDePapel, NuevoPapel, Papeles } from "./pantallas/Biblioteca";
import { Recuerdos } from "./pantallas/Recuerdos";
import { Actividad, Tablero } from "./pantallas/Tablero";
import { Claude } from "./pantallas/Claude";
import { Funciones } from "./pantallas/Funciones";
import { Muestrario } from "./pantallas/Muestrario";
import { CapaDeHojas } from "./interfaz/marco";

const ICONO: Record<Pestana, typeof Sun> = { Hoy: Sun, Plan: CalendarDays, Voz: Mic, Biblioteca: LibraryBig, Progreso: ChartColumn };
/** Lo que se lee bajo el título, según la sección que se está viendo. */
const LEMA: Record<Seccion, string> = {
  Agenda: "Tu tiempo y lo que viene",
  Metas: "Lo que quieres lograr, medido",
  Hábitos: "Lo que repites cada semana",
  Guardar: "Dilo y queda guardado",
  Platicar: "Pregúntale a tu compañero",
  Papeles: "Tus papeles, para preguntar por ellos",
  Notas: "Lo que apuntas para no olvidar",
  Recuerdos: "Lo que tu compañero sabe de ti",
  Tablero: "Cómo va todo, de un vistazo",
  Logros: "Lo que ya conseguiste",
  Avance: "Tu camino, semana por semana",
};
const tieneSecciones = (p: Pestana): p is PestanaConSecciones => p !== "Hoy";

/** Lo que el micrófono sobresale de la barra (24 puntos más su borde): el compañero flotante y su globo quedan por encima. */
const SALIENTE_DEL_MICROFONO = 30;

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
  if (v?.tipo === "llegada") return <Llegada llego={v.llego} />;
  if (v?.tipo === "widgets") return <Widgets />;
  if (v?.tipo === "habitos") return <Habitos />;
  if (v?.tipo === "habito") return <DetalleDeHabito key={v.id} id={v.id} />;
  if (v?.tipo === "habito_nuevo") return <NuevoHabito inicial={v.inicial} />;
  if (v?.tipo === "meta_nueva") return <MetaNueva inicial={v.inicial} />;
  if (v?.tipo === "notas") return <Notas />;
  if (v?.tipo === "aprendido") return <Aprendido />;
  if (v?.tipo === "companero") return <Companero />;
  if (v?.tipo === "elegir_companero") return <ElegirCompanero />;
  if (v?.tipo === "juegos") return <Juegos />;
  if (v?.tipo === "juego") return <Juego cual={v.cual} />;
  if (v?.tipo === "objetivos") return <Objetivos />;
  if (v?.tipo === "objetivo") return <NuevoObjetivo key={v.clave} clave={v.clave} />;
  if (v?.tipo === "repaso") return <Repaso />;
  if (v?.tipo === "avance") return <Avance />;
  if (v?.tipo === "reporte") return <Reporte periodo={v.periodo} atras={v.atras} />;
  if (v?.tipo === "papel") return <DetalleDePapel key={v.id} id={v.id} pagina={v.pagina} />;
  if (v?.tipo === "papel_nuevo") return <NuevoPapel foto={v.foto} />;
  if (v?.tipo === "actividad") return <Actividad />;
  if (v?.tipo === "claude") return <Claude />;
  if (v?.tipo === "funciones") return <Funciones />;
  if (v?.tipo === "muestrario") return <Muestrario />;
  if (a.pestana === "Hoy") return <Hoy />;
  switch (a.seccion[a.pestana]) {
    case "Agenda":
      return <Agenda />;
    case "Metas":
      return <Metas />;
    case "Hábitos":
      return <Habitos enSeccion />;
    case "Guardar":
      return <Voz />;
    case "Platicar":
      return <Charla />;
    case "Papeles":
      return <Papeles />;
    case "Notas":
      return <Notas enSeccion />;
    case "Recuerdos":
      return <Recuerdos />;
    case "Tablero":
      return <Tablero />;
    case "Logros":
      return <Logros />;
    case "Avance":
      return <Avance enSeccion />;
  }
}

/** Las secciones del lugar en que estás, siempre a la vista bajo el título. */
function Secciones() {
  const a = useAxiom();
  const p = a.pestana;
  if (!tieneSecciones(p)) return null;
  return <Opciones nombre={`Secciones de ${p}`} prueba="seccion" valor={a.seccion[p]} alElegir={(v) => a.irA(p, v as never)} opciones={SECCIONES[p].map((x) => ({ v: x as Seccion, t: x }))} />;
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

/** El tema y la paleta elegidos en Ajustes viajan con los datos: al abrir la base se le avisa al tema. */
function TemaDeAjustes() {
  const a = useAxiom();
  const [, preferir] = usePreferenciaDeTema();
  const [, elegirPaleta] = usePaleta();
  useEffect(() => preferir(a.ajustes.tema), [a.ajustes.tema, preferir]);
  useEffect(() => elegirPaleta(a.ajustes.paleta), [a.ajustes.paleta, elegirPaleta]);
  return null;
}

function Marco() {
  const a = useAxiom();
  const { color, s, sombra } = useTema();
  const margen = useSafeAreaInsets();
  const { width: ancho } = useWindowDimensions();
  const teclado = useTeclado();
  const scroll = useRef<ScrollView>(null);
  const [altoDelMensaje, medirMensaje] = useState(0);
  const seccion = tieneSecciones(a.pestana) ? a.seccion[a.pestana] : null;
  const clave = a.vista ? `${a.vista.tipo}:${"id" in a.vista ? a.vista.id : "cual" in a.vista ? a.vista.cual : ""}` : seccion ? `${a.pestana}:${seccion}` : a.pestana;
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [clave]);
  const enHoy = !a.vista && a.pestana === "Hoy";
  const m = a.mensaje;
  // La confirmación va invertida (tinta sobre claro) para distinguirse de todo; la advertencia y el error llevan su color y su borde.
  const mensaje =
    m?.tono === "error"
      ? { fondo: color.errorSuave, borde: color.error, letra: color.tinta, boton: color.panel, accion: color.error }
      : m?.tono === "alerta"
        ? { fondo: color.atencionSuave, borde: color.atencion, letra: color.tinta, boton: color.panel, accion: color.atencion }
        : { fondo: color.inverso, borde: color.inverso, letra: color.sobreInverso, boton: color.acentoSuave, accion: color.acento };
  // Lo que ocupa la barra de abajo. Con el teclado abierto se quita para dejar sitio a lo que escribes.
  const barra = teclado ? 0 : ALTO_DE_BARRA + margen.bottom;
  // El compañero flota en todas las pantallas (0.10.0), menos en la suya y en la de elegirlo, donde ya se le ve en grande.
  // Con el teclado abierto se quita para no estorbar lo que se escribe. Se puede esconder en Ajustes.
  // En los juegos tampoco flota: ahí el compañero ya está jugando y la burbuja taparía la pista.
  const flota = a.ajustes.burbuja && !teclado && a.vista?.tipo !== "companero" && a.vista?.tipo !== "elegir_companero" && a.vista?.tipo !== "juegos" && a.vista?.tipo !== "juego";
  // El mensaje flota sobre la barra; la página deja ese hueco al final para que nunca tape la última fila ni un botón.
  // Si el compañero descansa abajo, la página deja también su hueco: al llegar al final nada queda debajo de él.
  const abajo = flota && leerLugar(a.ajustes.lugarDeBurbuja).altura > 0.75;
  const hueco = barra + 28 + (m ? altoDelMensaje + 12 : 0) + (abajo ? DISCO_DE_BURBUJA + ORILLA_DE_BURBUJA + SALIENTE_DEL_MICROFONO - 28 : 0);
  return (
    <View style={s.fondo}>
      <StatusBar translucent backgroundColor="transparent" barStyle={enHoy || color.oscura ? "light-content" : "dark-content"} />
      {/* Las hojas que suben desde abajo se dibujan en esta capa, encima de todo lo demás. */}
      <CapaDeHojas>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: hueco, flexGrow: 1 }}>
          {enHoy ? (
            // Hoy no «entra» deslizándose: su encabezado va pegado al borde de arriba desde el primer instante.
            <Hoy />
          ) : (
            <View style={[s.pagina, { paddingTop: margen.top + 6 }]}>
              {!a.vista && (
                <View style={{ gap: 2 }}>
                  <View style={[s.linea, { justifyContent: "space-between", minHeight: 48 }]}>
                    {/* En una pantalla angosta, «Biblioteca» y «Progreso» no caben a 38 junto a los tres botones: se achican en vez de cortarse. */}
                    <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[s.titulo, { flexShrink: 1 }, ancho < 360 && a.pestana.length > 6 && { fontSize: a.pestana.length > 8 ? 26 : 30 }]}>
                      {a.pestana}
                    </Text>
                    <View style={[s.linea, { gap: 0, marginRight: -10 }]}>
                      <Pressable accessibilityRole="button" accessibilityLabel="Buscar" testID="buscar" onPress={() => a.abrir({ tipo: "buscar" })} style={({ pressed }) => [s.redondo, { opacity: pressed ? 0.5 : 1 }]}>
                        <Search size={22} color={color.tinta} />
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" testID="ajustes" onPress={() => a.abrir({ tipo: "ajustes" })} style={({ pressed }) => [s.redondo, { opacity: pressed ? 0.5 : 1 }]}>
                        <Settings size={22} color={color.tinta} />
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel="Nuevo pendiente con el teclado" testID="nuevo" onPress={() => a.abrir({ tipo: "nueva" })} style={({ pressed }) => [s.redondo, { opacity: pressed ? 0.5 : 1 }]}>
                        <Plus size={25} color={color.acento} strokeWidth={2.4} />
                      </Pressable>
                    </View>
                  </View>
                  {!!seccion && <Text style={s.txt}>{LEMA[seccion]}</Text>}
                </View>
              )}
              {!a.vista && <Secciones />}
              <Entrada key={clave} style={{ gap: 14 }}>
                <Contenido />
              </Entrada>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* El mensaje con «Deshacer», justo encima de la barra. */}
      {m && (
        <View style={{ pointerEvents: "box-none", position: "absolute", left: 0, right: 0, bottom: barra + 12, paddingHorizontal: 12, alignItems: "center" }}>
          <View
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            testID="mensaje"
            onLayout={(e) => medirMensaje(Math.ceil(e.nativeEvent.layout.height))}
            style={{ width: "100%", maxWidth: ANCHO_MAXIMO - 24, borderRadius: 18, backgroundColor: mensaje.fondo, borderWidth: 1.5, borderColor: mensaje.borde, padding: 6, paddingLeft: 16, flexDirection: "row", alignItems: "center", gap: 6, boxShadow: sombra }}
          >
            <Text testID="mensaje-texto" style={{ flex: 1, minWidth: 0, color: mensaje.letra, fontSize: letra.cuerpo, fontFamily: F.semi, lineHeight: 22, paddingVertical: 6 }}>
              {m.texto}
            </Text>
            {m.accion && (
              <Pressable accessibilityRole="button" accessibilityLabel={m.accion.t} testID="mensaje-accion" onPress={() => { const fn = m.accion!.fn; a.decir(null); fn(); }} style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 16, borderRadius: 14, backgroundColor: mensaje.boton, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
                <Text style={{ color: mensaje.accion, fontSize: letra.cuerpo, fontFamily: F.negrita }}>{m.accion.t}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar mensaje" testID="mensaje-cerrar" onPress={() => a.decir(null)} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
              <X size={22} color={mensaje.letra} />
            </Pressable>
          </View>
        </View>
      )}

      {/* Confeti al subir de nivel (0.16.0): cae una vez, no estorba ningún toque y se va solo. */}
      <Confeti senal={a.festejo ? a.festejo.nivel : null} />
      {/* Chispas donde se tocó al completar algo. */}
      <Chispas />

      {/* El compañero flotante: encima de la página y del mensaje, nunca sobre la barra. */}
      {flota && <Burbuja arriba={margen.top} abajo={Math.max(barra + SALIENTE_DEL_MICROFONO, barra + (m ? altoDelMensaje + 12 : 0))} />}

      {/* La barra de abajo: plana, de orilla a orilla, con el micrófono al centro. */}
      {!teclado && (
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: color.panel, borderTopWidth: 1, borderTopColor: color.linea, paddingBottom: margen.bottom, alignItems: "center" }}>
          <View accessibilityRole="tablist" style={{ flexDirection: "row", alignItems: "stretch", width: "100%", maxWidth: ANCHO_MAXIMO, height: ALTO_DE_BARRA, paddingHorizontal: 4 }}>
            {PESTANAS.map((p) => {
              const Icono = ICONO[p];
              const activa = !a.vista && p === a.pestana;
              const central = p === "Voz";
              return (
                <Pressable key={p} accessibilityRole="tab" accessibilityLabel={central ? "Voz: dictar un pendiente o platicar con tu compañero" : p} accessibilityState={{ selected: activa }} testID={"pestana-" + p} onPress={() => { a.decir(null); if (central) a.irA("Voz", "Guardar"); else a.ir(p); }} style={({ pressed }) => ({ flex: 1, minHeight: 48, alignItems: "center", justifyContent: central ? "flex-start" : "center", gap: 3, opacity: pressed ? 0.6 : 1 })}>
                  {central ? (
                    <View style={{ marginTop: -24, borderRadius: 40, borderWidth: 5, borderColor: color.panel }}>
                      <Orbe tamano={66} estado={activa ? "activo" : "reposo"}>
                        <Icono size={27} color={color.sobre} strokeWidth={2.2} />
                      </Orbe>
                    </View>
                  ) : (
                    <Rebote activa={activa}>
                      <Icono size={23} color={activa ? color.acento : color.tintaSuave} strokeWidth={activa ? 2.3 : 1.9} />
                      <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ color: activa ? color.acento : color.tintaSuave, fontSize: letra.minima, fontFamily: activa ? F.negrita : F.semi }}>
                        {p}
                      </Text>
                      <View style={{ position: "absolute", bottom: -7, width: activa ? 18 : 0, height: 3, borderRadius: 2, backgroundColor: color.acento }} />
                    </Rebote>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      </CapaDeHojas>
    </View>
  );
}

/** La pantalla mientras abre (o si algo falla al abrir): sin datos todavía, solo el tema. */
function Raiz() {
  const { color, s } = useTema();
  const margen = useSafeAreaInsets();
  const letras = useLetras();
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
  const otraVez = () => {
    ponerArranque(null);
    reintentar(intento + 1);
  };
  const empezarDeNuevo = () => {
    try {
      apartarBaseIlegible();
      ponerRestaurar(true);
      otraVez();
    } catch {
      ponerError("No se pudo apartar la base. No se cambió nada.");
    }
  };
  if (!letras) return <View style={s.fondo} />;
  if (base)
    return (
      <Proveedor base={base} vistaInicial={restaurar ? { tipo: "respaldo" } : undefined}>
        <TemaDeAjustes />
        <Marco />
      </Proveedor>
    );
  return (
    <View style={[s.fondo, { paddingTop: margen.top, paddingBottom: margen.bottom }]}>
      <StatusBar translucent backgroundColor="transparent" barStyle={color.oscura ? "light-content" : "dark-content"} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", gap: 16, padding: MARGEN + 4, maxWidth: ANCHO_MAXIMO, width: "100%", alignSelf: "center" }}>
        <Text style={s.marca}>Nemi</Text>
        {arranque?.tipo === "recuperar" && !error ? (
          <Recuperar motivo={arranque.motivo} alReintentar={otraVez} alEmpezarDeNuevo={empezarDeNuevo} />
        ) : error ? (
          <>
            <Nota tono="error" t={error} />
            <Boton t="Intentar otra vez" fn={() => reintentar(intento + 1)} />
          </>
        ) : (
          <Text style={[s.txt, { textAlign: "center" }]}>Abriendo tus datos…</Text>
        )}
      </ScrollView>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ProveedorDeTema>
        <Raiz />
      </ProveedorDeTema>
    </SafeAreaProvider>
  );
}
