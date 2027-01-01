// Elegir día y hora sin bibliotecas extra: botones para lo común y un campo para lo demás.
import React, { useState } from "react";
import { Text, View } from "react-native";
import { sumarDias, sumarMinutos, horaLocal, hoyLocal } from "../dominio/fechas";
import { leerDia } from "../nucleo/entrada";
import { textoDeDiaCorto } from "../nucleo/textos";
import { Campo, Chip } from "./piezas";
import { useTema } from "./tema";

export function SelectorDeDia({ dia, hoy, alCambiar }: { dia: string; hoy: string; alCambiar: (d: string) => void }) {
  const { s } = useTema();
  const rapidos = [hoy, sumarDias(hoy, 1), sumarDias(hoy, 2)];
  const [otra, ponerOtra] = useState(rapidos.includes(dia) ? "" : dia);
  const [abierto, abrir] = useState(!rapidos.includes(dia));
  const leida = leerDia(otra);
  return (
    <View style={{ gap: 8 }}>
      <View style={s.envuelve}>
        {rapidos.map((d, i) => (
          <Chip key={d} prueba={"dia-" + i} t={i === 2 ? "Pasado mañana" : textoDeDiaCorto(d, hoy)} activo={!abierto && dia === d} fn={() => { abrir(false); alCambiar(d); }} />
        ))}
        <Chip prueba="dia-otra" t="Otra fecha" activo={abierto} fn={() => abrir(true)} />
      </View>
      {abierto && (
        <>
          <Campo nombre="Otra fecha, año, mes y día" placeholder="AAAA-MM-DD, por ejemplo 2027-01-15" value={otra} autoCapitalize="none" keyboardType="numbers-and-punctuation" onChangeText={(t) => { ponerOtra(t); const d = leerDia(t); if (d) alCambiar(d); }} />
          <Text style={s.txt}>{leida ? "Fecha: " + textoDeDiaCorto(leida, hoy) : otra ? "Todavía no es una fecha válida." : "Escribe la fecha con números."}</Text>
        </>
      )}
    </View>
  );
}

/** La hora del aviso como texto libre («18:30», «6 pm»). Los atajos solo aparecen cuando el día es hoy. */
export function SelectorDeHora({ valor, alCambiar, dia, hoy, ahora, zona }: { valor: string; alCambiar: (t: string) => void; dia: string; hoy: string; ahora: string; zona: string }) {
  const { s } = useTema();
  const atajos = dia === hoy ? [20, 60, 120].map((min) => ({ min, hora: horaLocal(sumarMinutos(ahora, min), zona), mismoDia: hoyLocal(sumarMinutos(ahora, min), zona) === hoy })).filter((x) => x.mismoDia) : [];
  return (
    <View style={{ gap: 8 }}>
      <Campo nombre="Hora del aviso" testID="campo-hora" placeholder="Hora, por ejemplo 18:30" value={valor} keyboardType="numbers-and-punctuation" autoCapitalize="none" onChangeText={alCambiar} />
      <View style={s.envuelve}>
        {atajos.map((x) => (
          <Chip key={x.min} t={x.min < 60 ? `En ${x.min} min` : x.min === 60 ? "En 1 hora" : `En ${x.min / 60} horas`} activo={valor === x.hora} fn={() => alCambiar(x.hora)} />
        ))}
        {["08:00", "13:00", "18:00", "20:00"].map((h) => (
          <Chip key={h} t={h} activo={valor === h} fn={() => alCambiar(h)} />
        ))}
      </View>
    </View>
  );
}
