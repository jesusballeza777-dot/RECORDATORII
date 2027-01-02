// Voz: dictar o escribir, ver qué se entendió y confirmar. Lo dictado es una propuesta hasta que queda guardado.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AudioLines, Check, Mic } from "lucide-react-native";
import { hoyLocal, horaLocal, sumarDias, textoDeDiaCompleto } from "../dominio/fechas";
import { abrirSesion, cancelarSesion, claveDeTarea, coincidencia, proponer, recibir, textoRecuperable, type FalloDeVoz, type Propuesta, type Sesion } from "../nucleo/captura";
import { aprendidasDe, claseDe, claseDeFicha, nombreDeClase, type Clase } from "../nucleo/clases";
import { objetivoParecido } from "../nucleo/dichos";
import { frasesDePlan } from "../nucleo/plan";
import { FRASES_DE_EJEMPLO, sugerenciasDeVoz } from "../nucleo/sugerencias";
import { corregir, esCorregible, type Corregible } from "../nucleo/correccion";
import type { Borrador } from "../nucleo/entender";
import { cuentaDeMedicion, TEXTO_DE_FALTA } from "../nucleo/medicion";
import { instanteDeAviso } from "../nucleo/entrada";
import { resumenDelDia, respuestaDeHoy } from "../nucleo/dia";
import { avanceDe, textoDeValor } from "../nucleo/avance";
import { detalleDeFicha, mayuscula, textoDeDiaCorto } from "../nucleo/textos";
import type { Ficha } from "../datos/base";
import { avisoDeVoz, useDictado } from "../nativo/voz";
import { ahora as leerReloj, nuevaClave, zonaDelTelefono } from "../nativo/reloj";
import { elegirFoto, fotoCompartida, tomarFoto, type PapelElegido } from "../nativo/papeles";
import { avisoDeCompartido } from "../nucleo/compartido";
import { Boton, Campo, Chip, Fila, Interruptor, Nota, Seccion } from "../interfaz/piezas";
import { SelectorDeHora } from "../interfaz/selectores";
import { EtiquetaDeClase, FichaEntendida, SelectorDeClase } from "../interfaz/clases";
import { F, useTema } from "../interfaz/tema";
import { Onda, Orbe } from "../interfaz/vivo";
import { useAxiom } from "../interfaz/tienda";
import { habitosVivos, marcarHabito } from "../interfaz/acciones";
import { horaHabitual } from "../nucleo/patrones";

const FALLO: Record<FalloDeVoz, string> = {
  sin_permiso: "No hay permiso para usar el micrófono. Escribe aquí abajo: funciona igual.",
  sin_servicio: "Este teléfono no ofrece dictado sin conexión. Escribe aquí abajo: funciona igual.",
  sin_idioma: "Falta el español para dictar sin conexión. Puedes instalarlo en los ajustes del teléfono o escribir aquí abajo.",
  sin_voz: "No se oyó nada. Toca el micrófono para intentar otra vez o escribe aquí abajo.",
  interrumpida: "El dictado se interrumpió. Lo que se alcanzó a oír quedó aquí abajo para que lo completes.",
  otro: "El dictado no funcionó esta vez. Lo que se alcanzó a oír quedó aquí abajo.",
};

/** La lista completa de frases de ejemplo: las de siempre y las que entiende desde la 0.11.0. */
const EJEMPLOS = ["Agrega a mis pendientes de hoy llamar a mamá", ...FRASES_DE_EJEMPLO, "Nota: el plomero cobra 500 pesos", "Nuevo objetivo ir al gym 4 veces por semana", "El viernes a las 5 de la tarde ir al dentista", "¿Cómo voy con mis metas?"];

/** Qué se puede decir para corregir cada propuesta. Se enseña junto al botón: nadie tiene que adivinarlo. */
const AYUDA_PARA_CORREGIR: Record<Corregible["tipo"], string> = {
  revisar: "Di «mejor a las siete», «mejor el viernes», «sin alarma», «también comprar pan», «guárdalo» o «descarta».",
  elegir_hora: "Di «de la tarde», «a las 6 de la tarde», «sin alarma» o «descarta».",
  falta_hora: "Di «a las 6 de la tarde», «en 20 minutos», «sin alarma» o «descarta».",
  varias: "Di «quita la segunda», «también pagar la luz», «guárdalas» o «descarta».",
};

const PASOS = ["Escucho", "Entiendo", "Tú confirmas"] as const;

