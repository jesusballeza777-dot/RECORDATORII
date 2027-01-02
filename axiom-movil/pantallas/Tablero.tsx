// El tablero: cuatro cuadros para ver de un vistazo cómo va todo. Mi día y mi semana; lo que Nemi guarda y sabe; lo que
// hizo el asistente (y cuánto gastó en Claude); y mi compañero. Solo lee: todo sale de lo que ya está guardado.
import React, { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import type { Actividad as Renglon } from "../datos/base";
import { cuentaDeActividad, gastoEntre, leerActividad } from "../datos/charla";
import { cuentaDeBorrados, cuentaDeMovimientos } from "../datos/consultas";
import { mesDe } from "../datos/platica";
import { horaLocal } from "../dominio/fechas";
import { cuartoDe, diasContigo, prendasGanadas } from "../nucleo/atuendo";
import { NIVEL_DE_CORONA, NOMBRE_DE_ETAPA } from "../nucleo/companero";
import { textoDeMicros } from "../nucleo/modelos";
import { cuadroDeLoGuardado, cuadroDelAsistente, cuadroDeSemana, habitosDeHoy } from "../nucleo/tablero";
import { cuando } from "../nucleo/textos";
import { entradaDeAtuendo, especieDe, nombreDelCompanero, ropaDe } from "../interfaz/companero";
import { Criatura } from "../interfaz/criatura";
import { Barra, Boton, Encabezado, Seccion } from "../interfaz/piezas";
import { F, letra, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

/** Una cifra grande con su letrero. No es una gráfica: es el número que importa, a la vista. */
function Cifra({ n, t, prueba }: { n: string; t: string; prueba: string }) {
  const { s } = useTema();
  return (
    <View accessible accessibilityLabel={`${t}: ${n}`} style={{ flex: 1, minWidth: 84, gap: 2 }}>
      <Text testID={prueba} style={[s.cifra, { fontSize: 30, lineHeight: 34 }]}>
        {n}
      </Text>
      <Text style={[s.txt, { fontSize: letra.minima, lineHeight: 17 }]}>{t}</Text>
    </View>
  );
}

const ALTO_DE_BARRAS = 84;

export function Tablero() {
  const a = useAxiom();
  const { color, s } = useTema();
  const d = a.datos;
  const semana = useMemo(() => cuadroDeSemana({ ahora: a.ahora, zona: a.zona, fichas: d.fichas, habitos: d.habitos, marcas: d.marcas }), [a.ahora, a.zona, d]);
  const habitos = useMemo(() => habitosDeHoy(d.habitos, d.marcas, a.hoy), [d, a.hoy]);
  const guardado = useMemo(
    () => cuadroDeLoGuardado({ pendientes: d.fichas.filter((f) => !f.hecha).length, hechos: d.fichas.filter((f) => f.hecha).length, metas: d.metas.length, habitos: d.habitos.length, notas: d.apuntes.length, papeles: d.papeles, recuerdos: d.recuerdos, olvidos: d.olvidos.length, borrados: cuentaDeBorrados(a.base), movimientos: cuentaDeMovimientos(a.base) }),
    [a.base, d],
  );
  const asistente = useMemo(() => {
    const mes = mesDe(a.hoy, a.zona);
    return cuadroDelAsistente({ cuenta: cuentaDeActividad(a.base, mes.desde), gastoDelMes: gastoEntre(a.base, mes.desde, mes.hasta), topeEnCentavos: a.ajustes.topeDeClaude, claudeEncendido: a.claudeListo });
  }, [a.base, d, a.hoy, a.zona, a.ajustes.topeDeClaude, a.claudeListo]);
  const especie = especieDe(a.ajustes);
  const c = a.companero;
  const logros = entradaDeAtuendo(d, a.ajustes, c, a.hoy);
  const prendas = prendasGanadas(logros);
  const cuarto = cuartoDe(logros);
  const maximo = Math.max(1, ...semana.dias.map((x) => x.total));

  return (
    <>
      {/* 1. Mi día y mi semana */}
      <View testID="tablero-semana" style={s.heroe}>
        <Text style={s.marca}>Mi día y mi semana</Text>
        <Text testID="tablero-frase" style={s.h}>
          {semana.frase}
        </Text>
        <View style={[s.linea, { alignItems: "flex-start", gap: 12 }]}>
          <Cifra prueba="tablero-hoy" n={`${semana.hoy.hechos}/${semana.hoy.total}`} t="pendientes de hoy hechos" />
          <Cifra prueba="tablero-habitos" n={`${habitos.marcados}/${habitos.esperados}`} t="hábitos de hoy marcados" />
          <Cifra prueba="tablero-atrasados" n={String(semana.atrasados)} t={semana.atrasados === 1 ? "atrasado" : "atrasados"} />
        </View>
        {/* La semana: una barra por día. Lo lleno es lo hecho; lo claro, lo que falta. El número de arriba es el total. */}
        <View accessible accessibilityRole="image" accessibilityLabel={`Esta semana: ${semana.dias.map((x) => `${x.letra} ${x.hechos} de ${x.total}`).join(", ")}`} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 4 }}>
          {semana.dias.map((x) => {
            const alto = x.total ? Math.max(10, Math.round((x.total / maximo) * ALTO_DE_BARRAS)) : 4;
            const lleno = x.total ? Math.round((x.hechos / x.total) * alto) : 0;
            return (
              <View key={x.dia} testID={`tablero-dia-${x.dia}`} style={{ flex: 1, alignItems: "center", gap: 4 }}>
                <Text style={{ color: color.tintaSuave, fontSize: letra.minima, fontFamily: F.semi }}>{x.total || ""}</Text>
                <View style={{ width: "100%", maxWidth: 34, height: ALTO_DE_BARRAS, justifyContent: "flex-end" }}>
                  <View style={{ height: alto, borderRadius: 6, backgroundColor: color.riel, justifyContent: "flex-end", overflow: "hidden" }}>
                    <View style={{ height: lleno, backgroundColor: color.acento, borderRadius: 6 }} />
                  </View>
                </View>
                <Text style={{ color: x.esHoy ? color.acento : color.tintaSuave, fontSize: letra.minima, fontFamily: x.esHoy ? F.negrita : F.semi }}>{x.letra}</Text>
                <Text style={{ color: color.tintaSuave, fontSize: letra.minima, fontFamily: F.regular, minHeight: 16 }}>{x.marcas ? `+${x.marcas}` : ""}</Text>
              </View>
            );
          })}
        </View>
        <View style={[s.linea, { gap: 14, flexWrap: "wrap" }]}>
          <View style={[s.linea, { gap: 6 }]}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color.acento }} />
            <Text style={[s.txt, { fontSize: letra.minima }]}>Hecho</Text>
          </View>
          <View style={[s.linea, { gap: 6 }]}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color.riel }} />
            <Text style={[s.txt, { fontSize: letra.minima }]}>Por hacer</Text>
          </View>
          <Text style={[s.txt, { fontSize: letra.minima }]}>
            Semana: {semana.semana.hechos} de {semana.semana.total} pendientes · {semana.semana.marcas} de {semana.semana.esperadas} hábitos
          </Text>
        </View>
        {!!semana.sigue && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Lo que sigue: ${semana.sigue.titulo}. Abrir`} testID="tablero-sigue" onPress={() => a.abrir({ tipo: "ficha", id: semana.sigue!.id })} style={({ pressed }) => ({ minHeight: 48, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text style={s.fuerte}>
              Sigue: {semana.sigue.titulo} <Text style={{ color: color.acento }}>· {horaLocal(semana.sigue.aviso, a.zona)}</Text>
            </Text>
          </Pressable>
        )}
      </View>

      {/* 2. Lo que Nemi guarda y sabe */}
      <View testID="tablero-guardado" style={s.heroe}>
        <Text style={s.marca}>Lo que Nemi guarda y sabe</Text>
        {guardado.renglones.map((r) => (
          <View key={r.clave} style={[s.linea, { justifyContent: "space-between", minHeight: 30 }]}>
            <Text style={[s.fuerte, { flexShrink: 1 }]}>
              {r.nombre}
              {!!r.detalle && <Text style={[s.txt, { fontFamily: F.regular }]}>{`  ${r.detalle}`}</Text>}
            </Text>
            <Text testID={`guardado-${r.clave}`} style={[s.cifra, { fontSize: 18 }]}>
              {r.cuantos}
            </Text>
          </View>
        ))}
        <Text testID="tablero-recuerdos" style={s.txt}>
          De los recuerdos: {guardado.recuerdos.verificados} verificados, {guardado.recuerdos.probables} probables y {guardado.recuerdos.delicados} delicados. {guardado.reglasDeOlvido === 1 ? "Hay 1 tema" : `Hay ${guardado.reglasDeOlvido} temas`} de los que no guarda nada.
        </Text>
        <Text style={s.txt}>
          De los papeles: {guardado.leidosAqui} se leyeron en tu teléfono y {guardado.leidosPorClaude} con Claude. Has borrado para siempre {guardado.borrados.papeles} {guardado.borrados.papeles === 1 ? "papel" : "papeles"} y {guardado.borrados.recuerdos} {guardado.borrados.recuerdos === 1 ? "recuerdo" : "recuerdos"}.
        </Text>
        <Text style={s.txt}>Todo vive en este teléfono, cifrado. No hay copia en la nube.</Text>
        <Boton tono="linea" t="Hacer un respaldo" prueba="tablero-respaldo" fn={() => a.abrir({ tipo: "respaldo" })} />
      </View>

      {/* 3. Lo que hizo el asistente */}
      <View testID="tablero-asistente" style={s.heroe}>
        <Text style={s.marca}>Lo que hizo el asistente este mes</Text>
        <Text testID="asistente-frase" style={s.h}>
          {asistente.frase}
        </Text>
        <View style={[s.linea, { alignItems: "flex-start", gap: 12 }]}>
          <Cifra prueba="asistente-preguntas" n={String(asistente.preguntas)} t={asistente.preguntas === 1 ? "pregunta" : "preguntas"} />
          <Cifra prueba="asistente-aprobadas" n={`${asistente.aprobadas}/${asistente.propuestas}`} t="propuestas aprobadas" />
          <Cifra prueba="asistente-claude" n={String(asistente.conClaude)} t="veces con Claude" />
        </View>
        {(asistente.rechazadas > 0 || asistente.frenadas > 0 || asistente.fallas > 0) && (
          <Text style={s.txt}>
            Dijiste que no a {asistente.rechazadas}. El Guardián frenó {asistente.frenadas}. Claude no pudo {asistente.fallas} {asistente.fallas === 1 ? "vez" : "veces"} y contestó tu teléfono.
          </Text>
        )}
        <Text testID="asistente-gasto" style={s.fuerte}>
          Gasto en Claude: {asistente.gasto.texto}
          {asistente.gasto.tope ? <Text style={[s.txt, { fontFamily: F.regular }]}>{` de ${asistente.gasto.tope} que pusiste de tope`}</Text> : null}
        </Text>
        {asistente.gasto.porcentaje !== null && <Barra p={asistente.gasto.porcentaje} nombre={`Gasto del mes en Claude: ${asistente.gasto.porcentaje} por ciento del tope`} />}
        <Boton tono="linea" t="Ver todo lo que hizo" prueba="tablero-actividad" fn={() => a.abrir({ tipo: "actividad" })} />
        <Boton tono="linea" t="Ajustes de Claude" prueba="tablero-claude" fn={() => a.abrir({ tipo: "claude" })} />
      </View>

      {/* 4. Mi compañero */}
      <View testID="tablero-companero" style={s.heroe}>
        <Text style={s.marca}>Mi compañero</Text>
        {especie ? (
          <>
            <View style={[s.linea, { gap: 14 }]}>
              <View style={{ width: 96, height: 96, alignItems: "center", justifyContent: "center" }}>
                <Criatura especie={especie.clave} etapa={c.etapa} animo={c.animo} lado={96} energia={c.energia} gesto={a.gesto} cansado={a.cuidado.estado === "cansado"} corona={c.nivel >= NIVEL_DE_CORONA} radiante={a.cuidado.estado === "radiante"} prendas={ropaDe(d, a.ajustes, c, a.hoy)} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text testID="tablero-nombre" style={s.h}>
                  {nombreDelCompanero(a.ajustes)}
                </Text>
                <Text style={s.txt}>
                  {NOMBRE_DE_ETAPA[c.etapa] ?? "Cría"} · nivel {c.nivel} · día {diasContigo(a.ajustes.companeroDesde || a.hoy, a.hoy)} contigo
                </Text>
              </View>
            </View>
            <Barra p={c.avance.pide ? Math.round((c.avance.tiene / c.avance.pide) * 100) : null} nombre={`Camino al nivel ${c.nivel + 1}: ${c.avance.tiene} de ${c.avance.pide}`} />
            <View style={[s.linea, { alignItems: "flex-start", gap: 12 }]}>
              <Cifra prueba="companero-vitalidad" n={a.cuidado.vitalidad === null ? "—" : `${Math.round(a.cuidado.vitalidad)}%`} t="de vitalidad" />
              <Cifra prueba="companero-ropa" n={`${prendas.filter((p) => p.ganada).length}/${prendas.length}`} t="prendas ganadas" />
              <Cifra prueba="companero-cuarto" n={`${cuarto.filter((o) => o.ganado).length}/${cuarto.length}`} t="cosas en su cuarto" />
            </View>
            <Text style={s.txt}>
              {c.medallas} {c.medallas === 1 ? "medalla" : "medallas"} · {c.trofeos} {c.trofeos === 1 ? "trofeo" : "trofeos"} · {c.semanas} {c.semanas === 1 ? "semana cumplida" : "semanas cumplidas"}
            </Text>
            <Boton tono="secundario" t={`Ver a ${nombreDelCompanero(a.ajustes)}`} prueba="tablero-ver-companero" fn={() => a.abrir({ tipo: "companero" })} />
          </>
        ) : (
          <>
            <Text style={s.txt}>Todavía no eliges compañero. Él es quien te contesta en la plática y te acompaña en los avisos.</Text>
            <Boton t="Elegir mi compañero" prueba="tablero-elegir-companero" fn={() => a.abrir({ tipo: "elegir_companero" })} />
          </>
        )}
      </View>
    </>
  );
}

const leerDetalle = (r: Renglon): Record<string, unknown> => {
  try {
    return (JSON.parse(r.detalle ?? "{}") ?? {}) as Record<string, unknown>;
  } catch {
    return {};
  }
};
const FALLA: Record<string, string> = { sin_red: "no había internet", llave: "la llave no funcionó", saldo: "la cuenta no tenía saldo", permiso: "la cuenta no tenía permiso", limite: "pidió esperar", saturado: "estaba muy ocupado", tiempo: "tardó demasiado", grande: "era demasiado texto", pedido: "no aceptó la pregunta", otro: "no se pudo", tope_del_mes: "ya se llegó al tope del mes", rechazo: "prefirió no contestar" };

/** Lo que dice un renglón del registro, en palabras de todos los días. */
export function textoDeActividad(r: Renglon): string {
  const d = leerDetalle(r);
  const resumen = typeof d.resumen === "string" ? d.resumen : "";
  const con = (t: string): string => (resumen ? `${t}: ${resumen}` : t);
  switch (r.tipo) {
    case "pregunta":
      return d.cerebro === "claude" ? "Contestó una pregunta con ayuda de Claude" : "Contestó una pregunta dentro de tu teléfono";
    case "propuesta":
      return con("Propuso");
    case "aprobada":
      return con("Aprobaste");
    case "rechazada":
      return con("Dijiste que no");
    case "deshecha":
      return con("Deshiciste");
    case "frenada":
      return con("El Guardián frenó una propuesta");
    case "claude":
      return `Le preguntó a Claude. Salieron de tu teléfono la pregunta y ${d.fuentes === 1 ? "1 fragmento" : `${typeof d.fuentes === "number" ? d.fuentes : 0} fragmentos`} de lo que guardaste`;
    case "claude_fallo":
      return `Claude no contestó (${FALLA[typeof d.falla === "string" ? d.falla : "otro"] ?? "no se pudo"}). Respondió tu teléfono`;
    case "papel_leido":
      return `Claude leyó un papel (${d.paginas === 1 ? "1 página" : `${typeof d.paginas === "number" ? d.paginas : 0} páginas`})`;
    case "permiso":
      return `Aprobaste mandar a leer «${typeof d.nombre === "string" ? d.nombre : "un papel"}»`;
    case "platica_borrada":
      return "Borraste la plática";
    default:
      return "Hizo algo";
  }
}

export function Actividad() {
  const a = useAxiom();
  const { s } = useTema();
  const filas = useMemo(() => leerActividad(a.base, 150), [a.base, a.datos]);
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };
  return (
    <>
      <Encabezado titulo="Lo que hizo el asistente" atras={a.cerrar} />
      <Text style={s.txt}>Cada cosa que el asistente hizo queda anotada aquí, lo que salió de tu teléfono y lo que costó. Este registro no se edita.</Text>
      <Seccion t={`Lo más reciente · ${filas.length}`} />
      {filas.map((r) => (
        <View key={r.id} testID="actividad" style={[s.renglon, { paddingVertical: 10 }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.fuerte}>{textoDeActividad(r)}</Text>
            <Text style={s.txt}>
              {cuando(r.instante, marco)}
              {r.micros > 0 ? ` · costó ${textoDeMicros(r.micros)}` : ""}
            </Text>
          </View>
        </View>
      ))}
      {!filas.length && <Text style={s.txt}>Todavía no ha hecho nada. Ábrele la plática y pregúntale algo.</Text>}
    </>
  );
}
