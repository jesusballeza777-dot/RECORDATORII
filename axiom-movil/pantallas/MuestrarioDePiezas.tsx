// La parte «Piezas» del Muestrario: cada pieza de «Mercado vivo» en cada estado que tiene, con su letrero.
// Es una pantalla interna (desarrollo y vista previa). Nada de lo que se toca aquí guarda datos: los estados viven
// solo mientras la pantalla está abierta.
import React, { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Bot, CalendarDays, HardDriveDownload, Home, Palette, Plus, Sprout, UserRound } from "lucide-react-native";
import { CLASES, type Clase } from "../nucleo/clases";
import { AnilloSegmentado, Bloque, CirculoDeCompletar, FichaDeClase, FilaDePendiente, TarjetaDeAjuste, type Segmento } from "../interfaz/bloques";
import { BarraInferior, FranjaDeDeshacer, HojaInferior, type Lugar } from "../interfaz/marco";
import { BarraDeAvance, Boton, Campo, Chip, Cifra, EstadoVacio, Interruptor, Nota, Seccion, Segmentado } from "../interfaz/piezas";
import { F, letra, renglon, useTema } from "../interfaz/tema";

const LUGARES: readonly [Lugar, Lugar, Lugar, Lugar] = [
  { clave: "MuestraHoy", nombre: "Hoy", icono: Home },
  { clave: "MuestraPlan", nombre: "Plan", icono: CalendarDays },
  { clave: "MuestraNemi", nombre: "Nemi", icono: Bot },
  { clave: "MuestraYo", nombre: "Yo", icono: UserRound },
];

const DIA: readonly Segmento[] = [
  { clase: "ejercicio", hecho: true },
  { clase: "trabajo", hecho: true },
  { clase: "salud", hecho: true },
  { clase: "estudio", hecho: false },
  { clase: "casa", hecho: false },
  { clase: "personas", hecho: false },
  { clase: "dinero", hecho: false },
];
const COMPLETO: readonly Segmento[] = DIA.map((x) => ({ ...x, hecho: true }));
/** Quince cosas: ya no cabe un segmento por cosa y el aro se reparte por clase. */
const MUCHAS: readonly Segmento[] = [
  ...Array.from({ length: 6 }, (_, i): Segmento => ({ clase: "trabajo", hecho: i < 4 })),
  ...Array.from({ length: 5 }, (_, i): Segmento => ({ clase: "ejercicio", hecho: i < 2 })),
  ...Array.from({ length: 4 }, (_, i): Segmento => ({ clase: "casa", hecho: i < 1 })),
];

/** El letrero chico que dice qué estado se está viendo. */
function Letrero({ t, children }: { t: string; children: ReactNode }) {
  const { s } = useTema();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[s.txt, { fontSize: letra.minima, lineHeight: renglon.minima }]}>{t}</Text>
      {children}
    </View>
  );
}

function Aro({ t, segmentos, centro, prueba }: { t: string; segmentos: readonly Segmento[]; centro: string; prueba: string }) {
  const { color, s } = useTema();
  return (
    <View style={{ alignItems: "center", gap: 6, flexGrow: 1, flexBasis: 100 }}>
      <AnilloSegmentado segmentos={segmentos} nombre={`${t}: ${centro}`} prueba={prueba}>
        <Text style={{ fontSize: letra.h, lineHeight: renglon.h, fontFamily: F.titulo, color: color.tinta, fontVariant: ["tabular-nums"] }}>{centro}</Text>
      </AnilloSegmentado>
      <Text style={[s.txt, { fontSize: letra.minima, lineHeight: renglon.minima, textAlign: "center" }]}>{t}</Text>
    </View>
  );
}

