// «Mi avance»: la historia de lo que se ha cumplido, contada con lo que ya está guardado (nucleo/historia.ts),
// y el registro de los premios que se le han dado al compañero. Solo lee: aquí no se cambia nada.
import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { sumarDias, textoDeDia } from "../dominio/fechas";
import { NOMBRE_DE_ETAPA } from "../nucleo/companero";
import { DATOS_CURIOSOS } from "../nucleo/curiosos";
import { historiaDe, type Hito } from "../nucleo/historia";
import { NOMBRE_DE_PREMIO } from "../nucleo/premios";
import { mayuscula } from "../nucleo/textos";
import { premiosDe, registroDeCuidados } from "../datos/consultas";
import { entradaDelCompanero, nombreDelCompanero } from "../interfaz/companero";
import { Premio } from "../interfaz/criatura";
import { Boton, Encabezado, Seccion } from "../interfaz/piezas";
import { F, letra, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";
import { DiscoDePremio } from "./Companero";

const HITOS_A_LA_VISTA = 12;
const CUIDADOS_A_LA_VISTA = 15;

const cuantosDe = (premio: string, n: number): string => `${n} ${NOMBRE_DE_PREMIO[premio]?.[n === 1 ? 0 : 1] ?? (n === 1 ? "premio" : "premios")}`;

function Cifra({ n, t, prueba }: { n: number; t: string; prueba: string }) {
  const { color, s } = useTema();
  return (
    <View accessible accessibilityLabel={`${n} ${t}`} style={{ width: "50%", paddingVertical: 6, gap: 0 }}>
      <Text testID={prueba} style={{ color: color.tinta, fontSize: 30, lineHeight: 36, fontFamily: F.titulo, fontVariant: ["tabular-nums"] }}>{n}</Text>
      <Text style={s.txt}>{t}</Text>
    </View>
  );
}

export function Avance({ enSeccion = false }: { enSeccion?: boolean }) {
  const a = useAxiom();
  const { color, s } = useTema();
  const nombre = nombreDelCompanero(a.ajustes);
  const c = a.companero;
  const h = useMemo(() => historiaDe(entradaDelCompanero(a.datos, a.zona, a.hoy)), [a.datos, a.zona, a.hoy]);
  const cuidados = useMemo(() => registroDeCuidados(a.base, CUIDADOS_A_LA_VISTA + 1), [a.base, a.datos]);
  const tope = Math.max(1, ...h.semanas.map((x) => x.energia));
  const lunesDeHoy = h.semanas[h.semanas.length - 1]?.lunes;
  const dia = (d: string): string => mayuscula(textoDeDia(d, a.hoy));
  const textoDeHito = (x: Hito): string =>
    x.tipo === "inicio" ? "Aquí empezó todo: lo primero que cumpliste" : x.tipo === "nivel" ? `${nombre} subió al nivel ${x.nivel}` : x.tipo === "etapa" ? `${nombre} creció: ya es ${NOMBRE_DE_ETAPA[x.etapa]!.toLowerCase()}` : `Semana cumplida · ${x.nombre}`;
  const premioDeHito = (x: Hito): string => (x.tipo === "inicio" ? "brillo" : x.tipo === "nivel" ? "estrella" : x.tipo === "etapa" ? "corazon" : "sol");

  return (
    <>
      {!enSeccion && <Encabezado titulo="Mi avance" atras={a.cerrar} />}
      {!h.desde ? (
        <View style={s.heroe}>
          <Text style={{ color: color.tinta, fontSize: 24, lineHeight: 29, fontFamily: F.titulo }}>Aquí se va a escribir tu historia</Text>
          <Text testID="avance-vacio" style={s.txt}>Cuando marques tu primer objetivo o completes tu primer pendiente, aquí quedará el registro: cuánto llevas, tus mejores días y cada vez que {nombre === "Tu compañero" ? "tu compañero" : nombre} suba de nivel.</Text>
          <Boton t="Elegir mi primer objetivo" prueba="avance-objetivos" fn={() => a.abrir({ tipo: "objetivos" })} />
        </View>
      ) : (
        <>
          <View style={s.heroe}>
            <Text testID="avance-desde" style={s.marca}>Desde el {textoDeDia(h.desde, a.hoy)}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              <Cifra n={h.diasActivos} t={h.diasActivos === 1 ? "día con algo cumplido" : "días con algo cumplido"} prueba="avance-dias" />
              <Cifra n={h.marcas} t={h.marcas === 1 ? "objetivo marcado" : "objetivos marcados"} prueba="avance-marcas" />
              <Cifra n={h.pendientes} t={h.pendientes === 1 ? "pendiente hecho" : "pendientes hechos"} prueba="avance-pendientes" />
              <Cifra n={h.semanasCumplidas} t={h.semanasCumplidas === 1 ? "semana de objetivo cumplida" : "semanas de objetivo cumplidas"} prueba="avance-semanas" />
            </View>
            <Text testID="avance-energia" style={s.txt}>
              Todo eso suma {h.energia} de energía: por eso {nombre} va en el nivel {c.nivel}.
            </Text>
          </View>

          <Seccion t="Tus últimas ocho semanas" />
          <View accessible accessibilityLabel={"Energía ganada por semana: " + h.semanas.map((x) => `semana del ${textoDeDia(x.lunes, a.hoy)}, ${x.energia}`).join("; ")} testID="avance-semanas-barras" style={[s.panel, { gap: 6 }]}>
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 118 }}>
              {h.semanas.map((x) => (
                <View key={x.lunes} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
                  <Text style={{ color: x.energia ? color.tinta : color.contorno, fontSize: 13, fontFamily: F.negrita, fontVariant: ["tabular-nums"] }}>{x.energia}</Text>
                  <View style={{ width: "72%", height: Math.max(3, Math.round((x.energia / tope) * 84)), borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: x.energia ? color.acento : color.linea }} />
                </View>
              ))}
            </View>
            <View style={{ height: 1, backgroundColor: color.linea }} />
            <View style={{ flexDirection: "row", gap: 6 }}>
              {h.semanas.map((x) => (
                <Text key={x.lunes} numberOfLines={1} style={{ flex: 1, textAlign: "center", color: x.lunes === lunesDeHoy ? color.tinta : color.tintaSuave, fontSize: 12.5, fontFamily: x.lunes === lunesDeHoy ? F.negrita : F.semi }}>
                  {x.lunes === lunesDeHoy ? "Hoy" : String(Number(x.lunes.slice(8, 10)))}
                </Text>
              ))}
            </View>
            <Text style={s.txt}>Energía ganada cada semana, de la del lunes {textoDeDia(h.semanas[0]!.lunes, a.hoy).replace(/^\S+ /, "")} a la de hoy. Abajo, el día en que empezó cada una.</Text>
          </View>

          {(!!h.mejorDia || !!h.mejorSemana) && (
            <>
              <Seccion t="Tus mejores marcas" />
              <View testID="avance-records" style={s.panel}>
                {!!h.mejorDia && (
                  <View style={[s.linea, { gap: 12 }]}>
                    <DiscoDePremio premio="trofeo" />
                    <View style={{ flex: 1 }}>
                      <Text style={s.fuerte}>Tu mejor día: {h.mejorDia.cosas === 1 ? "1 cosa cumplida" : `${h.mejorDia.cosas} cosas cumplidas`}</Text>
                      <Text style={s.txt}>{dia(h.mejorDia.dia)}</Text>
                    </View>
                  </View>
                )}
                {!!h.mejorSemana && (
                  <View style={[s.linea, { gap: 12 }]}>
                    <DiscoDePremio premio="sol" />
                    <View style={{ flex: 1 }}>
                      <Text style={s.fuerte}>Tu mejor semana: {h.mejorSemana.energia} de energía</Text>
                      <Text style={s.txt}>Del {textoDeDia(h.mejorSemana.lunes, a.hoy)} al {textoDeDia(sumarDias(h.mejorSemana.lunes, 6), a.hoy)}</Text>
                    </View>
                  </View>
                )}
                <View style={[s.linea, { gap: 12 }]}>
                  <DiscoDePremio premio="medalla" />
                  <View style={{ flex: 1 }}>
                    <Text testID="avance-medallas" style={s.fuerte}>{c.medallas === 1 ? "1 medalla" : `${c.medallas} medallas`} · {c.trofeos === 1 ? "1 trofeo" : `${c.trofeos} trofeos`}</Text>
                    <Text style={s.txt}>Una medalla por cada reto de la semana cumplido y un trofeo por cada cuatro semanas de objetivo cumplidas.</Text>
                  </View>
                </View>
              </View>
            </>
          )}

          <Seccion t="Todo lo que has ganado" />
          <View testID="premios" style={[s.panel, { flexDirection: "row", flexWrap: "wrap", gap: 0, paddingHorizontal: 8 }]}>
            {c.premios.map((p) => (
              <View key={p.premio} accessible accessibilityLabel={cuantosDe(p.premio, p.cuantos)} testID={"premio-" + p.premio} style={{ width: "25%", alignItems: "center", paddingVertical: 8, gap: 2 }}>
                <DiscoDePremio premio={p.premio} />
                <Text style={{ color: color.tinta, fontSize: letra.cuerpo, fontFamily: F.negrita, fontVariant: ["tabular-nums"] }}>{p.cuantos}</Text>
                <Text numberOfLines={1} style={[s.txt, { fontSize: 12.5 }]}>{NOMBRE_DE_PREMIO[p.premio]?.[p.cuantos === 1 ? 0 : 1] ?? "premios"}</Text>
              </View>
            ))}
          </View>
          <Text style={s.txt}>Esta cuenta nunca baja: es todo lo que has ganado, se lo hayas dado ya a {nombre} o no.</Text>

          <Seccion t="Momentos" />
          <View testID="avance-hitos" style={[s.panel, { gap: 12 }]}>
            {h.hitos.slice(0, HITOS_A_LA_VISTA).map((x, i) => (
              <View key={`${x.tipo}-${x.dia}-${i}`} style={[s.linea, { gap: 12 }]}>
                <Premio premio={premioDeHito(x)} lado={32} />
                <View style={{ flex: 1 }}>
                  <Text style={s.fuerte}>{textoDeHito(x)}</Text>
                  <Text style={s.txt}>{dia(x.dia)}</Text>
                </View>
              </View>
            ))}
            {h.hitos.length > HITOS_A_LA_VISTA && <Text style={s.txt}>Y {h.hitos.length - HITOS_A_LA_VISTA} momentos más, antes de estos.</Text>}
          </View>
        </>
      )}

      <Seccion t={`Lo que le has dado a ${nombre === "Tu compañero" ? "tu compañero" : nombre}`} />
      {cuidados.length ? (
        <View testID="avance-cuidados" style={[s.panel, { gap: 10 }]}>
          {cuidados.slice(0, CUIDADOS_A_LA_VISTA).map((x) => {
            const premios = Object.entries(premiosDe(x.premios));
            return (
              <View key={x.id} style={{ opacity: x.anulado ? 0.55 : 1 }}>
                <Text style={s.fuerte}>{premios.map(([p, n]) => cuantosDe(p, n)).join(", ") || "Sin premios"}</Text>
                <Text style={s.txt}>{dia(x.dia)}{x.anulado ? " · se deshizo" : ""}</Text>
              </View>
            );
          })}
          {cuidados.length > CUIDADOS_A_LA_VISTA && <Text style={s.txt}>Lo anterior sigue guardado en el historial.</Text>}
        </View>
      ) : (
        <Text testID="avance-sin-cuidados" style={s.txt}>Todavía nada. Cuando le des un premio, aquí queda anotado con su día.</Text>
      )}

      <Seccion t="De dónde salen los datos curiosos" />
      <View testID="avance-fuentes" style={[s.panel, { gap: 8 }]}>
        <Text style={s.txt}>Los datos que cuenta {nombre === "Tu compañero" ? "tu compañero" : nombre} vienen de una lista fija dentro de la app. Nada se busca en internet.</Text>
        {DATOS_CURIOSOS.map((d) => (
          <Text key={d.clave} style={[s.txt, { fontSize: 12.5, lineHeight: 18 }]}>
            <Text style={{ color: color.tintaSuave, fontFamily: F.semi }}>{d.texto}</Text> — {d.fuente}
          </Text>
        ))}
      </View>
    </>
  );
}
