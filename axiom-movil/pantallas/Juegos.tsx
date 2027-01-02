// Los juegos del compañero (0.17.0): el menú («Juegos») y la pantalla donde se juega cada uno («Juego»).
// Qué pasa dentro de cada juego lo deciden las reglas puras (nucleo/carrera.ts, cosecha.ts, pares.ts); aquí se elige,
// se empieza, se pausa y, al terminar, se apunta la partida por la puerta de escritura (una orden «partida» que queda
// en el historial). Una partida que se deja a medias no se guarda.
// Jugar no cambia las barras del compañero ni su energía: eso solo lo mueve lo que cumples. Al revés sí: lo que
// cumples hoy le da un empujón en el juego.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BackHandler, Platform, Pressable, Text, View } from "react-native";
import { horaLocal, hoyLocal } from "../dominio/fechas";
import { cuentaDelDia } from "../nucleo/agave";
import { NIVEL_DE_CORONA } from "../nucleo/companero";
import { momentoDe } from "../nucleo/escena";
import { diasMarcados } from "../nucleo/habitos";
import { JUEGOS, MEDALLAS_POSIBLES, NOMBRE_DE_MEDALLA, fraseDeResultado, impulsosDe, juegoDe, marcasDe, medallaDe, medallasGanadas, retoCumplido, retoDe, retosCumplidos, semillaDe, semillaDePartida, siguienteMedalla, textoDeImpulso, type ClaveDeJuego, type Medalla, type Partida } from "../nucleo/juegos";
import { nuevaClave } from "../nativo/reloj";
import { sonar } from "../nativo/sonidos";
import { especieDe, nombreDelCompanero, ropaDe } from "../interfaz/companero";
import { Criatura, Premio } from "../interfaz/criatura";
import { TableroDeCarrera, TableroDeCosecha, TableroDePares, type Jugador } from "../interfaz/juego";
import { Boton, Encabezado, Nota, Seccion } from "../interfaz/piezas";
import { F, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";
import { Confeti, useMovimiento } from "../interfaz/vivo";

/** Cuántas cosas cumpliste hoy (pendientes y objetivos): de ahí sale el empujón. */
function useCumplidasHoy(): number {
  const a = useAxiom();
  return useMemo(
    () => cuentaDelDia(a.datos.fichas, a.datos.habitos.map((h) => ({ id: h.id, ritmo: h.ritmo, veces: h.veces, dias: h.dias, creadoEl: hoyLocal(h.creado, a.zona) })), diasMarcados(a.datos.marcas), a.hoy).hechas,
    [a.datos.fichas, a.datos.habitos, a.datos.marcas, a.hoy, a.zona],
  );
}

/** Quién juega: el compañero como se ve hoy, con su ropa. null si todavía es un huevo. */
function useJugador(): Jugador | null {
  const a = useAxiom();
  const especie = especieDe(a.ajustes);
  const c = a.companero;
  return useMemo(
    () => (especie ? { nombre: nombreDelCompanero(a.ajustes), especie: especie.clave, etapa: c.etapa, prendas: ropaDe(a.datos, a.ajustes, c, a.hoy), corona: c.nivel >= NIVEL_DE_CORONA } : null),
    [especie, a.ajustes, a.datos, c, a.hoy],
  );
}

/** Las tres medallas de un juego: las que ya tiene, encendidas. */
function Medallas({ tiene, lado = 24 }: { tiene: Medalla; lado?: number }) {
  return (
    <View accessible accessibilityLabel={tiene === 0 ? "Todavía sin medalla" : `Medalla de ${NOMBRE_DE_MEDALLA[tiene]!.toLowerCase()}`} style={{ flexDirection: "row", gap: 2 }}>
      {[1, 2, 3].map((n) => (
        <View key={n} style={{ opacity: tiene >= n ? 1 : 0.22 }}>
          <Premio premio="medalla" lado={lado} />
        </View>
      ))}
    </View>
  );
}

function SinCompanero() {
  const a = useAxiom();
  const { s } = useTema();
  return (
    <>
      <Encabezado titulo="Juegos" atras={a.cerrar} />
      <View style={[s.heroe, { alignItems: "center" }]}>
        <Criatura especie="" etapa={0} animo="tranquilo" lado={96} nombre="Un huevo: todavía no eliges compañero" />
        <Text style={[s.txt, { textAlign: "center" }]}>Para jugar, primero elige a tu compañero.</Text>
        <Boton t="Elegir compañero" fn={() => a.abrir({ tipo: "elegir_companero" })} prueba="juegos-elegir" />
      </View>
    </>
  );
}

/** El menú: los tres juegos con su mejor marca y sus medallas, el reto de hoy y el empujón del día. */
export function Juegos() {
  const a = useAxiom();
  const { color, s } = useTema();
  const jugador = useJugador();
  const cumplidas = useCumplidasHoy();
  const mueve = useMovimiento();
  const partidas = a.datos.partidas;
  const marcas = useMemo(() => marcasDe(partidas, a.hoy), [partidas, a.hoy]);
  const dias = useMemo(() => retosCumplidos(partidas), [partidas]);
  if (!jugador) return <SinCompanero />;
  const reto = retoDe(a.hoy);
  const cumplido = retoCumplido(partidas, a.hoy);
  const impulsos = impulsosDe(cumplidas);
  const medallas = medallasGanadas(marcas);
  return (
    <>
      <Encabezado titulo="Juegos" atras={a.cerrar} />
      <View style={[s.heroe, { flexDirection: "row", alignItems: "center", gap: 14 }]}>
        <Criatura especie={jugador.especie} etapa={jugador.etapa} animo="feliz" lado={96} prendas={jugador.prendas} corona={jugador.corona} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text testID="juegos-titulo" style={s.h}>A jugar con {jugador.nombre}</Text>
          <Text testID="juegos-medallas" style={s.marca}>
            {medallas} de {MEDALLAS_POSIBLES} medallas
          </Text>
          <Text testID="juegos-impulso" style={s.txt}>
            {impulsos === 0 ? "Cumple algo hoy y empieza con ventaja." : impulsos === 1 ? "Hoy cumpliste algo: empieza con un empujón." : "Hoy cumpliste dos o más: empieza con doble empujón."}
          </Text>
        </View>
      </View>

      <View testID="reto-de-hoy" style={[s.propuesta, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
        <Premio premio={cumplido ? "trofeo" : "chispa"} lado={32} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.marca}>{cumplido ? "Reto de hoy: cumplido" : "Reto de hoy"}</Text>
          <Text style={s.fuerte}>{reto.texto}</Text>
          {dias > 0 && <Text style={s.txt}>{dias === 1 ? "Llevas 1 reto cumplido." : `Llevas ${dias} retos cumplidos.`}</Text>}
        </View>
        {!cumplido && <Boton t="Ir" tono="linea" fn={() => a.abrir({ tipo: "juego", cual: reto.juego })} prueba="reto-ir" nombre={`Ir al reto: ${reto.texto}`} />}
      </View>

      <Seccion t="Elige un juego" />
      {JUEGOS.map((j) => {
        const m = marcas[j.clave];
        const sigue = siguienteMedalla(j.clave, m.mejor);
        return (
          <Pressable
            key={j.clave}
            testID={`juego-${j.clave}`}
            accessibilityRole="button"
            accessibilityLabel={`${j.nombre}. ${j.resumen} ${m.veces === 0 ? "Todavía sin jugar." : `Tu mejor marca: ${m.mejor}.`} Jugar`}
            onPress={() => a.abrir({ tipo: "juego", cual: j.clave })}
            style={({ pressed }) => [s.panel, { flexDirection: "row", alignItems: "center", gap: 14, opacity: pressed ? 0.75 : 1 }]}
          >
            <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: color.acentoSuave, alignItems: "center", justifyContent: "center" }}>
              <Premio premio={j.dibujo} lado={48} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.h}>{j.nombre}</Text>
              <Text style={s.txt}>{j.resumen}</Text>
              <View style={[s.linea, { gap: 8, flexWrap: "wrap" }]}>
                <Medallas tiene={m.medalla} lado={20} />
                <Text testID={`marca-${j.clave}`} style={s.marca}>
                  {m.veces === 0 ? "Sin jugar todavía" : `Mejor: ${m.mejor}`}
                </Text>
              </View>
              {m.veces > 0 && <Text style={s.txt}>{sigue ? `Faltan ${sigue.faltan} para ${NOMBRE_DE_MEDALLA[sigue.medalla]!.toLowerCase()}.` : "Ya tienes el oro."}</Text>}
            </View>
          </Pressable>
        );
      })}
      <Nota t={`Jugar es por gusto: no cambia las barras ni la energía de ${jugador.nombre}. Lo que cumples hoy sí le da un empujón aquí. Las partidas quedan en tu historial.`} />
      {!mueve && <Nota t="Tienes «reducir movimiento» encendido. «Pares» no se mueve sola. Los otros dos sí se mueven (son de correr y atrapar), pero sin destellos ni sacudidas." />}
    </>
  );
}

