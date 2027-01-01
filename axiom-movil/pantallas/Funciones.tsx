// «Qué puedo hacer»: las funciones del asistente (veintiuna desde la 0.13.0), cada una con un ejemplo listo para tocar. Tocar una la pregunta
// en la plática con tus datos de verdad.
import React from "react";
import { Pressable, Text, View } from "react-native";
import { HABILIDADES_EN_ORDEN, type Habilidad } from "../nucleo/habilidades";
import { Encabezado, Seccion } from "../interfaz/piezas";
import { F, letra, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

const GRUPOS: readonly Habilidad["grupo"][] = ["Tu día", "Tus papeles", "Cuentas", "Tu avance", "Tu memoria"];

export function Funciones() {
  const a = useAxiom();
  const { color, s } = useTema();
  return (
    <>
      <Encabezado titulo="Qué puedo hacer" atras={a.cerrar} />
      <Text style={s.txt}>Veintiuna cosas que tu compañero hace con lo que guardas. Todas funcionan sin internet. Toca una para probarla.</Text>
      {GRUPOS.map((g) => (
        <React.Fragment key={g}>
          <Seccion t={g} />
          {HABILIDADES_EN_ORDEN.filter((h) => h.grupo === g).map((h) => (
            <Pressable key={h.id} accessibilityRole="button" accessibilityLabel={`${h.nombre}. ${h.para} Probar: ${h.ejemplo}`} testID={`funcion-${h.id}`} onPress={() => a.platicar(h.ejemplo)} style={({ pressed }) => [s.panel, { gap: 4, opacity: pressed ? 0.6 : 1 }]}>
              <Text style={s.fuerte}>{h.nombre}</Text>
              <Text style={s.txt}>{h.para}</Text>
              <View style={{ alignSelf: "flex-start", backgroundColor: color.acentoSuave, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, marginTop: 4 }}>
                <Text style={{ color: color.tinta, fontSize: letra.apoyo, fontFamily: F.semi }}>«{h.ejemplo}»</Text>
              </View>
            </Pressable>
          ))}
        </React.Fragment>
      ))}
    </>
  );
}
