// El hogar del compañero, vivo (0.16.0): su cuarto y el patio de juego. El compañero pasea, se le acaricia, va por la
// pelota y mira el columpio; afuera pasan las nubes y revolotea una mariposa. Solo dibuja y mueve: qué hora es, a dónde
// camina y qué se tocó lo decide nucleo/escena.ts, y nada de lo que pasa aquí se guarda ni cambia sus barras.
// Reglas del movimiento de esta escena (una prueba las revisa):
// - El ambiente (nubes, columpio, mariposa, zetas) usa useCiclo y solo corre con la escena a la vista y «… && mueve».
// - Caminar, patear y los corazones ocurren una vez por toque y terminan solos.
// - Con «reducir movimiento», nada se anima: el compañero aparece ya donde iba y la frase dice lo que pasó.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, PixelRatio, Platform, Pressable, Text, useWindowDimensions, View, type GestureResponderEvent } from "react-native";
import type { ObjetoDelCuarto } from "../nucleo/atuendo";
import type { Animo, EtapaDelCompanero } from "../nucleo/companero";
import { LADO } from "../nucleo/criaturas";
import { COLUMPIO, ESCENA, LUGARES, astroDe, capasDelFondo, cosa, descripcionDe, destinoDeLaPelota, fraseDeSuceso, hayMariposa, inicioDe, irHacia, juntoA, momentoDe, pelotaDe, queToco, siguienteParada, sucesoDe, tiempoDeCaminar, tramosDeMuebles, type Lugar, type Suceso } from "../nucleo/escena";
import type { TipoDeGesto } from "../nucleo/gestos";
import { Criatura, Pintura, Premio } from "./criatura";
import type { GestoPedido } from "./gestos";
import { Boton, Opciones } from "./piezas";
import { ANCHO_MAXIMO, MARGEN, radio, useTema } from "./tema";
import { useCiclo, useMovimiento } from "./vivo";

const NATIVO = Platform.OS !== "web";
const sinToques = { pointerEvents: "none" } as const;
const oculto = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

/** Lo que dura cada brinquito al caminar y cada parte del vuelo de la pelota. */
const PASITO = 130;
/** Cada cuánto sale a pasear solo, en milisegundos (más un poco, según cuántos paseos lleva). */
const PASEO = 4200;
/** El vaivén del columpio: un seno en nueve puntos. */
const VAIVEN = { entrada: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1], seno: [0, 0.71, 1, 0.71, 0, -0.71, -1, -0.71, 0] } as const;
/** Cuántos grados se mece el columpio solo, y cuántos recién empujado. */
const MECIDA = 4;
const EMPUJON = 20;
const OPCIONES_DE_LUGAR = LUGARES.map((l) => ({ v: l.clave, t: l.nombre }));

/** Cuántos puntos mide un cuadrito fino para que la escena llene la columna y cada cuadrito caiga en pixeles enteros. */
function usePx(): number {
  const ventana = useWindowDimensions();
  const columna = Math.min(ventana.width, ANCHO_MAXIMO) - 2 * MARGEN;
  const finura = Math.max(2, PixelRatio.get());
  return Math.max(1, Math.floor((columna / ESCENA.ancho) * finura) / finura);
}

/**
 * El cuarto o el patio con el compañero adentro, las pestañas para cambiar de lugar, lo que acaba de pasar dicho con
 * palabras y dos botones (acariciar y jugar) que hacen lo mismo que tocar el dibujo, para quien no puede tocarlo.
 */
