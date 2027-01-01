// Hoy, de arriba abajo: (a) encabezado en agave hondo con la cifra del día y el agave; (b) la tarjeta «Lo que sigue»
// montada sobre el encabezado; (c) lo demás de hoy en filas finas; (d) los hábitos de hoy en círculos;
// (e) una sola fila para lo que quedó de otros días; (f) como mucho UN aviso. Nada se mueve solo: tú decides.
import React, { useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Apple, Bell, BellOff, Bike, BookOpen, Briefcase, Check, Clock, Droplets, Dumbbell, Flower2, Footprints, Languages, Moon, Music, Search, Settings, Sprout } from "lucide-react-native";
import { diasEntre, horaLocal, hoyLocal, sumarDias, textoDeDiaHablado } from "../dominio/fechas";
import { textoPlano } from "../dominio/texto";
import { cuentaDelDia, etiquetaDelAgave, fraseDelDia, habitoCuentaHoy } from "../nucleo/agave";
import { cuantoFalta, NOMBRE_DE_PARTE, porPartes, resumenDelDia } from "../nucleo/dia";
import { diasMarcados, textoDeSemana } from "../nucleo/habitos";
import { avisoDeFicha, mayuscula, textoDeDiaCorto } from "../nucleo/textos";
import type { Ficha } from "../datos/base";
import { desmarcarHabito, habitosVivos, marcarHabito, pasarDeDia, posponerDesde, type HabitoVivo } from "../interfaz/acciones";
import { Boton, Chip, Fila, Nota, Seccion } from "../interfaz/piezas";
import { ANCHO_MAXIMO, F, letra, MARGEN, useTema } from "../interfaz/tema";
import { CompaneroDeHoy } from "./Companero";
import { useAxiom } from "../interfaz/tienda";
import { aprendidasDe, claseDeFicha } from "../nucleo/clases";
import { EtiquetaDeClase } from "../interfaz/clases";
import { Agave, Salto } from "../interfaz/vivo";
import { lienzoDelAgave } from "../nucleo/agave";
import { TarjetaDeHallazgo, useHallazgos } from "./Reporte";
import { DIAS_ENTRE_RESPALDOS } from "./Ajustes";

/** Cuánto se monta la tarjeta «Lo que sigue» sobre el encabezado. */
const MONTADA = 78;
/** El disco claro del compañero mide su dibujo más esta orilla. */
const ORILLA_DEL_COMPANERO = 12;

/** Un dibujo para el círculo del hábito, según su nombre. Es adorno: el nombre siempre va escrito debajo. */
function iconoDeHabito(nombre: string): typeof Sprout {
  const t = textoPlano(nombre);
  if (/\b(leer|lectura|libro|libros|hojas|paginas)\b/.test(t)) return BookOpen;
  if (/\b(gym|gimnasio|pesas|ejercicio|entrenar|entrenamiento)\b/.test(t)) return Dumbbell;
  if (/\b(piano|guitarra|musica|cantar|violin|tocar)\b/.test(t)) return Music;
  if (/\b(meditar|meditacion|respirar|yoga|orar)\b/.test(t)) return Flower2;
  if (/\b(trabajo|trabajar|oficina)\b/.test(t)) return Briefcase;
  if (/\b(comer|comida|saludable|dieta|fruta|verdura|desayunar)\b/.test(t)) return Apple;
  if (/\b(agua|hidratar|tomar)\b/.test(t)) return Droplets;
  if (/\b(dormir|acostarme|sueno)\b/.test(t)) return Moon;
  if (/\b(caminar|correr|pasos|trotar)\b/.test(t)) return Footprints;
  if (/\b(bici|bicicleta|pedalear)\b/.test(t)) return Bike;
  if (/\b(ingles|idioma|frances|estudiar)\b/.test(t)) return Languages;
  return Sprout;
}

