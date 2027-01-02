// El compañero flotante: acompaña en todas las pantallas, se puede arrastrar y dice algo cada vez que se abre la app.
// Solo dibuja y navega: lo que dice sale de nucleo/mensajes.ts y nada de aquí escribe datos de negocio
// (el lugar donde se deja es un ajuste de este teléfono).
//
// Reglas de esta pieza (las revisan M284 y los recorridos P48 a P52):
// - Vive pegado a una orilla, dentro de una franja que nunca toca el encabezado, la barra de abajo ni el micrófono.
// - Si aparece el mensaje con «Deshacer», la franja se encoge y el compañero se sube: nunca lo tapa.
// - Con el teclado abierto se quita, para no estorbar lo que se escribe.
// - Sus gestos duran menos de un segundo y no hay ninguno con «reducir movimiento» (interfaz/gestos.tsx).
// - Se puede esconder en Ajustes. El compañero sigue en Hoy y en su pantalla.
import React, { useEffect, useMemo, useRef } from "react";
import { Animated, PanResponder, Pressable, Text, useWindowDimensions, View } from "react-native";
import { X } from "lucide-react-native";
import { DISCO_DE_BURBUJA, anchoDelGlobo, escribirLugar, globoHaciaArriba, leerLugar, lugarDe, sitioDe, type Franja } from "../nucleo/burbuja";
import { NIVEL_DE_CORONA } from "../nucleo/companero";
import { mensajeDe, type Destino, type MensajeDelCompanero } from "../nucleo/mensajes";
import { useHallazgos } from "../pantallas/Reporte";
import { especieDe, nombreDelCompanero, ropaDe } from "./companero";
import { Criatura } from "./criatura";
import { asentar } from "./gestos";
import { contextoDeMensaje } from "./mensajes";
import { ANCHO_MAXIMO, F, letra, useTema } from "./tema";
import { useAxiom, type Axiom } from "./tienda";
import { useMovimiento } from "./vivo";

/** Lo que hay que mover el dedo para que sea un arrastre y no un toque. */
const UMBRAL = 8;

function ir(a: Axiom, d: Destino): void {
  if (d === "hoy") a.ir("Hoy");
  else if (d === "elegir") a.abrir({ tipo: "elegir_companero" });
  else if (d === "companero" || d === "cuidar") a.abrir({ tipo: "companero" });
  else if (d === "repaso") a.abrir({ tipo: "repaso" });
  else if (d === "objetivos") a.abrir({ tipo: "objetivos" });
  else if (d === "avance") a.abrir({ tipo: "avance" });
  else a.abrir({ tipo: "ficha", id: d.slice("ficha:".length) });
}

/** Lo que el compañero dice ahora: lo del festejo, si acaba de cumplirse algo, o el mensaje de este turno. */
export function useMensajeDelCompanero(): MensajeDelCompanero {
  const a = useAxiom();
  const hallazgos = useHallazgos(a);
  const delTurno = useMemo(() => mensajeDe(contextoDeMensaje(a, a.cuidado, hallazgos), a.turno), [a.datos, a.hoy, a.zona, a.ahora, a.ajustes, a.companero, a.cuidado, hallazgos, a.turno]);
  return a.dicho?.mensaje ?? delTurno;
}

