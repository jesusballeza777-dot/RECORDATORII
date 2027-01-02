// Reporte: lo que pasó en una semana, un mes, un trimestre o un año, armado en el teléfono con lo que ya está guardado.
// Cuenta, no califica. Y al final, «Nemi nota»: los patrones que encontró, cada uno con los números en que se basa.
import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { cambiosDeDia, movimientosEntre } from "../datos/consultas";
import { inicioDelDia, sumarDias } from "../dominio/fechas";
import { hallazgos, type Hallazgo } from "../nucleo/patrones";
import { diarioDe } from "../nucleo/diario";
import { armarReporte, DIAS, NOMBRE_DE_PERIODO, tramoDe, type Periodo, type Reporte as DatosDelReporte } from "../nucleo/reporte";
import { textoDeDiaCorto } from "../nucleo/textos";
import { Barra, Boton, Chip, Encabezado, Seccion } from "../interfaz/piezas";
import { F, useTema } from "../interfaz/tema";
import { useAxiom, type Axiom } from "../interfaz/tienda";

const PERIODOS: Periodo[] = ["semana", "mes", "trimestre", "anio"];

/** Todo lo que Nemi nota hoy. Se usa aquí y en la pantalla de Hoy. */
export function useHallazgos(a: Axiom): Hallazgo[] {
  return useMemo(
    () => hallazgos({ fichas: a.datos.fichas, movidas: cambiosDeDia(a.base), habitos: a.datos.habitos, marcas: a.datos.marcas }, a.hoy, a.zona),
    [a.base, a.datos, a.hoy, a.zona],
  );
}

/** Completados por día de la semana: siete barras de un solo color, cada una con su número. */
function PorDia({ r }: { r: DatosDelReporte }) {
  const { color, s } = useTema();
  const tope = Math.max(1, ...r.porDia);
  return (
    <View accessible accessibilityLabel={"Completados por día: " + r.porDia.map((n, i) => `${DIAS[i]} ${n}`).join(", ")} testID="reporte-por-dia" style={[s.panel, { gap: 6 }]}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 118 }}>
        {r.porDia.map((n, i) => (
          <View key={i} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
            <Text style={{ color: n ? color.tinta : color.contorno, fontSize: 13, fontFamily: F.negrita, fontVariant: ["tabular-nums"] }}>{n}</Text>
            <View style={{ width: "72%", height: Math.max(3, Math.round((n / tope) * 84)), borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: n ? color.acento : color.linea }} />
          </View>
        ))}
      </View>
      <View style={{ height: 1, backgroundColor: color.linea }} />
      <View style={{ flexDirection: "row", gap: 6 }}>
        {DIAS.map((d, i) => (
          <Text key={d} style={{ flex: 1, textAlign: "center", color: i === r.mejorDia ? color.tinta : color.tintaSuave, fontSize: 12.5, fontFamily: i === r.mejorDia ? F.negrita : F.semi }}>
            {d.slice(0, 2)}
          </Text>
        ))}
      </View>
    </View>
  );
}

function Cifra({ n, t, prueba }: { n: string; t: string; prueba: string }) {
  const { color, s } = useTema();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text testID={prueba} numberOfLines={1} adjustsFontSizeToFit style={[s.cifra, { fontSize: 30 }]}>
        {n}
      </Text>
      <Text numberOfLines={1} style={{ color: color.tintaSuave, fontSize: 12.5, fontFamily: F.negrita, letterSpacing: 0.4 }}>
        {t}
      </Text>
    </View>
  );
}

