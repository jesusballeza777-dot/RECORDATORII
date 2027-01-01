// El repaso del día: «¿Cumpliste hoy?». Se abre desde el aviso de la noche o desde el compañero.
// Aquí nada se marca solo: cada objetivo se marca con un toque, y lo que no se marca se queda sin marcar, sin regaños.
import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { fraseDeAnimo } from "../nucleo/companero";
import { especieDe, nombreDelCompanero } from "../interfaz/companero";
import { habitosVivos, pasarDeDia, posponerDesde } from "../interfaz/acciones";
import { Criatura } from "../interfaz/criatura";
import { Boton, Chip, Encabezado, Fila, Seccion } from "../interfaz/piezas";
import { F, radio, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";
import { Escenario } from "./Companero";
import { FilaDeHabito } from "./Habitos";

export function Repaso() {
  const a = useAxiom();
  const { color, s } = useTema();
  const vivos = useMemo(() => habitosVivos(a), [a.datos.habitos, a.datos.marcas, a.hoy, a.zona]);
  const deHoy = vivos.filter((v) => v.e.hechoHoy || (v.e.tocaHoy && !v.e.cumplida));
  const hechos = deHoy.filter((v) => v.e.hechoHoy).length;
  const pendientes = a.datos.fichas.filter((f) => f.dia === a.hoy && !f.hecha);
  const especie = especieDe(a.ajustes);
  const nombre = nombreDelCompanero(a.ajustes);
  const todo = deHoy.length > 0 && hechos === deHoy.length;
  const cuenta = !deHoy.length ? "Hoy no tenías objetivos" : todo ? "Cumpliste todos tus objetivos de hoy" : `${hechos} de ${deHoy.length} objetivos de hoy`;
  return (
    <>
      <Encabezado titulo="Repaso del día" atras={a.cerrar} />
      <View style={[s.heroe, s.linea, { gap: 14 }]}>
        <Escenario lado={104} redondo={radio.panel}>
          <Criatura especie={especie?.clave ?? ""} etapa={a.companero.etapa} animo={a.companero.animo} lado={96} energia={a.companero.energia} />
        </Escenario>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: color.tinta, fontSize: 26, lineHeight: 31, fontFamily: F.titulo, letterSpacing: -0.5 }}>¿Cumpliste hoy?</Text>
          <Text testID="repaso-cuenta" style={s.marca}>{cuenta}</Text>
          {!!especie && <Text style={s.txt}>{fraseDeAnimo(a.companero.animo, nombre)}</Text>}
        </View>
      </View>
      {!!deHoy.length && <Text style={s.txt}>Toca el círculo de lo que sí hiciste. Lo que no marques se queda así: mañana es otro día.</Text>}
      {deHoy.map((v) => (
        <FilaDeHabito key={v.h.id} v={v} />
      ))}
      {!deHoy.length && <Text style={s.txt}>Cuando tengas objetivos para el día, aquí los marcas con un toque.</Text>}
      {!!pendientes.length && (
        <>
          <Seccion t={`Pendientes de hoy · ${pendientes.length}`} />
          {pendientes.map((f) => (
            <Fila
              key={f.id}
              prueba={"repaso-ficha-" + f.titulo}
              titulo={f.titulo}
              hecha={false}
              alMarcar={() => {
                if (a.orden({ tipo: "cerrar", id: f.id })) a.decir({ texto: `Completada · ${f.titulo}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "abrir", id: f.id }) } });
              }}
              alAbrir={() => a.abrir({ tipo: "ficha", id: f.id })}
            >
              {/* El cierre de la noche: cada pendiente que quedó se decide con un toque. No tocar nada también es una decisión. */}
              <View style={[s.envuelve, { paddingLeft: 46, paddingBottom: 10 }]}>
                {posponerDesde(a.hoy).map((o) => (
                  <Chip key={o.clave} t={o.t} prueba={`repaso-${o.clave}-${f.titulo}`} nombre={`Pasar ${o.dicho}: ${f.titulo}`} fn={() => pasarDeDia(a, f, o.dia, o.dicho)} />
                ))}
                <Chip t="Otro día" prueba={`repaso-otro-${f.titulo}`} nombre={`Elegir otro día para ${f.titulo}`} fn={() => a.abrir({ tipo: "ficha", id: f.id })} />
              </View>
            </Fila>
          ))}
          <Text style={s.txt}>Lo que no toques se queda con su fecha: nada se pasa solo a mañana.</Text>
        </>
      )}
      <Boton t="Listo" prueba="repaso-listo" fn={a.cerrar} />
      {!a.datos.habitos.length && <Boton tono="linea" t="Elegir mi primer objetivo" prueba="repaso-objetivos" fn={() => a.abrir({ tipo: "objetivos" })} />}
    </>
  );
}
