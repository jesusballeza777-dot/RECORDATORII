// Logros: cada meta tiene cuatro tramos (25, 50, 75 y 100 %). Se deciden con el valor vigente, y se dice qué falta.
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Trophy } from "lucide-react-native";
import { logrosDe, siguienteLogro, textoDeTramos, textoDeValor, avanceDe } from "../nucleo/avance";
import { textoDeDiaCorto } from "../nucleo/textos";
import { Barra, Boton } from "../interfaz/piezas";
import { color, s } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

export function Logros() {
  const a = useAxiom();
  const terminadas = a.datos.fichas.filter((f) => f.hecha).sort((x, y) => ((x.cerrada ?? x.dia) < (y.cerrada ?? y.dia) ? 1 : -1)).slice(0, 30);
  return (
    <>
      {!a.datos.metas.length && (
        <>
          <Text style={s.txt}>Aquí verás los logros de tus metas: uno al llegar al 25, 50, 75 y 100 % de cada una.</Text>
          <Boton t="Crear mi primera meta" fn={() => a.ir("Metas")} />
        </>
      )}
      {a.datos.metas.map((m) => {
        const sigue = siguienteLogro(m);
        return (
          <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Abrir la meta ${m.nombre}. ${textoDeTramos(m)}`} onPress={() => a.abrir({ tipo: "meta", id: m.id })} style={s.panel} testID={"logros-" + m.nombre}>
            <Text style={s.h}>{m.nombre}</Text>
            <Text style={s.txt}>{textoDeValor(m)}</Text>
            <View style={[s.linea, { gap: 6 }]}>
              {logrosDe(m).map((l) => (
                <View key={l.tramo} accessible accessibilityLabel={`${l.tramo} por ciento: ${l.logrado ? "logrado" : `faltan ${l.faltan} ${m.unidad}`}`} style={{ flex: 1, alignItems: "center", paddingVertical: 10, paddingHorizontal: 2, borderRadius: 14, gap: 3, backgroundColor: l.logrado ? color.menta : color.fondo, borderWidth: 1.5, borderColor: l.logrado ? color.verde : color.linea }}>
                  <Trophy size={22} color={l.logrado ? color.verde : color.suave} />
                  <Text style={[s.fuerte, { fontSize: 15 }]}>{l.tramo} %</Text>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: l.logrado ? color.verde : color.suave, textAlign: "center" }}>{l.logrado ? "Logrado" : `Faltan ${l.faltan}`}</Text>
                </View>
              ))}
            </View>
            <Barra p={avanceDe(m).porcentaje} nombre={`Avance de ${m.nombre}`} />
            <Text testID={"tramos-" + m.nombre} style={s.fuerte}>
              {textoDeTramos(m)}
            </Text>
            <Text style={s.txt}>{sigue ?? "Completaste los cuatro tramos de esta meta."}</Text>
          </Pressable>
        );
      })}
      <Text style={s.seccion}>TAREAS TERMINADAS · {terminadas.length}</Text>
      {!terminadas.length && <Text style={s.txt}>Todavía no completas ninguna tarea.</Text>}
      {terminadas.map((f) => (
        <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`Abrir ${f.titulo}`} onPress={() => a.abrir({ tipo: "ficha", id: f.id })} style={[s.panel, { padding: 13, gap: 2 }]}>
          <Text style={s.fuerte}>{f.titulo}</Text>
          <Text style={s.txt}>Plan del {textoDeDiaCorto(f.dia, a.hoy).toLowerCase()}</Text>
        </Pressable>
      ))}
    </>
  );
}