type Fase = "listo" | "jugando" | "pausa" | "fin";
/**
 * Cuántas partidas se han empezado desde que se abrió la app. Entra en la semilla junto con la hora en que se empieza:
 * así, dejar una partida a medias y volver a empezar da otra pista y otras cartas, también si se cierra la app y se
 * vuelve a abrir (no sirve asomarse a las cartas y empezar de nuevo). Las reglas siguen sin mirar el reloj: la hora
 * solo escoge cuál partida toca.
 */
let arranques = 0;
interface Resultado {
  puntos: number;
  antes: number;
  /** Cuántas partidas de este juego había antes de esta. */
  veces: number;
  detalle: string;
  guardada: boolean;
  retoNuevo: boolean;
}

/** La pantalla de un juego: instrucciones, la partida, la pausa y el resultado. */
export function Juego({ cual }: { cual: ClaveDeJuego }) {
  const a = useAxiom();
  const { color, s } = useTema();
  const jugador = useJugador();
  const cumplidas = useCumplidasHoy();
  const mueve = useMovimiento();
  const juego = juegoDe(cual)!;
  const [fase, ponerFase] = useState<Fase>("listo");
  const [partida, ponerPartida] = useState(0);
  const [resultado, ponerResultado] = useState<Resultado | null>(null);
  const [vuelta, ponerVuelta] = useState(arranques);
  const partidas = a.datos.partidas;
  const marca = useMemo(() => marcasDe(partidas, a.hoy)[cual], [partidas, a.hoy, cual]);
  const impulsos = impulsosDe(cumplidas);
  const nombre = jugador?.nombre ?? "";

  const terminar = useCallback(
    (puntos: number, detalle: string, extra: Partial<Partida>) => {
      const antes = marca.mejor;
      const yaCumplido = retoCumplido(partidas, a.hoy);
      const nueva: Partida = { juego: cual, puntos, dia: a.hoy, ...extra };
      const guardada = !!a.orden({ tipo: "partida", ...nueva }, nuevaClave());
      const reto = retoDe(a.hoy);
      ponerResultado({ puntos, antes, veces: marca.veces, detalle, guardada, retoNuevo: guardada && !yaCumplido && reto.juego === cual && reto.cumple(nueva) });
      ponerFase("fin");
      if (guardada && a.ajustes.sonidos && puntos > antes) sonar(medallaDe(cual, puntos) > medallaDe(cual, antes) ? "nivel" : "premio");
    },
    [a, cual, marca.mejor, marca.veces, partidas],
  );
  const pausar = useCallback(() => ponerFase((f) => (f === "jugando" ? "pausa" : f)), []);
  // A media partida de un juego que se mueve, «atrás» (el botón del teléfono, el gesto desde la orilla o la flecha de
  // arriba) pone pausa en vez de salir: un roce en la orilla no debe tirar la partida. Desde la pausa sí se sale.
  const pausaAlSalir = fase === "jugando" && juego.seMueve;
  useEffect(() => {
    // En la vista previa no hay botón de atrás del teléfono.
    if (!pausaAlSalir || Platform.OS === "web") return;
    // Se registra al empezar a jugar, después del de la app: el teléfono le pregunta primero a este.
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      pausar();
      return true;
    });
    return () => sub.remove();
  }, [pausaAlSalir, pausar]);
  const empezar = () => {
    ponerVuelta(arranques++ + ((semillaDe(a.ahora) >>> 4) % 90000));
    ponerResultado(null);
    ponerPartida((n) => n + 1);
    ponerFase("jugando");
  };

  if (!jugador) return <SinCompanero />;
  const momento = momentoDe(horaLocal(a.ahora, a.zona));
  const semilla = semillaDePartida(a.hoy, cual, marca.veces + 7919 * vuelta);
  const jugando = fase === "jugando";
  const gano = resultado ? medallaDe(cual, resultado.puntos) > medallaDe(cual, resultado.antes) : false;

  const abajo =
    fase === "listo" ? (
      <View testID="juego-listo" style={s.panel}>
        {/* «Empezar» va primero: en una pantalla chica quedaba escondido debajo de las instrucciones. */}
        <Boton t="Empezar" fn={empezar} prueba="juego-empezar" />
        <Text style={s.h}>Cómo se juega</Text>
        {juego.como.map((linea) => (
          <Text key={linea} style={s.txt}>
            • {linea}
          </Text>
        ))}
        <Text testID="juego-impulso" style={s.marca}>{textoDeImpulso(cual, impulsos, nombre)}</Text>
        {marca.veces > 0 && (
          <View style={[s.linea, { gap: 8 }]}>
            <Medallas tiene={marca.medalla} lado={20} />
            <Text style={s.txt}>Tu mejor marca: {marca.mejor}</Text>
          </View>
        )}
        {juego.seMueve && !mueve && <Text style={s.txt}>Con «reducir movimiento» se juega igual, sin destellos ni sacudidas.</Text>}
      </View>
    ) : fase === "pausa" ? (
      <View testID="juego-pausado" style={s.panel}>
        <Text style={s.h}>En pausa</Text>
        <Text style={s.txt}>Aquí te espera {nombre}. Si sales ahora, esta partida no se guarda.</Text>
        <Boton t="Seguir" fn={() => ponerFase("jugando")} prueba="juego-seguir" />
        <Boton t="Salir" tono="linea" fn={a.cerrar} prueba="juego-salir" />
      </View>
    ) : fase === "fin" && resultado ? (
      <View testID="juego-resultado" style={[s.heroe, { alignItems: "center" }]}>
        <Text style={s.marca}>{juego.nombre}</Text>
        <Text testID="resultado-puntos" accessibilityLabel={`${resultado.puntos} puntos`} style={{ color: color.tinta, fontFamily: F.titulo, fontSize: 56, lineHeight: 62 }}>
          {resultado.puntos}
        </Text>
        <Medallas tiene={medallaDe(cual, Math.max(resultado.puntos, resultado.antes))} lado={32} />
        <Text testID="resultado-frase" accessibilityLiveRegion="polite" style={[s.fuerte, { textAlign: "center" }]}>
          {fraseDeResultado(cual, resultado.puntos, resultado.antes, nombre, resultado.veces)}
        </Text>
        <Text testID="resultado-detalle" style={[s.txt, { textAlign: "center" }]}>{resultado.detalle}</Text>
        {resultado.retoNuevo && <Nota t="¡Reto de hoy cumplido!" />}
        {!resultado.guardada && <Nota tono="alerta" t="Esta partida no se pudo guardar." />}
        <View style={{ alignSelf: "stretch", gap: 10 }}>
          <Boton t="Otra vez" fn={empezar} prueba="juego-otra" />
          <Boton t="Salir" tono="linea" fn={a.cerrar} prueba="juego-salir" />
        </View>
      </View>
    ) : null;

  return (
    <>
      <Encabezado titulo={juego.nombre} atras={pausaAlSalir ? pausar : a.cerrar} />
      <View>
        {cual === "carrera" ? (
          <TableroDeCarrera
            jugador={jugador}
            momento={momento}
            semilla={semilla}
            vidas={1 + impulsos}
            marca={marca.mejor}
            primera={marca.veces === 0}
            partida={partida}
            jugando={jugando}
            mueve={mueve}
            alPausar={pausar}
            alTerminar={(f) => terminar(f.puntos, `${f.metros} metros · ${f.estrellas === 1 ? "1 estrella" : `${f.estrellas} estrellas`}${f.cerquitas ? ` · ${f.cerquitas} por poquito` : ""}`, { metros: f.metros, estrellas: f.estrellas, cerquitas: f.cerquitas })}
          >
            {abajo}
          </TableroDeCarrera>
        ) : cual === "cosecha" ? (
          <TableroDeCosecha
            jugador={jugador}
            momento={momento}
            semilla={semilla}
            impulsos={impulsos}
            partida={partida}
            jugando={jugando}
            mueve={mueve}
            alPausar={pausar}
            alTerminar={(f) => terminar(f.puntos, `${f.atrapadas === 1 ? "1 fruta" : `${f.atrapadas} frutas`} · mejor racha de ${f.racha}${f.doradas ? ` · ${f.doradas === 1 ? "1 dorada" : `${f.doradas} doradas`}` : ""}`, { racha: f.racha, doradas: f.doradas })}
          >
            {abajo}
          </TableroDeCosecha>
        ) : (
          <TableroDePares semilla={semilla} partida={partida} jugando={jugando} alTerminar={(f) => terminar(f.puntos, `${f.intentos} intentos para las ocho parejas`, { intentos: f.intentos })}>
            {abajo}
          </TableroDePares>
        )}
        {/* El confeti de una medalla nueva: está siempre montado para notar el momento en que se gana. */}
        <Confeti senal={gano ? partida : null} />
      </View>
    </>
  );
}
