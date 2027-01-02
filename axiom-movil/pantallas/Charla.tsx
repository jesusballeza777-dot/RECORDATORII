// Platicar con el compañero: el asistente de Nemi (0.12.0). Se escribe o se dicta arriba y la respuesta queda justo
// debajo; lo anterior baja. Cada respuesta dice de dónde salió (sus fuentes, con página), qué tan segura es y, si propone
// guardar algo, lo deja en una tarjeta que espera tu sí. Nada se guarda sin tocar «Aprobar».
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BadgeCheck, CircleHelp, FileText, Mic, SendHorizontal, ShieldAlert, Sparkles, Square } from "lucide-react-native";
import { leerPlatica, propuestasVistas, type EstadoDePropuesta, type RenglonDePlatica, type RespuestaAnotada } from "../datos/platica";
import { saberDe } from "../datos/saber";
import { saludoDelDia } from "../nucleo/habilidades";
import type { OrdenConClave } from "../datos/aprobar";
import type { EventoDeVoz } from "../nucleo/captura";
import type { Propuesta } from "../nucleo/guardian";
import { NOMBRE_DE_NIVEL } from "../nucleo/memoria";
import { NIVEL_DE_CORONA } from "../nucleo/companero";
import type { Destino } from "../nucleo/saber";
import { borrarCharla } from "../datos/charla";
import { nuevaClave } from "../nativo/reloj";
import { useDictado } from "../nativo/voz";
import { especieDe, nombreDelCompanero, ropaDe } from "../interfaz/companero";
import { Criatura } from "../interfaz/criatura";
import { Boton, Campo, Chip, Nota } from "../interfaz/piezas";
import { F, letra, useTema } from "../interfaz/tema";
import { useAxiom, type Axiom } from "../interfaz/tienda";

/** Para empezar sin escribir: cuatro cosas que siempre se pueden preguntar. */
const PARA_EMPEZAR = ["¿Cómo viene mi día?", "¿Qué tengo atrasado?", "¿Qué sabes de mí?", "¿Qué puedes hacer?"];

const ROTULO_DE_RIESGO: Record<Propuesta["origen"], string | null> = {
  persona: null,
  papel: "Salió de un papel, no de algo que dijiste palabra por palabra. Revísala.",
  claude: "La propuso Claude. Revísala antes de aprobar.",
};

/** A dónde lleva el botón de una respuesta. */
export function irAlDestino(a: Axiom, d: Destino): void {
  if (d.a === "guardar") a.abrir({ tipo: "nueva", titulo: d.texto });
  else if (d.a === "papel") a.abrir({ tipo: "papel", id: d.id });
  else if (d.a === "biblioteca") a.irA("Biblioteca", "Papeles");
  else if (d.a === "recuerdos") a.irA("Biblioteca", "Recuerdos");
  else if (d.a === "actividad") a.abrir({ tipo: "actividad" });
  else if (d.a === "tablero") a.irA("Progreso", "Tablero");
  else if (d.a === "claude") a.abrir({ tipo: "claude" });
  else if (d.a === "funciones") a.abrir({ tipo: "funciones" });
  else if (d.a === "reporte") a.abrir({ tipo: "reporte" });
  else if (d.a === "habitos") a.irA("Plan", "Hábitos");
  else a.irA("Plan", "Metas");
}

/** El texto de una respuesta, con sus marcas [c1] convertidas en numeritos. */
function TextoConCitas({ texto }: { texto: string }) {
  const { color } = useTema();
  const partes = texto.split(/(\[c\d{1,2}\])/g);
  return (
    <Text testID="respuesta-texto" style={{ color: color.tinta, fontSize: letra.cuerpo, lineHeight: 24, fontFamily: F.regular }}>
      {partes.map((p, i) => {
        const m = /^\[c(\d{1,2})\]$/.exec(p);
        return m ? (
          <Text key={i} style={{ color: color.acento, fontFamily: F.negrita, fontSize: letra.minima }}>{` ${m[1]} `}</Text>
        ) : (
          <Text key={i}>{p}</Text>
        );
      })}
    </Text>
  );
}