export function Burbuja({ arriba, abajo }: { arriba: number; abajo: number }) {
  const a = useAxiom();
  const { color, sombra } = useTema();
  const mueve = useMovimiento();
  const ventana = useWindowDimensions();
  const franja: Franja = { ancho: ventana.width, alto: ventana.height, arriba, abajo, columna: ANCHO_MAXIMO };
  const lugar = leerLugar(a.ajustes.lugarDeBurbuja);
  const sitio = sitioDe(lugar, franja);
  const especie = especieDe(a.ajustes);
  const nombre = nombreDelCompanero(a.ajustes);
  const c = a.companero;
  const mensaje = useMensajeDelCompanero();
  const guardados = a.cuidado.guardados.reduce((t, g) => t + g.cuantos, 0);
  const pide = !!especie && guardados > 0 && (a.cuidado.estado === "nuevo" || !!a.cuidado.necesita);

  // Lo último que se sabe, para que los manejadores del arrastre (que se crean una sola vez) no usen datos viejos.
  const vivo = useRef({ sitio, franja, a });
  vivo.current = { sitio, franja, a };
  const arrastre = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  /** Cuándo se soltó el último arrastre. */
  const soltado = useRef(0);
  const manos = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > UMBRAL,
      onPanResponderGrant: () => vivo.current.a.hablar(false),
      onPanResponderMove: (_, g) => arrastre.setValue({ x: g.dx, y: g.dy }),
      onPanResponderRelease: (_, g) => {
        soltado.current = Date.now();
        const { sitio: desde, franja: f, a: ax } = vivo.current;
        const nuevo = lugarDe(desde.x + g.dx, desde.y + g.dy, f);
        const hasta = sitioDe(nuevo, f);
        ax.ajustar("lugarDeBurbuja", escribirLugar(nuevo));
        // Ya quedó guardado su lugar nuevo: lo que falta del camino se recorre en un instante (o de golpe, sin movimiento).
        arrastre.setValue({ x: desde.x + g.dx - hasta.x, y: desde.y + g.dy - hasta.y });
        asentar(arrastre, mueveRef.current);
      },
      onPanResponderTerminate: () => arrastre.setValue({ x: 0, y: 0 }),
    }),
  ).current;
  const mueveRef = useRef(mueve);
  mueveRef.current = mueve;
  // Si la pantalla cambia de tamaño o gira, el compañero vuelve a su sitio sin quedarse a medio camino.
  useEffect(() => arrastre.setValue({ x: 0, y: 0 }), [arrastre, ventana.width, ventana.height]);

  const tocar = () => {
    // Soltar un arrastre no es tocar (en el navegador, soltar el ratón encima también cuenta como clic).
    if (Date.now() - soltado.current < 400) return;
    if (a.globo) a.hablar(false);
    else {
      a.hablar(true);
      a.gesticular("saluda");
    }
  };

  // El globo sale hacia el centro de la pantalla, a la altura del compañero: hacia arriba si está abajo y al revés.
  const ancho = anchoDelGlobo(franja);
  const abajoDelCentro = globoHaciaArriba(sitio.y, franja);
  const accion = mensaje.accion;
  const verlo = !!especie && accion?.ir !== "companero" && accion?.ir !== "cuidar";
  // Desde cualquier pantalla se le puede hablar; en la plática misma el botón sobra.
  const platica = !(a.vista === null && a.pestana === "Voz" && a.seccion.Voz === "Platicar");

  return (
    // Sin capa que lo envuelva: el globo y el disco flotan sueltos, así lo demás de la pantalla se sigue tocando.
    <>
      {a.globo && (
        <View
          testID="globo"
          accessibilityLiveRegion="polite"
          style={[
            { position: "absolute", width: ancho, backgroundColor: color.panel, borderRadius: 18, borderWidth: 1.5, borderColor: color.acento, paddingLeft: 14, paddingBottom: 10, gap: 2, boxShadow: sombra },
            lugar.lado === "der" ? { left: sitio.x - 8 - ancho } : { left: sitio.x + DISCO_DE_BURBUJA + 8 },
            abajoDelCentro ? { bottom: franja.alto - sitio.y - DISCO_DE_BURBUJA } : { top: sitio.y },
          ]}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text numberOfLines={1} style={{ flexShrink: 1, color: color.acento, fontSize: letra.minima, fontFamily: F.negrita, letterSpacing: 0.6, textTransform: "uppercase" }}>
              {especie ? nombre : "Tu compañero"}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar lo que dice" testID="globo-cerrar" onPress={() => a.hablar(false)} style={({ pressed }) => ({ width: 48, height: 48, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
              <X size={20} color={color.tintaSuave} />
            </Pressable>
          </View>
          <Text testID="globo-texto" style={{ color: color.tinta, fontSize: letra.cuerpo, lineHeight: 22, fontFamily: F.semi, paddingRight: 14, marginTop: -6 }}>
            {mensaje.texto}
          </Text>
          {(!!accion || verlo || platica) && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingRight: 14, paddingTop: 8 }}>
              {!!accion && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={accion.t}
                  testID="globo-accion"
                  onPress={() => {
                    a.hablar(false);
                    ir(a, accion.ir);
                  }}
                  style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 16, borderRadius: 14, backgroundColor: color.acento, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
                >
                  <Text style={{ color: color.sobre, fontSize: letra.apoyo, fontFamily: F.negrita }}>{accion.t}</Text>
                </Pressable>
              )}
              {verlo && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Ver cómo está ${nombre}`}
                  testID="globo-verlo"
                  onPress={() => {
                    a.hablar(false);
                    a.abrir({ tipo: "companero" });
                  }}
                  style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: color.linea, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
                >
                  <Text style={{ color: color.acento, fontSize: letra.apoyo, fontFamily: F.negrita }}>Cómo está</Text>
                </Pressable>
              )}
              {platica && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Platicar con ${nombre}`}
                  testID="globo-platicar"
                  onPress={() => {
                    a.hablar(false);
                    a.platicar();
                  }}
                  style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: color.linea, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
                >
                  <Text style={{ color: color.acento, fontSize: letra.apoyo, fontFamily: F.negrita }}>Platicar</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      )}
      <Animated.View {...manos.panHandlers} style={{ position: "absolute", left: sitio.x, top: sitio.y, width: DISCO_DE_BURBUJA, height: DISCO_DE_BURBUJA, transform: arrastre.getTranslateTransform() }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${especie ? nombre : "Tu compañero"} dice: ${mensaje.texto} ${a.globo ? "Toca para cerrar." : "Toca para leerlo."} Se puede arrastrar a otro lugar.`}
          testID="burbuja"
          onPress={tocar}
          style={({ pressed }) => ({ width: DISCO_DE_BURBUJA, height: DISCO_DE_BURBUJA, borderRadius: DISCO_DE_BURBUJA / 2, backgroundColor: color.sobre, borderWidth: 2, borderColor: a.globo ? color.acento : color.panel, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1, boxShadow: sombra })}
        >
          <Criatura especie={especie?.clave ?? ""} etapa={c.etapa} animo={c.animo} lado={64} energia={c.energia} gesto={a.gesto} cansado={a.cuidado.estado === "cansado"} corona={c.nivel >= NIVEL_DE_CORONA} radiante={a.cuidado.estado === "radiante"} prendas={ropaDe(a.datos, a.ajustes, c, a.hoy)} />
          {pide && <View testID="burbuja-pide" style={{ position: "absolute", top: 0, right: 0, width: 18, height: 18, borderRadius: 9, backgroundColor: color.secundario, borderWidth: 2, borderColor: color.panel }} />}
        </Pressable>
      </Animated.View>
    </>
  );
}
