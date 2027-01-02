// Hábitos: lo que se repite y se marca cada día que se cumple. La semana se mide contra su meta (4 de 4), no contra
// «todos los días o nada»: un día sin marcar no rompe nada, y lo que se hace de más se cuenta.
import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Check, Plus } from "lucide-react-native";
import { habitosArchivados, historialDeHabito } from "../datos/consultas";
import type { Habito } from "../datos/base";
import { leerHora } from "../nucleo/entrada";
import { diasDe, escribirDias, textoDeFalta, textoDeRacha, textoDeRitmo, textoDeSemana, type EstadoDeHabito, type Ritmo } from "../nucleo/habitos";
import { objetivoDe, textoDePremio } from "../nucleo/catalogo";
import { ANCLAS, LARGO_DE_PLAN, faltaEnPlan, frasesDePlan, limpiarPlan, senalDePlan, type PlanDeHabito } from "../nucleo/plan";
import { PREFIJO_DE_HABITO } from "../nucleo/recordatorios";
import { cuando, textoDeMovimiento } from "../nucleo/textos";
import { textoPlano } from "../dominio/texto";
import { desmarcarHabito, habitosVivos, marcarHabito, type HabitoVivo } from "../interfaz/acciones";
import { Boton, Campo, Chip, Encabezado, Fila, Nota, Seccion } from "../interfaz/piezas";
import { F, useTema } from "../interfaz/tema";
import { useAxiom, useClave, type HabitoInicial } from "../interfaz/tienda";
import { Premio } from "../interfaz/criatura";
import { DiasDeLaSemana } from "./Objetivos";
import { TarjetaDelCompanero } from "./Companero";

const LETRAS = ["L", "M", "M", "J", "V", "S", "D"];
const NOMBRES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const esDeLectura = (nombre: string): boolean => /\b(?:leer|lectura|libro|libros)\b/.test(textoPlano(nombre));

/** La semana de un hábito, de lunes a domingo. Con `alTocar`, cada día pasado o de hoy se puede marcar o desmarcar. */
export function Semana({ e, alTocar, nombre }: { e: EstadoDeHabito; alTocar?: (dia: string, hecho: boolean) => void; nombre: string }) {
  const { color } = useTema();
  const chica = !alTocar;
  const lado = chica ? 22 : 40;
  return (
    <View accessible={chica} accessibilityLabel={chica ? `${nombre}: ${textoDeSemana(e)}` : undefined} style={{ flexDirection: "row", gap: chica ? 5 : 6, paddingLeft: chica ? 52 : 0, paddingBottom: chica ? 8 : 0 }}>
      {e.semana.map((d, i) => {
        const circulo = (
          <View
            style={{
              width: lado,
              height: lado,
              borderRadius: lado / 2,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: d.hecho ? color.acento : "transparent",
              borderWidth: d.hecho ? 0 : d.hoy ? 2 : 1.25,
              borderColor: d.hoy ? color.acento : d.toca && !d.futuro ? color.contorno : color.linea,
              borderStyle: d.toca ? "solid" : "dashed",
            }}
          >
            {d.hecho ? <Check size={chica ? 13 : 20} color={color.sobre} strokeWidth={3} /> : <Text style={{ fontSize: chica ? 10 : 14, fontFamily: F.negrita, color: d.futuro ? color.contorno : color.tintaSuave }}>{LETRAS[i]}</Text>}
          </View>
        );
        if (chica) return <View key={d.dia}>{circulo}</View>;
        return (
          <Pressable
            key={d.dia}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: d.hecho, disabled: d.futuro }}
            accessibilityLabel={`${NOMBRES[i]}${d.hoy ? ", hoy" : ""}: ${d.hecho ? "hecho" : d.futuro ? "todavía no llega" : "sin marcar"}`}
            testID={"dia-de-habito-" + i}
            disabled={d.futuro}
            onPress={() => alTocar(d.dia, d.hecho)}
            style={({ pressed }) => ({ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : d.futuro ? 0.5 : 1 })}
          >
            {circulo}
          </Pressable>
        );
      })}
    </View>
  );
}

const detalleDe = ({ h, e }: HabitoVivo, plan?: PlanDeHabito | null): string => [textoDeSemana(e), h.detalle, senalDePlan(plan), h.hora ? "Aviso " + h.hora : null].filter(Boolean).join(" · ");

