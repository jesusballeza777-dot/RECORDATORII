// El tipo de un pendiente, a la vista: su dibujo, su etiqueta chica y las fichas de «Entendí» que se corrigen con un toque.
import React from "react";
import { Text, View } from "react-native";
import { BookOpen, Briefcase, CalendarDays, Clock, Dumbbell, HeartPulse, House, ShoppingBag, Sparkles, Users, Wallet, type LucideIcon } from "lucide-react-native";
import { CLASES, nombreDeClase, type Clase } from "../nucleo/clases";
import { Toque } from "./vivo";
import { F, letra, useTema } from "./tema";

/** El icono de cada clase: siempre acompaña a su color, porque varias clases se parecen para quien distingue mal los colores. */
export const DIBUJO: Record<Clase, LucideIcon> = {
  ejercicio: Dumbbell,
  salud: HeartPulse,
  personas: Users,
  trabajo: Briefcase,
  estudio: BookOpen,
  dinero: Wallet,
  compras: ShoppingBag,
  casa: House,
  otro: Sparkles,
};

export function IconoDeClase({ clase, tamano = 16, color }: { clase: Clase; tamano?: number; color?: string }) {
  const tema = useTema();
  const Dibujo = DIBUJO[clase];
  return <Dibujo size={tamano} color={color ?? tema.color.clase[clase].color} strokeWidth={2} />;
}

/** El tipo junto al título de un pendiente: chico y callado. «General» no se dibuja: no dice nada. */
export function EtiquetaDeClase({ clase }: { clase: Clase }) {
  const { color } = useTema();
  if (clase === "otro") return null;
  return (
    <View accessible accessibilityLabel={`Tipo: ${nombreDeClase(clase)}`} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <IconoDeClase clase={clase} tamano={13} />
      <Text style={{ fontSize: letra.minima, fontFamily: F.semi, color: color.tintaSuave }}>{nombreDeClase(clase)}</Text>
    </View>
  );
}

/** Una ficha de «Entendí»: lo que Nemi leyó (el día, la hora, el tipo). Tocarla abre cómo corregirlo. */
export function FichaEntendida({ cual, t, abierta, fn, prueba, clase }: { cual: "dia" | "hora" | "tipo"; t: string; abierta: boolean; fn: () => void; prueba: string; clase?: Clase }) {
  const { color, s } = useTema();
  const tinta = abierta ? color.acento : color.tinta;
  return (
    <Toque
      accessibilityRole="button"
      accessibilityLabel={`${cual === "dia" ? "Día" : cual === "hora" ? "Aviso" : "Tipo"}: ${t}. Toca para cambiarlo.`}
      accessibilityState={{ expanded: abierta }}
      testID={prueba}
      onPress={fn}
      estiloExterior={{ maxWidth: "100%" }}
      style={[s.chip, { flexDirection: "row", gap: 6, paddingHorizontal: 14 }, abierta && { backgroundColor: color.acentoSuave, borderColor: color.acento }]}
    >
      {cual === "dia" ? <CalendarDays size={16} color={tinta} strokeWidth={2} /> : cual === "hora" ? <Clock size={16} color={tinta} strokeWidth={2} /> : <IconoDeClase clase={clase ?? "otro"} color={tinta} />}
      <Text style={{ fontSize: letra.apoyo, fontFamily: F.semi, color: tinta, flexShrink: 1 }}>{t}</Text>
    </Toque>
  );
}

/** Para elegir el tipo a mano. */
export function SelectorDeClase({ valor, alElegir, prueba = "clase" }: { valor: Clase; alElegir: (c: Clase) => void; prueba?: string }) {
  const { color, s } = useTema();
  return (
    <View style={s.envuelve}>
      {CLASES.map((c) => {
        const elegida = c.clave === valor;
        return (
          <Toque
            key={c.clave}
            accessibilityRole="button"
            accessibilityLabel={c.nombre}
            accessibilityState={{ selected: elegida }}
            testID={`${prueba}-${c.clave}`}
            onPress={() => alElegir(c.clave)}
            estiloExterior={{ maxWidth: "100%" }}
            style={[s.chip, { flexDirection: "row", gap: 6, paddingHorizontal: 14 }, elegida && { backgroundColor: color.acentoSuave, borderColor: color.acento }]}
          >
            <IconoDeClase clase={c.clave} color={elegida ? color.acento : color.tintaSuave} />
            <Text style={{ fontSize: letra.apoyo, fontFamily: F.semi, color: elegida ? color.acento : color.tintaSuave }}>{c.nombre}</Text>
          </Toque>
        );
      })}
    </View>
  );
}