/** Un hábito de hoy: el círculo lo marca (o quita la marca); el nombre abre su detalle. */
function CirculoDeHabito({ v, ancho }: { v: HabitoVivo; ancho: `${number}%` }) {
  const a = useAxiom();
  const { color } = useTema();
  const Icono = iconoDeHabito(v.h.nombre);
  const hecho = v.e.hechoHoy;
  const semana = `${v.e.hechas} de ${v.e.meta}`;
  const abajo = !hecho && v.h.hora ? v.h.hora : semana;
  return (
    <View style={{ width: ancho, alignItems: "center", paddingVertical: 4 }} testID={"habito-" + v.h.nombre}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: hecho }}
        accessibilityLabel={`${hecho ? "Quitar la marca de hoy" : "Marcar hoy"}: ${v.h.nombre}. ${textoDeSemana(v.e)}`}
        testID={"habito-" + v.h.nombre + "-marcar"}
        onPress={() => (hecho ? desmarcarHabito(a, v.h, a.hoy) : marcarHabito(a, v.h, a.hoy, "teclado"))}
        hitSlop={4}
        style={({ pressed }) => ({ width: 64, height: 64, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
      >
        <Salto senal={hecho}>
          <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: hecho ? color.acento : "transparent", borderWidth: hecho ? 0 : 1.75, borderColor: color.contorno }}>
            <Icono size={25} color={hecho ? color.sobre : color.acento} strokeWidth={2} />
          </View>
        </Salto>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir el hábito ${v.h.nombre}`} testID={"habito-" + v.h.nombre + "-abrir"} onPress={() => a.abrir({ tipo: "habito", id: v.h.id })} hitSlop={{ top: 0, bottom: 8, left: 4, right: 4 }} style={({ pressed }) => ({ alignItems: "center", alignSelf: "stretch", paddingHorizontal: 2, minHeight: 48, opacity: pressed ? 0.5 : 1 })}>
        <Text numberOfLines={2} style={{ fontSize: letra.apoyo, lineHeight: 18, fontFamily: F.semi, color: color.tinta, textAlign: "center" }}>
          {v.h.nombre}
        </Text>
        <Text numberOfLines={1} style={{ fontSize: letra.minima, lineHeight: 17, fontFamily: F.regular, color: color.suave, fontVariant: ["tabular-nums"] }}>
          {abajo}
        </Text>
      </Pressable>
    </View>
  );
}

export function Hoy() {
  const a = useAxiom();
  const aprendidas = useMemo(() => aprendidasDe(a.datos.fichas), [a.datos.fichas]);
  const { color, s, sombra } = useTema();
  const margen = useSafeAreaInsets();
  const ventana = useWindowDimensions();
  const [verHechas, ponerVerHechas] = useState(false);
  const [moviendo, ponerMoviendo] = useState<string | null>(null);
  const [decidiendo, ponerDecidiendo] = useState(false);
  const [altoDelTexto, setAltoDelTexto] = useState(0);
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };

  const r = useMemo(() => resumenDelDia(a.datos.fichas, a.hoy, a.ahora), [a.datos.fichas, a.hoy, a.ahora]);
  const vivos = useMemo(() => habitosVivos(a), [a.datos.habitos, a.datos.marcas, a.hoy, a.zona]);
  const marcados = useMemo(() => diasMarcados(a.datos.marcas), [a.datos.marcas]);
  const cuenta = useMemo(
    () => cuentaDelDia(a.datos.fichas, a.datos.habitos.map((h) => ({ id: h.id, ritmo: h.ritmo, veces: h.veces, dias: h.dias, creadoEl: hoyLocal(h.creado, a.zona) })), marcados, a.hoy),
    [a.datos.fichas, a.datos.habitos, marcados, a.hoy, a.zona],
  );
  const habitosDeHoy = vivos.filter((v) => v.e.tocaHoy || v.e.hechoHoy);
  // Lo que sigue: el pendiente con el aviso más cercano; si ya no quedan pendientes, el hábito de hoy que falta (el de hora más temprana).
  const sigue = r.siguiente;
  const habitoQueSigue = sigue
    ? null
    : (vivos
        .filter((v) => !v.e.hechoHoy && habitoCuentaHoy(v.h, marcados.get(v.h.id) ?? new Set(), a.hoy, hoyLocal(v.h.creado, a.zona)))
        .sort((x, y) => (x.h.hora ?? "99").localeCompare(y.h.hora ?? "99"))[0] ?? null);
  const hayLaQueSigue = !!sigue || !!habitoQueSigue;
  const resto = r.porHacer.filter((f) => f.id !== sigue?.id);
  const avisoDeSigue = avisoDeFicha(sigue ?? { aviso: null }, sigue ? a.avisos[sigue.id] : null, marco);

  function marcar(f: Ficha) {
    const hecho = a.orden({ tipo: f.hecha ? "abrir" : "cerrar", id: f.id });
    if (hecho && !f.hecha) a.decir({ texto: `Completada · ${f.titulo}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "abrir", id: f.id }) } });
    else if (hecho) a.decir(null);
    ponerMoviendo(null);
  }

  /** Cambiar de día es una decisión de la persona, y se puede deshacer. Con un aviso vivo se decide en la ficha (día y hora juntos). */
  function pasar(f: Ficha, dia: string, dicho: string) {
    ponerMoviendo(null);
    pasarDeDia(a, f, dia, dicho);
  }
  const posponer = posponerDesde(a.hoy);
  const mover = (f: Ficha) => (f.aviso && f.aviso > a.ahora ? a.abrir({ tipo: "ficha", id: f.id }) : ponerMoviendo(moviendo === f.id ? null : f.id));

  const nombreDeMeta = (id: string | null): string | null => (id ? (a.datos.metas.find((m) => m.id === id)?.nombre ?? null) : null);
  const fila = (f: Ficha, extra?: React.ReactNode, conDia = false) => {
    const aviso = avisoDeFicha(f, a.avisos[f.id], marco);
    // La hora va a la derecha solo si el teléfono confirmó el aviso; si no, el renglón dice qué pasa con él.
    const confirmado = aviso.clase === "programado";
    const detalle = [conDia ? textoDeDiaCorto(f.dia, a.hoy) : null, f.aviso && !f.hecha && !confirmado ? aviso.texto : null, nombreDeMeta(f.meta), f.paso && !f.hecha ? "Sigue: " + f.paso : null].filter(Boolean).join(" · ");
    return (
      <Fila
        key={f.id}
        prueba={"ficha-" + f.titulo}
        titulo={f.titulo}
        tipo={f.hecha ? undefined : <EtiquetaDeClase clase={claseDeFicha(f, aprendidas)} />}
        detalle={detalle || undefined}
        derecha={f.aviso && !f.hecha && confirmado ? horaLocal(f.aviso, a.zona) : null}
        alerta={!f.hecha && aviso.clase === "fallo" ? "Toca para revisar el aviso" : null}
        hecha={!!f.hecha}
        alMarcar={() => marcar(f)}
        alAbrir={() => a.abrir({ tipo: "ficha", id: f.id })}
      >
        {extra}
      </Fila>
    );
  };

  // (f) Un solo aviso, por prioridad: aviso sin programar → respaldo pendiente → sugerencia de «Nemi nota».
  const descartes = useMemo(() => {
    try {
      return JSON.parse(a.ajustes.descartes) as Record<string, string>;
    } catch {
      return {};
    }
  }, [a.ajustes.descartes]);
  const cerrarHallazgo = (clave: string) => {
    const vivosAun = Object.fromEntries(Object.entries(descartes).filter(([, dia]) => dia > sumarDias(a.hoy, -7)));
    a.ajustar("descartes", JSON.stringify({ ...vivosAun, [clave]: a.hoy }));
  };
  const sinProgramar = Object.values(a.avisos).filter((x) => x.estado === "fallo").length;
  const diasSinRespaldo = a.ajustes.ultimoRespaldo ? diasEntre(a.ajustes.ultimoRespaldo, a.ahora) : null;
  const guardado = a.datos.fichas.length + a.datos.metas.length + a.datos.habitos.length + a.datos.apuntes.length;
  const tocaRespaldar = guardado >= 5 && (diasSinRespaldo === null || diasSinRespaldo >= DIAS_ENTRE_RESPALDOS) && (!descartes.respaldo || descartes.respaldo <= sumarDias(a.hoy, -7));
  const sugerencia = useHallazgos(a)
    .filter((x) => x.tipo === "repetido" || x.tipo === "habito_hoy" || x.tipo === "aplazado" || x.tipo === "carga")
    .filter((x) => !descartes[x.clave] || descartes[x.clave]! <= sumarDias(a.hoy, -7))[0];

  // Medidas del encabezado: el agave crece con la pantalla y la cifra se achica en pantallas angostas.
  const ancho = Math.min(ventana.width, ANCHO_MAXIMO);
  const tamano = Math.round(Math.max(92, Math.min(150, (ancho - 150) * 0.58)));
  const lienzo = lienzoDelAgave(tamano);
  const centroDelAgave = ancho - Math.round(tamano * 0.9);
  const dosCifras = cuenta.total >= 10;
  // La cifra se achica en pantallas angostas y también con el teléfono acostado, para que «Lo que sigue» quepa entero.
  const cifra = Math.round(Math.min(letra.cifra, ancho * (dosCifras ? 0.15 : 0.185), ventana.height * 0.14));
  const vacio = cuenta.total === 0;
  const etiqueta = etiquetaDelAgave(cuenta);
  const fecha = mayuscula(textoDeDiaHablado(a.hoy));
  // Hasta cuatro hábitos se reparten el ancho; con más, van de cuatro en cuatro (de tres en pantallas angostas).
  const porFila = ancho < 350 ? 3 : 4;
  const anchoDeCirculo: `${number}%` = `${100 / (habitosDeHoy.length <= porFila ? Math.max(habitosDeHoy.length, 3) : porFila)}%`;
  // El encabezado mide unos 350 en un teléfono alto y se encoge en pantallas bajas para no comerse la lista.
  // Con el teléfono acostado («bajo») la frase va en el mismo renglón que la cifra: así «Lo que sigue» se ve entero.
  const bajo = ventana.height < 500;
  const altoDeCifra = ventana.height >= 800 ? 186 : ventana.height >= 700 ? 156 : bajo ? 0 : 122;
  const holgura = bajo ? 12 : 22;
  // El compañero se para sobre la tarjeta «Lo que sigue», debajo de la frase. Solo se pinta si cabe sin tocar el texto:
  // se mide lo que ocupa el texto de verdad (cambia con la letra grande del teléfono) y se elige 64, 48 o nada.
  const libre = altoDelTexto > 0 && !bajo ? Math.max(altoDeCifra, altoDelTexto) - altoDelTexto + holgura - 4 - ORILLA_DEL_COMPANERO - 4 : 0;
  const alturaDelCompanero = libre >= 64 ? 64 : libre >= 48 ? 48 : 0;
  const frase = (
    <Text testID="resumen-del-dia" maxFontSizeMultiplier={1.5} style={{ flexShrink: 1, color: color.suaveEnHondo, fontSize: letra.cuerpo, lineHeight: 21, fontFamily: F.regular, marginTop: bajo ? 0 : 4, marginLeft: bajo ? 8 : 0 }}>
      {fraseDelDia(cuenta)}
    </Text>
  );

  return (
    <View>
      {/* (a) Encabezado: llega hasta el borde de arriba, detrás de la barra de estado. */}
      <View testID="encabezado-de-hoy" style={{ backgroundColor: color.hondo, paddingTop: margen.top + 4, paddingBottom: MONTADA + holgura, overflow: "hidden" }}>
        <View style={{ width: "100%", maxWidth: ANCHO_MAXIMO, alignSelf: "center", paddingHorizontal: MARGEN }}>
          <View style={{ position: "absolute", left: centroDelAgave - lienzo.cx, bottom: -holgura - 8 - (lienzo.alto - lienzo.cy) }}>
            <Agave total={cuenta.total} hechas={cuenta.hechas} tamano={tamano} hayLaQueSigue={hayLaQueSigue} nombre={etiqueta} />
          </View>
          <View style={[s.linea, { justifyContent: "space-between", minHeight: 48 }]}>
            <Text numberOfLines={1} testID="fecha-de-hoy" style={{ flexShrink: 1, color: color.sobreHondo, fontSize: letra.cuerpo, fontFamily: F.semi }}>
              {fecha}
            </Text>
            <View style={[s.linea, { gap: 0, marginRight: -12 }]}>
              <Pressable accessibilityRole="button" accessibilityLabel="Buscar" testID="buscar" onPress={() => a.abrir({ tipo: "buscar" })} style={({ pressed }) => [s.redondo, { opacity: pressed ? 0.5 : 1 }]}>
                <Search size={22} color={color.sobreHondo} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" testID="ajustes" onPress={() => a.abrir({ tipo: "ajustes" })} style={({ pressed }) => [s.redondo, { opacity: pressed ? 0.5 : 1 }]}>
                <Settings size={22} color={color.sobreHondo} />
              </Pressable>
            </View>
          </View>
          <View accessible accessibilityRole="header" accessibilityLabel={`${etiqueta}. ${fraseDelDia(cuenta)}`} testID="plan-del-dia" style={{ marginTop: bajo ? 0 : 6, minHeight: altoDeCifra, maxWidth: Math.max(150, centroDelAgave - tamano * 0.42 - MARGEN), justifyContent: "flex-start" }}>
           <View onLayout={(e) => setAltoDelTexto(Math.round(e.nativeEvent.layout.height))}>
            {vacio ? (
              <Text maxFontSizeMultiplier={1.3} style={{ color: color.sobreHondo, fontSize: letra.titulo, lineHeight: 42, fontFamily: F.titulo, letterSpacing: -0.6, marginTop: 10 }}>
                Planea tu día
              </Text>
            ) : (
              <>
                <View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
                  <Text testID="cifra-del-dia" maxFontSizeMultiplier={1.3} style={{ color: color.sobreHondo, fontSize: cifra, lineHeight: Math.round(cifra * 1.04), fontFamily: F.titulo, letterSpacing: -2, fontVariant: ["tabular-nums"] }}>
                    {cuenta.hechas}
                  </Text>
                  <Text maxFontSizeMultiplier={1.3} style={{ color: color.suaveEnHondo, fontSize: letra.sigue, fontFamily: F.tituloSemi, letterSpacing: -0.5 }}>
                    de {cuenta.total}
                  </Text>
                  {bajo && frase}
                </View>
                {!bajo && frase}
              </>
            )}
            {vacio && (
              <Text testID="resumen-del-dia" maxFontSizeMultiplier={1.5} style={{ color: color.suaveEnHondo, fontSize: letra.cuerpo, lineHeight: 21, fontFamily: F.regular, marginTop: 6 }}>
                Toca el micrófono y dilo
              </Text>
            )}
           </View>
          </View>
          {/* Va al final para quedar encima y recibir el toque. En pantallas bajas o con letra muy grande no cabe y no se pinta. */}
          {/* Si el compañero flota (0.10.0), aquí no se repite: se pinta solo cuando el flotante está guardado. */}
          {alturaDelCompanero > 0 && !a.ajustes.burbuja && (
            <View style={{ position: "absolute", left: MARGEN - ORILLA_DEL_COMPANERO / 2, bottom: -holgura + 4 }}>
              <CompaneroDeHoy lado={alturaDelCompanero} />
            </View>
          )}
        </View>
      </View>

      <View style={[s.pagina, { marginTop: -MONTADA, gap: 0 }]}>
        {/* (b) Lo que sigue. */}
        <View testID="lo-que-sigue" style={{ backgroundColor: color.panel, borderRadius: 24, padding: 18, gap: 12, borderWidth: color.oscura ? 1 : 0, borderColor: color.linea, boxShadow: sombra }}>
          {sigue ? (
            <View testID={"ficha-" + sigue.titulo} style={{ gap: 12 }}>
              <View style={[s.linea, { justifyContent: "space-between" }]}>
                <View style={[s.linea, { gap: 8 }]}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color.calido }} />
                  <Text style={s.marca}>Lo que sigue</Text>
                </View>
                {!!sigue.aviso && <Text style={s.txt}>{cuantoFalta(sigue.aviso, a.ahora)}</Text>}
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${sigue.titulo}`} testID={"ficha-" + sigue.titulo + "-abrir"} onPress={() => a.abrir({ tipo: "ficha", id: sigue.id })} style={({ pressed }) => [s.linea, { alignItems: "flex-end", justifyContent: "space-between", gap: 12, minHeight: 48, opacity: pressed ? 0.6 : 1 }]}>
                <Text numberOfLines={2} testID="sigue-titulo" maxFontSizeMultiplier={1.4} style={{ flex: 1, color: color.tinta, fontSize: letra.sigue, lineHeight: 33, fontFamily: F.titulo, letterSpacing: -0.5 }}>
                  {sigue.titulo}
                </Text>
                {!!sigue.aviso && (
                  <Text maxFontSizeMultiplier={1.4} style={{ color: color.acento, fontSize: 24, lineHeight: 33, fontFamily: F.tituloSemi, fontVariant: ["tabular-nums"] }}>
                    {horaLocal(sigue.aviso, a.zona)}
                  </Text>
                )}
              </Pressable>
              {/* Con el teléfono acostado no cabe un renglón más sin empujar los botones fuera de la vista: ahí el tipo no se pinta. */}
              {!bajo && claseDeFicha(sigue, aprendidas) !== "otro" && (
                <View testID={"ficha-" + sigue.titulo + "-tipo"} style={{ marginTop: -6 }}>
                  <EtiquetaDeClase clase={claseDeFicha(sigue, aprendidas)} />
                </View>
              )}
              {!!sigue.aviso && (
                // «Aviso programado» solo se dice cuando el teléfono lo confirmó; si no, se dice lo que de verdad pasa.
                <View style={[s.linea, { gap: 6, marginTop: -6 }]} testID="sigue-aviso">
                  {avisoDeSigue.clase === "programado" ? <Bell size={15} color={color.suave} /> : <BellOff size={15} color={avisoDeSigue.clase === "fallo" ? color.ambar : color.suave} />}
                  <Text style={[s.txt, { flex: 1 }, avisoDeSigue.clase === "fallo" && { color: color.ambar, fontFamily: F.negrita }]}>{avisoDeSigue.texto}{avisoDeSigue.clase === "fallo" ? ". Ábrelo para revisarlo." : ""}</Text>
                </View>
              )}
              <View style={[s.linea, { gap: 10 }]}>
                <View style={{ flex: 1 }}>
                  <Boton t="Hecho" nombre={`Hecho: ${sigue.titulo}`} prueba={"ficha-" + sigue.titulo + "-marcar"} icono={<Check size={20} color={color.sobre} strokeWidth={2.6} />} fn={() => marcar(sigue)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Boton tono="claro" t="Mover" nombre={`Mover a otro día: ${sigue.titulo}`} prueba="sigue-mover" icono={<Clock size={20} color={color.acento} />} fn={() => mover(sigue)} />
                </View>
              </View>
              {moviendo === sigue.id && (
                <View style={s.envuelve}>
                  {posponer.map((o) => (
                    <Chip key={o.clave} t={o.t} prueba={"sigue-" + o.clave} nombre={`Pasar ${o.dicho}: ${sigue.titulo}`} fn={() => pasar(sigue, o.dia, o.dicho)} />
                  ))}
                  <Chip t="Elegir otro día" prueba="sigue-otro-dia" nombre={`Elegir otro día para ${sigue.titulo}`} fn={() => a.abrir({ tipo: "ficha", id: sigue.id })} />
                  <Chip t="No mover" prueba="sigue-no-mover" fn={() => ponerMoviendo(null)} />
                </View>
              )}
            </View>
          ) : habitoQueSigue ? (
            <>
              <View style={[s.linea, { justifyContent: "space-between" }]}>
                <View style={[s.linea, { gap: 8 }]}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color.calido }} />
                  <Text style={s.marca}>Lo que sigue</Text>
                </View>
                <Text style={s.txt}>{textoDeSemana(habitoQueSigue.e)}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Abrir el hábito ${habitoQueSigue.h.nombre}`} onPress={() => a.abrir({ tipo: "habito", id: habitoQueSigue.h.id })} style={({ pressed }) => [s.linea, { alignItems: "flex-end", justifyContent: "space-between", gap: 12, minHeight: 48, opacity: pressed ? 0.6 : 1 }]}>
                <Text numberOfLines={2} testID="sigue-titulo" maxFontSizeMultiplier={1.4} style={{ flex: 1, color: color.tinta, fontSize: letra.sigue, lineHeight: 33, fontFamily: F.titulo, letterSpacing: -0.5 }}>
                  {habitoQueSigue.h.nombre}
                </Text>
                {!!habitoQueSigue.h.hora && (
                  <Text maxFontSizeMultiplier={1.4} style={{ color: color.acento, fontSize: 24, lineHeight: 33, fontFamily: F.tituloSemi, fontVariant: ["tabular-nums"] }}>
                    {habitoQueSigue.h.hora}
                  </Text>
                )}
              </Pressable>
              <Boton t="Hecho hoy" nombre={`Marcar hoy: ${habitoQueSigue.h.nombre}`} prueba="sigue-hecho" icono={<Check size={20} color={color.sobre} strokeWidth={2.6} />} fn={() => marcarHabito(a, habitoQueSigue.h, a.hoy, "teclado")} />
            </>
          ) : vacio ? (
            <>
              <Text style={s.marca}>{habitosDeHoy.length ? "Aún no hay pendientes para hoy" : "Aún no hay nada para hoy"}</Text>
              <Text style={[s.fuerte, { fontFamily: F.regular }]}>Di «Agrega a mis pendientes de hoy llamar a mamá» o escribe tu primer pendiente.</Text>
            </>
          ) : (
            <>
              <Text style={s.marca}>Lo que sigue</Text>
              <Text numberOfLines={2} testID="sigue-titulo" style={{ color: color.tinta, fontSize: 24, lineHeight: 29, fontFamily: F.titulo, letterSpacing: -0.4 }}>
                Nada pendiente por hoy
              </Text>
              <Text style={s.txt}>Si se te ocurre algo más, toca el micrófono y dilo: se suma al día.</Text>
            </>
          )}
        </View>

        {/* (c) Lo demás de hoy. */}
        {/* Con cuatro o más, lo de hoy se acomoda por mañana, tarde y noche; lo que no tiene hora va aparte, sin inventársela. */}
        {porPartes(resto, (f) => (f.aviso ? horaLocal(f.aviso, a.zona) : null)).map((g) => (
          <View key={g.parte ?? "todo"} style={{ marginTop: 8 }} testID={g.parte ? "parte-" + g.parte : "lo-demas"}>
            {!!g.parte && <Seccion t={`${NOMBRE_DE_PARTE[g.parte]} · ${g.fichas.length}`} />}
            {g.fichas.map((f) => fila(f))}
          </View>
        ))}

        {/* (c2) Sin hábitos todavía: la invitación a elegir el primer objetivo. Con hábitos, aquí van sus círculos. */}
        {!a.datos.habitos.length && (
          <View style={{ marginTop: 12 }}>
            <Boton tono="claro" t="Elegir mi primer objetivo" prueba="hoy-objetivos" fn={() => a.abrir({ tipo: "objetivos" })} />
          </View>
        )}

        {/* (d) Hábitos de hoy. */}
        {!!habitosDeHoy.length && (
          <View accessibilityLabel={`Hábitos de hoy: ${habitosDeHoy.filter((v) => v.e.hechoHoy).length} de ${habitosDeHoy.length}`} testID="habitos-de-hoy" style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 14 }}>
            {habitosDeHoy.map((v) => (
              <CirculoDeHabito key={v.h.id} v={v} ancho={anchoDeCirculo} />
            ))}
          </View>
        )}

        {/* (e) Lo que quedó de otros días: una sola fila. Conservan su fecha; nada se pasa solo. */}
        {!!r.anteriores.length && (
          <View style={{ marginTop: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: decidiendo }}
              accessibilityLabel={`${r.anteriores.length === 1 ? "Quedó 1 de otro día" : `Quedaron ${r.anteriores.length} de otros días`}. ${decidiendo ? "Ocultar" : "Decidir"}`}
              testID="otros-dias"
              onPress={() => ponerDecidiendo(!decidiendo)}
              style={({ pressed }) => [s.linea, { justifyContent: "space-between", minHeight: 56, borderRadius: 16, paddingHorizontal: 16, backgroundColor: color.acentoSuave, opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[s.fuerte, { flexShrink: 1 }]}>{r.anteriores.length === 1 ? "Quedó 1 de otro día" : `Quedaron ${r.anteriores.length} de otros días`}</Text>
              <Text style={{ color: color.acento, fontSize: letra.cuerpo, fontFamily: F.negrita }}>{decidiendo ? "Ocultar" : "Decidir"}</Text>
            </Pressable>
            {decidiendo && (
              <View testID="otros-dias-lista">
                <Text style={[s.txt, { marginTop: 10 }]}>Conservan su fecha. Nada se pasa solo a hoy: tú decides qué hacer con cada uno.</Text>
                {r.anteriores.map((f) =>
                  fila(
                    f,
                    <View style={[s.envuelve, { paddingLeft: 46, paddingBottom: 10 }]}>
                      <Chip t="Pasar a hoy" nombre={`Pasar a hoy: ${f.titulo}`} fn={() => pasar(f, a.hoy, "a hoy")} />
                      {posponer.map((o) => (
                        <Chip key={o.clave} t={o.t} nombre={`Pasar ${o.dicho}: ${f.titulo}`} fn={() => pasar(f, o.dia, o.dicho)} />
                      ))}
                      <Chip t="Ya no" nombre={`Cancelar: ${f.titulo}`} fn={() => a.abrir({ tipo: "ficha", id: f.id })} />
                    </View>,
                    true,
                  ),
                )}
              </View>
            )}
          </View>
        )}

        {/* (f) Como mucho un aviso. */}
        <View style={{ marginTop: 14 }}>
          {sinProgramar > 0 ? (
            <Nota tono="error" t={sinProgramar === 1 ? "Hay 1 aviso sin programar." : `Hay ${sinProgramar} avisos sin programar.`}>
              <View style={s.envuelve}>
                <Chip t="Reintentar ahora" prueba="hoy-reintentar" fn={a.conciliar} />
              </View>
            </Nota>
          ) : tocaRespaldar ? (
            <Nota tono="alerta" t={diasSinRespaldo === null ? "Aún no tienes ningún respaldo. Si el teléfono se pierde o se daña, se pierde todo." : `Tu último respaldo tiene ${diasSinRespaldo} días.`}>
              <View style={s.envuelve}>
                <Chip t="Hacer respaldo" prueba="hoy-respaldo" fn={() => a.abrir({ tipo: "respaldo" })} />
                <Chip t="Ahora no" prueba="hoy-respaldo-cerrar" nombre="Recordármelo en una semana" fn={() => cerrarHallazgo("respaldo")} />
              </View>
            </Nota>
          ) : sugerencia ? (
            <TarjetaDeHallazgo x={sugerencia} alCerrar={() => cerrarHallazgo(sugerencia.clave)} />
          ) : null}
        </View>

        {!!r.hechas.length && (
          <>
            <Seccion t={`Cumplidas hoy · ${r.hechas.length}`}>
              <Chip t={verHechas ? "Ocultar" : "Ver"} nombre={verHechas ? "Ocultar cumplidas" : "Ver cumplidas"} prueba="hoy-ver-hechas" fn={() => ponerVerHechas(!verHechas)} />
            </Seccion>
            {verHechas && r.hechas.map((f) => fila(f))}
          </>
        )}
      </View>
    </View>
  );
}