/** Un hábito en una lista: el círculo lo marca hoy (o quita la marca); tocar el texto abre su detalle. */
export function FilaDeHabito({ v }: { v: HabitoVivo }) {
  const a = useAxiom();
  return (
    <Fila
      prueba={"habito-" + v.h.nombre}
      titulo={v.h.nombre}
      detalle={detalleDe(v, a.datos.planes[v.h.id])}
      hecha={v.e.hechoHoy}
      alMarcar={() => (v.e.hechoHoy ? desmarcarHabito(a, v.h, a.hoy) : marcarHabito(a, v.h, a.hoy, "teclado"))}
      alAbrir={() => a.abrir({ tipo: "habito", id: v.h.id })}
    >
      <Semana e={v.e} nombre={v.h.nombre} />
    </Fila>
  );
}

/** La sección de Hoy: los hábitos que hoy se esperan, a un toque. Si no hay ninguno, no ocupa lugar. */
export function HabitosDeHoy() {
  const a = useAxiom();
  const vivos = useMemo(() => habitosVivos(a), [a.datos.habitos, a.datos.marcas, a.hoy, a.zona]);
  const deHoy = vivos.filter((v) => v.e.tocaHoy || v.e.hechoHoy);
  if (!deHoy.length) return null;
  const hechos = deHoy.filter((v) => v.e.hechoHoy).length;
  return (
    <>
      <Seccion t={`Hábitos · ${hechos} de ${deHoy.length} hoy`}>
        <Chip t="Ver todos" prueba="hoy-ver-habitos" nombre="Ver todos los hábitos" fn={() => a.abrir({ tipo: "habitos" })} />
      </Seccion>
      {deHoy.map((v) => (
        <FilaDeHabito key={v.h.id} v={v} />
      ))}
    </>
  );
}

