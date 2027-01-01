// «¿Qué quieres lograr?»: el catálogo de objetivos y la pantalla donde se eligen los días y la hora.
// Un objetivo es un hábito con dibujo: se guarda con la misma orden, el mismo historial y el mismo «Deshacer».
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Check, PencilLine } from "lucide-react-native";
import { leerHora } from "../nucleo/entrada";
import { ATRIBUTOS, OBJETIVOS, objetivoDe, textoDePremio, type Objetivo } from "../nucleo/catalogo";
import { escribirDias, textoDeRitmo, type Ritmo } from "../nucleo/habitos";
import { companeroEnFrase } from "../interfaz/companero";
import { Premio } from "../interfaz/criatura";
import { Boton, Campo, Chip, Encabezado, Interruptor, Nota, Seccion } from "../interfaz/piezas";
import { F, radio, useTema } from "../interfaz/tema";
import { useAxiom, useClave } from "../interfaz/tienda";
import { Escenario } from "./Companero";

const LETRAS = ["L", "M", "M", "J", "V", "S", "D"];
const NOMBRES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const TODOS = [1, 2, 3, 4, 5, 6, 7];
const LABORABLES = [1, 2, 3, 4, 5];
const iguales = (x: readonly number[], y: readonly number[]): boolean => x.length === y.length && x.every((v, i) => v === y[i]);

