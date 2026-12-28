// Hoy: lo que sigue, el plan del día y lo que quedó de días anteriores (con su fecha, sin moverse solo).
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { ArrowUpRight, BarChart3, Mic, NotebookPen, Plus, Repeat } from "lucide-react-native";
import { horaLocal, sumarDias, textoDeDiaHablado } from "../dominio/fechas";
import { pulsoDelDia, type Latido } from "../nucleo/pulso";
import { resumenDelDia, respuestaDeHoy, textoDelPlan } from "../nucleo/dia";
import { avisoDeFicha, detalleDeFicha, mayuscula } from "../nucleo/textos";
import type { Ficha } from "../datos/base";
import { Boton, Chip, Fila, Recorrido, Seccion } from "../interfaz/piezas";
import { ANCHO_MAXIMO, color, faseDe, s, SALUDO } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";
import { Anillo } from "../interfaz/vivo";
import { HabitosDeHoy } from "./Habitos";
import { TarjetaDeHallazgo, useHallazgos } from "./Reporte";
import { DIAS_ENTRE_RESPALDOS } from "./Ajustes";
import { diasEntre } from "../dominio/fechas";
import { Nota } from "../interfaz/piezas";

/** Un atajo a una de las tres pantallas que no viven en la barra de abajo. */
function Atajo({ t, icono, prueba, fn }: { t: string; icono: React.ReactNode; prueba: string; fn: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t} testID={prueba} onPress={fn} style={({ pressed }) => [s.panel, { flex: 1, minHeight: 56, padding: 10, gap: 4, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 }]}>
      {icono}
      <Text numberOfLines={1} style={{ color: color.tinta, fontSize: 13, fontWeight: "700" }}>
        {t}
      </Text>
    </Pressable>
  );
}

/** Atención en ámbar, lo que tiene hora o medida en el acento y lo que viene después en gris. Siempre con su palabra. */
const TONO_DE_LATIDO: Record<Latido["clase"], string> = { revisar: color.ambar, hora: color.acento, fecha: color.ambar, meta: color.acento, manana: color.suave };