export function Habitos({ enSeccion = false }: { enSeccion?: boolean }) {
  const { color, s } = useTema();
  const a = useAxiom();
  const vivos = useMemo(() => habitosVivos(a), [a.datos.habitos, a.datos.marcas, a.hoy, a.zona]);
  const archivados = useMemo(() => habitosArchivados(a.base), [a.base, a.datos]);
  const cumplidos = vivos.filter((v) => v.e.cumplida).length;
  return (
    <>
      {!enSeccion && <Encabezado titulo="Hábitos" atras={a.cerrar} />}
      <TarjetaDelCompanero />
      {!!vivos.length && (
        <View style={s.heroe}>
          <Text style={s.marca}>Esta semana</Text>
          <Text testID="habitos-resumen" style={{ color: color.tinta, fontSize: 26, lineHeight: 31, fontFamily: F.negrita, letterSpacing: -0.6 }}>
            {cumplidos === vivos.length ? "Todos tus hábitos van cumplidos" : `${cumplidos} de ${vivos.length} con la semana cumplida`}
          </Text>
          <Text style={s.txt}>La semana va de lunes a domingo. Un día sin marcar no rompe nada: lo que cuenta es llegar a tu meta de la semana.</Text>
        </View>
      )}
      <Boton t="Elegir un objetivo" prueba="objetivo-nuevo" icono={<Plus size={20} color={color.sobre} />} fn={() => a.abrir({ tipo: "objetivos" })} />
      <Boton tono="linea" t="Escribir uno a mi manera" prueba="habito-nuevo" fn={() => a.abrir({ tipo: "habito_nuevo" })} />
      {!vivos.length && <Text style={s.txt}>Aún no tienes hábitos. Elige un objetivo, escríbelo o dilo: «Nuevo hábito ir al gym 4 veces por semana».</Text>}
      {vivos.map((v) => {
        const falta = textoDeFalta(v.e);
        const racha = textoDeRacha(v.e.racha);
        return (
          <View key={v.h.id} style={{ gap: 4 }}>
            <FilaDeHabito v={v} />
            {(!!falta || !!racha) && <Text style={[s.txt, { paddingLeft: 12 }]}>{[textoDeRitmo(v.h), racha, falta].filter(Boolean).join(" · ")}</Text>}
          </View>
        );
      })}
      {!!vivos.length && <Text style={s.txt}>También por voz: «ya fui al gym», «leí 10 hojas», «ayer practiqué piano», «¿cómo voy con mis hábitos?».</Text>}
      {!!archivados.length && (
        <>
          <Seccion t={`Archivados · ${archivados.length}`} />
          {archivados.map((h) => (
            <View key={h.id} style={[s.panel, s.linea, { justifyContent: "space-between" }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.fuerte}>{h.nombre}</Text>
                <Text style={s.txt}>{textoDeRitmo(h)} · Conserva todas sus marcas.</Text>
              </View>
              <Chip t="Recuperar" nombre={`Recuperar el hábito ${h.nombre}`} fn={() => a.orden({ tipo: "habito_archivar", id: h.id, archivado: false })} />
            </View>
          ))}
        </>
      )}
    </>
  );
}

interface Forma {
  nombre: string;
  ritmo: Ritmo;
  veces: number;
  detalle: string;
  conAviso: boolean;
  hora: string;
  /** Días elegidos de la semana (1 = lunes). Vacío = sin días fijos. Solo con «algunas veces por semana». */
  dias: number[];
}

/** Los campos de un hábito, iguales para crearlo y para cambiarlo. */
function Campos({ f, poner, dosHoras }: { f: Forma; poner: (c: Partial<Forma>) => void; dosHoras?: string[] | null }) {
  const { s } = useTema();
  const a = useAxiom();
  return (
    <>
      <Campo nombre="Nombre del hábito" testID="habito-nombre" placeholder="Qué quieres repetir, por ejemplo ir al gym" value={f.nombre} maxLength={64} onChangeText={(nombre) => poner({ nombre })} />
      <Seccion t="¿Cada cuándo?" />
      <View style={s.envuelve}>
        <Chip t="Todos los días" prueba="ritmo-diario" activo={f.ritmo === "diario"} fn={() => poner({ ritmo: "diario" })} />
        <Chip t="De lunes a viernes" prueba="ritmo-laborables" activo={f.ritmo === "laborables"} fn={() => poner({ ritmo: "laborables" })} />
        <Chip t="Algunas veces por semana" prueba="ritmo-semanal" activo={f.ritmo === "semanal"} fn={() => poner({ ritmo: "semanal", veces: f.veces >= 1 && f.veces <= 6 ? f.veces : 3 })} />
      </View>
      {f.ritmo === "semanal" && (
        <>
          <Text style={s.txt}>¿Con cuántos días la semana cuenta como cumplida? Si haces más, se cuenta como extra.</Text>
          <View style={s.envuelve}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Chip key={n} t={String(n)} prueba={"veces-" + n} nombre={`${n} ${n === 1 ? "día" : "días"} por semana`} activo={f.veces === n} fn={() => poner({ veces: n })} />
            ))}
          </View>
          <Text style={s.txt}>¿Qué días? Es opcional: si no eliges ninguno, vale cualquier día de la semana.</Text>
          <DiasDeLaSemana dias={f.dias} alCambiar={(dias) => poner({ dias })} />
          {!!f.dias.length && f.dias.length < f.veces && <Text style={s.txt}>Elegiste {f.dias.length === 1 ? "1 día" : `${f.dias.length} días`}: la semana contará como cumplida con {f.dias.length === 1 ? "ese" : "esos"}.</Text>}
        </>
      )}
      <Seccion t={esDeLectura(f.nombre) ? "Libro que estás leyendo" : "Detalle · opcional"} />
      <Campo
        nombre={esDeLectura(f.nombre) ? "Libro que estás leyendo" : "Detalle del hábito"}
        testID="habito-detalle"
        placeholder={esDeLectura(f.nombre) ? "El nombre del libro, por ejemplo Pedro Páramo" : "Lo que haces ahora: la pieza, la rutina, el curso"}
        value={f.detalle}
        maxLength={120}
        onChangeText={(detalle) => poner({ detalle })}
      />
      {esDeLectura(f.nombre) && <Text style={s.txt}>Cada día que marques queda anotado con el libro que leías. Cuando cambies de libro, cámbialo aquí o di «estoy leyendo…».</Text>}
      <Seccion t="Aviso · opcional" />
      <View style={s.envuelve}>
        <Chip t="Sin aviso" activo={!f.conAviso} fn={() => poner({ conAviso: false })} />
        <Chip t="Avisarme a una hora" prueba="habito-con-aviso" activo={f.conAviso} fn={() => poner({ conAviso: true })} />
      </View>
      {f.conAviso && (
        <>
          {!!dosHoras?.length && !leerHora(f.hora) && <Text style={s.txt}>No adivino si es de mañana o de noche. Elige una:</Text>}
          <Campo nombre="Hora del aviso" testID="habito-hora" placeholder="Hora, por ejemplo 21:30" value={f.hora} keyboardType="numbers-and-punctuation" autoCapitalize="none" onChangeText={(hora) => poner({ hora })} />
          <View style={s.envuelve}>
            {(dosHoras?.length ? dosHoras : ["07:00", "08:30", "13:00", "21:30"]).map((h) => (
              <Chip key={h} t={h} prueba={"habito-hora-" + h} activo={leerHora(f.hora) === h} fn={() => poner({ hora: h })} />
            ))}
          </View>
          <Text style={s.txt}>No suena el día que ya lo marcaste{f.ritmo === "laborables" ? ", ni en fin de semana" : f.ritmo === "semanal" ? ", ni cuando ya cumpliste la semana" : ""}.</Text>
          {a.ajustes.ocultarContenido ? (
            <Nota tono="alerta" t={`Ahora tus avisos ocultan su contenido: este solo diría «Tienes un hábito por hoy». Para que diga «${f.nombre.trim() || "el nombre del hábito"}», deja que los avisos muestren su texto (vale también para tus pendientes).`}>
              <Boton tono="linea" t="Mostrar el texto en los avisos" prueba="habito-mostrar-texto" fn={() => a.ajustar("ocultarContenido", false)} />
            </Nota>
          ) : (
            <Text style={s.txt}>El aviso dirá «{f.nombre.trim() || "el nombre del hábito"}».</Text>
          )}
        </>
      )}
    </>
  );
}

