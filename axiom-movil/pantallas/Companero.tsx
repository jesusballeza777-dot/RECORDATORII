// El compañero: el personaje que crece con lo que cumples. Aquí se le ve, se le cuida, se elige y se le pone nombre.
// Su energía y su nivel no se guardan aparte: salen de tus marcas y de tus pendientes hechos (nucleo/companero.ts).
// Lo único que se guarda de él (0.10.0) es cada vez que le das premios, y eso pasa por la puerta de escritura.
// Su ropa, su cuarto y los «días contigo» (0.12.0) tampoco se guardan: se calculan con lo logrado (nucleo/atuendo.ts).
// Solo son ajustes qué lleva puesto y desde qué día está contigo.
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { horaLocal, textoDeDiaCompleto, textoDeDiaHablado } from "../dominio/fechas";
import { NOMBRE_DE_RANURA, PRENDAS, RANURAS, alternarPrenda, cuartoDe, escribirAtuendo, leerAtuendo, loQueSigue, prendaDe, prendasGanadas, prendasPuestas } from "../nucleo/atuendo";
import { ATRIBUTOS, CUALIDAD_DE_PREMIO } from "../nucleo/catalogo";
import { ENERGIA_POR_MARCA, ENERGIA_POR_PENDIENTE, ENERGIA_POR_SEMANA, NIVEL_DE_CORONA, NOMBRE_DE_ETAPA, fraseDeAnimo, type EtapaDelCompanero } from "../nucleo/companero";
import { BAJA_POR_DIA, NOMBRE_DE_CUALIDAD, fraseDeVitalidad, type BarraDeCuidado } from "../nucleo/cuidado";
import { ESPECIES } from "../nucleo/criaturas";
import { NOMBRE_DE_PREMIO } from "../nucleo/premios";
import { sonar } from "../nativo/sonidos";
import { nuevaClave } from "../nativo/reloj";
import { Prenda } from "../interfaz/atuendo";
import { Hogar } from "../interfaz/escena";
import { entradaDeAtuendo, especieDe, nombreDelCompanero, planDeCuidado, ropaDe } from "../interfaz/companero";
import { Criatura, Premio } from "../interfaz/criatura";
import { Barra, Boton, Campo, Chip, Encabezado, Nota, Seccion } from "../interfaz/piezas";
import type { ClaveDeReto } from "../nucleo/retos";
import { GESTOS, type TipoDeGesto } from "../nucleo/gestos";
import { F, letra, radio, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

/** El fondo suave donde se para un dibujo. */
export function Escenario({ lado, children, redondo = radio.panel }: { lado: number; children: React.ReactNode; redondo?: number }) {
  const { color } = useTema();
  return <View style={{ width: lado, height: lado, borderRadius: redondo, backgroundColor: color.acentoSuave, alignItems: "center", justifyContent: "center" }}>{children}</View>;
}

const NIVEL_DE_ETAPA: readonly number[] = [1, 3, 6];

/**
 * El compañero en el encabezado de Hoy: parado junto a la cuenta del día, sobre un disco claro para que se distinga
 * del fondo hondo. Tocarlo abre su pantalla (o la de elegirlo, si todavía es un huevo). No ocupa renglón: Hoy mide lo mismo.
 */
export function CompaneroDeHoy({ lado }: { lado: number }) {
  const a = useAxiom();
  const { color } = useTema();
  const especie = especieDe(a.ajustes);
  const c = a.companero;
  const nombre = nombreDelCompanero(a.ajustes);
  const disco = lado + 12;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={especie ? `${nombre}, nivel ${c.nivel}. ${fraseDeAnimo(c.animo, nombre)} Abrir` : "Elige a tu compañero"}
      testID="companero-de-hoy"
      onPress={() => a.abrir({ tipo: especie ? "companero" : "elegir_companero" })}
      style={({ pressed }) => ({ width: disco, height: disco, borderRadius: disco / 2, backgroundColor: color.suaveEnHondo, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
    >
      <Criatura especie={especie?.clave ?? ""} etapa={c.etapa} animo={c.animo} lado={lado} energia={c.energia} cansado={a.cuidado.estado === "cansado"} corona={c.nivel >= NIVEL_DE_CORONA} radiante={a.cuidado.estado === "radiante"} prendas={ropaDe(a.datos, a.ajustes, c, a.hoy)} />
      {!!a.festejo && (
        <View testID="festejo" style={{ position: "absolute", top: -4, right: -4, width: 28, height: 28, borderRadius: 14, backgroundColor: color.calido, alignItems: "center", justifyContent: "center" }}>
          <Premio premio="estrella" lado={16} />
        </View>
      )}
    </Pressable>
  );
}

/** La tarjeta del compañero (en Hábitos y en Logros): su ánimo y cuánto le falta para el siguiente nivel. Tocarla abre su pantalla. */
export function TarjetaDelCompanero() {
  const a = useAxiom();
  const { color, s } = useTema();
  const especie = especieDe(a.ajustes);
  const c = a.companero;
  if (!especie) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel="Elige a tu compañero" testID="tarjeta-del-companero" onPress={() => a.abrir({ tipo: "elegir_companero" })} style={({ pressed }) => [s.panel, s.linea, { gap: 14, opacity: pressed ? 0.7 : 1 }]}>
        <Escenario lado={72}>
          <Criatura especie="" etapa={0} animo="tranquilo" lado={64} />
        </Escenario>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.fuerte}>Elige a tu compañero</Text>
          <Text style={s.txt}>Hay diez. El tuyo crece con lo que cumples.</Text>
        </View>
        <ChevronRight size={22} color={color.suave} />
      </Pressable>
    );
  }
  const nombre = nombreDelCompanero(a.ajustes);
  const festejo = a.festejo ? (a.festejo.crecio ? `¡${nombre} creció! Ya es ${NOMBRE_DE_ETAPA[c.etapa]!.toLowerCase()}` : `¡${nombre} subió al nivel ${a.festejo.nivel}!`) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nombre}, nivel ${c.nivel}. ${festejo ?? fraseDeAnimo(c.animo, nombre)} Abrir`}
      testID="tarjeta-del-companero"
      onPress={() => a.abrir({ tipo: "companero" })}
      style={({ pressed }) => [s.panel, s.linea, { gap: 14, opacity: pressed ? 0.7 : 1 }, !!festejo && { borderColor: color.acento, borderWidth: 2 }]}
    >
      <Escenario lado={72}>
        <Criatura especie={especie.clave} etapa={c.etapa} animo={c.animo} lado={64} energia={c.energia} cansado={a.cuidado.estado === "cansado"} corona={c.nivel >= NIVEL_DE_CORONA} radiante={a.cuidado.estado === "radiante"} prendas={ropaDe(a.datos, a.ajustes, c, a.hoy)} />
      </Escenario>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={[s.linea, { justifyContent: "space-between" }]}>
          <Text numberOfLines={1} style={[s.fuerte, { flexShrink: 1 }]}>{nombre}</Text>
          <Text testID="companero-nivel" style={s.marca}>Nivel {c.nivel}</Text>
        </View>
        <Text testID="companero-animo" numberOfLines={2} style={[s.txt, !!festejo && { color: color.acento, fontFamily: F.negrita }]}>
          {festejo ?? fraseDeAnimo(c.animo, nombre)}
        </Text>
        <Barra p={Math.round((100 * c.avance.tiene) / c.avance.pide)} nombre={`${c.avance.tiene} de ${c.avance.pide} de energía para el nivel ${c.nivel + 1}`} />
      </View>
    </Pressable>
  );
}

/** Varias cosas dichas de corrido: «gorra, lentes y paliacate». */
const enLista = (cosas: readonly string[]): string => (cosas.length < 2 ? cosas.join("") : `${cosas.slice(0, -1).join(", ")} y ${cosas[cosas.length - 1]}`);

/** Cuántos de un premio, dicho con su nombre: «1 pesa», «3 libros». */
const cuantosDe = (premio: string, n: number): string => `${n} ${NOMBRE_DE_PREMIO[premio]?.[n === 1 ? 0 : 1] ?? (n === 1 ? "premio" : "premios")}`;

const TEXTO_DE_NIVEL: Readonly<Record<BarraDeCuidado["nivel"], string>> = { nueva: "Sin estrenar", baja: "Baja", bien: "Bien", alta: "Alta" };

/** Un premio sobre su disco claro (en los dos temas: varios llevan contorno oscuro y de noche se perderían). */
export function DiscoDePremio({ premio, disco = 48 }: { premio: string; disco?: number }) {
  const { color } = useTema();
  return (
    <View style={{ width: disco, height: disco, borderRadius: disco / 2, backgroundColor: color.suaveEnHondo, alignItems: "center", justifyContent: "center" }}>
      <Premio premio={premio} lado={32} />
    </View>
  );
}

export function Companero() {
  const a = useAxiom();
  const { color, s } = useTema();
  const especie = especieDe(a.ajustes);
  const c = a.companero;
  const cuidado = a.cuidado;
  const nombre = nombreDelCompanero(a.ajustes);
  const plan = useMemo(() => planDeCuidado(a.datos, a.zona, a.hoy, c), [a.datos, a.zona, a.hoy, c]);
  // Lo logrado, en cuatro números: con eso se sabe qué ropa es suya y qué hay en su cuarto.
  const logrado = useMemo(() => entradaDeAtuendo(a.datos, a.ajustes, c, a.hoy), [a.datos, a.ajustes, c, a.hoy]);
  const atuendo = useMemo(() => leerAtuendo(a.ajustes.atuendo), [a.ajustes.atuendo]);
  const ropa = useMemo(() => (especie ? prendasPuestas(atuendo, logrado) : []), [especie, atuendo, logrado]);
  const ropero = useMemo(() => prendasGanadas(logrado), [logrado]);
  const cuarto = useMemo(() => cuartoDe(logrado), [logrado]);
  // Un compañero elegido antes de que existieran los «días contigo» empieza a contarlos hoy. Se guarda una sola vez.
  const sinFecha = !!especie && !a.ajustes.companeroDesde;
  const { ajustar, hoy } = a;
  useEffect(() => {
    if (sinFecha) ajustar("companeroDesde", hoy);
  }, [sinFecha, ajustar, hoy]);
  // Al entrar aquí el festejo ya se vio: se retira al salir.
  const salir = () => {
    a.cerrarFestejo();
    a.cerrar();
  };
  if (!especie) {
    return (
      <>
        <Encabezado titulo="Tu compañero" atras={salir} />
        <View style={[s.heroe, { alignItems: "center" }]}>
          <Escenario lado={208} redondo={radio.heroe}>
            <Criatura especie="" etapa={0} animo="tranquilo" lado={192} nombre="Un huevo: todavía no eliges compañero" />
          </Escenario>
          <Text style={{ color: color.tinta, fontSize: 24, lineHeight: 29, fontFamily: F.titulo, textAlign: "center" }}>Todavía es un huevo</Text>
          <Text style={[s.txt, { textAlign: "center" }]}>Elige a quién quieres de compañero. Lo que ya cumpliste cuenta desde ahora: ya tiene {c.energia} de energía.</Text>
        </View>
        <Boton t="Elegir compañero" prueba="elegir-companero" fn={() => a.abrir({ tipo: "elegir_companero" })} />
      </>
    );
  }
  const falta = c.avance.pide - c.avance.tiene;
  const enPlan = Object.values(plan).reduce((t, n) => t + n, 0);
  const desde = a.ajustes.companeroDesde;
  const suyas = ropero.filter((x) => x.ganada).length;
  const enCuarto = cuarto.filter((o) => o.ganado).length;

  /** Le pone una prenda (quita la que hubiera en ese lugar) o se la quita si ya la traía. */
  function vestir(clave: string) {
    a.ajustar("atuendo", escribirAtuendo(alternarPrenda(atuendo, clave, logrado)));
  }

  /** Le da premios. Pasa por la puerta de escritura, se puede deshacer y él se los come con gusto. */
  function dar(premios: Record<string, number>) {
    const clave = nuevaClave();
    if (!a.orden({ tipo: "cuidar", premios, dia: a.hoy, zona: a.zona, origen: "teclado" }, clave)) return;
    a.gesticular("come");
    if (a.ajustes.sonidos) sonar("premio");
    const lista = Object.entries(premios);
    const total = lista.reduce((t, [, n]) => t + n, 0);
    a.decir({ texto: lista.length === 1 ? `Le diste ${cuantosDe(lista[0]![0], lista[0]![1])} a ${nombre}` : `Le diste ${total} premios a ${nombre}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "descuidar", id: clave }) } });
  }

  const [visto, ver] = useState<TipoDeGesto | null>(null);

  /** Elegir el reto de la semana entre los dos. Se guarda con una orden y se puede deshacer. */
  function elegirReto(clave: ClaveDeReto) {
    if (clave === c.reto.clave && c.reto.elegido) return;
    const antes = c.reto.elegido ? c.reto.clave : null;
    const semana = c.reto.semana;
    if (!a.orden({ tipo: "reto", semana, clave }, nuevaClave())) return;
    const titulo = c.reto.opciones.find((r) => r.clave === clave)?.titulo ?? "";
    a.decir({ texto: `Reto de la semana: ${titulo}`, tono: "ok", accion: { t: "Deshacer", fn: () => void a.orden({ tipo: "reto", semana, clave: antes }, nuevaClave()) } });
  }

  return (
    <>
      <Encabezado titulo="Tu compañero" atras={salir} />
      <Hogar lugar={a.ajustes.lugar} alCambiarLugar={(l) => a.ajustar("lugar", l)} hora={horaLocal(a.ahora, a.zona)} objetos={cuarto} nombre={nombre} especie={especie.clave} etapa={c.etapa} animo={c.animo} energia={c.energia} gesto={a.gesto} cansado={cuidado.estado === "cansado"} corona={c.nivel >= NIVEL_DE_CORONA} radiante={cuidado.estado === "radiante"} prendas={ropa} />
      {/* Los juegos (0.17.0): correr, atrapar fruta y pares. Jugar no cambia sus barras; es por gusto. */}
      <Boton t={`Jugar con ${nombre}`} fn={() => a.abrir({ tipo: "juegos" })} prueba="ir-a-juegos" />
      <View style={[s.heroe, { alignItems: "center" }]}>
        <Text testID="companero-nombre" style={{ color: color.tinta, fontSize: letra.sigue, lineHeight: 34, fontFamily: F.titulo, letterSpacing: -0.5, textAlign: "center" }}>
          {nombre}
        </Text>
        <Text testID="companero-ficha" style={s.marca}>
          {especie.nombre} · {NOMBRE_DE_ETAPA[c.etapa]} · Nivel {c.nivel}
        </Text>
        <Text testID="companero-frase" style={[s.txt, { textAlign: "center" }]}>{fraseDeAnimo(c.animo, nombre)}</Text>
        {!!a.festejo && <Nota t={a.festejo.crecio ? `¡Creció! Ahora es ${NOMBRE_DE_ETAPA[c.etapa]!.toLowerCase()}.` : `¡Subió al nivel ${a.festejo.nivel}!`} />}
        <View style={{ alignSelf: "stretch", gap: 6 }}>
          <Barra p={Math.round((100 * c.avance.tiene) / c.avance.pide)} nombre={`${c.avance.tiene} de ${c.avance.pide} de energía para el nivel ${c.nivel + 1}`} />
          <Text testID="companero-avance" style={s.txt}>
            {c.energia} de energía · {falta === 1 ? "falta 1" : `faltan ${falta}`} para el nivel {c.nivel + 1}
          </Text>
        </View>
      </View>

      <Seccion t="Días contigo" />
      <View style={[s.panel, s.linea, { gap: 12 }]}>
        <DiscoDePremio premio="corazon" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text testID="dias-contigo" style={s.h}>Día {logrado.dias} contigo</Text>
          <Text style={s.txt}>{logrado.dias === 1 || !desde ? "Hoy es su primer día juntos." : `Juntos desde el ${desde.slice(0, 4) === a.hoy.slice(0, 4) ? textoDeDiaHablado(desde) : textoDeDiaCompleto(desde)}.`}</Text>
        </View>
      </View>

      <Seccion t="Cómo está" />
      <View testID="cuidado" style={s.panel}>
        <Text testID="cuidado-frase" style={s.fuerte}>{fraseDeVitalidad(cuidado, nombre)}</Text>
        {ATRIBUTOS.map((x) => {
          const b = cuidado.barras[x.clave];
          const estado = b.enPausa ? "En pausa" : !b.alimentada ? TEXTO_DE_NIVEL.nueva : `${b.valor} · ${TEXTO_DE_NIVEL[b.nivel]}`;
          return (
            <View key={x.clave} style={{ gap: 4, opacity: b.enPausa ? 0.55 : 1 }}>
              <View style={[s.linea, { justifyContent: "space-between" }]}>
                <Text style={s.fuerte}>{NOMBRE_DE_CUALIDAD[x.clave]}</Text>
                <Text testID={"barra-" + x.clave} style={s.txt}>{estado}</Text>
              </View>
              <Barra p={b.alimentada && !b.enPausa ? b.valor : 0} nombre={`${NOMBRE_DE_CUALIDAD[x.clave]}: ${b.enPausa ? "en pausa, no tienes objetivos de esta cualidad" : b.alimentada ? `${b.valor} de 100` : "sin estrenar"}`} />
            </View>
          );
        })}
      </View>

      <Seccion t={cuidado.guardados.length ? "Premios guardados · toca uno para dárselo" : "Premios guardados"} />
      {cuidado.guardados.length ? (
        <>
          <View testID="guardados" style={[s.panel, { flexDirection: "row", flexWrap: "wrap", gap: 0, paddingHorizontal: 8 }]}>
            {cuidado.guardados.map((g) => {
              const cualidad = CUALIDAD_DE_PREMIO[g.premio];
              const sube = !cualidad || cualidad === "todas" ? "todas" : NOMBRE_DE_CUALIDAD[cualidad].toLowerCase();
              return (
                <Pressable
                  key={g.premio}
                  accessibilityRole="button"
                  accessibilityLabel={`Darle ${cuantosDe(g.premio, 1).replace(/^1 /, "1 de tus ")}: tienes ${g.cuantos}. Sube ${sube === "todas" ? "todas sus barras" : sube}.`}
                  testID={"dar-" + g.premio}
                  onPress={() => dar({ [g.premio]: 1 })}
                  style={({ pressed }) => ({ width: "25%", minHeight: 96, alignItems: "center", paddingVertical: 8, gap: 2, opacity: pressed ? 0.5 : 1 })}
                >
                  <DiscoDePremio premio={g.premio} />
                  <Text testID={"guardado-" + g.premio} style={{ color: color.tinta, fontSize: letra.cuerpo, fontFamily: F.negrita, fontVariant: ["tabular-nums"] }}>{g.cuantos}</Text>
                  <Text numberOfLines={1} style={[s.txt, { fontSize: 12.5 }]}>{sube === "todas" ? "todas" : sube}</Text>
                </Pressable>
              );
            })}
          </View>
          {enPlan > 0 && <Boton t={`Darle lo que necesita · ${enPlan === 1 ? "1 premio" : `${enPlan} premios`}`} prueba="dar-lo-que-necesita" fn={() => dar(plan)} />}
        </>
      ) : (
        <Text testID="sin-guardados" style={s.txt}>{cuidado.dados ? "Ya le diste todo lo que tenías. " : ""}Cada objetivo que marcas deja aquí un premio para dárselo: una pesa por ir al gimnasio, un libro por leer, una gota por tomar agua… Cada pendiente hecho deja una chispa.</Text>
      )}
      <Text style={s.txt}>Cada premio sube una barra. Si pasan días sin premios, las barras bajan poco a poco ({BAJA_POR_DIA} por día) y {nombre} se ve cansado, pero nunca pierde nivel ni se va: con un premio se repone.</Text>

      <Seccion t="Reto de la semana" />
      <View testID="reto" style={s.panel}>
        <View style={[s.linea, { gap: 12 }]}>
          <DiscoDePremio premio="medalla" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text testID="reto-titulo" style={s.fuerte}>{c.reto.titulo}</Text>
            <Text testID="reto-avance" style={[s.txt, c.reto.cumplido && { color: color.acento, fontFamily: F.negrita }]}>
              {c.reto.cumplido ? "¡Cumplido! Ganaste una medalla." : `Llevas ${c.reto.lleva} de ${c.reto.meta} · Premio: una medalla`}
            </Text>
          </View>
        </View>
        <Barra p={Math.round((100 * c.reto.lleva) / c.reto.meta)} nombre={`Reto de la semana: ${c.reto.lleva} de ${c.reto.meta}`} />
        {c.reto.opciones.length > 1 && !c.reto.cumplido && (
          <View testID="reto-elegir" style={{ gap: 8 }}>
            <Text style={s.txt}>{c.reto.elegido ? "Este elegiste. Puedes cambiarlo mientras no lo cumplas." : "Esta semana hay dos. Elige el que más se te antoje; si no eliges, queda el primero."}</Text>
            {c.reto.opciones.map((r) => (
              <Chip key={r.clave} t={`${r.titulo} · llevas ${r.lleva} de ${r.meta}`} prueba={"reto-opcion-" + r.clave} activo={r.clave === c.reto.clave} fn={() => elegirReto(r.clave)} />
            ))}
          </View>
        )}
        <Text style={s.txt}>Cambia cada lunes. Si una semana no sale, no pasa nada: el lunes hay otro.</Text>
      </View>

      <Seccion t="Sus gestos" />
      <View testID="gestos" style={s.panel}>
        <Text style={s.txt}>{nombre} se mueve cuando pasa algo: una sola vez y menos de un segundo. Toca un gesto para verlo.</Text>
        <View style={s.envuelve}>
          {GESTOS.map((g) => (
            <Chip key={g.tipo} t={g.nombre} prueba={"gesto-" + g.tipo} activo={visto === g.tipo} fn={() => { ver(g.tipo); a.gesticular(g.tipo); }} />
          ))}
        </View>
        <Text testID="gesto-cuando" style={s.txt}>{GESTOS.find((g) => g.tipo === visto)?.cuando ?? "Con «reducir movimiento» encendido en tu teléfono, se queda quieto."}</Text>
      </View>

      <Boton t="Mi avance" tono="claro" prueba="abrir-avance" fn={() => a.abrir({ tipo: "avance" })} />
      <Boton t="Repaso de hoy" tono="claro" prueba="abrir-repaso" fn={() => a.abrir({ tipo: "repaso" })} />

      <Seccion t="Su ropa" />
      <View testID="ropero" style={s.panel}>
        <View style={[s.linea, { gap: 14 }]}>
          <Escenario lado={104}>
            <Criatura especie={especie.clave} etapa={c.etapa} animo={c.animo} lado={96} prendas={ropa} corona={c.nivel >= NIVEL_DE_CORONA} />
          </Escenario>
          <View style={{ flex: 1, gap: 4 }}>
            <Text testID="ropero-lleva" style={s.fuerte}>{ropa.length ? `Lleva ${enLista(ropa.map((k) => prendaDe(k)?.nombre.toLowerCase() ?? ""))}` : "Todavía no lleva nada"}</Text>
            <Text style={s.txt}>Toca una prenda para ponérsela y otra vez para quitársela. Una en la cabeza, una en los ojos y una en el cuello.</Text>
          </View>
        </View>
        {RANURAS.map((ranura) => (
          <View key={ranura} style={{ gap: 2 }}>
            <Text style={s.marca}>{NOMBRE_DE_RANURA[ranura]}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {ropero
                .filter((x) => x.prenda.ranura === ranura)
                .map(({ prenda: p, ganada, falta }) => {
                  const puesta = ganada && atuendo[ranura] === p.clave;
                  return (
                    <Pressable
                      key={p.clave}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !ganada, selected: puesta }}
                      accessibilityLabel={ganada ? `${p.nombre}. ${puesta ? "Ya trae esto. Toca para quitárselo." : "Toca para ponérselo."}` : `${p.nombre}. Todavía no es suyo: ${p.como}, ${falta}.`}
                      disabled={!ganada}
                      testID={"ropa-" + p.clave}
                      onPress={() => vestir(p.clave)}
                      style={({ pressed }) => ({ width: "33.33%", minHeight: 116, alignItems: "center", paddingVertical: 8, paddingHorizontal: 4, gap: 2, opacity: !ganada ? 0.45 : pressed ? 0.5 : 1 })}
                    >
                      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: color.suaveEnHondo, borderWidth: 2, borderColor: puesta ? color.acento : color.suaveEnHondo, alignItems: "center", justifyContent: "center" }}>
                        <Prenda clave={p.clave} lado={40} />
                        {puesta && (
                          <View testID={"puesta-" + p.clave} style={{ position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: color.acento, alignItems: "center", justifyContent: "center" }}>
                            <Text style={{ color: color.sobre, fontSize: letra.minima, lineHeight: 16, fontFamily: F.negrita }}>✓</Text>
                          </View>
                        )}
                      </View>
                      <Text numberOfLines={2} style={{ color: color.tinta, fontSize: letra.minima, lineHeight: 16, fontFamily: F.semi, textAlign: "center" }}>{p.nombre}</Text>
                      <Text style={[s.txt, { fontSize: letra.minima, lineHeight: 16, textAlign: "center" }, puesta && { color: color.acento, fontFamily: F.negrita }]}>{puesta ? "Toca para quitar" : ganada ? "Toca para poner" : p.como}</Text>
                    </Pressable>
                  );
                })}
            </View>
          </View>
        ))}
        <Text testID="ropero-cuenta" style={s.txt}>
          {`Ya ${suyas === 1 ? "es suya 1 prenda" : `son suyas ${suyas} prendas`} de ${PRENDAS.length}. `}
          {loQueSigue(PRENDAS, logrado) || "¡Ya tiene todo el ropero!"}
        </Text>
      </View>

      <Seccion t="Su cuarto" />
      <Text testID="cuarto-cuenta" style={s.fuerte}>{`Su cuarto tiene ${enCuarto} de ${cuarto.length} cosas`}</Text>
      <Text testID="cuarto-sigue" style={s.txt}>{loQueSigue(cuarto, logrado) || "Ya lo tiene todo. ¡Qué cuarto tan bonito!"} Se va llenando con lo que cumples.</Text>

      <Seccion t="Así crece" />
      <View style={[s.panel, { flexDirection: "row", justifyContent: "space-around", alignItems: "flex-end" }]}>
        {([0, 1, 2] as EtapaDelCompanero[]).map((etapa) => {
          const llego = c.etapa >= etapa;
          return (
            <View key={etapa} accessible accessibilityLabel={`${NOMBRE_DE_ETAPA[etapa]}: ${llego ? "ya llegó" : `desde el nivel ${NIVEL_DE_ETAPA[etapa]}`}`} style={{ alignItems: "center", gap: 6, opacity: llego ? 1 : 0.38 }}>
              <Criatura especie={especie.clave} etapa={etapa} animo="dormido" lado={64} quieto />
              <Text style={[s.txt, c.etapa === etapa && { color: color.acento, fontFamily: F.negrita }]}>{NOMBRE_DE_ETAPA[etapa]}</Text>
              <Text style={s.txt}>{llego ? (c.etapa === etapa ? "Aquí va" : "Ya pasó") : `Nivel ${NIVEL_DE_ETAPA[etapa]}`}</Text>
            </View>
          );
        })}
      </View>

      <Nota t={`Gana ${ENERGIA_POR_MARCA} de energía por cada objetivo que marcas, ${ENERGIA_POR_SEMANA} más cuando cumples la semana de un objetivo y ${ENERGIA_POR_PENDIENTE} por cada pendiente hecho. Nunca pierde nada: si un día no se puede, amanece triste un rato y se le pasa con una sola cosa. Llega a joven en el nivel 3, a grande en el 6 y en el ${NIVEL_DE_CORONA} se gana su corona.`} />
      <Boton tono="linea" t="Cambiar de compañero o de nombre" prueba="elegir-companero" fn={() => a.abrir({ tipo: "elegir_companero" })} />
      <Boton tono="linea" t="Elegir un objetivo nuevo" prueba="companero-objetivos" fn={() => a.abrir({ tipo: "objetivos" })} />
    </>
  );
}