export function Hoy() {
  const a = useAxiom();
  const [verHechas, ponerVerHechas] = useState(false);
  const ventana = useWindowDimensions();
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
  const fallidos = new Set([...r.porHacer, ...r.anteriores, ...r.proximas].filter((f) => avisoDeFicha(f, a.avisos[f.id], marco).clase === "fallo").map((f) => f.id));
  const pulso = pulsoDelDia({ resumen: r, metas: a.datos.metas, hoy: a.hoy, ahora: a.ahora, zona: a.zona, fallidos });
  const resto = r.porHacer.filter((f) => f.id !== sigue?.id);
  // La frase del plan va junto al anillo solo si cabe la palabra más larga («completados», unos 200 puntos con letra normal).
  // En pantalla angosta o con letra grande baja a todo lo ancho: nunca se parte a media palabra.
  const libre = Math.min(ventana.width, ANCHO_MAXIMO) - 36 - 40 - 112 - 14;
  const estrecha = libre < 200 * ventana.fontScale;
  const plan = (
    <Text testID="plan-del-dia" style={{ color: color.tinta, fontSize: 28, lineHeight: 32, fontWeight: "700", letterSpacing: -0.7 }}>
      {textoDelPlan(r)}
    </Text>
  );
  const alTocar = (l: Latido) => (l.destino.tipo === "agenda" ? a.ir("Agenda") : a.abrir(l.destino));
  // «AXIOM nota»: en Hoy solo lo que pide una decisión, dos como mucho, y sin lo que la persona cerró en los últimos 7 días.
  const descartes = useMemo(() => {
    try {
      return JSON.parse(a.ajustes.descartes) as Record<string, string>;
    } catch {
      return {};
    }
  }, [a.ajustes.descartes]);
  const notados = useHallazgos(a)
    .filter((x) => x.tipo === "repetido" || x.tipo === "habito_hoy" || x.tipo === "aplazado" || x.tipo === "carga")
    .filter((x) => !descartes[x.clave] || descartes[x.clave]! <= sumarDias(a.hoy, -7))
    .slice(0, 2);
  // El respaldo se recuerda una vez por semana, y solo cuando ya hay algo que perder.
  const diasSinRespaldo = a.ajustes.ultimoRespaldo ? diasEntre(a.ajustes.ultimoRespaldo, a.ahora) : null;
  const guardado = a.datos.fichas.length + a.datos.metas.length + a.datos.habitos.length + a.datos.apuntes.length;
  const tocaRespaldar = guardado >= 5 && (diasSinRespaldo === null || diasSinRespaldo >= DIAS_ENTRE_RESPALDOS) && (!descartes.respaldo || descartes.respaldo <= sumarDias(a.hoy, -7));
  const cerrarHallazgo = (clave: string) => {
    const vivos = Object.fromEntries(Object.entries(descartes).filter(([, dia]) => dia > sumarDias(a.hoy, -7)));
    a.ajustar("descartes", JSON.stringify({ ...vivos, [clave]: a.hoy }));
  };
  return (
    <>
      <View style={s.heroe}>
        <View style={[s.linea, { gap: 14, alignItems: estrecha ? "center" : "flex-start" }]}>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={s.marca}>{mayuscula(textoDeDiaHablado(a.hoy)).toUpperCase()}</Text>
            <Text style={[s.txt, { color: color.tintaSuave }]}>{SALUDO[faseDe(horaLocal(a.ahora, a.zona))]}</Text>
            {!estrecha && plan}
          </View>
          <Anillo p={r.porcentaje} tamano={estrecha ? 88 : 112} grosor={estrecha ? 9 : 11} nombre={"Plan del día: " + textoDelPlan(r)}>
            <Text style={[s.cifra, { fontSize: estrecha ? 26 : r.porcentaje === null ? 30 : 34 }]}>{r.porcentaje === null ? "—" : r.completadas}</Text>
            <Text style={{ color: color.suave, fontSize: estrecha ? 10 : 12, fontWeight: "700", letterSpacing: 1 }}>{r.porcentaje === null ? "SIN PLAN" : `DE ${r.total}`}</Text>
          </Anillo>
        </View>
        {estrecha && plan}
        <Text testID="resumen-del-dia" style={[s.txt, { color: color.tintaSuave }]}>
          {respuestaDeHoy(r)}
        </Text>
        <View style={[s.linea, { gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Boton t="Dictar" prueba="hoy-dictar" icono={<Mic size={20} color={color.sobre} />} fn={() => a.ir("Voz")} />
          </View>
          <View style={{ flex: 1 }}>
            <Boton tono="linea" t="Escribir" prueba="hoy-escribir" icono={<Plus size={20} color={color.tinta} />} fn={() => a.abrir({ tipo: "nueva" })} />
          </View>
        </View>
      </View>

      <View style={[s.linea, { gap: 8 }]}>
        <Atajo t="Hábitos" prueba="hoy-habitos" icono={<Repeat size={20} color={color.acento} />} fn={() => a.abrir({ tipo: "habitos" })} />
        <Atajo t="Notas" prueba="hoy-notas" icono={<NotebookPen size={20} color={color.acento} />} fn={() => a.abrir({ tipo: "notas" })} />
        <Atajo t="Reporte" prueba="hoy-reporte" icono={<BarChart3 size={20} color={color.acento} />} fn={() => a.abrir({ tipo: "reporte" })} />
      </View>

      {!!pulso.length && (
        <>
          <Seccion t="PULSO" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="pulso" style={{ marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 10 }}>
            {pulso.map((l) => (
              <Pressable key={l.clave} accessibilityRole="button" accessibilityLabel={`${l.rotulo}. ${l.texto}. ${l.detalle}`} testID={"latido-" + l.clase} onPress={() => alTocar(l)} style={({ pressed }) => [s.panel, { width: 214, gap: 6, padding: 14, opacity: pressed ? 0.6 : 1 }]}>
                <View style={[s.linea, { justifyContent: "space-between" }]}>
                  <View style={[s.linea, { gap: 6 }]}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: TONO_DE_LATIDO[l.clase] }} />
                    <Text style={[s.marca, { color: TONO_DE_LATIDO[l.clase] }]}>{l.rotulo}</Text>
                  </View>
                  <ArrowUpRight size={18} color={color.contorno} />
                </View>
                <Text numberOfLines={2} style={s.fuerte}>
                  {l.texto}
                </Text>
                <Text numberOfLines={2} style={s.txt}>
                  {l.detalle}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      {!!r.porHacer.length && <Seccion t={`POR HACER HOY · ${r.porHacer.length}`} />}
      {sigue && fila(sigue, undefined, "LO QUE SIGUE")}
      {!!resto.length && <Recorrido>{resto.map((f) => fila(f))}</Recorrido>}

      {r.estado === "por_planear" && !r.anteriores.length && <Text style={s.txt}>Aún no planeas nada para hoy. Di «Agrega a mis pendientes de hoy llamar a mamá» o escribe tu primer pendiente.</Text>}
      {r.estado === "completo" && <Text style={[s.txt, { color: color.acento, fontWeight: "700" }]}>Terminaste todo lo que planeaste para hoy.</Text>}

      <HabitosDeHoy />

      {notados.map((x) => (
        <TarjetaDeHallazgo key={x.clave} x={x} alCerrar={() => cerrarHallazgo(x.clave)} />
      ))}

      {tocaRespaldar && (
        <Nota tono="alerta" t={diasSinRespaldo === null ? "Aún no tienes ningún respaldo. Si el teléfono se pierde o se daña, se pierde todo." : `Tu último respaldo tiene ${diasSinRespaldo} días.`}>
          <View style={s.envuelve}>
            <Chip t="Hacer respaldo" prueba="hoy-respaldo" fn={() => a.abrir({ tipo: "respaldo" })} />
            <Chip t="Ahora no" prueba="hoy-respaldo-cerrar" nombre="Recordármelo en una semana" fn={() => cerrarHallazgo("respaldo")} />
          </View>
        </Nota>
      )}

      {!!r.anteriores.length && (
        <>
          <Seccion t={`DE DÍAS ANTERIORES · ${r.anteriores.length}`} />
          <Text style={s.txt}>Conservan su fecha. Nada se pasa solo a hoy: tú decides qué hacer con cada uno.</Text>
          {r.anteriores.map((f) =>
            fila(
              f,
              <View style={[s.envuelve, { paddingLeft: 52, paddingBottom: 6 }]}>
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
          <Seccion t={`COMPLETADAS HOY · ${r.hechas.length}`}>
            <Chip t={verHechas ? "Ocultar" : "Ver"} nombre={verHechas ? "Ocultar completadas" : "Ver completadas"} fn={() => ponerVerHechas(!verHechas)} />
          </Seccion>
          {verHechas && r.hechas.map((f) => fila(f))}
        </>
      )}
    </>
  );
}