/** Una tarjeta de «Nemi nota». Si propone algo, lo hace la persona con un toque; Nemi no lo hace solo. */
export function TarjetaDeHallazgo({ x, alCerrar }: { x: Hallazgo; alCerrar?: () => void }) {
  const { s } = useTema();
  const a = useAxiom();
  return (
    <View style={[s.panel, { gap: 8 }]} testID={"hallazgo-" + x.tipo}>
      <Text style={s.marca}>Nemi nota</Text>
      <Text style={s.fuerte}>{x.titulo}</Text>
      <Text style={s.txt}>{x.detalle}</Text>
      <View style={s.envuelve}>
        {x.tipo === "repetido" && (
          <Chip
            t={`Anotarlo para ${textoDeDiaCorto(x.proponer.dia, a.hoy).toLowerCase()}`}
            prueba="hallazgo-anotar"
            fn={() => {
              const r = a.orden({ tipo: "alta", titulo: x.proponer.titulo, dia: x.proponer.dia, aviso: null, meta: null, origen: "teclado", zona: a.zona });
              if (r?.ficha) a.decir({ texto: `Guardado para ${textoDeDiaCorto(x.proponer.dia, a.hoy).toLowerCase()} · ${x.proponer.titulo}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "deshacer", id: r.ficha! }, "deshacer:" + r.ficha) } });
            }}
          />
        )}
        {x.tipo === "aplazado" && <Chip t="Abrirlo" fn={() => a.abrir({ tipo: "ficha", id: x.ficha })} />}
        {(x.tipo === "habito_hoy" || x.tipo === "habito_firme") && <Chip t="Ver el hábito" fn={() => a.abrir({ tipo: "habito", id: x.habito })} />}
        {alCerrar && <Chip t="Ahora no" prueba="hallazgo-cerrar" nombre="Cerrar esta sugerencia" fn={alCerrar} />}
      </View>
    </View>
  );
}

export function Reporte({ periodo = "semana", atras = 0 }: { periodo?: Periodo; atras?: number }) {
  const { color, s } = useTema();
  const a = useAxiom();
  const [p, ponerP] = React.useState<Periodo>(periodo);
  const [n, ponerN] = React.useState(atras);
  const r = useMemo(() => {
    const tramo = tramoDe(p, a.hoy, n);
    const previo = tramoDe(p, a.hoy, n + 1);
    return armarReporte(
      { fichas: a.datos.fichas, movimientos: movimientosEntre(a.base, inicioDelDia(previo.desde, a.zona), inicioDelDia(sumarDias(tramo.hasta, 1), a.zona)), habitos: a.datos.habitos, marcas: a.datos.marcas, metas: a.datos.metas, apuntes: a.datos.apuntes },
      tramo,
      a.hoy,
      a.zona,
      previo,
    );
  }, [a.base, a.datos, a.hoy, a.zona, p, n]);
  const notados = useHallazgos(a);
  // El diario del compañero (0.15.0): la misma semana, contada por él. Solo en el reporte semanal.
  const diario = useMemo(() => diarioDe(r, a.ajustes.companero ? a.ajustes.nombreDelCompanero : "", Object.keys(a.datos.planes ?? {})), [r, a.ajustes.companero, a.ajustes.nombreDelCompanero, a.datos.planes]);

  return (
    <>
      <Encabezado titulo="Reporte" atras={a.cerrar} />
      <View style={s.envuelve}>
        {PERIODOS.map((x) => (
          <Chip key={x} t={NOMBRE_DE_PERIODO[x]} prueba={"reporte-" + x} activo={p === x} fn={() => { ponerP(x); ponerN(0); }} />
        ))}
      </View>
      <View style={s.heroe}>
        <Text style={s.marca}>{r.enCurso ? "En curso" : "Cerrado"}</Text>
        <Text testID="reporte-titulo" style={{ color: color.tinta, fontSize: 24, lineHeight: 29, fontFamily: F.negrita, letterSpacing: -0.5 }}>
          {r.tramo.titulo}
        </Text>
        {!r.vacio && (
          <View style={[s.linea, { gap: 12, alignItems: "flex-start" }]}>
            <Cifra prueba="reporte-hechas" n={String(r.hechas)} t="Hechos" />
            <Cifra prueba="reporte-pendientes" n={String(r.pendientes)} t="Por hacer" />
            <Cifra prueba="reporte-cumplimiento" n={r.cumplimiento === null ? "—" : `${r.cumplimiento}%`} t="Cumplido" />
          </View>
        )}
        {p === "semana" && diario.parrafos.length > 0 && (
          <View testID="diario" accessible accessibilityLabel={`${diario.titulo}. ${diario.parrafos.join(" ")}`} style={[s.panel, { gap: 8 }]}>
            <Text testID="diario-titulo" style={s.marca}>{diario.titulo}</Text>
            {diario.parrafos.map((t, i) => (
              <Text key={i} testID={"diario-parrafo-" + i} style={s.txt}>
                {t}
              </Text>
            ))}
          </View>
        )}
        <View style={{ gap: 6 }} testID="reporte-frases">
          {r.frases.map((f) => (
            <Text key={f} style={[s.txt, { color: color.tintaSuave }]}>
              {f}
            </Text>
          ))}
        </View>
        <View style={[s.linea, { gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Boton tono="linea" t="Anterior" prueba="reporte-anterior" fn={() => ponerN(n + 1)} />
          </View>
          <View style={{ flex: 1 }}>
            <Boton tono="linea" t="Siguiente" prueba="reporte-siguiente" apagado={n === 0} fn={() => ponerN(Math.max(0, n - 1))} />
          </View>
        </View>
      </View>

      {r.hechas > 0 && (
        <>
          <Seccion t="Completados por día" />
          <PorDia r={r} />
        </>
      )}

      {!!r.habitos.length && (
        <>
          <Seccion t="Hábitos" />
          {r.habitos.map((h) => (
            <View key={h.id} style={[s.panel, { gap: 6 }]} testID={"reporte-habito-" + h.nombre}>
              <Text style={s.fuerte}>{h.nombre}</Text>
              <Text style={s.txt}>
                {h.dias === 1 ? "1 día marcado" : `${h.dias} días marcados`}
                {h.semanas > 0 ? ` · ${h.cumplidas} de ${h.semanas} ${h.semanas === 1 ? "semana cumplida" : "semanas cumplidas"}` : " · la semana sigue abierta"}
              </Text>
              {h.semanas > 0 && <Barra p={Math.round((h.cumplidas * 100) / h.semanas)} nombre={`${h.nombre}: ${h.cumplidas} de ${h.semanas} semanas cumplidas`} />}
            </View>
          ))}
        </>
      )}

      {!!notados.length && n === 0 && (
        <>
          <Seccion t={`Nemi nota · ${notados.length}`} />
          {notados.map((x) => (
            <TarjetaDeHallazgo key={x.clave} x={x} />
          ))}
        </>
      )}

      <Text style={s.txt}>Este reporte se arma en tu teléfono con lo que tienes guardado; nada sale de aquí. Cuenta lo que pasó: las conclusiones son tuyas. Los pendientes cancelados no entran en la cuenta de cumplido.</Text>
    </>
  );
}