function Certeza({ nivel }: { nivel: NonNullable<RespuestaAnotada["certeza"]> }) {
  const { color } = useTema();
  const tono = nivel === "verificado" ? { c: color.acento, f: color.acentoSuave, I: BadgeCheck } : nivel === "probable" ? { c: color.atencion, f: color.atencionSuave, I: CircleHelp } : { c: color.error, f: color.errorSuave, I: ShieldAlert };
  const explica = nivel === "verificado" ? "Está tal cual en tu fuente." : nivel === "probable" ? "Compruébalo en la fuente." : "No salió de lo que guardaste.";
  return (
    <View testID={`certeza-${nivel}`} accessibilityLabel={`${NOMBRE_DE_NIVEL[nivel]}. ${explica}`} style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, backgroundColor: tono.f, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, maxWidth: "100%" }}>
      <tono.I size={16} color={tono.c} />
      <Text style={{ color: color.tinta, fontSize: letra.minima, fontFamily: F.negrita, flexShrink: 1 }}>
        {NOMBRE_DE_NIVEL[nivel]}
        <Text style={{ fontFamily: F.regular }}>{` · ${explica}`}</Text>
      </Text>
    </View>
  );
}

function Tarjeta({ p, estado, deshacer }: { p: Propuesta; estado: EstadoDePropuesta; deshacer: OrdenConClave[] }) {
  const a = useAxiom();
  const { color, s } = useTema();
  const [error, ponerError] = useState("");
  const aviso = ROTULO_DE_RIESGO[p.origen] ?? (p.riesgo === "alto" ? "Es algo delicado. Revísalo antes de aprobar." : null);
  return (
    <View testID="propuesta" style={[s.propuesta, estado !== "espera" && { borderColor: color.linea, opacity: estado === "aprobada" ? 1 : 0.75 }]}>
      <Text style={s.marca}>{estado === "espera" ? "Espera tu sí" : estado === "aprobada" ? "Guardado" : estado === "deshecha" ? "Deshecho" : "No se guardó"}</Text>
      <Text testID="propuesta-resumen" style={s.fuerte}>
        {p.resumen}
      </Text>
      {!!p.procedencia && <Text style={s.txt}>De: {p.procedencia}</Text>}
      {estado === "espera" && !!aviso && <Text style={[s.txt, { color: color.atencion, fontFamily: F.semi }]}>{aviso}</Text>}
      {!!error && <Nota tono="error" t={error} />}
      {estado === "espera" && (
        <View style={s.envuelve}>
          <View style={{ flexGrow: 1 }}>
            <Boton
              t="Aprobar"
              prueba="propuesta-aprobar"
              nombre={`Aprobar: ${p.resumen}`}
              fn={() => {
                const r = a.aprobar(p);
                if (!r.ok) return ponerError(r.mensaje);
                ponerError("");
                a.decir({ texto: "Guardado", tono: "ok", accion: r.deshacer.length ? { t: "Deshacer", fn: () => a.deshacerPropuesta(p.id, p.resumen, r.deshacer) } : undefined });
              }}
            />
          </View>
          <Boton tono="linea" t="No" prueba="propuesta-no" nombre={`No guardar: ${p.resumen}`} fn={() => a.rechazar(p)} />
        </View>
      )}
      {estado === "aprobada" && !!deshacer.length && <Chip t="Deshacer" prueba="propuesta-deshacer" nombre={`Deshacer: ${p.resumen}`} fn={() => a.deshacerPropuesta(p.id, p.resumen, deshacer)} />}
    </View>
  );
}