const PLAN_VACIO: PlanDeHabito = { cuando: "", donde: "", obstaculo: "", salida: "" };

/** Los campos del plan «si-entonces». `corto` deja solo cuándo y dónde (al crear un hábito); el resto se pone después. */
function CamposDePlan({ p, poner, corto = false }: { p: PlanDeHabito; poner: (c: Partial<PlanDeHabito>) => void; corto?: boolean }) {
  const { s } = useTema();
  return (
    <>
      <View style={[s.linea, { flexWrap: "wrap", gap: 8 }]}>
        {ANCLAS.map((t, i) => (
          <Chip key={t} t={t} prueba={"plan-ancla-" + i} activo={p.cuando === t} fn={() => poner({ cuando: p.cuando === t ? "" : t })} />
        ))}
      </View>
      <Campo nombre="Después de qué lo harás" testID="plan-cuando" placeholder="Después de qué, por ejemplo después de desayunar" value={p.cuando} maxLength={LARGO_DE_PLAN} onChangeText={(cuando) => poner({ cuando })} />
      <Campo nombre="Dónde lo harás" testID="plan-donde" placeholder="Dónde, por ejemplo en la sala (si quieres)" value={p.donde} maxLength={LARGO_DE_PLAN} onChangeText={(donde) => poner({ donde })} />
      {!corto && (
        <>
          <Text style={s.txt}>Si quieres, piensa en lo que podría estorbar y en qué harás ese día. Mejor poco que nada.</Text>
          <Campo nombre="Qué podría estorbar" testID="plan-obstaculo" placeholder="Si… por ejemplo, llego muy cansado" value={p.obstaculo} maxLength={LARGO_DE_PLAN} onChangeText={(obstaculo) => poner({ obstaculo })} />
          <Campo nombre="Qué harás entonces" testID="plan-salida" placeholder="Entonces… por ejemplo, leo solo dos páginas" value={p.salida} maxLength={LARGO_DE_PLAN} onChangeText={(salida) => poner({ salida })} />
        </>
      )}
    </>
  );
}

