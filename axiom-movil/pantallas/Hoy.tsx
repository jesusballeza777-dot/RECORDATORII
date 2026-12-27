// Hoy: lo que sigue, el plan del día y lo que quedó de días anteriores (con su fecha, sin moverse solo).
import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Mic, Plus } from "lucide-react-native";
import { sumarDias, textoDeDiaHablado } from "../dominio/fechas";
import { resumenDelDia, respuestaDeHoy, textoDelPlan } from "../nucleo/dia";
import { avisoDeFicha, detalleDeFicha, mayuscula } from "../nucleo/textos";
import type { Ficha } from "../datos/base";
import { Barra, Boton, Chip, Fila } from "../interfaz/piezas";
import { color, s } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

export function Hoy() {
  const a = useAxiom();
  const [verHechas, ponerVerHechas] = useState(false);
  const r = useMemo(() => resumenDelDia(a.datos.fichas, a.hoy, a.ahora), [a.datos.fichas, a.hoy, a.ahora]);
  const nombreDeMeta = (id: string | null): string | null => (id ? (a.datos.metas.find((m) => m.id === id)?.nombre ?? null) : null);
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };

  function marcar(f: Ficha) {
    const hecho = a.orden({ tipo: f.hecha ? "abrir" : "cerrar", id: f.id });
    if (hecho && !f.hecha) a.decir({ texto: `Completada · ${f.titulo}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "abrir", id: f.id }) } });
    else if (hecho) a.decir(null);
  }

  /** Reprogramar un pendiente atrasado es una decisión de la persona, y se puede deshacer. */
  function pasar(f: Ficha, dia: string, texto: string) {
    if (f.aviso && f.aviso > a.ahora) return a.abrir({ tipo: "ficha", id: f.id }); // con aviso vivo se decide en el detalle
    const hecho = a.orden({ tipo: "mover", id: f.id, version: f.version, dia, aviso: f.aviso ? "quitar" : "conservar" });
    if (hecho) a.decir({ texto: `${f.titulo} · pasó a ${texto}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "mover", id: f.id, dia: f.dia, aviso: "conservar" }) } });
  }

  const fila = (f: Ficha, extra?: React.ReactNode, etiqueta?: string) => {
    const aviso = avisoDeFicha(f, a.avisos[f.id], marco);
    return (
      <Fila
        key={f.id}
        prueba={"ficha-" + f.titulo}
        titulo={f.titulo}
        detalle={detalleDeFicha(f, a.avisos[f.id], marco, nombreDeMeta(f.meta))}
        alerta={!f.hecha && aviso.clase === "fallo" ? "Toca para revisar el aviso" : null}
        hecha={!!f.hecha}
        alMarcar={() => marcar(f)}
        alAbrir={() => a.abrir({ tipo: "ficha", id: f.id })}
        etiqueta={etiqueta}
      >
        {extra}
      </Fila>
    );
  };

  const sigue = r.siguiente;
  return (
    <>
      <View style={s.panelOscuro}>
        <Text style={[s.marca, { color: color.menta }]}>{mayuscula(textoDeDiaHablado(a.hoy)).toUpperCase()}</Text>
        <Text testID="plan-del-dia" style={{ color: "white", fontSize: 26, fontWeight: "800" }}>
          {textoDelPlan(r)}
        </Text>
        <Barra oscura p={r.porcentaje} nombre={"Plan del día: " + textoDelPlan(r)} />
        <Text testID="resumen-del-dia" style={[s.txt, { color: "#D6E2EC" }]}>
          {respuestaDeHoy(r)}
        </Text>
        <View style={[s.linea, { gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Boton tono="claro" t="Dictar" prueba="hoy-dictar" icono={<Mic size={20} color={color.tinta} />} fn={() => a.ir("Voz")} />
          </View>
          <View style={{ flex: 1 }}>
            <Boton tono="linea" t="Escribir" prueba="hoy-escribir" icono={<Plus size={20} color={color.tinta} />} fn={() => a.abrir({ tipo: "nueva" })} />
          </View>
        </View>
      </View>

      {!!r.porHacer.length && <Text style={s.seccion}>POR HACER HOY · {r.porHacer.length}</Text>}
      {sigue && fila(sigue, undefined, "LO QUE SIGUE")}
      {r.porHacer.filter((f) => f.id !== sigue?.id).map((f) => fila(f))}

      {r.estado === "por_planear" && !r.anteriores.length && <Text style={s.txt}>Aún no planeas nada para hoy. Di «Agrega a mis pendientes de hoy llamar a mamá» o escribe tu primer pendiente.</Text>}
      {r.estado === "completo" && <Text style={[s.txt, { color: color.verde, fontWeight: "700" }]}>Terminaste todo lo que planeaste para hoy.</Text>}

      {!!r.anteriores.length && (
        <>
          <Text style={s.seccion}>DE DÍAS ANTERIORES · {r.anteriores.length}</Text>
          <Text style={s.txt}>Conservan su fecha. Nada se pasa solo a hoy: tú decides qué hacer con cada uno.</Text>
          {r.anteriores.map((f) =>
            fila(
              f,
              <View style={[s.envuelve, { paddingLeft: 50, paddingBottom: 6 }]}>
                <Chip t="Pasar a hoy" nombre={`Pasar a hoy: ${f.titulo}`} fn={() => pasar(f, a.hoy, "hoy")} />
                <Chip t="Mañana" nombre={`Pasar a mañana: ${f.titulo}`} fn={() => pasar(f, sumarDias(a.hoy, 1), "mañana")} />
                <Chip t="Cancelar…" nombre={`Cancelar: ${f.titulo}`} fn={() => a.abrir({ tipo: "ficha", id: f.id })} />
              </View>,
            ),
          )}
        </>
      )}

      {!!r.hechas.length && (
        <>
          <View style={[s.linea, { justifyContent: "space-between" }]}>
            <Text style={s.seccion}>COMPLETADAS HOY · {r.hechas.length}</Text>
            <Chip t={verHechas ? "Ocultar" : "Ver"} nombre={verHechas ? "Ocultar completadas" : "Ver completadas"} fn={() => ponerVerHechas(!verHechas)} />
          </View>
          {verHechas && r.hechas.map((f) => fila(f))}
        </>
      )}
    </>
  );
}
