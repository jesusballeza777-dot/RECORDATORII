// Agregar un pendiente con el teclado: título, día y, solo si se quiere, aviso y meta.
import React, { useState } from "react";
import { Text, View } from "react-native";
import { instanteDeAviso } from "../nucleo/entrada";
import { coincidencia } from "../nucleo/captura";
import { horaHabitual } from "../nucleo/patrones";
import { textoDeDiaCorto } from "../nucleo/textos";
import { Boton, Campo, Chip, Encabezado, Nota, Seccion } from "../interfaz/piezas";
import { SelectorDeDia, SelectorDeHora } from "../interfaz/selectores";
import { useTema } from "../interfaz/tema";
import { useAxiom, useClave } from "../interfaz/tienda";

export function NuevaTarea({ meta: metaInicial = null, titulo: tituloInicial = "" }: { meta?: string | null; titulo?: string }) {
  const { s } = useTema();
  const a = useAxiom();
  const [clave] = useClave();
  const [titulo, ponerTitulo] = useState(tituloInicial);
  const [dia, ponerDia] = useState(a.hoy);
  const [conAviso, ponerConAviso] = useState(false);
  const [hora, ponerHora] = useState("");
  const [meta, ponerMeta] = useState<string | null>(metaInicial);
  const [error, ponerError] = useState("");
  const [repetida, ponerRepetida] = useState(false);

  // Si a este mismo pendiente casi siempre le pones aviso a la misma hora, se ofrece con un toque; nunca se pone solo.
  const usual = horaHabitual(titulo, a.datos.fichas, a.zona);

  function guardar(aunqueSeRepita = false) {
    ponerError("");
    const limpio = titulo.replace(/\s+/g, " ").trim();
    if (!limpio) return ponerError("Escribe qué vas a hacer.");
    let aviso: string | null = null;
    if (conAviso) {
      const leido = instanteDeAviso(dia, hora, a.zona, a.ahora);
      if (!leido.ok) return ponerError(leido.mensaje);
      aviso = leido.aviso;
    }
    if (!aunqueSeRepita && coincidencia(a.datos.fichas, limpio, dia)) return ponerRepetida(true);
    const i = a.intentar({ tipo: "alta", titulo: limpio, dia, aviso, meta, origen: "teclado", zona: a.zona }, clave);
    if (!i.ok) return ponerError(i.error.message);
    a.cerrar();
    a.decir({
      texto: `Guardado en ${dia === a.hoy ? "Hoy" : textoDeDiaCorto(dia, a.hoy)} · ${limpio}`,
      tono: "ok",
      accion: { t: "Deshacer", fn: () => a.orden({ tipo: "deshacer", id: clave }, "deshacer:" + clave) },
    });
  }

  return (
    <>
      <Encabezado titulo="Nuevo pendiente" atras={a.cerrar} />
      <Campo nombre="Qué vas a hacer" testID="nueva-titulo" placeholder="Qué vas a hacer, por ejemplo llamar a mamá" value={titulo} maxLength={220} autoFocus multiline onChangeText={(t) => { ponerTitulo(t); ponerRepetida(false); }} />
      <Seccion t="¿Para qué día?" />
      <SelectorDeDia dia={dia} hoy={a.hoy} alCambiar={(d) => { ponerDia(d); ponerRepetida(false); }} />
      <Seccion t="Aviso · opcional" />
      <View style={s.envuelve}>
        <Chip t="Sin alarma" activo={!conAviso} fn={() => ponerConAviso(false)} />
        <Chip t="Avisarme a una hora" prueba="nueva-con-aviso" activo={conAviso} fn={() => ponerConAviso(true)} />
      </View>
      {!conAviso && !!usual && <Chip t={`A las ${usual.hora}, como otras ${usual.veces} veces`} prueba="nueva-hora-habitual" fn={() => { ponerConAviso(true); ponerHora(usual.hora); }} />}
      {conAviso && <SelectorDeHora valor={hora} alCambiar={ponerHora} dia={dia} hoy={a.hoy} ahora={a.ahora} zona={a.zona} />}
      {!!a.datos.metas.length && (
        <>
          <Seccion t="Meta · opcional" />
          <Text style={s.txt}>Vincularlo solo lo relaciona. Completarlo no cambia el avance de la meta.</Text>
          <View style={s.envuelve}>
            {a.datos.metas.map((m) => (
              <Chip key={m.id} t={m.nombre} activo={meta === m.id} fn={() => ponerMeta(meta === m.id ? null : m.id)} />
            ))}
          </View>
        </>
      )}
      {!!error && <Nota tono="error" t={error} />}
      {repetida ? (
        <Nota tono="alerta" t={`Ya tienes «${titulo.trim()}» para ${textoDeDiaCorto(dia, a.hoy).toLowerCase()}.`}>
          <Boton tono="linea" t="Crear otro igual" fn={() => guardar(true)} />
          <Boton tono="secundario" t="No crear" fn={a.cerrar} />
        </Nota>
      ) : (
        <Boton t={dia === a.hoy ? "Guardar en Hoy" : "Guardar"} prueba="nueva-guardar" fn={() => guardar()} />
      )}
    </>
  );
}