/** Los siete días de la semana como botones redondos: se encienden y se apagan con un toque. */
export function DiasDeLaSemana({ dias, alCambiar }: { dias: readonly number[]; alCambiar: (dias: number[]) => void }) {
  const { color } = useTema();
  return (
    <View accessibilityLabel="Días de la semana" style={{ flexDirection: "row" }}>
      {TODOS.map((d) => {
        const activo = dias.includes(d);
        return (
          <Pressable
            key={d}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: activo }}
            aria-checked={activo}
            accessibilityLabel={NOMBRES[d - 1]}
            testID={"dia-" + d}
            onPress={() => alCambiar(activo ? dias.filter((x) => x !== d) : [...dias, d].sort((x, y) => x - y))}
            style={({ pressed }) => ({ flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
          >
            <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: activo ? color.acento : "transparent", borderWidth: activo ? 0 : 1.5, borderColor: color.contorno }}>
              <Text style={{ fontSize: 15, fontFamily: F.negrita, color: activo ? color.sobre : color.tintaSuave }}>{LETRAS[d - 1]}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** De «estos días, cumplo con tantos» al ritmo que se guarda. */
export function ritmoDe(dias: readonly number[], cumple: number): { ritmo: Ritmo; veces: number; dias: string | null } {
  if (dias.length === 7 && cumple >= 7) return { ritmo: "diario", veces: 7, dias: null };
  if (iguales(dias, LABORABLES) && cumple >= 5) return { ritmo: "laborables", veces: 5, dias: null };
  return { ritmo: "semanal", veces: Math.max(1, Math.min(cumple, dias.length)), dias: escribirDias(dias) };
}

export function Objetivos() {
  const a = useAxiom();
  const { color, s } = useTema();
  const tengo = new Set(a.datos.habitos.map((h) => objetivoDe(h).clave));
  const tarjeta = (o: Objetivo) => (
    <View key={o.clave} style={{ width: "50%", padding: 5 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${o.nombre}. ${o.detalle}${tengo.has(o.clave) ? ". Ya lo tienes" : ""}`}
        testID={"objetivo-" + o.clave}
        onPress={() => a.abrir({ tipo: "objetivo", clave: o.clave })}
        style={({ pressed }) => ({ borderRadius: radio.panel, padding: 12, gap: 8, minHeight: 118, backgroundColor: color.panel, borderWidth: 1, borderColor: color.linea, opacity: pressed ? 0.7 : 1 })}
      >
        <View style={[s.linea, { justifyContent: "space-between", alignItems: "flex-start" }]}>
          <Escenario lado={48} redondo={14}>
            <Premio premio={o.premio} lado={32} />
          </Escenario>
          {tengo.has(o.clave) && (
            <View style={[s.linea, { gap: 4 }]}>
              <Check size={14} color={color.acento} strokeWidth={3} />
              <Text style={[s.txt, { fontSize: 12.5, color: color.acento, fontFamily: F.negrita }]}>Ya lo tienes</Text>
            </View>
          )}
        </View>
        <View style={{ gap: 1 }}>
          <Text numberOfLines={2} style={s.fuerte}>{o.nombre}</Text>
          <Text numberOfLines={1} style={[s.txt, { fontSize: 12.5 }]}>{o.detalle}</Text>
        </View>
      </Pressable>
    </View>
  );
  return (
    <>
      <Encabezado titulo="¿Qué quieres lograr?" atras={a.cerrar} />
      <Text style={s.txt}>Elige uno. Luego dices qué días y a qué hora, más o menos. Cada vez que cumplas, {companeroEnFrase(a.ajustes)} gana un premio.</Text>
      {ATRIBUTOS.map((x) => (
        <React.Fragment key={x.clave}>
          <Seccion t={x.nombre} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5, marginTop: -5 }}>{OBJETIVOS.filter((o) => o.atributo === x.clave).map(tarjeta)}</View>
        </React.Fragment>
      ))}
      <Boton tono="linea" t="Otro: lo escribo yo" prueba="objetivo-otro" icono={<PencilLine size={20} color={color.acento} />} fn={() => a.abrir({ tipo: "habito_nuevo" })} />
    </>
  );
}

export function NuevoObjetivo({ clave: cual }: { clave: string }) {
  const a = useAxiom();
  const { color, s } = useTema();
  const [clave] = useClave();
  const o = OBJETIVOS.find((x) => x.clave === cual) ?? OBJETIVOS[0]!;
  const sugeridos = o.ritmo === "diario" ? TODOS : o.ritmo === "laborables" ? LABORABLES : [...o.dias];
  const [nombre, ponerNombre] = useState(o.nombre);
  const [dias, ponerDias] = useState<number[]>(sugeridos);
  const [cumple, ponerCumple] = useState(o.ritmo === "semanal" ? o.veces : sugeridos.length);
  const [conAviso, ponerConAviso] = useState(true);
  const [hora, ponerHora] = useState(o.hora);
  const [detalle, ponerDetalle] = useState("");
  const [error, ponerError] = useState("");
  const companero = companeroEnFrase(a.ajustes);

  // Al cambiar los días, «cumplo con…» sigue a los días si estaba en «todos»; si no, solo se recorta.
  function cambiarDias(nuevos: number[]) {
    ponerCumple(cumple >= dias.length ? nuevos.length : Math.min(cumple, nuevos.length));
    ponerDias(nuevos);
    ponerError("");
  }
  const r = ritmoDe(dias, cumple);
  const horas = [...new Set([o.hora, "07:00", "13:00", "18:00", "21:00"])].sort();
  const limpio = nombre.replace(/\s+/g, " ").trim();

  function guardar() {
    if (!limpio) return ponerError("Escribe el nombre del objetivo.");
    if (!dias.length) return ponerError("Elige al menos un día de la semana.");
    const h = conAviso ? leerHora(hora) : null;
    if (conAviso && !h) return ponerError("Escribe la hora del aviso, por ejemplo 7:00, o apaga el aviso.");
    const i = a.intentar({ tipo: "habito", nombre: limpio, ritmo: r.ritmo, veces: r.veces, dias: r.dias, clase: o.clave, detalle: detalle.replace(/\s+/g, " ").trim() || null, hora: h, origen: "teclado" }, clave);
    if (!i.ok) return ponerError(i.error.message);
    // Se cierran esta pantalla y el catálogo.
    a.cerrar();
    a.cerrar();
    a.decir({ texto: `Objetivo creado · ${limpio} · ${textoDeRitmo(r).toLowerCase()}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "habito_archivar", id: clave, archivado: true }) } });
  }

  return (
    <>
      <Encabezado titulo="Nuevo objetivo" atras={a.cerrar} />
      <View style={[s.heroe, s.linea, { gap: 14 }]}>
        <Escenario lado={72}>
          <Premio premio={o.premio} lado={48} />
        </Escenario>
        <View style={{ flex: 1, gap: 2 }}>
          <Text testID="objetivo-titulo" style={{ color: color.tinta, fontSize: 24, lineHeight: 29, fontFamily: F.titulo, letterSpacing: -0.4 }}>{limpio || o.nombre}</Text>
          <Text style={s.txt}>Cada vez que cumplas: {textoDePremio(o)} para {companero}.</Text>
        </View>
      </View>

      <Seccion t="¿Qué días?" />
      <DiasDeLaSemana dias={dias} alCambiar={cambiarDias} />
      <View style={s.envuelve}>
        <Chip t="Todos los días" prueba="dias-todos" activo={dias.length === 7} fn={() => cambiarDias(TODOS)} />
        <Chip t="Lunes a viernes" prueba="dias-laborables" activo={iguales(dias, LABORABLES)} fn={() => cambiarDias(LABORABLES)} />
      </View>
      {dias.length >= 2 && (
        <>
          <Text style={s.txt}>¿Con cuántos de esos días la semana ya cuenta como cumplida? Si un día no puedes, no pasa nada.</Text>
          <View style={s.envuelve}>
            {dias.map((_, i) => (
              <Chip key={i} t={i + 1 === dias.length ? `Los ${i + 1}` : String(i + 1)} prueba={"cumple-" + (i + 1)} nombre={`La semana cumple con ${i + 1} ${i === 0 ? "día" : "días"}`} activo={Math.min(cumple, dias.length) === i + 1} fn={() => ponerCumple(i + 1)} />
            ))}
          </View>
        </>
      )}

      <Seccion t="¿A qué hora, más o menos?" />
      <Interruptor titulo="Avisarme a esa hora" detalle={conAviso ? "No suena el día que ya lo marcaste ni cuando ya cumpliste la semana." : "Sin aviso: tú te acuerdas, o lo ves en Hoy."} valor={conAviso} alCambiar={ponerConAviso} prueba="objetivo-aviso" />
      {conAviso && (
        <>
          <View style={s.envuelve}>
            {horas.map((h) => (
              <Chip key={h} t={h} prueba={"objetivo-hora-" + h} activo={leerHora(hora) === h} fn={() => { ponerHora(h); ponerError(""); }} />
            ))}
          </View>
          <Campo nombre="Hora del aviso" testID="objetivo-hora" placeholder="Otra hora, por ejemplo 6:30" value={hora} keyboardType="numbers-and-punctuation" autoCapitalize="none" onChangeText={(t) => { ponerHora(t); ponerError(""); }} />
        </>
      )}

      {!!o.pregunta && (
        <>
          <Seccion t={o.pregunta.replace(/[¿?]/g, "") + " · opcional"} />
          <Campo nombre={o.pregunta} testID="objetivo-detalle" placeholder={o.clave === "leer" ? "El nombre del libro, por ejemplo Pedro Páramo" : "Puedes dejarlo vacío"} value={detalle} maxLength={120} onChangeText={ponerDetalle} />
        </>
      )}

      <Seccion t="Nombre" />
      <Campo nombre="Nombre del objetivo" testID="objetivo-nombre" placeholder={o.nombre} value={nombre} maxLength={64} onChangeText={(t) => { ponerNombre(t); ponerError(""); }} />

      {!!dias.length && (
        <Nota t={`${textoDeRitmo(r)}${conAviso && leerHora(hora) ? ` · aviso a las ${leerHora(hora)}` : " · sin aviso"}. Al final del día te pregunto si lo cumpliste y lo marcas con un toque.`} />
      )}
      {!!error && <Nota tono="error" t={error} />}
      <Boton t="Empezar" prueba="objetivo-guardar" fn={guardar} />
    </>
  );
}