/** Los diez compañeros. Cambiar de compañero no pierde nada: la energía es de lo que has cumplido, no del dibujo. */
export function ElegirCompanero() {
  const a = useAxiom();
  const { color, s } = useTema();
  const [elegido, ponerElegido] = useState(a.ajustes.companero || ESPECIES[0]!.clave);
  const [nombre, ponerNombre] = useState(a.ajustes.nombreDelCompanero);
  const especie = ESPECIES.find((e) => e.clave === elegido) ?? ESPECIES[0]!;

  function guardar() {
    a.ajustar("companero", especie.clave);
    // Los días contigo empiezan la primera vez que se elige; cambiar de especie después no los reinicia.
    if (!a.ajustes.companeroDesde) a.ajustar("companeroDesde", a.hoy);
    a.ajustar("nombreDelCompanero", nombre.replace(/\s+/g, " ").trim().slice(0, 20));
    a.cerrar();
    a.decir({ texto: `${nombre.trim() || especie.nombre} ya es tu compañero`, tono: "ok" });
  }

  return (
    <>
      <Encabezado titulo="Elige a tu compañero" atras={a.cerrar} />
      <View style={[s.heroe, { alignItems: "center" }]}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 18 }}>
          {([0, 1, 2] as EtapaDelCompanero[]).map((etapa) => (
            <View key={etapa} style={{ alignItems: "center", gap: 4 }}>
              <Criatura especie={especie.clave} etapa={etapa} animo="feliz" lado={etapa === 2 ? 96 : 64} quieto={etapa !== 2} />
              <Text style={s.txt}>{NOMBRE_DE_ETAPA[etapa]}</Text>
            </View>
          ))}
        </View>
        <Text testID="companero-elegido" style={{ color: color.tinta, fontSize: 24, lineHeight: 29, fontFamily: F.titulo, textAlign: "center" }}>{especie.nombre}</Text>
        <Text style={[s.txt, { textAlign: "center" }]}>{especie.lema}. Empieza de cría y crece con lo que cumples.</Text>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Compañeros" style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 }}>
        {ESPECIES.map((e) => {
          const activo = e.clave === especie.clave;
          return (
            <View key={e.clave} style={{ width: "50%", padding: 5 }}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: activo }}
                aria-checked={activo}
                accessibilityLabel={`${e.nombre}. ${e.lema}`}
                testID={"especie-" + e.clave}
                onPress={() => ponerElegido(e.clave)}
                style={({ pressed }) => ({ borderRadius: radio.panel, padding: 12, gap: 6, alignItems: "center", minHeight: 132, backgroundColor: activo ? color.acentoSuave : color.panel, borderWidth: activo ? 2 : 1, borderColor: activo ? color.acento : color.linea, opacity: pressed ? 0.7 : 1 })}
              >
                <Criatura especie={e.clave} etapa={1} animo="tranquilo" lado={64} quieto />
                <Text style={[s.fuerte, activo && { color: color.acento }]}>{e.nombre}</Text>
                <Text numberOfLines={2} style={[s.txt, { textAlign: "center", fontSize: 12.5, lineHeight: 17 }]}>{e.lema}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      <Seccion t="Ponle nombre · opcional" />
      <Campo nombre="Nombre de tu compañero" testID="companero-nombre-campo" placeholder={`Si lo dejas vacío se llama ${especie.nombre}`} value={nombre} maxLength={20} onChangeText={ponerNombre} />
      <Boton t={`Elegir a ${nombre.trim() || especie.nombre}`} prueba="companero-guardar" fn={guardar} />
      <Text style={s.txt}>Puedes cambiarlo cuando quieras sin perder nada: la energía y los premios son de lo que tú has cumplido.</Text>
    </>
  );
}
