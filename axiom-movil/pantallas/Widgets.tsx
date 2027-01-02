// Los widgets de la pantalla de inicio: qué son, cómo se ven ahora mismo con tus datos y cómo ponerlos.
// Lo que se ve aquí sale de la misma foto y de los mismos dibujos que usa el widget de verdad.
import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { Mic } from "lucide-react-native";
import { fotoDeWidget, svgDeAgave, svgDeCompanero, vistaDeCompanero, vistaDeHoy, type NombreDeWidget } from "../nucleo/widget";
import { hayWidgets, ponerEnInicio, widgetsPuestos } from "../nativo/widgets";
import { Boton, Encabezado, Interruptor, Nota, Seccion } from "../interfaz/piezas";
import { F, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

const TITULO: Record<NombreDeWidget, string> = { Dictar: "Dictar", Hoy: "Hoy", Companero: "Mi compañero" };
const QUE_HACE: Record<NombreDeWidget, string> = {
  Dictar: "Un toque y Nemi se abre escuchando. Es el camino más corto para guardar algo.",
  Hoy: "El agave del día, cuánto te falta y lo que sigue. Tocarlo abre Nemi.",
  Companero: "Tu compañero, su nivel y cómo está hoy. Tocarlo abre Nemi.",
};

export function Widgets() {
  const { color, s } = useTema();
  const a = useAxiom();
  const [puestos, ponerPuestos] = useState<Record<NombreDeWidget, number>>({ Dictar: 0, Hoy: 0, Companero: 0 });
  useEffect(() => {
    let vivo = true;
    void widgetsPuestos().then((p) => vivo && ponerPuestos(p));
    return () => {
      vivo = false;
    };
  }, [a.ahora]);
  const foto = useMemo(
    () =>
      fotoDeWidget({
        ahora: a.ahora,
        zona: a.zona,
        ocultar: !a.ajustes.titulosEnWidget,
        fichas: a.datos.fichas,
        habitos: a.datos.habitos,
        marcas: a.datos.marcas,
        companero: a.ajustes.companero ? { especie: a.ajustes.companero, etapa: a.companero.etapa, animo: a.companero.animo, nombre: a.ajustes.nombreDelCompanero, nivel: a.companero.nivel } : null,
      }),
    [a.ahora, a.zona, a.ajustes.titulosEnWidget, a.ajustes.companero, a.ajustes.nombreDelCompanero, a.datos.fichas, a.datos.habitos, a.datos.marcas, a.companero.etapa, a.companero.animo, a.companero.nivel],
  );
  const hoy = vistaDeHoy(foto, a.ahora);
  const comp = vistaDeCompanero(foto, a.ahora);

  async function poner(n: NombreDeWidget) {
    if (await ponerEnInicio(n)) a.decir({ texto: "Listo: el teléfono te pregunta dónde ponerlo.", tono: "ok" });
    else a.decir({ texto: "Este teléfono no deja ponerlo desde aquí. Hazlo a mano: los pasos están abajo.", tono: "alerta" });
  }

  const marco = { borderRadius: 24, overflow: "hidden" as const };
  const boton = (n: NombreDeWidget) =>
    hayWidgets() ? <Boton tono="claro" t={puestos[n] ? "Poner otro en mi pantalla de inicio" : "Ponerlo en mi pantalla de inicio"} prueba={"widget-poner-" + n} fn={() => void poner(n)} /> : null;
  const pie = (n: NombreDeWidget) => (
    <>
      <Text style={s.txt}>{QUE_HACE[n]}</Text>
      {!!puestos[n] && <Text style={[s.txt, { color: color.acento, fontFamily: F.semi }]}>{puestos[n] === 1 ? "Ya tienes uno puesto." : `Ya tienes ${puestos[n]} puestos.`}</Text>}
      {boton(n)}
    </>
  );

  return (
    <>
      <Encabezado titulo="Widgets" atras={a.cerrar} />
      <Text style={s.txt}>Son pedacitos de Nemi que viven en la pantalla de inicio de tu teléfono: ves tu día y dictas sin abrir la app.</Text>
      {!hayWidgets() && <Nota t="Los widgets solo existen en el teléfono Android. Aquí ves cómo se verían con tus datos de ahora." />}

      <Seccion t={TITULO.Dictar} />
      <View style={s.panel} testID="widget-Dictar">
        <View accessible accessibilityRole="image" accessibilityLabel="Así se ve el widget Dictar" style={[marco, { backgroundColor: color.hondo, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, padding: 14, alignSelf: "flex-start", minWidth: 150 }]}>
          <Mic size={28} color={color.sobreHondo} />
          <Text style={{ color: color.sobreHondo, fontSize: 18, fontFamily: F.negrita }}>Dictar</Text>
        </View>
        {pie("Dictar")}
      </View>

      <Seccion t={TITULO.Hoy} />
      <View style={s.panel} testID="widget-Hoy">
        <View accessible accessibilityRole="image" accessibilityLabel={hoy.voz} style={[marco, { backgroundColor: color.hondo, flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }]}>
          <View style={{ alignItems: "center", width: 84 }}>
            <SvgXml xml={svgDeAgave(hoy.total, hoy.hechas, 34, { cumplida: color.pencaCumplida, falta: color.pencaFalta, sigue: color.calido, borde: color.hondo })} width={74} height={43} />
            {!!hoy.cifra && <Text testID="widget-hoy-cifra" style={{ color: color.sobreHondo, fontSize: 30, lineHeight: 34, fontFamily: F.titulo }}>{hoy.cifra}</Text>}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text numberOfLines={1} style={{ color: color.suaveEnHondo, fontSize: 12.5, fontFamily: F.semi }}>Nemi · {hoy.fecha}</Text>
            <Text testID="widget-hoy-frase" numberOfLines={1} style={{ color: color.sobreHondo, fontSize: 16, fontFamily: F.negrita }}>{hoy.frase}</Text>
            {hoy.renglones.map((t, i) => (
              <Text key={i} testID={"widget-hoy-renglon-" + i} numberOfLines={1} style={{ color: i === 0 ? color.sobreHondo : color.suaveEnHondo, fontSize: 13, fontFamily: F.regular }}>{t}</Text>
            ))}
          </View>
        </View>
        {pie("Hoy")}
        <Interruptor
          prueba="widget-titulos"
          titulo="Mostrar los títulos"
          detalle={a.ajustes.titulosEnWidget ? "El widget dice qué sigue por su nombre. Cualquiera que vea tu pantalla de inicio lo puede leer." : "El widget solo dice cuántos pendientes hay, no cuáles. Tampoco dice el nombre de tu compañero."}
          valor={a.ajustes.titulosEnWidget}
          alCambiar={(v) => a.ajustar("titulosEnWidget", v)}
        />
      </View>

      <Seccion t={TITULO.Companero} />
      <View style={s.panel} testID="widget-Companero">
        <View accessible accessibilityRole="image" accessibilityLabel={comp.voz} style={[marco, { backgroundColor: color.panel, borderWidth: 1, borderColor: color.linea, alignItems: "center", gap: 4, padding: 12, alignSelf: "flex-start", width: 150 }]}>
          <SvgXml xml={svgDeCompanero(comp.especie, comp.etapa, comp.animo, 64)} width={64} height={64} />
          <Text testID="widget-companero-nombre" numberOfLines={1} style={{ color: color.tinta, fontSize: 15, fontFamily: F.negrita }}>{comp.nombre}</Text>
          <Text testID="widget-companero-frase" numberOfLines={2} style={{ color: color.tintaSuave, fontSize: 12.5, fontFamily: F.regular, textAlign: "center" }}>{comp.frase}</Text>
        </View>
        {pie("Companero")}
      </View>

      <Seccion t="Cómo ponerlos a mano" />
      <View style={s.panel}>
        <Text style={s.txt}>1. En la pantalla de inicio del teléfono, deja el dedo en un espacio vacío (o junta dos dedos).</Text>
        <Text style={s.txt}>2. Toca «Widgets» o «Tarjetas» y busca Nemi.</Text>
        <Text style={s.txt}>3. Deja presionado el que quieras y arrástralo a donde te guste.</Text>
      </View>
      <Text style={s.txt}>Se actualizan cada vez que cambias algo en Nemi y, solos, cada media hora más o menos. Si un día no has abierto Nemi, el widget te lo pide en vez de enseñar datos viejos.</Text>
    </>
  );
}
