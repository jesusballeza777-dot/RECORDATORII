// El Muestrario: todos los colores, la letra y las piezas de «Mercado vivo» en una sola pantalla, para revisar las seis
// paletas en claro y en oscuro y tomar capturas. Es una pantalla interna: solo se ve en la variante de desarrollo y en
// la vista previa del navegador. No lee ni guarda datos de negocio; lo único que cambia es el ajuste de paleta y de tema.
import React, { useState } from "react";
import { Text, View } from "react-native";
import { CLASES } from "../nucleo/clases";
import { IconoDeClase } from "../interfaz/clases";
import { CLAVES_DE_PALETA, PALETAS, PREFERENCIAS_DE_TEMA, type Paleta, type PreferenciaDeTema } from "../interfaz/paletas";
import { Barra, Boton, Campo, Chip, Encabezado, Interruptor, Nota, Opciones, Seccion } from "../interfaz/piezas";
import { F, letra, radio, renglon, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

const MODOS: readonly { v: PreferenciaDeTema; t: string }[] = PREFERENCIAS_DE_TEMA.map((v) => ({ v, t: v === "automatico" ? "Automático" : v === "claro" ? "Claro" : "Oscuro" }));

type Superficie = "fondo" | "panel" | "panelAlto";
const SUPERFICIES: readonly Superficie[] = ["fondo", "panel", "panelAlto"];

/** Los tamaños de letra, del más grande al más chico, con el nombre que les da el diseño. */
const LETRAS: readonly { nombre: string; tamano: number; alto: number; familia: string; muestra: string }[] = [
  { nombre: "Cifra grande · 48 / 52", tamano: letra.cifra, alto: renglon.cifra, familia: F.titulo, muestra: "5 de 8" },
  { nombre: "Título de pantalla · 32 / 38", tamano: letra.titulo, alto: renglon.titulo, familia: F.titulo, muestra: "Hoy" },
  { nombre: "Título de bloque protagonista · 24 / 30", tamano: letra.protagonista, alto: renglon.protagonista, familia: F.titulo, muestra: "Llamar a mamá" },
  { nombre: "Título de bloque · 18 / 24", tamano: letra.h, alto: renglon.h, familia: F.tituloSemi, muestra: "Lo que sigue" },
  { nombre: "Texto · 16 / 24", tamano: letra.cuerpo, alto: renglon.cuerpo, familia: F.regular, muestra: "Comprar tortillas y fruta" },
  { nombre: "Texto fuerte y botones · 16 / 22", tamano: letra.cuerpo, alto: renglon.fuerte, familia: F.semi, muestra: "Guardar" },
  { nombre: "Apoyo · 14.5 / 21", tamano: letra.apoyo, alto: renglon.apoyo, familia: F.regular, muestra: "Hoy a las 6:30 de la tarde" },
  { nombre: "Mínimo · 12.5 / 17", tamano: letra.minima, alto: renglon.minima, familia: F.semi, muestra: "Plan" },
];

/** Un cuadro de color con su nombre y su valor debajo. La letra de encima es la que el diseño pide para ese fondo. */
function Muestra({ nombre, fondo, letraDeEncima, texto, borde }: { nombre: string; fondo: string; letraDeEncima: string; texto: string; borde?: string }) {
  const { color, s } = useTema();
  return (
    <View accessible accessibilityLabel={`${nombre}, ${fondo}`} testID={`muestra-${nombre}`} style={{ flexGrow: 1, flexBasis: 96, gap: 4 }}>
      <View style={{ minHeight: 56, borderRadius: radio.boton, backgroundColor: fondo, borderWidth: 1, borderColor: borde ?? color.linea, alignItems: "center", justifyContent: "center", paddingHorizontal: 8, paddingVertical: 8 }}>
        <Text style={{ fontSize: letra.apoyo, lineHeight: renglon.apoyo, fontFamily: F.semi, color: letraDeEncima, textAlign: "center" }}>{texto}</Text>
      </View>
      <Text style={{ fontSize: letra.minima, lineHeight: renglon.minima, fontFamily: F.semi, color: color.tinta }}>{nombre}</Text>
      <Text style={[s.txt, { fontSize: letra.minima, lineHeight: renglon.minima }]}>{fondo}</Text>
    </View>
  );
}

function Estado({ nombre, palabra, fuerte, suave }: { nombre: string; palabra: string; fuerte: string; suave: string }) {
  const { color } = useTema();
  return (
    <View accessible accessibilityLabel={`${nombre}, ${fuerte} sobre ${suave}`} testID={`muestra-${nombre}`} style={{ flexGrow: 1, flexBasis: 96, minHeight: 56, borderRadius: radio.boton, backgroundColor: suave, paddingHorizontal: 12, paddingVertical: 10, gap: 2 }}>
      <Text style={{ fontSize: letra.cuerpo, lineHeight: renglon.fuerte, fontFamily: F.semi, color: fuerte }}>{palabra}</Text>
      <Text style={{ fontSize: letra.minima, lineHeight: renglon.minima, fontFamily: F.regular, color: color.tinta }}>{nombre}</Text>
    </View>
  );
}

export function Muestrario() {
  const a = useAxiom();
  const { color, s, clave } = useTema();
  const [texto, setTexto] = useState("");
  const [prendido, setPrendido] = useState(true);
  const [opcion, setOpcion] = useState<"uno" | "dos" | "tres">("uno");
  const p: Paleta = color;

  return (
    <>
      <Encabezado titulo="Muestrario" atras={a.cerrar} />
      <Text style={s.txt}>Todos los colores, la letra y las piezas de Nemi. Esta pantalla solo existe en la versión de prueba.</Text>

      <Seccion t="Paleta" />
      <View style={s.envuelve}>
        {CLAVES_DE_PALETA.map((c) => (
          <Chip key={c} t={PALETAS[c].nombre} activo={a.ajustes.paleta === c} prueba={`muestra-paleta-${c}`} fn={() => a.ajustar("paleta", c)} />
        ))}
      </View>
      <Text style={s.txt} testID="muestra-paleta-actual">
        {`${PALETAS[clave].nombre} · ${p.oscura ? "oscuro" : "claro"} · ${PALETAS[clave].descripcion}`}
      </Text>
      <Opciones nombre="Claro u oscuro" prueba="muestra-modo" opciones={MODOS} valor={a.ajustes.tema} alElegir={(v) => a.ajustar("tema", v)} />

      <Seccion t="Superficies" />
      <View style={s.envuelve}>
        {SUPERFICIES.map((n) => (
          <Muestra key={n} nombre={n} fondo={p[n]} letraDeEncima={p.tinta} texto="Texto" borde={p.contorno} />
        ))}
      </View>

      <Seccion t="Tintas" />
      <View style={s.panel}>
        <Text style={s.fuerte}>Texto principal: Llamar a mamá</Text>
        <Text style={s.txt}>Texto de apoyo: hoy a las 6:30 de la tarde</Text>
        <Text style={{ fontSize: letra.cuerpo, lineHeight: renglon.cuerpo, fontFamily: F.regular, color: p.tenue }}>Texto de ejemplo: Escribe un pendiente…</Text>
      </View>

      <Seccion t="Lo que puedes tocar y la identidad" />
      <View style={s.envuelve}>
        <Muestra nombre="acento" fondo={p.acento} letraDeEncima={p.sobre} texto="Guardar" />
        <Muestra nombre="acentoSuave" fondo={p.acentoSuave} letraDeEncima={p.acento} texto="Elegido" borde={p.acento} />
        <Muestra nombre="secundario" fondo={p.secundario} letraDeEncima={p.sobre} texto="¡Lo lograste!" />
        <Muestra nombre="secundarioSuave" fondo={p.secundarioSuave} letraDeEncima={p.secundario} texto="Festejo" />
      </View>

      <Seccion t="Estados" />
      <View style={s.envuelve}>
        <Estado nombre="exito" palabra="Listo" fuerte={p.exito} suave={p.exitoSuave} />
        <Estado nombre="atencion" palabra="Atención" fuerte={p.atencion} suave={p.atencionSuave} />
        <Estado nombre="error" palabra="Error" fuerte={p.error} suave={p.errorSuave} />
      </View>

      <Seccion t="Franja de Deshacer" />
      <View testID="muestra-franja" style={{ minHeight: 56, borderRadius: radio.boton, backgroundColor: p.inverso, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 16, paddingRight: 8, paddingVertical: 8 }}>
        <Text style={{ flex: 1, fontSize: letra.apoyo, lineHeight: renglon.apoyo, fontFamily: F.semi, color: p.sobreInverso }}>Guardado en Hoy · Llamar a mamá</Text>
        <View style={{ minHeight: 40, borderRadius: radio.boton, backgroundColor: p.accionEnInverso, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 }}>
          <Text style={{ fontSize: letra.apoyo, lineHeight: renglon.apoyo, fontFamily: F.negrita, color: p.inverso }}>Deshacer</Text>
        </View>
      </View>

      <Seccion t="Las nueve clases" />
      <View style={{ gap: 8 }}>
        {CLASES.map((c) => {
          const k = p.clase[c.clave];
          return (
            <View key={c.clave} testID={`muestra-clase-${c.clave}`} accessible accessibilityLabel={`${c.nombre}, ${k.color}`} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: k.color, alignItems: "center", justifyContent: "center" }}>
                <IconoDeClase clase={c.clave} tamano={20} color={k.sobre} />
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 32, borderRadius: 16, paddingHorizontal: 12, backgroundColor: k.suave, borderWidth: k.suave === p.panel ? 2 : 0, borderColor: p.tinta }}>
                <IconoDeClase clase={c.clave} tamano={16} color={k.color} />
                <Text style={{ fontSize: letra.minima, lineHeight: renglon.minima, fontFamily: F.semi, color: k.color }}>{c.nombre}</Text>
              </View>
              <Text style={[s.txt, { flex: 1, textAlign: "right", fontSize: letra.minima, lineHeight: renglon.minima }]}>{k.color}</Text>
            </View>
          );
        })}
      </View>

      <Seccion t="Letra" />
      <View style={[s.panel, { gap: 12 }]}>
        {LETRAS.map((l) => (
          <View key={l.nombre} style={{ gap: 2 }}>
            <Text style={{ fontSize: l.tamano, lineHeight: l.alto, fontFamily: l.familia, color: p.tinta }}>{l.muestra}</Text>
            <Text style={[s.txt, { fontSize: letra.minima, lineHeight: renglon.minima }]}>{l.nombre}</Text>
          </View>
        ))}
      </View>

      <Seccion t="Piezas" />
      <Boton t="Botón principal" fn={() => undefined} prueba="muestra-boton-principal" />
      <Boton tono="claro" t="Botón secundario" fn={() => undefined} />
      <Boton tono="linea" t="Botón de contorno" fn={() => undefined} />
      <Boton tono="peligro" t="Botón de peligro" fn={() => undefined} />
      <Boton t="Botón deshabilitado" apagado fn={() => undefined} />
      <View style={s.envuelve}>
        <Chip t="Ficha elegida" activo fn={() => undefined} />
        <Chip t="Ficha sin elegir" fn={() => undefined} />
      </View>
      <Barra p={60} nombre="Avance de muestra: 60 por ciento" />
      <Campo nombre="Campo de muestra" placeholder="Escribe un pendiente…" value={texto} onChangeText={setTexto} />
      <Interruptor prueba="muestra-interruptor" titulo="Interruptor" detalle={prendido ? "Encendido" : "Apagado"} valor={prendido} alCambiar={setPrendido} />
      <Opciones
        nombre="Control de opciones"
        prueba="muestra-opcion"
        opciones={[
          { v: "uno", t: "Día" },
          { v: "dos", t: "Semana" },
          { v: "tres", t: "Mes" },
        ]}
        valor={opcion}
        alElegir={setOpcion}
      />
      <Nota t="Una nota de información." />
      <Nota tono="alerta" t="Una nota de atención." />
      <Nota tono="error" t="Una nota de error." />
    </>
  );
}
