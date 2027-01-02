// Las piezas del marco de la app en «Mercado vivo»: la barra de abajo (cuatro lugares y una acción), la hoja que sube
// desde abajo y la franja de Deshacer. Sin lógica de negocio y sin colores a mano.
// Medidas, estados y accesibilidad de cada una: referencias/visual/FASE_2.md.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { BackHandler, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Plus, X, type LucideIcon } from "lucide-react-native";
import { PARTE_DE_VELO } from "./paletas";
import { ANCHO_MAXIMO, F, letra, radio, renglon, useTema } from "./tema";
import { Toque } from "./vivo";

/** Lo que mide la barra de abajo, sin contar el margen seguro del teléfono. */
export const ALTO_DE_LA_BARRA = 72;
/** El diámetro del botón central. */
export const BOTON_DE_CREAR = 60;
/** Cuánto hay que sostener el botón central para que abra el dictado. */
export const MS_PARA_DICTAR = 350;

export interface Lugar {
  clave: string;
  nombre: string;
  icono: LucideIcon;
}

/**
 * La barra de abajo: dos lugares, el botón de crear y otros dos lugares. El lugar activo lleva una pastilla; su nombre
 * siempre se ve. El botón central queda dentro de la barra: no tapa contenido. Un toque crea; sostenerlo, dicta.
 */
export function BarraInferior({ lugares, activo, alElegir, alCrear, alDictar, margenSeguro }: {
  lugares: readonly [Lugar, Lugar, Lugar, Lugar];
  /** La clave del lugar a la vista; null si hay una pantalla abierta encima que no es de ningún lugar. */
  activo: string | null;
  alElegir: (clave: string) => void;
  alCrear: () => void;
  alDictar: () => void;
  margenSeguro: number;
}) {
  const { color } = useTema();
  const lugar = (l: Lugar) => {
    const elegido = l.clave === activo;
    const Icono = l.icono;
    return (
      <Toque key={l.clave} accessibilityRole="tab" accessibilityLabel={l.nombre} accessibilityState={{ selected: elegido }} aria-selected={elegido} testID={`pestana-${l.clave}`} onPress={() => alElegir(l.clave)} estiloExterior={{ flex: 1 }} style={{ minHeight: ALTO_DE_LA_BARRA, alignItems: "center", justifyContent: "center", gap: 2 }}>
        <View style={{ width: 56, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: elegido ? color.acentoSuave : "transparent" }}>
          <Icono size={24} color={elegido ? color.acento : color.tintaSuave} strokeWidth={elegido ? 2.5 : 2} />
        </View>
        <Text numberOfLines={1} style={{ fontSize: letra.minima, lineHeight: renglon.minima, fontFamily: F.semi, color: elegido ? color.acento : color.tintaSuave }}>
          {l.nombre}
        </Text>
      </Toque>
    );
  };
  return (
    <View testID="barra" style={{ backgroundColor: color.panel, borderTopWidth: 1, borderTopColor: color.linea, paddingBottom: margenSeguro }}>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", alignItems: "center", width: "100%", maxWidth: ANCHO_MAXIMO, alignSelf: "center", minHeight: ALTO_DE_LA_BARRA, paddingHorizontal: 4 }}>
        {lugares.slice(0, 2).map(lugar)}
        <View style={{ width: BOTON_DE_CREAR + 16, alignItems: "center", justifyContent: "center" }}>
          <Toque accessibilityRole="button" accessibilityLabel="Crear" accessibilityHint="Mantén presionado para dictar" testID="crear" onPress={alCrear} onLongPress={alDictar} delayLongPress={MS_PARA_DICTAR} style={{ width: BOTON_DE_CREAR, height: BOTON_DE_CREAR, borderRadius: BOTON_DE_CREAR / 2, backgroundColor: color.acento, alignItems: "center", justifyContent: "center" }}>
            <Plus size={28} color={color.sobre} strokeWidth={2.75} />
          </Toque>
        </View>
        {lugares.slice(2).map(lugar)}
      </View>
    </View>
  );
}

/**
 * La franja de Deshacer. Va invertida (fondo del color de la tinta) para que se distinga de todo lo demás. Vive dentro
 * de la columna de la app, entre el contenido y la barra: empuja el contenido y nunca lo tapa. El lector de pantalla
 * la anuncia al aparecer.
 */
export function FranjaDeDeshacer({ texto, accion, alCerrar }: { texto: string; accion?: { t: string; fn: () => void }; alCerrar: () => void }) {
  const { color, sombra } = useTema();
  return (
    <View testID="mensaje" accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 16, paddingRight: 4, paddingVertical: 4, borderRadius: radio.boton, backgroundColor: color.inverso, boxShadow: sombra, borderWidth: color.oscura ? 1 : 0, borderColor: color.linea }}>
      <Text testID="mensaje-texto" numberOfLines={3} style={{ flex: 1, fontSize: letra.apoyo, lineHeight: renglon.apoyo, fontFamily: F.semi, color: color.sobreInverso, paddingVertical: 6 }}>
        {texto}
      </Text>
      {!!accion && (
        <Toque accessibilityRole="button" accessibilityLabel={accion.t} testID="mensaje-accion" onPress={accion.fn} style={{ minHeight: 48, justifyContent: "center", borderRadius: 12 }}>
          <View style={{ minHeight: 40, borderRadius: 12, backgroundColor: color.accionEnInverso, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 }}>
            <Text style={{ fontSize: letra.apoyo, lineHeight: renglon.apoyo, fontFamily: F.negrita, color: color.inverso }}>{accion.t}</Text>
          </View>
        </Toque>
      )}
      <Toque accessibilityRole="button" accessibilityLabel="Cerrar el mensaje" testID="mensaje-cerrar" onPress={alCerrar} style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" }}>
        <X size={20} color={color.sobreInverso} strokeWidth={2.25} />
      </Toque>
    </View>
  );
}