export function MuestrarioDePiezas() {
  const { s } = useTema();
  const nada = () => undefined;
  const [marcado, ponerMarcado] = useState(false);
  const [hechas, ponerHechas] = useState<Record<string, boolean>>({ cuatro: true });
  const [prendido, ponerPrendido] = useState(true);
  const [opcion, ponerOpcion] = useState<"dia" | "semana" | "mes">("dia");
  const [filtro, ponerFiltro] = useState<Clase>("ejercicio");
  const [texto, ponerTexto] = useState("");
  const [lugar, ponerLugar] = useState("MuestraHoy");
  const [hoja, ponerHoja] = useState(false);
  const [toques, ponerToques] = useState(0);
  const [dicho, ponerDicho] = useState("Todavía no tocas el botón del centro.");
  const marcar = (k: string) => ponerHechas((h) => ({ ...h, [k]: !h[k] }));

  return (
    <>
      <Seccion t="Botones" />
      <Boton t="Botón principal" fn={() => ponerToques((n) => n + 1)} prueba="muestra-boton-principal" />
      <Text testID="muestra-toques" style={s.txt}>{toques === 0 ? "Sin tocar" : toques === 1 ? "Tocado 1 vez" : `Tocado ${toques} veces`}</Text>
      <Boton tono="secundario" t="Botón secundario" fn={nada} prueba="muestra-boton-secundario" />
      <Boton tono="texto" t="Botón de texto" fn={nada} prueba="muestra-boton-texto" />
      <Boton tono="peligro" t="Botón de peligro" fn={nada} prueba="muestra-boton-peligro" />
      <View style={s.linea}>
        <View style={{ flex: 1 }}>
          <Boton compacto t="Compacto" fn={nada} prueba="muestra-boton-compacto" />
        </View>
        <View style={{ flex: 1 }}>
          <Boton tono="secundario" compacto t="Con icono" icono={<IconoDeMuestra />} fn={nada} prueba="muestra-boton-icono" />
        </View>
      </View>
      <Boton t="Guardar" apagado motivo="Escribe un título para guardar" fn={nada} prueba="muestra-boton-apagado" />
      <Boton t="Guardando" cargando fn={nada} prueba="muestra-boton-cargando" />
      <Letrero t="Botón de la 0.17.0 (contorno): se retira en la fase 9">
        <Boton tono="linea" t="Botón de contorno" fn={nada} prueba="muestra-boton-linea" />
      </Letrero>

      <Seccion t="Fichas" />
      <View style={s.envuelve}>
        <Chip t="Ficha elegida" activo fn={nada} prueba="muestra-chip-activo" />
        <Chip t="Ficha sin elegir" fn={nada} prueba="muestra-chip" />
      </View>
      <Letrero t="Las nueve clases, en ficha">
        <View style={s.envuelve}>
          {CLASES.map((c) => (
            <FichaDeClase key={c.clave} clase={c.clave} prueba={`muestra-ficha-${c.clave}`} />
          ))}
        </View>
      </Letrero>
      <Letrero t="Las nueve clases, solo el icono (24, 32 y 40)">
        <View style={[s.envuelve, { alignItems: "center" }]}>
          <FichaDeClase clase="ejercicio" forma="icono" tamano={24} />
          {CLASES.map((c) => (
            <FichaDeClase key={c.clave} clase={c.clave} forma="icono" prueba={`muestra-icono-${c.clave}`} />
          ))}
          <FichaDeClase clase="otro" forma="icono" tamano={40} />
        </View>
      </Letrero>
      <Letrero t="Como filtro: una elegida y las demás sin elegir">
        <View style={s.envuelve}>
          {(["ejercicio", "trabajo", "casa"] as const).map((c) => (
            <FichaDeClase key={c} clase={c} elegida={filtro === c} alTocar={() => ponerFiltro(c)} prueba={`muestra-filtro-${c}`} />
          ))}
        </View>
      </Letrero>

      <Seccion t="Círculo de completar" />
      <View style={[s.linea, { gap: 16 }]}>
        <CirculoDeCompletar hecha={marcado} alMarcar={() => ponerMarcado((v) => !v)} titulo="Pendiente de muestra" clase="ejercicio" prueba="muestra-circulo" />
        <Text testID="muestra-circulo-estado" style={[s.txt, { flex: 1 }]}>{marcado ? "Completado" : "Sin completar: tócalo"}</Text>
        <CirculoDeCompletar hecha alMarcar={nada} titulo="Pendiente ya completado" prueba="muestra-circulo-hecho" />
      </View>

      <Seccion t="Filas de pendiente" />
      <View>
        <FilaDePendiente titulo="Llamar a mamá" detalle="Hoy" clase="personas" hecha={!!hechas.uno} alMarcar={() => marcar("uno")} alAbrir={nada} prueba="muestra-fila-normal" />
        <FilaDePendiente titulo="Ir al gimnasio" detalle="En 2 horas" derecha="6:30 pm" clase="ejercicio" hecha={!!hechas.dos} alMarcar={() => marcar("dos")} alAbrir={nada} prueba="muestra-fila-hora" />
        <FilaDePendiente titulo="Pagar el recibo de la luz, que vence esta semana y no se puede pasar" detalle="Hoy" alerta="Activa los avisos para que te avise" clase="dinero" hecha={!!hechas.tres} alMarcar={() => marcar("tres")} alAbrir={nada} prueba="muestra-fila-alerta" />
        <FilaDePendiente titulo="Comprar tortillas" detalle="Hoy" clase="compras" hecha={!!hechas.cuatro} alMarcar={() => marcar("cuatro")} alAbrir={nada} prueba="muestra-fila-hecha" />
      </View>

      <Seccion t="Anillo del día" />
      <View style={[s.envuelve, { alignItems: "flex-start" }]}>
        <Aro t="Vacío" segmentos={[]} centro="—" prueba="muestra-anillo-vacio" />
        <Aro t="En curso" segmentos={DIA} centro="3 de 7" prueba="muestra-anillo-curso" />
        <Aro t="Completo" segmentos={COMPLETO} centro="7 de 7" prueba="muestra-anillo-completo" />
        <Aro t="Por clase (15 cosas)" segmentos={MUCHAS} centro="7 de 15" prueba="muestra-anillo-muchas" />
      </View>

      <Seccion t="Barras de avance" />
      <Letrero t="0 %">
        <BarraDeAvance p={0} nombre="Avance de muestra: 0 por ciento" />
      </Letrero>
      <Letrero t="60 %">
        <BarraDeAvance p={60} nombre="Avance de muestra: 60 por ciento" />
      </Letrero>
      <Letrero t="100 %">
        <BarraDeAvance p={100} nombre="Avance de muestra: 100 por ciento" />
      </Letrero>
      <Letrero t="Sin datos">
        <BarraDeAvance p={null} nombre="Avance de muestra: sin datos" />
      </Letrero>
      <Letrero t="De identidad (energía de Nemi), 12 de alto">
        <BarraDeAvance p={45} intencion="identidad" alto={12} nombre="Energía de muestra: 45 por ciento" />
      </Letrero>
      <Letrero t="De una clase (ejercicio), 6 de alto">
        <BarraDeAvance p={75} clase="ejercicio" alto={6} nombre="Ejercicio de muestra: 75 por ciento" />
      </Letrero>

      <Seccion t="Controles" />
      <Segmentado
        nombre="Control de opciones"
        prueba="muestra-opcion"
        opciones={[
          { v: "dia", t: "Día" },
          { v: "semana", t: "Semana" },
          { v: "mes", t: "Mes" },
        ]}
        valor={opcion}
        alElegir={ponerOpcion}
      />
      <Interruptor prueba="muestra-interruptor" titulo="Interruptor" detalle={prendido ? "Encendido" : "Apagado"} valor={prendido} alCambiar={ponerPrendido} />
      <Interruptor prueba="muestra-interruptor-apagado" titulo="Respaldo de cada semana" detalle="Cada 7 días" valor={false} alCambiar={nada} apagado motivo="Primero elige una carpeta" />
      <Campo nombre="Campo de muestra" placeholder="Escribe un pendiente…" value={texto} onChangeText={ponerTexto} testID="muestra-campo" />
      <Campo nombre="Campo con error" value="ayer a las 25" onChangeText={nada} error="No entendí la hora. Escribe algo como 6:30 pm." testID="muestra-campo-error" />
      <Campo nombre="Campo deshabilitado" value="No se puede cambiar" editable={false} ayuda="Este dato lo pone Nemi." testID="muestra-campo-apagado" />

      <Seccion t="Notas" />
      <Nota t="Una nota de información." />
      <Nota tono="alerta" t="Una nota de atención." />
      <Nota tono="error" t="Una nota de error." />

      <Seccion t="Bloques" />
      <Bloque prueba="muestra-bloque-liso">
        <Text style={s.h}>Bloque liso</Text>
        <Text style={s.txt}>La caja de todo el tablero.</Text>
      </Bloque>
      <Bloque clase="trabajo" prueba="muestra-bloque-clase" alTocar={nada} nombre="Bloque con clase, de muestra">
        <FichaDeClase clase="trabajo" />
        <Text style={s.h}>Bloque con clase y que se toca</Text>
        <Text style={s.txt}>Lleva la banda del color de su clase.</Text>
      </Bloque>
      <View style={s.linea}>
        <Bloque tamano="mediano" intencion="accion" estilo={{ flex: 1 }} prueba="muestra-bloque-accion">
          <Text style={s.fuerte}>De acción</Text>
        </Bloque>
        <Bloque tamano="mediano" intencion="identidad" estilo={{ flex: 1 }} prueba="muestra-bloque-identidad">
          <Text style={s.fuerte}>De identidad</Text>
        </Bloque>
      </View>
      <View style={s.linea}>
        <Bloque tamano="mediano" intencion="exito" estilo={{ flex: 1 }}>
          <Text style={s.fuerte}>Listo</Text>
        </Bloque>
        <Bloque tamano="mediano" intencion="atencion" estilo={{ flex: 1 }}>
          <Text style={s.fuerte}>Atención</Text>
        </Bloque>
        <Bloque tamano="mediano" intencion="error" estilo={{ flex: 1 }}>
          <Text style={s.fuerte}>Error</Text>
        </Bloque>
      </View>
      <Bloque variante="pixel" altoMinimo={96} prueba="muestra-bloque-pixel">
        <Text style={s.h}>Bloque de pixel</Text>
        <Text style={s.txt}>Solo donde vive el personaje.</Text>
      </Bloque>

      <Seccion t="Tarjetas de ajuste" />
      <TarjetaDeAjuste icono={Palette} titulo="Apariencia" estado="Mercado · automático" alAbrir={nada} prueba="muestra-tarjeta" />
      <TarjetaDeAjuste icono={HardDriveDownload} titulo="Respaldo" estado="Hace 9 días: toca respaldar" intencion="atencion" alAbrir={nada} prueba="muestra-tarjeta-atencion" />

      <Seccion t="Estado vacío" />
      <Bloque relleno={0} prueba="muestra-vacio">
        <EstadoVacio
          icono={Sprout}
          titulo="Agrega tu primer pendiente"
          texto="Dilo o escríbelo; Nemi lo guarda en su lugar."
          accion={{ t: "Agregar pendiente", fn: nada, prueba: "muestra-vacio-accion" }}
          ejemplos={[
            { t: "Llamar a mamá a las 6", fn: nada },
            { t: "Gym mañana 6:30", fn: nada },
            { t: "Pagar la luz el viernes", fn: nada },
          ]}
        />
      </Bloque>

      <Seccion t="Cifras" />
      <View style={[s.linea, { gap: 24, alignItems: "flex-end" }]}>
        <Cifra valor="3 de 7" unidad="hoy" prueba="muestra-cifra" />
        <Cifra valor="12" unidad="para el nivel 5" tamano="mediana" intencion="identidad" />
        <Cifra valor="4" tamano="mediana" intencion="accion" />
      </View>

      <Seccion t="Franja de Deshacer" />
      <View testID="muestra-franja">
        <FranjaDeDeshacer texto="Guardado en Hoy · Llamar a mamá" accion={{ t: "Deshacer", fn: nada }} alCerrar={nada} />
      </View>
      <Letrero t="Sin acción">
        <View testID="muestra-franja-sola">
          <FranjaDeDeshacer texto="Respaldo de la semana guardado en Documentos" alCerrar={nada} />
        </View>
      </Letrero>

      <Seccion t="Barra de abajo" />
      <Text style={s.txt}>Dibujada aquí dentro solo para verla: un toque en el centro crea y sostenerlo dicta.</Text>
      <View testID="muestra-barra" style={{ marginHorizontal: -16 }}>
        <BarraInferior lugares={LUGARES} activo={lugar} alElegir={ponerLugar} alCrear={() => ponerDicho("Tocaste: se abre «Crear».")} alDictar={() => ponerDicho("Sostuviste: empieza el dictado.")} margenSeguro={0} />
      </View>
      <Text testID="muestra-barra-dicho" style={s.txt}>{dicho}</Text>

      <Seccion t="Hoja de abajo" />
      <Boton tono="secundario" t="Abrir hoja de muestra" fn={() => ponerHoja(true)} prueba="muestra-abrir-hoja" />
      <HojaInferior visible={hoja} alCerrar={() => ponerHoja(false)} titulo="Hoja de muestra" prueba="muestra-hoja">
        <Text style={s.txt}>Se cierra con el velo, con la ✕ o con el botón «atrás» del teléfono.</Text>
        <Campo nombre="Campo dentro de la hoja" placeholder="Escribe un pendiente…" value={texto} onChangeText={ponerTexto} />
        <Boton t="Cerrar" fn={() => ponerHoja(false)} prueba="muestra-hoja-boton" />
      </HojaInferior>
    </>
  );
}

function IconoDeMuestra() {
  const { color } = useTema();
  return <Plus size={18} color={color.acento} strokeWidth={2.5} />;
}