/** El plan a la vista: en qué va Nemi con lo que dijiste. -1 = en espera. Nada se guarda sin pasar por aquí. */
function Pasos({ paso }: { paso: number }) {
  const { color } = useTema();
  return (
    <View accessible accessibilityLabel={paso < 0 ? "En espera" : `Paso ${paso + 1} de 3: ${PASOS[paso]}`} style={{ alignSelf: "stretch", paddingVertical: 4 }}>
      {/* Las dos uniones van detrás de los círculos; cada paso ocupa un tercio, así cabe en cualquier pantalla. */}
      <View style={{ pointerEvents: "none", position: "absolute", top: 14, left: "16.6%", width: "33.4%", height: 2, backgroundColor: paso >= 1 ? color.acento : color.linea }} />
      <View style={{ pointerEvents: "none", position: "absolute", top: 14, left: "50%", width: "33.4%", height: 2, backgroundColor: paso >= 2 ? color.acento : color.linea }} />
      <View style={{ flexDirection: "row" }}>
        {PASOS.map((t, i) => {
          const hecho = i < paso;
          const actual = i === paso;
          return (
            <View key={t} style={{ flex: 1, alignItems: "center", gap: 4 }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", borderWidth: 1.75, borderColor: hecho || actual ? color.acento : color.linea, backgroundColor: hecho ? color.acento : color.fondo }}>
                {hecho ? <Check size={14} color={color.sobre} strokeWidth={3.5} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: actual ? color.acento : "transparent" }} />}
              </View>
              <Text style={{ fontSize: 13, fontFamily: hecho || actual ? F.negrita : F.semi, textAlign: "center", color: hecho || actual ? color.tinta : color.tintaSuave }}>{t}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function Voz() {
  const { color, s } = useTema();
  const a = useAxiom();
  const [sesion, ponerSesion] = useState<Sesion | null>(null);
  const [texto, ponerTexto] = useState(a.ajustes.borrador);
  const [propuesta, ponerPropuesta] = useState<Propuesta | null>(null);
  const [aviso, ponerAviso] = useState<{ t: string; tono: "info" | "alerta" | "error" } | null>(null);
  const [titulo, ponerTitulo] = useState("");
  const [meta, ponerMeta] = useState<string | null>(null);
  const [hora, ponerHora] = useState("");
  const [elegidas, ponerElegidas] = useState<boolean[]>([]);
  const [metaMedida, ponerMetaMedida] = useState<string | null>(null);
  /** Qué ficha de «Entendí» está abierta para corregirla con un toque. */
  const [editando, ponerEditando] = useState<null | "dia" | "hora" | "tipo">(null);
  /** El tipo que la persona eligió a mano para esta propuesta. null = el que Nemi dedujo. */
  const [claseElegida, ponerClaseElegida] = useState<Clase | null>(null);
  /** Cuántas veces seguidas no se entendió: a la segunda se enseñan ejemplos. */
  const [tropiezos, ponerTropiezos] = useState(0);
  const atendida = useRef<string | null>(null);
  /** La propuesta que se está corrigiendo con la voz. Mientras exista, lo que se oiga es una corrección, no un pendiente nuevo. */
  const corrigiendo = useRef<Corregible | null>(null);
  const [enCorreccion, ponerEnCorreccion] = useState(false);
  /** La persona dijo «no, es un pendiente»: esa frase se lee sin buscarle notas ni hábitos. */
  const comoPendiente = useRef(false);
  /** true = lo que se analiza llegó de otra app: pasa por revisión aunque «revisar siempre» esté apagado. */
  const conRevision = useRef(false);
  /** «Llegó un texto desde otra app…»: se queda a la vista mientras se revisa lo que llegó. */
  const [llegada, ponerLlegada] = useState<string | null>(null);
  const datos = useRef(a);
  datos.current = a;
  const elegido = useRef({ elegidas, meta, claseElegida });
  elegido.current = { elegidas, meta, claseElegida };
  // Lo que la persona ya acomodó a mano enseña a Nemi: esas palabras ganan a la lista de fábrica.
  const aprendidas = useMemo(() => aprendidasDe(a.datos.fichas), [a.datos.fichas]);
  const objetivosVivos = useMemo(() => a.datos.habitos.filter((h) => !h.archivado), [a.datos.habitos]);

  const dictado = useDictado(useCallback((e) => ponerSesion((previa) => recibir(previa, e)), []));
  const { abortar } = dictado;
  useEffect(() => abortar, [abortar]); // al salir de la pantalla se corta el micrófono

  const limpiar = useCallback(() => {
    ponerPropuesta(null);
    ponerAviso(null);
    ponerMeta(null);
    ponerHora("");
    ponerMetaMedida(null);
    ponerEditando(null);
    ponerClaseElegida(null);
  }, []);

  const mostrar = useCallback((p: Propuesta) => {
    ponerPropuesta(p);
    ponerEditando(null);
    ponerTropiezos((n) => (p.tipo === "duda" ? n + 1 : 0));
    if ("titulo" in p) ponerTitulo(p.titulo);
    if (p.tipo === "varias") ponerElegidas(p.partes.map(() => true));
    if (p.tipo === "medicion") ponerMetaMedida(p.candidatas.length === 1 ? p.candidatas[0]! : null);
  }, []);

  /** Guarda una tarea de la sesión con su clave estable y solo entonces confirma en pantalla. */
  const guardar = useCallback(
    (s: Sesion, t: { titulo: string; dia: string; aviso: string | null; meta?: string | null; clase?: Clase | null }, n = 0): boolean => {
      const x = datos.current;
      const id = claveDeTarea(s, n);
      // El tipo solo se guarda cuando la persona lo eligió a mano; si no, se deduce del título cada vez que se muestra.
      const i = x.intentar({ tipo: "alta", titulo: t.titulo, dia: t.dia, aviso: t.aviso, meta: t.meta ?? null, origen: s.origen, zona: s.zona, ...(t.clase ? { clase: t.clase } : {}) }, id);
      if (!i.ok) {
        ponerAviso({ t: i.error.message + " Lo que dijiste sigue aquí abajo.", tono: "error" });
        return false;
      }
      return true;
    },
    [],
  );

  /** Guarda una nota de la sesión y lo confirma con «Deshacer» (que la archiva, no la borra). */
  const guardarNota = useCallback((s: Sesion, nota: string): boolean => {
    const x = datos.current;
    const id = "nota:" + s.id;
    const i = x.intentar({ tipo: "apunte", texto: nota, dia: x.hoy, origen: s.origen }, id);
    if (!i.ok) {
      ponerAviso({ t: i.error.message + " Lo que dijiste sigue aquí abajo.", tono: "error" });
      return false;
    }
    limpiar();
    x.decir({ texto: `Nota guardada · ${nota.length > 60 ? nota.slice(0, 57) + "…" : nota}`, tono: "ok", accion: { t: "Deshacer", fn: () => x.orden({ tipo: "apunte_archivar", id, archivado: true }) } });
    return true;
  }, [limpiar]);

  /** Anota el libro (o el detalle) de un hábito. Deshacer vuelve a poner el anterior. */
  const anotarDetalle = useCallback((habito: string, detalle: string): boolean => {
    const x = datos.current;
    const h = x.datos.habitos.find((y) => y.id === habito);
    if (!h) return false;
    const i = x.intentar({ tipo: "habito_editar", id: h.id, cambios: { detalle } });
    if (!i.ok) {
      ponerAviso({ t: i.error.message, tono: "error" });
      return false;
    }
    limpiar();
    x.decir({
      texto: i.r.sinCambios ? `Ya lo tenías anotado · ${detalle}` : `Anotado en «${h.nombre}» · ${detalle}`,
      tono: "ok",
      accion: i.r.sinCambios ? undefined : { t: "Deshacer", fn: () => x.orden({ tipo: "habito_editar", id: h.id, cambios: { detalle: h.detalle } }) },
    });
    return true;
  }, [limpiar]);

  const terminar = useCallback(
    (s: Sesion, t: { titulo: string; dia: string }, cuantas = 1) => {
      const x = datos.current;
      const donde = t.dia === x.hoy ? "Hoy" : textoDeDiaCorto(t.dia, x.hoy);
      x.ajustar("borrador", "");
      ponerTexto("");
      ponerSesion(null);
      limpiar();
      if (t.dia === x.hoy) x.ir("Hoy");
      else x.irA("Plan", "Agenda");
      x.decir({
        texto: cuantas > 1 ? `Guardadas ${cuantas} tareas` : `Guardado en ${donde} · ${t.titulo}`,
        tono: "ok",
        accion: cuantas > 1 ? undefined : { t: "Deshacer", fn: () => x.orden({ tipo: "deshacer", id: s.id }, "deshacer:" + s.id) },
      });
    },
    [limpiar],
  );

  /** Convierte el texto en propuesta. Solo el resultado final del micrófono puede guardarse sin revisar. */
  const resolver = useCallback(
    (s: Sesion, frase: string) => {
      const x = datos.current;
      limpiar();
      const ahora = leerReloj();
      const p = proponer(s, frase, { ahora, zona: zonaDelTelefono(), fichas: x.datos.fichas, metas: x.datos.metas, revisarSiempre: x.ajustes.revisarSiempre || conRevision.current, habitos: x.datos.habitos, soloPendiente: comoPendiente.current });
      const soltar = () => {
        x.ajustar("borrador", "");
        ponerTexto("");
        ponerSesion(null);
      };
      if (p.tipo === "apunte" && p.directa) {
        if (guardarNota(s, p.texto)) soltar();
        else mostrar({ ...p, directa: false });
        return;
      }
      if (p.tipo === "marca" && p.directa) {
        const h = x.datos.habitos.find((y) => y.id === p.habito);
        if (h && marcarHabito(x, h, p.dia, s.origen, p.nota, "marca:" + s.id)) {
          soltar();
          x.ir("Hoy");
        } else mostrar({ ...p, directa: false });
        return;
      }
      if (p.tipo === "detalle" && p.directa) {
        if (anotarDetalle(p.habito, p.detalle)) soltar();
        else mostrar({ ...p, directa: false });
        return;
      }
      if (p.tipo === "meta_nueva") {
        soltar();
        x.abrir({ tipo: "meta_nueva", inicial: { nombre: p.nombre, unidad: p.unidad, fin: p.fin, corte: p.corte, anioSupuesto: p.anioSupuesto } });
        return;
      }
      if (p.tipo === "habito_nuevo") {
        soltar();
        x.abrir({ tipo: "habito_nuevo", inicial: { nombre: p.nombre, ritmo: p.ritmo, veces: p.veces, hora: p.hora, dosHoras: p.dosHoras, dias: p.dias, origen: s.origen } });
        return;
      }
      if (p.tipo === "consulta" && p.cual !== "hoy" && p.cual !== "metas") {
        soltar();
        if (p.cual === "reporte") x.abrir({ tipo: "reporte", periodo: p.periodo, atras: p.atras });
        else if (p.cual === "notas") x.abrir({ tipo: "notas" });
        else {
          const vivos = habitosVivos(x);
          const cumplidos = vivos.filter((y) => y.e.cumplida).length;
          const deHoy = vivos.filter((y) => y.e.tocaHoy && !y.e.hechoHoy).length;
          x.abrir({ tipo: "habitos" });
          x.decir({ texto: vivos.length ? `${cumplidos} de ${vivos.length} ${vivos.length === 1 ? "hábito" : "hábitos"} con la semana cumplida. ${deHoy ? `Hoy te ${deHoy === 1 ? "falta 1" : `faltan ${deHoy}`}.` : "Hoy no te falta ninguno."}` : "Todavía no tienes hábitos.", tono: "ok" });
        }
        return;
      }
      if (p.tipo === "guardar") {
        if (guardar(s, p)) terminar(s, p);
        else mostrar({ tipo: "revisar", titulo: p.titulo, dia: p.dia, aviso: null, coincide: null });
        return;
      }
      if (p.tipo === "consulta" && (p.cual === "hoy" || p.cual === "metas")) {
        const hoy = hoyLocal(ahora, zonaDelTelefono());
        const logradas = x.datos.metas.filter((m) => avanceDe(m).lograda).length;
        const respuesta =
          p.cual === "hoy"
            ? respuestaDeHoy(resumenDelDia(x.datos.fichas, hoy, ahora))
            : x.datos.metas.length
              ? `Tienes ${x.datos.metas.length} ${x.datos.metas.length === 1 ? "meta" : "metas"} y ${logradas} ${logradas === 1 ? "lograda" : "logradas"}.`
              : "Todavía no tienes metas.";
        ponerTexto("");
        ponerSesion(null);
        if (p.cual === "hoy") x.ir("Hoy");
        else x.irA("Plan", "Metas");
        x.decir({ texto: respuesta, tono: "ok" });
        return;
      }
      mostrar(p);
    },
    [guardar, terminar, mostrar, limpiar, guardarNota, anotarDetalle],
  );

  /** Aplica lo que se dijo para corregir. Si no se entendió, la propuesta sigue en pantalla tal como estaba. */
  const alCorregir = useCallback(
    (s: Sesion, base: Corregible) => {
      const x = datos.current;
      if (!s.final) return ponerAviso({ t: `${s.fallo === "sin_voz" || !s.fallo ? "No se oyó la corrección." : FALLO[s.fallo]} Tu propuesta sigue aquí.`, tono: "alerta" });
      const r = corregir(base, s.final, leerReloj(), zonaDelTelefono(), x.datos.fichas);
      switch (r.tipo) {
        case "no_es":
          return ponerAviso({ t: `Oí «${s.final}» y no supe qué corregir. ${AYUDA_PARA_CORREGIR[base.tipo]}`, tono: "alerta" });
        case "duda":
          return ponerAviso({ t: r.mensaje, tono: "alerta" });
        case "descartar":
          limpiar();
          return ponerAviso({ t: "Descartado. No se guardó nada.", tono: "info" });
        case "cambio":
          mostrar(r.propuesta);
          return ponerAviso({ t: r.dice, tono: "info" });
        case "confirmar": {
          if (base.tipo === "revisar") {
            const t = { titulo: base.titulo, dia: base.dia, aviso: base.aviso, meta: elegido.current.meta, clase: elegido.current.claseElegida };
            if (guardar(s, t)) terminar(s, t);
          } else if (base.tipo === "varias") {
            const hechas = base.partes.filter((b, i) => elegido.current.elegidas[i] && guardar(s, b, i));
            if (hechas.length) terminar(s, hechas[0]!, hechas.length);
            else ponerAviso({ t: "No hay ninguna marcada para guardar.", tono: "alerta" });
          }
        }
      }
    },
    [guardar, terminar, mostrar, limpiar],
  );

  // Cuando el micrófono termina: el texto queda en el campo (nunca se pierde) y se resuelve una sola vez por sesión.
  useEffect(() => {
    if (!sesion || sesion.origen !== "voz" || sesion.estado !== "lista" || atendida.current === sesion.id) return;
    atendida.current = sesion.id;
    const base = corrigiendo.current;
    if (base) {
      corrigiendo.current = null;
      ponerEnCorreccion(false);
      return alCorregir(sesion, base);
    }
    const oido = textoRecuperable(sesion);
    if (oido) {
      ponerTexto(oido);
      a.ajustar("borrador", oido);
    }
    if (sesion.final) resolver(sesion, sesion.final);
    else ponerAviso({ t: FALLO[sesion.fallo ?? "otro"], tono: "alerta" });
  }, [sesion, resolver, alCorregir, a]);

  // Llegar desde el widget «Dictar»: se empieza a escuchar de una vez, como si se hubiera tocado el micrófono.
  useEffect(() => {
    if (!a.porDictar) return;
    a.atenderDictado();
    if (sesion?.estado !== "escuchando") void tocarMicrofono();
    // Solo cuando llega la señal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.porDictar]);

  // Llegar desde «Compartir → Nemi» en otra app (0.15.0). Un texto se analiza como si se hubiera escrito, pero SIEMPRE
  // pasa por revisión (aunque «revisar siempre» esté apagado); una foto entra por el mismo camino que «Tomar una foto».
  useEffect(() => {
    const c = a.compartido;
    if (!c) return;
    a.atenderCompartido();
    if (c.clase === "texto") analizar(c.texto, false, true);
    else void conFoto(() => fotoCompartida(c.uri));
    // Después de analizar: así el aviso de que llegó de otra app no lo borra la limpieza de la propuesta anterior.
    ponerLlegada(avisoDeCompartido(c));
    // Solo cuando llega algo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.compartido]);

  /** El micrófono, pero para corregir lo que está en pantalla. Lo que ya se escribió en el título se respeta. */
  async function corregirConVoz() {
    if (sesion?.estado === "escuchando") return dictado.detener();
    if (!esCorregible(propuesta)) return;
    corrigiendo.current = propuesta.tipo === "revisar" ? { ...propuesta, titulo: titulo.replace(/\s+/g, " ").trim() || propuesta.titulo } : propuesta;
    ponerAviso(null);
    ponerEnCorreccion(true);
    const nueva = abrirSesion(nuevaClave(), "voz", leerReloj(), zonaDelTelefono());
    ponerSesion(nueva);
    const fallo = await dictado.iniciar(nueva.id, propuesta.tipo);
    if (fallo) ponerSesion((previa) => recibir(previa, { sesion: nueva.id, tipo: "fallo", fallo }));
  }

  async function tocarMicrofono() {
    if (sesion?.estado === "escuchando") return dictado.detener();
    corrigiendo.current = null;
    comoPendiente.current = false;
    ponerEnCorreccion(false);
    limpiar();
    const nueva = abrirSesion(nuevaClave(), "voz", leerReloj(), zonaDelTelefono());
    ponerSesion(nueva);
    const fallo = await dictado.iniciar(nueva.id);
    if (fallo) ponerSesion((previa) => recibir(previa, { sesion: nueva.id, tipo: "fallo", fallo }));
  }

  function analizar(frase: string, soloPendiente = false, deAfuera = false) {
    comoPendiente.current = soloPendiente;
    conRevision.current = deAfuera;
    if (!deAfuera) ponerLlegada(null);
    if (sesion?.estado === "escuchando") {
      dictado.abortar();
      ponerSesion(cancelarSesion(sesion));
    }
    corrigiendo.current = null;
    ponerEnCorreccion(false);
    const s = abrirSesion(nuevaClave(), "teclado", leerReloj(), zonaDelTelefono());
    ponerSesion(s);
    ponerTexto(frase);
    a.ajustar("borrador", frase);
    resolver(s, frase);
  }

  /** Con una foto: se toma o se elige aquí y se revisa en «Guardar un papel», donde se ve lo leído y el pendiente propuesto. */
  async function conFoto(pedir: () => Promise<PapelElegido>) {
    const r = await pedir();
    if (!r.ok) {
      if (r.motivo === "sin_permiso") ponerAviso({ t: "Nemi no tiene permiso para usar la cámara. Puedes darlo en los ajustes del teléfono, o elegir una foto que ya tengas.", tono: "alerta" });
      else if (r.motivo !== "cancelado") ponerAviso({ t: "No se pudo abrir esa foto.", tono: "error" });
      return;
    }
    if (r.clase === "texto") return analizar(r.texto.slice(0, 300));
    a.abrir({ tipo: "papel_nuevo", foto: r });
  }

  const escuchando = sesion?.estado === "escuchando";
  const p = propuesta;
  const orbe = p && !escuchando ? 92 : 168;
  const metaDe = (id: string | null) => a.datos.metas.find((m) => m.id === id) ?? null;
  const dondeSeGuarda = (dia: string) => (dia === a.hoy ? "Guardar en Hoy" : `Guardar para ${textoDeDiaCorto(dia, a.hoy).toLowerCase()}`);
  // Hoy y mañana se dicen así; cualquier otro día va con su fecha completa, año incluido: «el 3 de enero» puede ser del año que viene.
  const diaClaro = (dia: string) => (dia === a.hoy || dia === sumarDias(a.hoy, 1) ? textoDeDiaCorto(dia, a.hoy) : mayuscula(textoDeDiaCompleto(dia)));
  const resumen = (b: { dia: string; aviso: string | null }) => `${diaClaro(b.dia)} · ${b.aviso ? "Aviso " + horaLocal(b.aviso, a.zona) : "Sin alarma"}`;
  const corrector = esCorregible(p) && (
    <View style={{ gap: 6 }}>
      <Boton tono="secundario" t={escuchando && enCorreccion ? "Terminar la corrección" : "Corregir con voz"} prueba="corregir-voz" apagado={escuchando && !enCorreccion} fn={() => void corregirConVoz()} />
      <Text style={s.txt}>{AYUDA_PARA_CORREGIR[p.tipo]}</Text>
    </View>
  );
  const aRevisar = (b: Pick<Borrador, "titulo" | "dia" | "aviso">) => mostrar({ tipo: "revisar", titulo: b.titulo, dia: b.dia, aviso: b.aviso, coincide: coincidencia(a.datos.fichas, b.titulo, b.dia, sesion?.id) });
  // «Prueba decir…»: primero lo que todavía no se ha usado; rota con el día.
  const sugeridas = sugerenciasDeVoz(
    { pendientes: a.datos.fichas.length, conAviso: a.datos.fichas.filter((f) => f.aviso).length, notas: a.datos.apuntes.length, objetivos: objetivosVivos.length, marcas: a.datos.marcas.length, metas: a.datos.metas.length },
    Number(a.hoy.slice(8, 10)),
  );
  /** Cambia el día de lo que se está revisando. El aviso conserva su hora; si en ese día ya pasó, se dice y no se cambia nada. */
  const cambiarDia = (p: Extract<Propuesta, { tipo: "revisar" }>, dia: string) => {
    const limpio = titulo.replace(/\s+/g, " ").trim() || p.titulo;
    let avisoNuevo = p.aviso;
    if (p.aviso) {
      const leido = instanteDeAviso(dia, horaLocal(p.aviso, a.zona), a.zona, leerReloj());
      if (!leido.ok) return ponerAviso({ t: `${leido.mensaje} El día no se cambió.`, tono: "alerta" });
      avisoNuevo = leido.aviso;
    }
    ponerAviso(null);
    mostrar({ tipo: "revisar", titulo: limpio, dia, aviso: avisoNuevo, coincide: coincidencia(a.datos.fichas, limpio, dia, sesion?.id) });
  };

  return (
    <>
      {/* Con una propuesta en pantalla el orbe se encoge: lo que hay que revisar queda a la vista y cerca del pulgar. */}
      <View style={{ alignItems: "center", gap: 12, paddingTop: p ? 4 : 26 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={escuchando ? "Terminar de dictar" : "Dictar un pendiente"}
          testID="microfono"
          onPress={() => void tocarMicrofono()}
          style={({ pressed }) => ({ width: orbe + 8, height: orbe + 8, borderRadius: (orbe + 8) / 2, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}
        >
          <Orbe tamano={orbe} estado={escuchando ? "escuchando" : "activo"}>
            {escuchando ? <AudioLines size={orbe / 3} color={color.sobre} /> : <Mic size={orbe / 3} color={color.sobre} strokeWidth={2.2} />}
          </Orbe>
        </Pressable>
        {!p && <Onda activa={escuchando} />}
        <Text style={[s.h, { textAlign: "center", fontSize: 21 }]} accessibilityLiveRegion="polite">
          {escuchando ? (enCorreccion ? "Escuchando tu corrección… toca para terminar" : "Escuchando… toca para terminar") : "Toca y di tu pendiente"}
        </Text>
        {escuchando && !!sesion.parcial && (
          <Text testID="parcial" style={[s.fuerte, { textAlign: "center", fontStyle: "italic", color: color.acento }]}>
            {sesion.parcial}
          </Text>
        )}
        {!escuchando && !p && <Text style={[s.txt, { textAlign: "center" }]}>La voz se entiende en tu teléfono. No se graba ni se envía.</Text>}
        {!escuchando && !p && (
          <View style={{ alignSelf: "stretch", gap: 6 }} testID="prueba-decir">
            <Text style={[s.txt, { textAlign: "center" }]}>Prueba decir:</Text>
            <View style={[s.envuelve, { justifyContent: "center" }]}>
              {sugeridas.map((t) => (
                <Chip key={t} t={`«${t}»`} nombre={t} prueba={"sugerida-" + t} fn={() => analizar(t)} />
              ))}
            </View>
          </View>
        )}
        <Pasos paso={escuchando ? 0 : p ? (p.tipo === "duda" || p.tipo === "sin_meta" || p.tipo === "respuesta" ? 1 : 2) : -1} />
        {!!avisoDeVoz && <Nota tono="info" t={avisoDeVoz} />}
      </View>

      {llegada && <Nota tono="info" t={llegada} />}
      {aviso && <Nota tono={aviso.tono} t={aviso.t} />}

      {p?.tipo === "duda" && (
        <View style={{ gap: 8 }} testID="duda">
          {/* Nunca se pierde lo dicho: si no se entendió como pendiente, se puede guardar tal cual como nota. */}
          <Nota tono="alerta" t={p.mensaje}>
            {!!sesion && !!texto.trim() && <Boton tono="linea" t="Guardarlo como nota" prueba="duda-como-nota" fn={() => { if (guardarNota(sesion, texto.trim().slice(0, 2000))) { a.ajustar("borrador", ""); ponerTexto(""); ponerSesion(null); } }} />}
          </Nota>
          {tropiezos >= 2 && (
            <>
              <Text style={s.txt}>Así sí te entiendo. Toca una para probar:</Text>
              <View style={s.envuelve}>
                {sugeridas.map((t) => (
                  <Chip key={t} t={t} fn={() => analizar(t)} />
                ))}
              </View>
            </>
          )}
        </View>
      )}

      {p?.tipo === "respuesta" && (
        <View style={s.propuesta} testID="respuesta">
          {/* Una pregunta sobre lo guardado: se contesta aquí, con la lista para abrir cada pendiente. No se guarda nada. */}
          <Text style={s.marca}>Esto es lo que tienes</Text>
          <Text testID="respuesta-texto" style={s.h}>{p.texto}</Text>
          {p.fichas
            .map((id) => a.datos.fichas.find((f) => f.id === id))
            .filter((f): f is Ficha => !!f)
            .map((f) => (
              <Fila key={f.id} prueba={"respuesta-" + f.titulo} titulo={f.titulo} tipo={<EtiquetaDeClase clase={claseDeFicha(f, aprendidas)} />} detalle={detalleDeFicha(f, a.avisos[f.id], { hoy: a.hoy, zona: a.zona, ahora: a.ahora })} hecha={!!f.hecha}
                alMarcar={() => {
                  const hecho = a.orden({ tipo: f.hecha ? "abrir" : "cerrar", id: f.id });
                  if (hecho && !f.hecha) a.decir({ texto: `Completada · ${f.titulo}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "abrir", id: f.id }) } });
                }}
                alAbrir={() => a.abrir({ tipo: "ficha", id: f.id })}
              />
            ))}
          {/* Nunca se pierde lo dicho: si no era una pregunta, se guarda tal cual como nota con un toque. */}
          {p.sinDatos && !!sesion && !!texto.trim() && <Boton tono="linea" t="No era pregunta: guardarlo como nota" prueba="respuesta-como-nota" fn={() => { if (guardarNota(sesion, texto.trim().slice(0, 2000))) { a.ajustar("borrador", ""); ponerTexto(""); ponerSesion(null); } }} />}
          <Boton tono={p.sinDatos ? "linea" : "secundario"} t="Listo" prueba="respuesta-listo" fn={() => { a.ajustar("borrador", ""); ponerTexto(""); ponerSesion(null); limpiar(); }} />
        </View>
      )}

      {p?.tipo === "revisar" && sesion && (
        <View style={s.propuesta} testID="vista-previa">
          <Text style={s.marca}>Revisa antes de guardar</Text>
          <Campo nombre="Título del pendiente" testID="previa-titulo" value={titulo} maxLength={220} multiline onChangeText={ponerTitulo} />
          {(() => {
            // «Entendí»: lo que Nemi leyó, en fichas. Cada una se corrige con un toque; nada se guarda hasta confirmar.
            const deducida = claseDe(titulo, aprendidas);
            const clase = claseElegida ?? deducida.clase;
            const dias = [0, 1, 2, 3, 4, 5, 6].map((n) => sumarDias(a.hoy, n));
            return (
              <View style={{ gap: 8 }} testID="entendi">
                <Text style={s.txt} accessibilityLabel={`Entendí: ${resumen(p)}. Tipo: ${nombreDeClase(clase)}.`}>
                  Entendí esto. Toca una ficha para cambiarla.
                </Text>
                <View style={s.envuelve}>
                  <FichaEntendida cual="dia" t={diaClaro(p.dia)} abierta={editando === "dia"} prueba="entendi-dia" fn={() => ponerEditando(editando === "dia" ? null : "dia")} />
                  <FichaEntendida cual="hora" t={p.aviso ? "Aviso " + horaLocal(p.aviso, a.zona) : "Sin alarma"} abierta={editando === "hora"} prueba="entendi-hora" fn={() => { ponerHora(p.aviso ? horaLocal(p.aviso, a.zona) : ""); ponerEditando(editando === "hora" ? null : "hora"); }} />
                  <FichaEntendida cual="tipo" clase={clase} t={nombreDeClase(clase)} abierta={editando === "tipo"} prueba="entendi-tipo" fn={() => ponerEditando(editando === "tipo" ? null : "tipo")} />
                </View>
                {editando === "dia" && (
                  <View style={s.envuelve} testID="elegir-otro-dia">
                    {dias.map((d) => (
                      <Chip key={d} t={mayuscula(textoDeDiaCorto(d, a.hoy))} activo={d === p.dia} prueba={"otro-dia-" + d} fn={() => cambiarDia(p, d)} />
                    ))}
                  </View>
                )}
                {editando === "hora" && (
                  <View style={{ gap: 8 }} testID="elegir-otra-hora">
                    <SelectorDeHora valor={hora} alCambiar={ponerHora} dia={p.dia} hoy={a.hoy} ahora={a.ahora} zona={a.zona} />
                    <View style={s.envuelve}>
                      <Boton
                        tono="secundario"
                        t="Poner esa hora"
                        prueba="otra-hora-poner"
                        fn={() => {
                          const leido = instanteDeAviso(p.dia, hora, a.zona, leerReloj());
                          if (!leido.ok) return ponerAviso({ t: leido.mensaje, tono: "error" });
                          ponerAviso(null);
                          mostrar({ ...p, titulo, aviso: leido.aviso });
                        }}
                      />
                      {p.aviso && <Boton tono="linea" t="Sin alarma" prueba="otra-hora-quitar" fn={() => mostrar({ ...p, titulo, aviso: null })} />}
                    </View>
                  </View>
                )}
                {editando === "tipo" && (
                  <View style={{ gap: 6 }} testID="elegir-tipo">
                    <SelectorDeClase valor={clase} alElegir={(c) => { ponerClaseElegida(c === deducida.clase ? null : c); ponerEditando(null); }} />
                    <Text style={s.txt}>
                      {deducida.porque ? `Lo puse en ${nombreDeClase(deducida.clase)} por «${deducida.porque}»${deducida.aprendida ? ", como tú lo acomodaste antes" : ""}.` : "No reconocí de qué tipo es; quedó en General."} Si lo cambias, lo recuerdo para la próxima.
                    </Text>
                  </View>
                )}
              </View>
            );
          })()}
          {(() => {
            // «Gym 6:30» y ya existe el objetivo «Ir al gym»: en vez de un pendiente suelto, su aviso puede ir en el objetivo.
            const id = p.aviso ? objetivoParecido(titulo, objetivosVivos) : null;
            const h = id ? objetivosVivos.find((y) => y.id === id) : null;
            const nueva = p.aviso ? horaLocal(p.aviso, a.zona) : "";
            if (!h || h.hora === nueva) return null;
            return (
              <Nota tono="info" t={`Se parece a tu objetivo «${h.nombre}»${h.hora ? `, que avisa a las ${h.hora}` : ", que no tiene aviso"}.`}>
                <Boton
                  tono="linea"
                  t={`Mejor avisarme a las ${nueva} cada día que toca`}
                  prueba="aviso-al-objetivo"
                  fn={() => {
                    const i = a.intentar({ tipo: "habito_editar", id: h.id, cambios: { hora: nueva } });
                    if (!i.ok) return ponerAviso({ t: i.error.message, tono: "error" });
                    a.ajustar("borrador", "");
                    ponerTexto("");
                    ponerSesion(null);
                    limpiar();
                    a.decir({ texto: `«${h.nombre}» ahora avisa a las ${nueva}. No se creó ningún pendiente.`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "habito_editar", id: h.id, cambios: { hora: h.hora } }) } });
                  }}
                />
              </Nota>
            );
          })()}
          {(() => {
            // Si a este mismo pendiente casi siempre le pones aviso a la misma hora, se ofrece; nunca se pone solo.
            const usual = p.aviso ? null : horaHabitual(titulo, a.datos.fichas, a.zona);
            const leido = usual ? instanteDeAviso(p.dia, usual.hora, a.zona, a.ahora) : null;
            if (!usual || !leido?.ok) return null;
            return <Chip t={`Ponerle aviso a las ${usual.hora}, como otras ${usual.veces} veces`} prueba="hora-habitual" fn={() => mostrar({ ...p, titulo, aviso: leido.aviso })} />;
          })()}
          {p.coincide && (
            <Nota tono="alerta" t={`Ya tienes «${p.coincide.titulo}» para ${textoDeDiaCorto(p.dia, a.hoy).toLowerCase()}${p.coincide.hecha ? " (ya la completaste)" : ""}.`}>
              <Boton tono="linea" t="Abrir la que ya existe" fn={() => a.abrir({ tipo: "ficha", id: p.coincide!.id })} />
            </Nota>
          )}
          {!!a.datos.metas.length && (
            <>
              <Text style={s.txt}>Vincular a una meta (opcional). No cambia su avance.</Text>
              <View style={s.envuelve}>
                {a.datos.metas.map((m) => (
                  <Chip key={m.id} t={m.nombre} activo={meta === m.id} fn={() => ponerMeta(meta === m.id ? null : m.id)} />
                ))}
              </View>
            </>
          )}
          <Boton
            t={p.coincide ? "Crear otra igual" : dondeSeGuarda(p.dia)}
            prueba="previa-guardar"
            fn={() => {
              const t = { titulo: titulo.replace(/\s+/g, " ").trim(), dia: p.dia, aviso: p.aviso, meta, clase: claseElegida };
              if (!t.titulo) return ponerAviso({ t: "Escribe qué vas a hacer.", tono: "error" });
              if (guardar(sesion, t)) terminar(sesion, t);
            }}
          />
          {corrector}
          {/* Si se dijo un día o una hora, la nota se lleva la frase completa: así no se pierde cuándo era. */}
          <Boton tono="linea" t="Mejor como nota" prueba="previa-como-nota" fn={() => mostrar({ tipo: "apunte", texto: (((p.aviso || p.dia !== a.hoy) && texto.trim()) || titulo || p.titulo).replace(/\s+/g, " ").trim().slice(0, 2000), directa: false })} />
          <Boton tono="linea" t="Descartar" fn={limpiar} />
        </View>
      )}

      {p?.tipo === "elegir_hora" && (
        <View style={s.propuesta} testID="elegir-hora">
          <Text style={s.marca}>{p.yaPaso ? "Hoy ya pasó esa hora" : "¿A qué hora?"}</Text>
          <Text style={s.h}>{p.titulo}</Text>
          <Text style={s.txt}>{p.yaPaso ? "¿Lo dejo para mañana? No lo cambio sin que me digas." : `${diaClaro(p.dia)} · ${p.opciones.length > 1 || p.otroDia?.length ? "No adivino cuál es: elige." : "No adivino si es de mañana o de tarde."}`}</Text>
          <View style={s.envuelve}>
            {p.opciones.map((o) => (
              <Boton key={o.hora} tono="secundario" t={p.yaPaso ? `Mañana ${o.hora}` : p.otroDia?.length ? `Hoy ${o.hora}` : o.hora} prueba={"hora-" + o.hora} fn={() => aRevisar({ titulo: p.titulo, dia: p.dia, aviso: o.aviso })} />
            ))}
            {(p.otroDia ?? []).map((o) => (
              <Boton key={"m" + o.hora} tono="secundario" t={`Mañana ${o.hora}`} prueba={"manana-" + o.hora} fn={() => aRevisar({ titulo: p.titulo, dia: o.dia, aviso: o.aviso })} />
            ))}
            {/* Sin alarma y sin día dicho, se queda en hoy: pasarlo a mañana solo tiene sentido si se elige una hora de mañana. */}
            <Boton tono="linea" t="Sin alarma" prueba="hora-sin-alarma" fn={() => aRevisar({ titulo: p.titulo, dia: p.yaPaso ? a.hoy : p.dia, aviso: null })} />
          </View>
          {corrector}
        </View>
      )}

      {p?.tipo === "falta_hora" && (
        <View style={s.propuesta}>
          <Text style={s.marca}>¿A qué hora te aviso?</Text>
          <Text style={s.h}>{p.titulo}</Text>
          <SelectorDeHora valor={hora} alCambiar={ponerHora} dia={p.dia} hoy={a.hoy} ahora={a.ahora} zona={a.zona} />
          <Boton
            t="Continuar"
            fn={() => {
              const leido = instanteDeAviso(p.dia, hora, a.zona, leerReloj());
              if (!leido.ok) return ponerAviso({ t: leido.mensaje, tono: "error" });
              ponerAviso(null);
              aRevisar({ titulo: p.titulo, dia: p.dia, aviso: leido.aviso });
            }}
          />
          <Boton tono="linea" t="Guardar sin alarma" fn={() => aRevisar({ titulo: p.titulo, dia: p.dia, aviso: null })} />
          {corrector}
        </View>
      )}

      {p?.tipo === "elegir_dia" && (
        <View style={s.propuesta} testID="elegir-dia">
          <Text style={s.marca}>{p.motivo === "cambio" ? "Cambió el día mientras dictabas" : "¿Qué día?"}</Text>
          <Text style={s.h}>{p.titulo}</Text>
          <Text style={s.txt}>{p.motivo === "cambio" ? "¿Para qué día lo guardo?" : "Eso se puede entender de dos maneras y no quiero adivinar. ¿Para qué día lo guardo?"}</Text>
          {p.opciones.map((o) => (
            <Boton key={o.dia} tono="secundario" prueba={"dia-" + o.dia} t={mayuscula(textoDeDiaCorto(o.dia, a.hoy)) + " · " + textoDeDiaCompleto(o.dia)} fn={() => aRevisar({ titulo: p.titulo, dia: o.dia, aviso: o.aviso })} />
          ))}
        </View>
      )}

      {p?.tipo === "varias" && sesion && (
        <View style={s.propuesta} testID="varias">
          <Text style={s.marca}>Entendí {p.partes.length} tareas</Text>
          <Text style={s.txt}>Marca las que quieres guardar.</Text>
          {p.partes.map((b, i) => (
            <Pressable key={i} accessibilityRole="checkbox" accessibilityState={{ checked: !!elegidas[i] }} onPress={() => ponerElegidas(elegidas.map((v, j) => (j === i ? !v : v)))} style={[s.linea, { minHeight: 52, padding: 8, borderRadius: 12, backgroundColor: elegidas[i] ? color.acentoSuave : color.fondo }]}>
              <Text style={{ fontSize: 22, color: elegidas[i] ? color.acento : color.contorno }}>{elegidas[i] ? "☑" : "☐"}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.fuerte}>{b.titulo}</Text>
                <Text style={s.txt}>{resumen(b)}</Text>
              </View>
            </Pressable>
          ))}
          <Boton
            t={`Guardar ${elegidas.filter(Boolean).length} ${elegidas.filter(Boolean).length === 1 ? "tarea" : "tareas"}`}
            prueba="varias-guardar"
            apagado={!elegidas.some(Boolean)}
            fn={() => {
              const hechas = p.partes.filter((b, i) => elegidas[i] && guardar(sesion, b, i));
              if (hechas.length) terminar(sesion, hechas[0]!, hechas.length);
            }}
          />
          {p.unida && <Boton tono="linea" t="Es una sola tarea" fn={() => aRevisar(p.unida!)} />}
          {corrector}
          <Boton tono="linea" t="Descartar" fn={limpiar} />
        </View>
      )}

      {p?.tipo === "medicion" && sesion && (
        <View style={s.propuesta} testID="medicion">
          <Text style={s.marca}>{p.modo === "total" ? "Registrar total" : "Sumar avance"}</Text>
          {p.candidatas.length > 1 && (
            <>
              <Text style={s.txt}>Tienes varias metas en {p.unidad}. ¿A cuál va?</Text>
              <View style={s.envuelve}>
                {p.candidatas.map((id) => (
                  <Chip key={id} t={metaDe(id)?.nombre ?? ""} activo={metaMedida === id} fn={() => ponerMetaMedida(id)} />
                ))}
              </View>
            </>
          )}
          {(() => {
            const m = metaDe(metaMedida);
            if (!m) return null;
            const c = cuentaDeMedicion(p.modo, p.cantidad, m.valor);
            if (typeof c === "string") return <Nota tono="alerta" t={`${m.nombre}: ${TEXTO_DE_FALTA[c]}`} />;
            return (
              <>
                <Text style={s.h}>{m.nombre}</Text>
                <Text style={s.fuerte}>
                  {c.anterior === null ? "Sin datos" : `${c.anterior} ${m.unidad}`} → {c.nuevo} {m.unidad}
                </Text>
                <Text style={s.txt}>{p.modo === "incremento" ? `Se suman ${c.cantidad} a lo que llevas.` : "Se registra como tu total; no se suma a lo anterior."}</Text>
                <Boton
                  t={p.modo === "incremento" ? `Sumar ${c.cantidad}` : `Registrar ${c.nuevo}`}
                  prueba="medicion-confirmar"
                  fn={() => {
                    const i = a.intentar({ tipo: "medir", meta: m.id, modo: p.modo, cantidad: p.cantidad, origen: sesion.origen }, "medir:" + sesion.id);
                    if (!i.ok) return ponerAviso({ t: i.error.message, tono: "error" });
                    a.ajustar("borrador", "");
                    ponerTexto("");
                    limpiar();
                    a.irA("Plan", "Metas");
                    a.decir({ texto: `Registrado · ${textoDeValor({ ...m, valor: c.nuevo })}`, tono: "ok" });
                  }}
                />
              </>
            );
          })()}
          <Boton tono="linea" t="No era un avance: guardarlo como pendiente" fn={() => aRevisar({ titulo: mayuscula(texto.trim()), dia: a.hoy, aviso: null })} />
        </View>
      )}

      {p?.tipo === "apunte" && sesion && (
        <View style={s.propuesta} testID="propuesta-nota">
          <Text style={s.marca}>Nota · revisa antes de guardar</Text>
          <Text style={s.h}>{p.texto}</Text>
          <Text style={s.txt}>Una nota no es un pendiente: no tiene fecha ni se completa.</Text>
          <Boton t="Guardar nota" prueba="nota-confirmar" fn={() => { if (guardarNota(sesion, p.texto)) { a.ajustar("borrador", ""); ponerTexto(""); ponerSesion(null); } }} />
          {/* Como pendiente se vuelve a leer: si la frase traía día u hora («la cita es el 15 a las 10»), se respetan. */}
          <Boton tono="linea" t="Mejor como pendiente" prueba="apunte-como-pendiente" fn={() => analizar(p.texto, true)} />
          <Boton tono="linea" t="Descartar" fn={limpiar} />
        </View>
      )}

      {(p?.tipo === "marca" || p?.tipo === "elegir_habito") && sesion && (
        <View style={s.propuesta} testID="propuesta-marca">
          <Text style={s.marca}>{p.tipo === "marca" ? "¿Lo marco como hecho?" : "¿Cuál hábito?"}</Text>
          <Text style={s.txt}>
            {p.dia === a.hoy ? "Hoy" : mayuscula(textoDeDiaCorto(p.dia, a.hoy))}
            {p.nota ? ` · ${p.nota}` : ""}
          </Text>
          {(p.tipo === "marca" ? [p.habito] : p.candidatos).map((id) => {
            const h = a.datos.habitos.find((y) => y.id === id);
            if (!h) return null;
            return (
              <Boton
                key={id}
                tono={p.tipo === "marca" ? "principal" : "secundario"}
                t={p.tipo === "marca" ? `Marcar «${h.nombre}»` : h.nombre}
                prueba={"marcar-" + h.nombre}
                fn={() => {
                  if (!marcarHabito(a, h, p.dia, sesion.origen, p.nota, "marca:" + sesion.id)) return;
                  a.ajustar("borrador", "");
                  ponerTexto("");
                  ponerSesion(null);
                  limpiar();
                  a.ir("Hoy");
                }}
              />
            );
          })}
          <Boton tono="linea" t="No, es un pendiente" prueba="marca-es-pendiente" fn={() => analizar(texto, true)} />
          <Boton tono="linea" t="Descartar" fn={limpiar} />
        </View>
      )}

      {p?.tipo === "detalle" && (
        <View style={s.propuesta} testID="propuesta-detalle">
          <Text style={s.marca}>¿Lo anoto en tu hábito?</Text>
          <Text style={s.h}>{p.detalle}</Text>
          <Text style={s.txt}>Queda en «{a.datos.habitos.find((y) => y.id === p.habito)?.nombre ?? "tu hábito"}». Cada día que marques llevará este nombre.</Text>
          <Boton t="Anotarlo" prueba="detalle-confirmar" fn={() => { if (anotarDetalle(p.habito, p.detalle)) { a.ajustar("borrador", ""); ponerTexto(""); ponerSesion(null); } }} />
          <Boton tono="linea" t="No, es un pendiente" fn={() => analizar(texto, true)} />
          <Boton tono="linea" t="Descartar" fn={limpiar} />
        </View>
      )}

      {p?.tipo === "plan" && (() => {
        const h = a.datos.habitos.find((y) => y.id === p.habito);
        const plan = { cuando: p.cuando, donde: p.donde, obstaculo: "", salida: "" };
        return (
          <View style={s.propuesta} testID="propuesta-plan">
            <Text style={s.marca}>¿Es tu plan para «{h?.nombre ?? "tu hábito"}»?</Text>
            <Text style={s.h}>{frasesDePlan(h?.nombre ?? "hacerlo", plan)[0]}</Text>
            <Text style={s.txt}>Decidir desde antes cuándo y dónde ayuda a que sí ocurra. No marca nada ni crea avisos.</Text>
            <Boton
              t="Sí, guardar el plan"
              prueba="plan-confirmar"
              fn={() => {
                if (!a.orden({ tipo: "habito_plan", id: p.habito, plan }, sesion ? "plan:" + sesion.id : undefined)) return;
                a.ajustar("borrador", "");
                ponerTexto("");
                ponerSesion(null);
                limpiar();
                a.decir({ texto: `Plan guardado · ${h?.nombre ?? "hábito"}`, tono: "ok", accion: { t: "Ver", fn: () => a.abrir({ tipo: "habito", id: p.habito }) } });
              }}
            />
            <Boton tono="linea" t="No, es un pendiente" prueba="plan-es-pendiente" fn={() => analizar(texto, true)} />
            <Boton tono="linea" t="Descartar" fn={limpiar} />
          </View>
        );
      })()}

      {p?.tipo === "sin_meta" && (
        <Nota tono="alerta" t={`Suena a un avance, pero no tienes una meta que se mida en ${p.unidad}.`}>
          <Boton tono="linea" t="Crear esa meta" fn={() => a.irA("Plan", "Metas")} />
          <Boton tono="linea" t="Guardarlo como pendiente" fn={() => aRevisar({ titulo: mayuscula(texto.trim()), dia: a.hoy, aviso: null })} />
        </Nota>
      )}

      <Seccion t="O escríbelo" />
      <Campo nombre="Escribe tu pendiente o una pregunta" testID="voz-texto" style={{ minHeight: 84, textAlignVertical: "top" }} multiline placeholder="El viernes a las 5 de la tarde ir al dentista" value={texto} onChangeText={(t) => { ponerTexto(t); if (propuesta) limpiar(); }} onBlur={() => a.ajustar("borrador", texto)} />
      <Boton t="Revisar y guardar" prueba="voz-analizar" apagado={!texto.trim()} fn={() => analizar(texto)} />

      <Seccion t="O con una foto" />
      <Text style={s.txt}>Un recibo, una nota o una cita. Nemi la lee dentro de tu teléfono y te propone el pendiente: en un recibo, 4 días antes de que venza.</Text>
      <Boton tono="secundario" t="Tomar una foto" prueba="voz-foto" fn={() => void conFoto(tomarFoto)} />
      <Boton tono="linea" t="Elegir una foto que ya tengo" prueba="voz-foto-elegir" fn={() => void conFoto(elegirFoto)} />

      <Interruptor prueba="revisar-siempre" titulo="Revisar siempre antes de guardar" detalle={a.ajustes.revisarSiempre ? "Nada se guarda sin que lo confirmes." : "«Agrega a mis pendientes de hoy…» se guarda al instante y puedes deshacerlo."} valor={a.ajustes.revisarSiempre} alCambiar={(v) => a.ajustar("revisarSiempre", v)} />

      <Seccion t="Prueba una frase" />
      <View style={s.envuelve}>
        {EJEMPLOS.map((t) => (
          <Chip key={t} t={t} fn={() => analizar(t)} />
        ))}
      </View>
    </>
  );
}