// --- La capa de las hojas ---
// Una hoja tiene que cubrir toda la pantalla, pero quien la pide suele estar dentro de una lista que se desliza. Por eso
// el marco de la app pone una capa (CapaDeHojas) de orilla a orilla, y cada hoja se dibuja ahí aunque se escriba dentro
// de su pantalla. Va en la misma ventana que el resto de la app: el teclado se comporta igual que en todo lo demás.
type Montar = (id: symbol, nodo: ReactNode | null) => void;
const Capa = createContext<Montar | null>(null);

/** El lugar donde se dibujan las hojas: envuelve el marco de la app. Sus hijos van debajo; las hojas, encima. */
export function CapaDeHojas({ children }: { children: ReactNode }) {
  const [hojas, ponerHojas] = useState<ReadonlyMap<symbol, ReactNode>>(() => new Map());
  const montar = useCallback<Montar>((id, nodo) => {
    ponerHojas((antes) => {
      if (nodo === null && !antes.has(id)) return antes;
      const despues = new Map(antes);
      if (nodo === null) despues.delete(id);
      else despues.set(id, nodo);
      return despues;
    });
  }, []);
  return (
    <Capa.Provider value={montar}>
      {children}
      {[...hojas.entries()].map(([id, nodo]) => (
        <React.Fragment key={id.description}>{nodo}</React.Fragment>
      ))}
    </Capa.Provider>
  );
}

let cuentaDeHojas = 0;

/** Dibuja a sus hijos en la capa de las hojas. Sin capa (una prueba suelta), los dibuja en su lugar. */
function EnLaCapa({ children }: { children: ReactNode }) {
  const montar = useContext(Capa);
  const id = useRef<symbol | null>(null);
  if (id.current === null) id.current = Symbol(`hoja-${++cuentaDeHojas}`);
  useEffect(() => {
    montar?.(id.current!, children);
  });
  useEffect(() => () => montar?.(id.current!, null), [montar]);
  return montar ? null : <>{children}</>;
}

/**
 * Una hoja que sube desde abajo. Cubre toda la pantalla (se dibuja en la capa de las hojas del marco): un velo que
 * cierra al tocarlo y, pegada abajo, la hoja con su asa, su título y su ✕. El botón «atrás» de Android la cierra.
 */
export function HojaInferior({ visible, alCerrar, titulo, children, prueba = "hoja", margenSeguro = 0 }: { visible: boolean; alCerrar: () => void; titulo: string; children: ReactNode; prueba?: string; margenSeguro?: number }) {
  const { color, s, sombra } = useTema();
  useEffect(() => {
    // En el navegador no hay botón «atrás» del teléfono.
    if (!visible || Platform.OS === "web") return;
    const escucha = BackHandler.addEventListener("hardwareBackPress", () => {
      alCerrar();
      return true;
    });
    return () => escucha.remove();
  }, [visible, alCerrar]);
  return (
    <EnLaCapa>
      {visible && (
    <View testID={prueba} accessibilityViewIsModal role="dialog" aria-modal aria-label={titulo} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, justifyContent: "flex-end" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" testID={`${prueba}-velo`} onPress={alCerrar} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.inverso, opacity: PARTE_DE_VELO }} />
      <View style={{ width: "100%", maxWidth: ANCHO_MAXIMO, maxHeight: "88%", alignSelf: "center", backgroundColor: color.panel, borderTopLeftRadius: radio.grande, borderTopRightRadius: radio.grande, boxShadow: sombra, borderWidth: color.oscura ? 1 : 0, borderBottomWidth: 0, borderColor: color.linea }}>
        <View style={{ alignItems: "center", paddingTop: 8 }}>
          <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: color.riel }} />
        </View>
        <View style={[s.linea, { justifyContent: "space-between", paddingLeft: 16, paddingRight: 4, minHeight: 48 }]}>
          <Text accessibilityRole="header" testID={`${prueba}-titulo`} style={[s.h, { flex: 1 }]}>
            {titulo}
          </Text>
          <Toque accessibilityRole="button" accessibilityLabel="Cerrar" testID={`${prueba}-cerrar`} onPress={alCerrar} style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" }}>
            <X size={22} color={color.tintaSuave} strokeWidth={2.25} />
          </Toque>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 16 + margenSeguro, gap: 12 }}>
          {children}
        </ScrollView>
      </View>
    </View>
      )}
    </EnLaCapa>
  );
}