export function Hogar({ lugar, alCambiarLugar, hora, objetos, nombre, especie, etapa, animo, prendas, corona = false, cansado = false, radiante = false, energia = 0, gesto }: { lugar: Lugar; alCambiarLugar: (l: Lugar) => void; hora: string; objetos: readonly ObjetoDelCuarto[]; nombre: string; especie: string; etapa: EtapaDelCompanero; animo: Animo; prendas?: readonly string[]; corona?: boolean; cansado?: boolean; radiante?: boolean; energia?: number; gesto?: GestoPedido | null }) {
  const { color, s } = useTema();
  const mueve = useMovimiento();
  const px = usePx();
  const momento = momentoDe(hora);
  const dormido = animo === "dormido";
  const triste = animo === "triste";
  const enPatio = lugar === "patio";

  const capas = useMemo(() => capasDelFondo(lugar, momento), [lugar, momento]);
  const muebles = useMemo(() => (lugar === "cuarto" ? tramosDeMuebles(objetos, momento) : []), [lugar, objetos, momento]);
  const pelota = useMemo(() => pelotaDe(lugar, objetos, momento), [lugar, objetos, momento]);
  const astro = astroDe(momento);
  const sol = useMemo(() => cosa(astro.cual, momento), [astro.cual, momento]);
  const nube = useMemo(() => cosa("nube", momento), [momento]);
  const alas = useMemo(() => [cosa("mariposa", momento), cosa("mariposa2", momento)] as const, [momento]);
  const asiento = useMemo(() => cosa("columpio", momento), [momento]);
  const zeta = useMemo(() => cosa("zeta", momento), [momento]);
  const ganados = useMemo(() => objetos.filter((o) => o.ganado).map((o) => o.nombre.toLowerCase()), [objetos]);

  // Dónde están él y la pelota, en cuadritos finos. `x` dice a dónde va; el valor animado, por dónde va; y `real`
  // repite ese valor para poder leerlo: si se le toca a media caminata, sale de donde de verdad está.
  const x = useRef(inicioDe(lugar));
  const real = useRef(inicioDe(lugar));
  const vx = useRef(new Animated.Value(inicioDe(lugar))).current;
  const paso = useRef(new Animated.Value(0)).current;
  const bx = useRef(pelota?.x ?? 0);
  const vbx = useRef(new Animated.Value(pelota?.x ?? 0)).current;
  const vby = useRef(new Animated.Value(0)).current;
  const amor = useRef(new Animated.Value(1)).current;
  const amplitud = useRef(new Animated.Value(MECIDA)).current;
  const viaje = useRef(0);
  const ocupado = useRef(false);
  const paseos = useRef(0);
  const veces = useRef<Partial<Record<Suceso, number>>>({});
  const [mira, ponerMira] = useState<1 | -1>(1);
  const [corazones, ponerCorazones] = useState(false);
  const [empujado, ponerEmpujado] = useState(false);
  const [dicho, decir] = useState<string | null>(null);
  // Su propio gesto (asentir a una caricia, festejar la patada) vale mientras no llegue uno nuevo de fuera.
  const [propio, ponerPropio] = useState<{ tipo: TipoDeGesto; n: number; sobre: number } | null>(null);
  const deFuera = gesto?.n ?? 0;
  const suGesto: GestoPedido | null = propio && propio.sobre === deFuera ? { tipo: propio.tipo, n: 1_000_000 + propio.n } : (gesto ?? null);
  const gesticular = useCallback((tipo: TipoDeGesto) => ponerPropio((g) => ({ tipo, n: (g?.n ?? 0) + 1, sobre: deFuera })), [deFuera]);

  useEffect(() => {
    const oye = vx.addListener(({ value }) => {
      real.current = value;
    });
    return () => vx.removeListener(oye);
  }, [vx]);

  // Al cambiar de lugar, todo vuelve a su sitio.
  useEffect(() => {
    viaje.current += 1;
    ocupado.current = false;
    x.current = inicioDe(lugar);
    real.current = x.current;
    vx.setValue(x.current);
    paso.setValue(0);
    bx.current = pelota?.x ?? 0;
    vbx.setValue(bx.current);
    vby.setValue(0);
    ponerMira(1);
    ponerEmpujado(false);
    decir(null);
    // Solo al cambiar de lugar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lugar]);

  // La pelota recién ganada (con la pantalla abierta) aparece donde va, sin mover lo demás.
  const hayPelota = !!pelota;
  useEffect(() => {
    if (!pelota) return;
    bx.current = pelota.x;
    vbx.setValue(pelota.x);
    vby.setValue(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hayPelota]);

  /** Camina hasta `a` dando brinquitos y, al llegar, hace lo que sigue. Sin movimiento, aparece ahí. */
  const caminar = useCallback(
    (a: number, alLlegar?: () => void) => {
      // Sale de donde de verdad está (a media caminata no es el destino anterior): así mira hacia donde va y tarda lo justo.
      const de = Math.round(real.current);
      const turno = ++viaje.current;
      if (a !== de) ponerMira(a < de ? -1 : 1);
      x.current = a;
      if (!mueve || a === de) {
        vx.setValue(a);
        real.current = a;
        paso.setValue(0);
        ocupado.current = false;
        alLlegar?.();
        return;
      }
      ocupado.current = true;
      const ms = tiempoDeCaminar(de, a, triste);
      const brinquitos = Array.from({ length: Math.max(1, Math.round(ms / (2 * PASITO))) }, () => [Animated.timing(paso, { toValue: 1, duration: PASITO, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }), Animated.timing(paso, { toValue: 0, duration: PASITO, easing: Easing.in(Easing.quad), useNativeDriver: NATIVO })]).flat();
      Animated.parallel([Animated.timing(vx, { toValue: a, duration: ms, easing: Easing.linear, useNativeDriver: NATIVO }), Animated.sequence(brinquitos)]).start(() => {
        if (viaje.current !== turno) return; // empezó otro viaje: ese manda
        paso.setValue(0);
        ocupado.current = false;
        alLlegar?.();
      });
    },
    [mueve, triste, vx, paso],
  );

  /** Anota el suceso y lo dice con palabras. */
  const contar = useCallback(
    (suceso: Suceso) => {
      const n = (veces.current[suceso] ?? 0) + 1;
      veces.current[suceso] = n;
      decir(fraseDeSuceso(suceso, nombre, n));
    },
    [nombre],
  );

  const acariciar = useCallback(() => {
    if (dormido) return contar("duerme");
    contar("caricia");
    gesticular("asiente");
    if (!mueve) return;
    amor.setValue(0);
    ponerCorazones(true);
    Animated.timing(amor, { toValue: 1, duration: 800, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }).start(() => ponerCorazones(false));
  }, [dormido, contar, gesticular, mueve, amor]);

  const jugar = useCallback(() => {
    if (dormido) return contar("duerme");
    if (!pelota) return contar("sin_pelota");
    contar("pelota");
    caminar(juntoA(bx.current, pelota.ancho, Math.round(real.current)), () => {
      const destino = destinoDeLaPelota(bx.current, pelota.ancho, veces.current.pelota ?? 1);
      bx.current = destino;
      gesticular("festeja");
      if (!mueve) return vbx.setValue(destino);
      const vuelo = (a: number, ms: number, sube: boolean) => Animated.timing(vby, { toValue: a, duration: ms, easing: sube ? Easing.out(Easing.quad) : Easing.in(Easing.quad), useNativeDriver: NATIVO });
      Animated.parallel([Animated.timing(vbx, { toValue: destino, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }), Animated.sequence([vuelo(1, 230, true), vuelo(0, 230, false), vuelo(0.4, PASITO, true), vuelo(0, 110, false)])]).start();
    });
  }, [dormido, pelota, contar, caminar, gesticular, mueve, vbx, vby]);

  const empujar = useCallback(() => {
    if (dormido) return contar("duerme");
    contar("columpio");
    gesticular("mira");
    ponerEmpujado(true);
  }, [dormido, contar, gesticular]);
  // El empujón dura dos vaivenes y el columpio vuelve a mecerse apenas. La amplitud sube y baja poco a poco: sin brincos.
  useEffect(() => {
    if (!mueve) return amplitud.setValue(MECIDA);
    Animated.timing(amplitud, { toValue: empujado ? EMPUJON : MECIDA, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }).start();
    if (!empujado) return;
    const t = setTimeout(() => ponerEmpujado(false), 5200);
    return () => clearTimeout(t);
  }, [empujado, mueve, amplitud]);

  /** Tocar el dibujo: la pelota, él, el columpio o el piso (camina hasta ahí). */
  function tocar(e: GestureResponderEvent) {
    const n = e.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const p = { x: (n.locationX ?? n.offsetX ?? 0) / px, y: (n.locationY ?? n.offsetY ?? 0) / px };
    const tocado = queToco(p, { lugar, companero: Math.round(real.current), pelota: pelota ? { x: bx.current, y: pelota.y, ancho: pelota.ancho, alto: pelota.alto } : null });
    const suceso = sucesoDe(tocado, dormido);
    if (suceso === "caricia") acariciar();
    else if (suceso === "pelota") jugar();
    else if (suceso === "columpio") empujar();
    else if (suceso === "camina") {
      contar("camina");
      caminar(irHacia(p.x));
    } else if (suceso) contar(suceso);
  }

  // Sale a pasear solo cada tanto, si está despierto y no anda en otra cosa.
  useEffect(() => {
    if (!mueve || dormido) return;
    let sigue = true;
    let t: ReturnType<typeof setTimeout>;
    const otra = () => {
      t = setTimeout(() => {
        if (!sigue) return;
        if (!ocupado.current) caminar(siguienteParada(lugar, x.current, ++paseos.current));
        otra();
      }, PASEO + (paseos.current % 3) * 900);
    };
    otra();
    return () => {
      sigue = false;
      clearTimeout(t);
    };
  }, [mueve, dormido, lugar, caminar]);

  // El ambiente: solo corre con la escena a la vista y si el teléfono permite movimiento.
  const cielo = useCiclo(52000, enPatio && mueve);
  const vuelo = useCiclo(11000, enPatio && hayMariposa(momento) && mueve);
  const aleteo = useCiclo(320, enPatio && hayMariposa(momento) && mueve);
  const vaiven = useCiclo(2600, enPatio && mueve);
  const sueno = useCiclo(2400, dormido && mueve);
  const mecida = useMemo(() => Animated.multiply(vaiven.interpolate({ inputRange: [...VAIVEN.entrada], outputRange: [...VAIVEN.seno] }), amplitud).interpolate({ inputRange: [-EMPUJON, EMPUJON], outputRange: [`-${EMPUJON}deg`, `${EMPUJON}deg`] }), [vaiven, amplitud]);

  const lado = LADO * px;
  const capa = { position: "absolute", left: 0, top: 0 } as const;
  return (
    <View style={{ gap: 12 }}>
      <Opciones nombre="Dónde está" opciones={OPCIONES_DE_LUGAR} valor={lugar} alElegir={alCambiarLugar} prueba="lugar" />
      <View testID="escena" accessible accessibilityRole="image" accessibilityLabel={descripcionDe(lugar, momento, nombre, ganados, objetos.length)} style={{ alignSelf: "center", width: ESCENA.ancho * px, height: ESCENA.alto * px, borderRadius: radio.panel, overflow: "hidden", borderWidth: 1, borderColor: color.linea }}>
        {enPatio && (
          <>
            <View {...oculto} style={capa}>
              <Pintura tramos={capas.atras} ancho={ESCENA.ancho} alto={ESCENA.alto} px={px} />
            </View>
            <View testID={"escena-" + astro.cual} {...oculto} style={{ position: "absolute", left: astro.x * px, top: astro.y * px }}>
              <Pintura tramos={sol.tramos} ancho={sol.ancho} alto={sol.alto} px={px} />
            </View>
            {momento !== "noche" &&
              [
                { y: 4, ruta: [-36, 166] },
                { y: 20, ruta: [84, 166, -36, 84] },
              ].map((n, i) => (
                <Animated.View key={i} {...oculto} style={{ position: "absolute", left: 0, top: n.y * px, opacity: i ? 0.8 : 1, transform: [{ translateX: cielo.interpolate({ inputRange: n.ruta.length === 2 ? [0, 1] : [0, 0.4, 0.4001, 1], outputRange: n.ruta.map((v) => v * px) }) }] }}>
                  <Pintura tramos={nube.tramos} ancho={nube.ancho} alto={nube.alto} px={px} />
                </Animated.View>
              ))}
          </>
        )}
        <View {...oculto} style={capa}>
          <Pintura tramos={capas.frente} ancho={ESCENA.ancho} alto={ESCENA.alto} px={px} />
        </View>
        {!!muebles.length && (
          <View testID="escena-muebles" {...oculto} style={capa}>
            <Pintura tramos={muebles} ancho={ESCENA.ancho} alto={ESCENA.alto} px={px} />
          </View>
        )}
        {enPatio && (
          <Animated.View testID="escena-columpio" {...oculto} style={{ position: "absolute", left: COLUMPIO.x * px, top: COLUMPIO.y * px, transformOrigin: "top", transform: [{ rotate: mecida }] }}>
            <Pintura tramos={asiento.tramos} ancho={asiento.ancho} alto={asiento.alto} px={px} />
          </Animated.View>
        )}
        {enPatio && hayMariposa(momento) && (
          <Animated.View testID="escena-mariposa" {...oculto} style={{ position: "absolute", left: 0, top: 0, transform: [{ translateX: vuelo.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [96, 118, 134, 112, 96].map((v) => v * px) }) }, { translateY: vuelo.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [58, 46, 56, 40, 58].map((v) => v * px) }) }] }}>
            <Animated.View style={{ opacity: aleteo.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [1, 1, 0, 0] }) }}>
              <Pintura tramos={alas[0].tramos} ancho={alas[0].ancho} alto={alas[0].alto} px={px} />
            </Animated.View>
            <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: aleteo.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0, 0, 1, 1] }) }}>
              <Pintura tramos={alas[1].tramos} ancho={alas[1].ancho} alto={alas[1].alto} px={px} />
            </Animated.View>
          </Animated.View>
        )}
        <Animated.View style={{ position: "absolute", left: 0, top: ESCENA.companeroY * px, transform: [{ translateX: Animated.multiply(vx, px) }, { translateY: paso.interpolate({ inputRange: [0, 1], outputRange: [0, -3 * px] }) }] }}>
          <View style={{ transform: [{ scaleX: mira }] }}>
            <Criatura especie={especie} etapa={etapa} animo={animo} lado={lado} energia={energia} prendas={prendas} corona={corona} cansado={cansado} radiante={radiante} gesto={suGesto} />
          </View>
          {corazones &&
            [-14, 0, 14].map((dx, i) => (
              <Animated.View key={i} testID="escena-corazon" {...oculto} style={{ position: "absolute", left: lado / 2 - 8 * px + dx * px, top: 6 * px, opacity: amor.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: amor.interpolate({ inputRange: [0, 1], outputRange: [0, -(14 + 6 * (i % 2)) * px] }) }, { scale: amor.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.5, 1.1, 1] }) }] }}>
                <Premio premio="corazon" lado={16 * px} />
              </Animated.View>
            ))}
          {dormido && (
            <Animated.View testID="escena-zeta" {...oculto} style={{ position: "absolute", left: lado - 14 * px, top: 4 * px, opacity: mueve ? sueno.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }) : 1, transform: [{ translateY: sueno.interpolate({ inputRange: [0, 1], outputRange: [0, -10 * px] }) }, { translateX: sueno.interpolate({ inputRange: [0, 1], outputRange: [0, 6 * px] }) }] }}>
              <Pintura tramos={zeta.tramos} ancho={zeta.ancho} alto={zeta.alto} px={px} />
            </Animated.View>
          )}
        </Animated.View>
        {!!pelota && (
          <Animated.View testID="escena-pelota" {...oculto} style={{ position: "absolute", left: 0, top: pelota.y * px, transform: [{ translateX: Animated.multiply(vbx, px) }, { translateY: vby.interpolate({ inputRange: [0, 1], outputRange: [0, -22 * px] }) }] }}>
            <Pintura tramos={pelota.tramos} ancho={pelota.ancho} alto={pelota.alto} px={px} />
          </Animated.View>
        )}
        <Pressable testID="escena-tocar" {...oculto} accessible={false} onPress={tocar} style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} />
      </View>
      <Text testID="escena-dice" accessibilityLiveRegion="polite" style={[s.txt, { textAlign: "center", minHeight: 22 }]}>
        {dicho ?? (dormido ? `${nombre} duerme. Shh.` : `Toca a ${nombre}, la pelota o el piso.`)}
      </Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Boton t="Acariciar" tono="secundario" prueba="escena-acariciar" nombre={`Acariciar a ${nombre}`} fn={acariciar} />
        </View>
        <View style={{ flex: 1 }}>
          <Boton t="Jugar pelota" tono="secundario" prueba="escena-jugar" nombre={`Jugar a la pelota con ${nombre}`} fn={jugar} />
        </View>
      </View>
    </View>
  );
}
