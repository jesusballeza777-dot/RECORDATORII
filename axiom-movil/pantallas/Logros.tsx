// Logros: cada meta tiene cuatro tramos (25, 50, 75 y 100 %). Se deciden con el valor vigente, y se dice qué falta.
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Check, Trophy } from "lucide-react-native";
import { logrosDe, siguienteLogro, textoDeTramos, textoDeValor, avanceDe } from "../nucleo/avance";
import { textoDeDiaCorto } from "../nucleo/textos";
import { Boton, Seccion } from "../interfaz/piezas";
import { F, useTema } from "../interfaz/tema";
import { TarjetaDelCompanero } from "./Companero";
import { useAxiom } from "../interfaz/tienda";
import { Glifo } from "../interfaz/vivo";

const VISIBLES = 30;

/** Una casilla del resumen: una cifra grande y qué cuenta. */
function Casilla({ cifra, de, que, alto = false }: { cifra: number; de?: number; que: string; alto?: boolean }) {
  const { color, s } = useTema();
  return (
    <View accessible accessibilityLabel={`${que}: ${cifra}${de === undefined ? "" : ` de ${de}`}`} style={[s.panel, { flex: 1, gap: 2, padding: 14, justifyContent: "flex-end" }, alto && { minHeight: 148, backgroundColor: color.acento, borderColor: color.acento }]}>
      <View style={[s.linea, { gap: 4, alignItems: "baseline" }]}>
        <Text style={[s.cifra, { fontSize: alto ? 54 : 30, lineHeight: alto ? 58 : 34 }, alto && { color: color.sobre }]}>{cifra}</Text>
        {de !== undefined && <Text style={{ color: alto ? color.acentoSuave : color.tintaSuave, fontSize: alto ? 18 : 15, fontFamily: F.negrita }}>de {de}</Text>}
      </View>
      <Text style={[s.txt, { fontSize: 13, lineHeight: 17 }, alto && { color: color.acentoSuave }]}>{que}</Text>
    </View>
  );
}

export function Logros() {
  const { color, s } = useTema();
  const a = useAxiom();
  const todas = a.datos.fichas.filter((f) => f.hecha).sort((x, y) => ((x.cerrada ?? x.dia) < (y.cerrada ?? y.dia) ? 1 : -1));
  const terminadas = todas.slice(0, VISIBLES);
  const tramos = a.datos.metas.flatMap((m) => logrosDe(m));
  const logradas = a.datos.metas.filter((m) => avanceDe(m).lograda).length;
  return (
    <>
      <TarjetaDelCompanero />
      <Boton tono="secundario" t="Mi avance" prueba="logros-avance" fn={() => a.abrir({ tipo: "avance" })} />
      {!a.datos.metas.length && (
        <>
          <Text style={s.txt}>Aquí verás los logros de tus metas: uno al llegar al 25, 50, 75 y 100 % de cada una.</Text>
          <Boton t="Crear mi primera meta" fn={() => a.irA("Plan", "Metas")} />
        </>
      )}
      {!!a.datos.metas.length && (
        <View style={[s.linea, { gap: 10, alignItems: "stretch" }]} testID="logros-resumen">
          <Casilla alto cifra={tramos.filter((l) => l.logrado).length} de={tramos.length} que="tramos logrados" />
          <View style={{ flex: 1, gap: 10 }}>
            <Casilla cifra={logradas} de={a.datos.metas.length} que={logradas === 1 ? "meta lograda" : "metas logradas"} />
            <Casilla cifra={todas.length} que={todas.length === 1 ? "tarea terminada" : "tareas terminadas"} />
          </View>
        </View>
      )}
      {a.datos.metas.map((m) => {
        const sigue = siguienteLogro(m);
        const logros = logrosDe(m);
        return (
          <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Abrir la meta ${m.nombre}. ${textoDeTramos(m)}`} onPress={() => a.abrir({ tipo: "meta", id: m.id })} style={({ pressed }) => [s.panel, { gap: 12, opacity: pressed ? 0.75 : 1 }]} testID={"logros-" + m.nombre}>
            <View style={[s.linea, { gap: 12 }]}>
              <Glifo semilla={m.nombre} tamano={42} />
              <View style={{ flex: 1 }}>
                <Text style={s.h}>{m.nombre}</Text>
                <Text style={s.txt}>{textoDeValor(m)}</Text>
              </View>
            </View>
            {/* Los cuatro tramos como una constelación: se encienden al lograrse y una línea los une. */}
            <View>
              <View style={{ pointerEvents: "none", position: "absolute", left: "12.5%", right: "12.5%", top: 21, height: 2, backgroundColor: color.linea }} />
              <View style={{ pointerEvents: "none", position: "absolute", left: "12.5%", top: 21, height: 2, backgroundColor: color.acento, width: `${Math.max(0, logros.filter((l) => l.logrado).length - 1) * 25}%` }} />
              <View style={s.linea}>
                {logros.map((l) => (
                  <View key={l.tramo} accessible accessibilityLabel={`${l.tramo} por ciento: ${l.logrado ? "logrado" : `faltan ${l.faltan} ${m.unidad}`}`} style={{ flex: 1, alignItems: "center", gap: 3 }}>
                    <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: l.logrado ? color.acento : color.panel, borderWidth: l.logrado ? 0 : 1.75, borderColor: color.linea }}>
                      <Trophy size={20} color={l.logrado ? color.sobre : color.contorno} />
                    </View>
                    <Text style={[s.fuerte, { fontSize: 15 }]}>{l.tramo} %</Text>
                    <Text style={{ fontSize: 12.5, fontFamily: F.negrita, color: l.logrado ? color.acento : color.tintaSuave, textAlign: "center" }}>{l.logrado ? "Logrado" : `Faltan ${l.faltan}`}</Text>
                  </View>
                ))}
              </View>
            </View>
            <Text testID={"tramos-" + m.nombre} style={s.fuerte}>
              {textoDeTramos(m)}
            </Text>
            <Text style={s.txt}>{sigue ?? "Completaste los cuatro tramos de esta meta."}</Text>
          </Pressable>
        );
      })}
      <Seccion t={`Tareas terminadas · ${todas.length}`} />
      {!todas.length && <Text style={s.txt}>Todavía no completas ninguna tarea.</Text>}
      {todas.length > VISIBLES && <Text style={s.txt}>Aquí van las {VISIBLES} más recientes. Las demás siguen guardadas: búscalas con la lupa.</Text>}
      {terminadas.map((f) => (
        <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`Abrir ${f.titulo}`} onPress={() => a.abrir({ tipo: "ficha", id: f.id })} style={({ pressed }) => [s.panel, s.linea, { padding: 13, gap: 12, opacity: pressed ? 0.75 : 1 }]}>
          <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: color.acento }}>
            <Check size={16} color={color.sobre} strokeWidth={3} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.fuerte}>{f.titulo}</Text>
            <Text style={s.txt}>Plan del {textoDeDiaCorto(f.dia, a.hoy).toLowerCase()}</Text>
          </View>
        </Pressable>
      ))}
    </>
  );
}