/** El plan de un hábito en su ficha: se lee como una frase completa y se cambia o se quita ahí mismo. */
function PlanDelHabito({ h }: { h: Habito }) {
  const { s } = useTema();
  const a = useAxiom();
  const plan = a.datos.planes[h.id] ?? null;
  const [p, ponerP] = useState<PlanDeHabito | null>(null);
  const [error, ponerError] = useState("");

  function guardar() {
    if (!p) return;
    const limpio = limpiarPlan(p);
    const falta = limpio ? faltaEnPlan(limpio) : "Dime después de qué lo vas a hacer. Por ejemplo: «Después de desayunar».";
    if (falta) return ponerError(falta);
    const i = a.intentar({ tipo: "habito_plan", id: h.id, plan: limpio });
    if (!i.ok) return ponerError(i.error.message);
    ponerP(null);
    a.decir({ texto: i.r.sinCambios ? "El plan ya estaba así." : "Plan guardado.", tono: "ok", ...(i.r.sinCambios ? {} : { accion: { t: "Deshacer", fn: () => a.orden({ tipo: "habito_plan", id: h.id, plan }) } }) });
  }

  if (p) {
    return (
      <View style={s.panel} testID="plan-forma">
        <Text style={s.marca}>Tu plan</Text>
        <Text style={s.txt}>Decidir desde antes cuándo y dónde ayuda a que sí ocurra.</Text>
        <CamposDePlan p={p} poner={(c) => { ponerP({ ...p, ...c }); ponerError(""); }} />
        {!!error && <Nota tono="error" t={error} />}
        <Boton t="Guardar el plan" prueba="plan-guardar" fn={guardar} />
        <Boton tono="linea" t="No cambiar nada" fn={() => { ponerP(null); ponerError(""); }} />
      </View>
    );
  }
  if (!plan) {
    return (
      <View style={s.panel} testID="plan-vacio">
        <Text style={s.marca}>Tu plan</Text>
        <Text style={s.txt}>¿Cuándo y dónde lo vas a hacer? Decidirlo desde antes ayuda a que sí ocurra. Es opcional.</Text>
        <Boton tono="secundario" t="Hacer mi plan" prueba="plan-hacer" fn={() => ponerP(PLAN_VACIO)} />
      </View>
    );
  }
  return (
    <View style={s.panel} testID="plan-del-habito">
      <Text style={s.marca}>Tu plan</Text>
      {frasesDePlan(h.nombre, plan).map((t, i) => (
        <Text key={i} testID={"plan-frase-" + i} style={i ? s.txt : s.fuerte}>{t}</Text>
      ))}
      <View style={[s.linea, { gap: 8, flexWrap: "wrap" }]}>
        <Chip t="Cambiar el plan" prueba="plan-cambiar" fn={() => ponerP(plan)} />
        <Chip
          t="Quitar el plan"
          prueba="plan-quitar"
          fn={() => {
            if (!a.orden({ tipo: "habito_plan", id: h.id, plan: null })) return;
            a.decir({ texto: "Plan quitado. El hábito sigue igual.", tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "habito_plan", id: h.id, plan }) } });
          }}
        />
      </View>
    </View>
  );
}

/** Revisa la forma y la deja lista para guardar, o dice qué falta. */
function leerForma(f: Forma): { ok: true; nombre: string; ritmo: Ritmo; veces: number; detalle: string | null; hora: string | null; dias: string | null } | { ok: false; mensaje: string } {
  const nombre = f.nombre.replace(/\s+/g, " ").trim();
  if (!nombre) return { ok: false, mensaje: "Escribe el nombre del hábito." };
  const hora = f.conAviso ? leerHora(f.hora) : null;
  if (f.conAviso && !hora) return { ok: false, mensaje: "Escribe la hora del aviso, por ejemplo 21:30, o elige «Sin aviso»." };
  const dias = f.ritmo === "semanal" ? escribirDias(f.dias) : null;
  const veces = f.ritmo === "diario" ? 7 : f.ritmo === "laborables" ? 5 : dias ? Math.min(f.veces, f.dias.length) : f.veces;
  return { ok: true, nombre, ritmo: f.ritmo, veces, detalle: f.detalle.replace(/\s+/g, " ").trim() || null, hora, dias };
}

