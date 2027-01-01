// «Lo que Nemi sabe de ti»: todo lo que la app ha aprendido, a la vista y con la opción de olvidarlo.
// La idea viene de los asistentes que dejan ver y borrar su memoria. Aquí no hay nube: todo se calcula en el teléfono
// a partir de lo guardado, y olvidar es una orden como cualquier otra (queda en el historial y se puede deshacer).
import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { loAprendido, nombreDeClase, type Aprendida } from "../nucleo/clases";
import { IconoDeClase } from "../interfaz/clases";
import { Boton, Chip, Encabezado, Seccion } from "../interfaz/piezas";
import { useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";
import { TarjetaDeHallazgo, useHallazgos } from "./Reporte";

export function Aprendido() {
  const a = useAxiom();
  const { color, s } = useTema();
  const aprendidas = useMemo(() => loAprendido(a.datos.fichas), [a.datos.fichas]);
  const notados = useHallazgos(a).filter((x) => x.tipo === "mejor_dia" || x.tipo === "mejor_hora" || x.tipo === "repetido" || x.tipo === "habito_firme");

  /** Olvidar una palabra = quitar el tipo puesto a mano a los pendientes de donde salió. Vuelven a su tipo deducido. */
  function olvidar(x: Aprendida) {
    const tocadas = x.fichas.filter((id) => {
      const f = a.datos.fichas.find((y) => y.id === id);
      return !!f && !!a.orden({ tipo: "editar", id, visto: { clase: f.clase ?? null }, cambios: { clase: null } });
    });
    if (!tocadas.length) return;
    a.decir({
      texto: `Olvidé que «${x.palabra}» va en ${nombreDeClase(x.clase)}`,
      tono: "ok",
      accion: { t: "Deshacer", fn: () => tocadas.forEach((id) => a.orden({ tipo: "editar", id, visto: { clase: null }, cambios: { clase: x.clase } })) },
    });
  }

  return (
    <>
      <Encabezado titulo="Lo que Nemi sabe de ti" atras={a.cerrar} />
      <Text style={s.txt}>Todo esto se calcula en tu teléfono con lo que tú guardaste. No sale de aquí, y lo puedes olvidar cuando quieras.</Text>

      <Seccion t={`Palabras que me enseñaste · ${aprendidas.length}`} />
      {!aprendidas.length && <Text style={s.txt} testID="aprendido-vacio">Todavía ninguna. Cuando cambies a mano el tipo de un pendiente, aquí verás lo que aprendí de eso.</Text>}
      {aprendidas.map((x) => (
        <View key={x.palabra} style={[s.panel, s.linea, { gap: 12, justifyContent: "space-between" }]} testID={"aprendida-" + x.palabra}>
          <View style={[s.linea, { gap: 10, flex: 1 }]}>
            <IconoDeClase clase={x.clase} color={color.acento} />
            <View style={{ flex: 1 }}>
              <Text style={s.fuerte}>«{x.palabra}» va en {nombreDeClase(x.clase)}</Text>
              <Text style={s.txt}>{x.fichas.length === 1 ? "Lo aprendí de 1 pendiente que acomodaste." : `Lo aprendí de ${x.fichas.length} pendientes que acomodaste.`}</Text>
            </View>
          </View>
          <Chip t="Olvidar" prueba={"olvidar-" + x.palabra} nombre={`Olvidar que ${x.palabra} va en ${nombreDeClase(x.clase)}`} fn={() => olvidar(x)} />
        </View>
      ))}

      <Seccion t={`Lo que he notado · ${notados.length}`} />
      {!notados.length && <Text style={s.txt}>Todavía no tengo datos suficientes para notar costumbres. No saco conclusiones con poquitos días.</Text>}
      {notados.map((x) => (
        <TarjetaDeHallazgo key={x.clave} x={x} />
      ))}

      <Seccion t="Lo que no guardo" />
      <Text style={s.txt} testID="aprendido-no-guardo">Nemi no guarda tu voz: solo el texto de lo que confirmas. No lee tus contactos ni tus mensajes, y no manda nada a internet.</Text>
      <Boton tono="linea" t="Listo" prueba="aprendido-listo" fn={a.cerrar} />
    </>
  );
}