function Respuesta({ r, vistas, ultima }: { r: RespuestaAnotada; vistas: ReturnType<typeof propuestasVistas>; ultima: boolean }) {
  const a = useAxiom();
  const { color, s } = useTema();
  return (
    <View testID="respuesta" style={[s.panel, { gap: 12 }]}>
      <TextoConCitas texto={r.texto} />
      {!!r.certeza && <Certeza nivel={r.certeza} />}
      {!!r.citas.length && (
        <View style={{ gap: 6 }}>
          {r.citas.map((c) => (
            <Pressable
              key={c.n}
              accessibilityRole="button"
              accessibilityLabel={`Fuente ${c.n}: ${c.titulo}${c.pagina ? `, página ${c.pagina}` : ""}. Abrir`}
              testID="cita"
              onPress={() => {
                if (c.clase === "papel") a.abrir({ tipo: "papel", id: c.id, pagina: c.pagina });
                else if (c.clase === "pendiente") a.abrir({ tipo: "ficha", id: c.id });
                else a.irA("Biblioteca", c.clase === "nota" ? "Notas" : "Recuerdos");
              }}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: color.linea, paddingHorizontal: 12, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}
            >
              <Text style={{ color: color.acento, fontFamily: F.negrita, fontSize: letra.apoyo, minWidth: 14 }}>{c.n}</Text>
              <FileText size={17} color={color.tintaSuave} />
              <Text numberOfLines={2} style={{ flex: 1, color: color.tintaSuave, fontSize: letra.apoyo, fontFamily: F.semi }}>
                {c.titulo}
                {c.pagina ? `, página ${c.pagina}` : c.clase === "nota" ? " (nota)" : c.clase === "pendiente" ? " (pendiente)" : ""}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {r.propuestas.map((p) => (
        <Tarjeta key={p.id} p={p} estado={vistas[p.id]?.estado ?? "espera"} deshacer={vistas[p.id]?.deshacer ?? []} />
      ))}
      {!!r.nota && (
        <Text testID="respuesta-nota" style={s.txt}>
          {r.nota}
        </Text>
      )}
      {!!r.ir && <Boton tono="secundario" t={r.ir.rotulo} prueba="respuesta-ir" fn={() => irAlDestino(a, r.ir!)} />}
      {r.cerebro === "claude" && (
        <View style={[s.linea, { gap: 6 }]}>
          <Sparkles size={14} color={color.tintaSuave} />
          <Text testID="con-claude" style={[s.txt, { fontSize: letra.minima }]}>
            Contestó Claude. La certeza la calculó Nemi.
          </Text>
        </View>
      )}
      {ultima && !!r.sugerencias.length && (
        <View style={s.envuelve}>
          {r.sugerencias.map((t) => (
            <Chip key={t} t={t} prueba="sugerencia" fn={() => a.platicar(t)} />
          ))}
        </View>
      )}
    </View>
  );
}

export function Charla() {
  const a = useAxiom();
  const { color, s } = useTema();
  const [texto, ponerTexto] = useState("");
  const [pensando, ponerPensando] = useState<string | null>(null);
  /** Lo que Claude lleva escrito mientras llega su respuesta. Es solo para verlo: lo que queda guardado llega al final. */
  const [avance, ponerAvance] = useState("");
  const [escucha, ponerEscucha] = useState<string | null>(null);
  const [falloDeVoz, ponerFalloDeVoz] = useState("");
  const sesion = useRef<string | null>(null);
  const especie = especieDe(a.ajustes);
  const nombre = nombreDelCompanero(a.ajustes) === "Tu compañero" ? "Nemi" : nombreDelCompanero(a.ajustes);
  const c = a.companero;

  const { turnos, vistas } = useMemo(() => {
    const renglones = leerPlatica(a.base, 40);
    const turnos: { pregunta: RenglonDePlatica | null; respuesta: RenglonDePlatica | null }[] = [];
    for (const r of renglones) {
      if (r.rol === "persona") turnos.push({ pregunta: r, respuesta: null });
      else if (turnos.length && !turnos[turnos.length - 1]!.respuesta) turnos[turnos.length - 1]!.respuesta = r;
      else turnos.push({ pregunta: null, respuesta: r });
    }
    const ids = renglones.flatMap((r) => r.respuesta?.propuestas.map((p) => p.id) ?? []);
    return { turnos: turnos.reverse(), vistas: propuestasVistas(a.base, ids) };
  }, [a.base, a.datos]);

  const enviar = useCallback(
    async (cruda: string) => {
      const frase = cruda.trim();
      if (!frase || pensando) return;
      ponerTexto("");
      ponerPensando(frase);
      ponerAvance("");
      try {
        await a.preguntar(frase, nuevaClave(), ponerAvance);
      } finally {
        ponerPensando(null);
        ponerAvance("");
      }
    },
    [a, pensando],
  );

  // Al abrir, el compañero saluda y cuenta cómo va el día. Se calcula aquí mismo con lo guardado; no se escribe nada.
  const saludo = useMemo(() => saludoDelDia(saberDe(a.base, a.ahora, a.zona, nombre)), [a.base, a.datos, a.hoy, a.zona, nombre]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo que se pidió preguntar desde otra pantalla (una sugerencia, «Datos clave» de un papel) se pregunta al llegar.
  const atendido = useRef(0);
  useEffect(() => {
    if (!a.encargo || a.encargo.n === atendido.current) return;
    atendido.current = a.encargo.n;
    void enviar(a.encargo.frase);
  }, [a.encargo, enviar]);

  const dictado = useDictado(
    useCallback((e: EventoDeVoz) => {
      if (e.sesion !== sesion.current) return;
      if (e.tipo === "parcial" || e.tipo === "final") ponerTexto(e.texto);
      else {
        if (e.tipo === "fallo") ponerFalloDeVoz(e.fallo === "sin_permiso" ? "Nemi no tiene permiso para usar el micrófono. Puedes escribir." : e.fallo === "sin_voz" ? "No escuché nada. Intenta otra vez o escribe." : "El dictado no está disponible ahora. Puedes escribir.");
        sesion.current = null;
        ponerEscucha(null);
      }
    }, []),
  );
  useEffect(() => () => dictado.abortar(), [dictado]);

  async function microfono() {
    if (escucha) return dictado.detener();
    ponerFalloDeVoz("");
    const id = nuevaClave();
    sesion.current = id;
    ponerEscucha(id);
    const fallo = await dictado.iniciar(id);
    if (fallo) {
      sesion.current = null;
      ponerEscucha(null);
      ponerFalloDeVoz(fallo === "sin_permiso" ? "Nemi no tiene permiso para usar el micrófono. Puedes escribir." : "El dictado no está disponible ahora. Puedes escribir.");
    }
  }

  return (
    <>
      <View style={[s.linea, { gap: 12, alignItems: "center" }]}>
        {!!especie && (
          <View style={{ width: 64, height: 64, alignItems: "center", justifyContent: "center" }}>
            <Criatura especie={especie.clave} etapa={c.etapa} animo={c.animo} lado={64} energia={c.energia} gesto={a.gesto} cansado={a.cuidado.estado === "cansado"} corona={c.nivel >= NIVEL_DE_CORONA} radiante={a.cuidado.estado === "radiante"} prendas={ropaDe(a.datos, a.ajustes, c, a.hoy)} />
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text testID="charla-nombre" style={s.h}>
            {nombre}
          </Text>
          <Text testID="charla-cerebro" style={s.txt}>
            {a.claudeListo ? "Contesto con lo tuyo; si hace falta, le pregunto a Claude." : "Contesto dentro de tu teléfono. Nada sale a internet."}
          </Text>
        </View>
      </View>

      <View testID="charla-saludo" style={[s.panel, { gap: 8 }]}>
        <Text style={s.fuerte}>{saludo.saludo}.</Text>
        {!!saludo.comienzo && (
          <Text style={s.txt} testID="charla-comienzo">
            {saludo.comienzo}
          </Text>
        )}
        <Text style={s.txt} testID="charla-resumen">{saludo.texto}</Text>
        {!!turnos.length && !!saludo.sugerencias.length && (
          <View style={s.envuelve}>
            {saludo.sugerencias.map((x) => (
              <Chip key={x} t={x} prueba="saludo-sugerencia" fn={() => void enviar(x)} />
            ))}
          </View>
        )}
      </View>

      <Campo nombre={`Escríbele a ${nombre}`} testID="charla-texto" style={{ minHeight: 64, textAlignVertical: "top" }} multiline maxLength={2000} placeholder="Pregunta por lo que guardaste o pídeme algo" value={texto} onChangeText={ponerTexto} />
      <View style={[s.linea, { gap: 10 }]}>
        <View style={{ flex: 1 }}>
          <Boton t={pensando ? "Pensando…" : "Enviar"} prueba="charla-enviar" apagado={!texto.trim() || !!pensando} icono={<SendHorizontal size={19} color={color.sobre} />} fn={() => void enviar(texto)} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={escucha ? "Dejar de escuchar" : "Dictar la pregunta"} testID="charla-microfono" onPress={() => void microfono()} style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: escucha ? color.secundario : color.acentoSuave, opacity: pressed ? 0.6 : 1 })}>
          {escucha ? <Square size={20} color={color.tinta} fill={color.tinta} /> : <Mic size={22} color={color.acento} />}
        </Pressable>
      </View>
      {!!escucha && <Text style={s.txt}>Te escucho. Toca el cuadro cuando termines y luego «Enviar».</Text>}
      {!!falloDeVoz && <Nota tono="alerta" t={falloDeVoz} />}

      {!!pensando && (
        <View testID="charla-pensando" style={{ gap: 8 }}>
          <Text style={[s.fuerte, { alignSelf: "flex-end", backgroundColor: color.acentoSuave, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "92%", overflow: "hidden" }]}>{pensando}</Text>
          {avance ? (
            <Text testID="charla-avance" accessibilityLiveRegion="polite" style={s.txt}>
              {avance}
            </Text>
          ) : (
            <Text style={s.txt}>{nombre} lo está viendo…</Text>
          )}
        </View>
      )}

      {!turnos.length && !pensando && (
        <View style={[s.panel, { gap: 12 }]} testID="charla-vacia">
          <Text style={s.fuerte}>Hola. Soy {nombre}, tu compañero y tu asistente.</Text>
          <Text style={s.txt}>Te contesto con lo que has guardado y te enseño de dónde salió. No guardo ni cambio nada sin que lo apruebes. Lo tuyo se queda contigo.</Text>
          <View style={s.envuelve}>
            {PARA_EMPEZAR.map((t) => (
              <Chip key={t} t={t} prueba="sugerencia" fn={() => void enviar(t)} />
            ))}
          </View>
        </View>
      )}

      {turnos.map((t, i) => (
        <View key={t.pregunta?.clave ?? t.respuesta?.clave ?? i} style={{ gap: 8 }} testID="turno">
          {!!t.pregunta && (
            <Text testID="pregunta" style={[s.fuerte, { alignSelf: "flex-end", backgroundColor: color.acentoSuave, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "92%", overflow: "hidden" }]}>
              {t.pregunta.texto}
            </Text>
          )}
          {!!t.respuesta?.respuesta && <Respuesta r={t.respuesta.respuesta} vistas={vistas} ultima={i === 0 && !pensando} />}
        </View>
      ))}

      <View style={[s.envuelve, { marginTop: 6 }]}>
        <Chip t="Qué puedo hacer" prueba="abrir-funciones" fn={() => a.abrir({ tipo: "funciones" })} />
        <Chip t="Lo que hice" prueba="abrir-actividad" fn={() => a.abrir({ tipo: "actividad" })} />
        {!!turnos.length && (
          <Chip
            t="Borrar la plática"
            prueba="charla-borrar"
            fn={() => {
              const n = borrarCharla(a.base, a.ahora);
              a.refrescar();
              a.decir({ texto: n ? "Plática borrada. Lo que aprobaste sigue guardado." : "No había nada que borrar.", tono: "ok" });
            }}
          />
        )}
      </View>
    </>
  );
}