export function NuevoHabito({ inicial }: { inicial?: HabitoInicial }) {
  const { s } = useTema();
  const a = useAxiom();
  const [clave] = useClave();
  const [f, ponerF] = useState<Forma>({ nombre: inicial?.nombre ?? "", ritmo: inicial?.ritmo ?? "diario", veces: inicial?.veces ?? 7, detalle: "", conAviso: !!inicial?.hora || !!inicial?.dosHoras?.length, hora: inicial?.hora ?? "", dias: inicial?.dias ?? [] });
  const [plan, ponerPlan] = useState<PlanDeHabito>(PLAN_VACIO);
  const [error, ponerError] = useState("");
  const repetido = a.datos.habitos.find((h) => textoPlano(h.nombre).trim() === textoPlano(f.nombre).replace(/\s+/g, " ").trim());

  function guardar() {
    const leida = leerForma(f);
    if (!leida.ok) return ponerError(leida.mensaje);
    // El plan es opcional: vacío no estorba. Si se empezó a llenar, tiene que quedar completo antes de guardar nada.
    const suPlan = limpiarPlan(plan);
    const falta = suPlan ? faltaEnPlan(suPlan) : null;
    if (falta) return ponerError(falta);
    const i = a.intentar({ tipo: "habito", nombre: leida.nombre, ritmo: leida.ritmo, veces: leida.veces, detalle: leida.detalle, hora: leida.hora, dias: leida.dias, origen: inicial?.origen ?? "teclado" }, clave);
    if (!i.ok) return ponerError(i.error.message);
    // El hábito ya quedó. Su plan va en una orden aparte: si esa fallara, se dice y el hábito se conserva.
    const conPlan = suPlan ? a.orden({ tipo: "habito_plan", id: clave, plan: suPlan }, clave + ":plan") : null;
    a.cerrar();
    if (suPlan && !conPlan) return;
    a.decir({ texto: `Hábito creado · ${leida.nombre} · ${textoDeRitmo(leida).toLowerCase()}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "habito_archivar", id: clave, archivado: true }) } });
  }

  return (
    <>
      <Encabezado titulo="Nuevo hábito" atras={a.cerrar} />
      {!!inicial && <Text style={s.txt}>Esto fue lo que entendí. Revísalo y guárdalo.</Text>}
      <Campos f={f} poner={(c) => { ponerF({ ...f, ...c }); ponerError(""); }} dosHoras={inicial?.dosHoras} />
      <Seccion t="¿Cuándo lo vas a hacer? (opcional)" />
      <Text style={s.txt}>Pegarlo a algo que ya haces todos los días ayuda a que sí ocurra.</Text>
      <CamposDePlan corto p={plan} poner={(c) => { ponerPlan({ ...plan, ...c }); ponerError(""); }} />
      {!!repetido && <Nota tono="alerta" t={`Ya tienes un hábito llamado «${repetido.nombre}». Puedes crear otro igual si de verdad lo quieres.`} />}
      {!!error && <Nota tono="error" t={error} />}
      <Boton t="Guardar hábito" prueba="habito-guardar" fn={guardar} />
    </>
  );
}

export function DetalleDeHabito({ id }: { id: string }) {
  const { color, s } = useTema();
  const a = useAxiom();
  const vivo = useMemo(() => habitosVivos(a).find((v) => v.h.id === id) ?? null, [a.datos.habitos, a.datos.marcas, a.hoy, a.zona, id]);
  const historial = useMemo(() => historialDeHabito(a.base, id), [a.base, id, a.datos]);
  const h: Habito | null = vivo?.h ?? null;
  const [f, ponerF] = useState<Forma | null>(null);
  const [error, ponerError] = useState("");
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };

  if (!vivo || !h) {
    return (
      <>
        <Encabezado titulo="Hábito" atras={a.cerrar} />
        <Nota tono="alerta" t="Este hábito está archivado o ya no existe. Sus marcas siguen guardadas." />
        <Boton tono="linea" t="Regresar" fn={a.cerrar} />
      </>
    );
  }
  const e = vivo.e;
  const actual: Forma = { nombre: h.nombre, ritmo: h.ritmo, veces: h.veces, detalle: h.detalle ?? "", conAviso: !!h.hora, hora: h.hora ?? "", dias: diasDe(h) };
  const objetivo = objetivoDe(h);
  const falta = textoDeFalta(e);
  const racha = textoDeRacha(e.racha);

  function guardar() {
    if (!f || !h) return;
    const leida = leerForma(f);
    if (!leida.ok) return ponerError(leida.mensaje);
    const i = a.intentar({ tipo: "habito_editar", id: h.id, version: h.version, cambios: { nombre: leida.nombre, ritmo: leida.ritmo, veces: leida.veces, detalle: leida.detalle, hora: leida.hora, dias: leida.dias } });
    if (!i.ok) return ponerError(i.error.message);
    ponerF(null);
    a.decir({ texto: i.r.sinCambios ? "No había nada que cambiar." : `Guardado · ${leida.nombre}`, tono: "ok" });
  }

  // Los avisos de este hábito, según lo que el teléfono contestó la última vez.
  const pedidos = a.recordatorios?.pedidos.filter((p) => p.startsWith(`${PREFIJO_DE_HABITO}${h.id}:`)) ?? [];
  const confirmados = a.recordatorios?.confirmados.filter((p) => p.startsWith(`${PREFIJO_DE_HABITO}${h.id}:`)) ?? [];

  return (
    <>
      <Encabezado titulo="Hábito" atras={a.cerrar} />
      <View style={s.heroe}>
        <Text style={s.marca}>{textoDeRitmo(h)}</Text>
        <Text testID="habito-titulo" style={{ color: color.tinta, fontSize: 28, lineHeight: 33, fontFamily: F.negrita, letterSpacing: -0.7 }}>
          {h.nombre}
        </Text>
        {!!h.detalle && <Text style={s.fuerte}>{esDeLectura(h.nombre) ? "Leyendo: " : ""}{h.detalle}</Text>}
        <Text testID="habito-semana" style={[s.fuerte, { color: e.cumplida ? color.acento : color.tinta }]}>
          {textoDeSemana(e)}{e.extra ? ` (${e.extra} extra)` : ""}
        </Text>
        <Semana e={e} nombre={h.nombre} alTocar={(dia, hecho) => (hecho ? desmarcarHabito(a, h, dia) : marcarHabito(a, h, dia, "teclado"))} />
        {(!!falta || !!racha) && <Text style={s.txt}>{[racha, falta].filter(Boolean).join(" · ")}</Text>}
        <Text style={s.txt}>Toca un día para marcarlo o quitarle la marca. Los días que vienen no se pueden marcar.</Text>
        <View style={[s.linea, { gap: 8 }]}>
          <Premio premio={objetivo.premio} lado={32} />
          <Text testID="habito-premio" style={[s.txt, { flex: 1 }]}>Cada día que lo marcas: {textoDePremio(objetivo)} para tu compañero.</Text>
        </View>
      </View>

      {!!h.hora &&
        (a.recordatorios && pedidos.length && !confirmados.length ? (
          <Nota tono="alerta" t={`Aviso a las ${h.hora}: sin programar. ${a.recordatorios.error ?? "El teléfono no lo confirmó."}`}>
            <Boton tono="linea" t="Reintentar ahora" fn={a.conciliar} />
          </Nota>
        ) : (
          <Nota
            t={
              !a.recordatorios
                ? `Aviso a las ${h.hora}.`
                : pedidos.length
                  ? `Aviso a las ${h.hora}. El teléfono confirmó ${confirmados.length === 1 ? "el próximo" : `los próximos ${confirmados.length}`}; se renuevan cada vez que abres Nemi.`
                  : `Aviso a las ${h.hora}. Por ahora no hace falta: ya lo cumpliste.`
            }
          />
        ))}

      {!f && <PlanDelHabito h={h} />}

      {f ? (
        <>
          <Campos f={f} poner={(c) => { ponerF({ ...f, ...c }); ponerError(""); }} />
          {!!error && <Nota tono="error" t={error} />}
          <Boton t="Guardar cambios" prueba="habito-guardar" fn={guardar} />
          <Boton tono="linea" t="No cambiar nada" fn={() => { ponerF(null); ponerError(""); }} />
        </>
      ) : (
        <>
          <Boton tono="secundario" t={esDeLectura(h.nombre) ? "Cambiar libro, ritmo o aviso" : "Cambiar nombre, ritmo o aviso"} prueba="habito-editar" fn={() => ponerF(actual)} />
          <Boton
            tono="linea"
            t="Archivar hábito"
            prueba="habito-archivar"
            fn={() => {
              if (!a.orden({ tipo: "habito_archivar", id: h.id, archivado: true })) return;
              a.cerrar();
              a.decir({ texto: `Archivado · ${h.nombre}. Sus marcas se conservan.`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "habito_archivar", id: h.id, archivado: false }) } });
            }}
          />
        </>
      )}

      <Seccion t={`Historial · ${historial.length}`} />
      <View style={s.panel} testID="habito-historial">
        {historial.map((m) => (
          <View key={m.id} style={{ gap: 1, paddingVertical: 4 }}>
            <Text style={s.fuerte}>{textoDeMovimiento(m, marco)}</Text>
            <Text style={s.txt}>{cuando(m.instante, marco)}</Text>
          </View>
        ))}
        {!historial.length && <Text style={s.txt}>Sin movimientos registrados.</Text>}
      </View>
    </>
  );
}
