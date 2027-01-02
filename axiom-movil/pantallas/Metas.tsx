// Metas: avance medido de la base al objetivo. Se registra con totales o con sumas, siempre viendo la cuenta antes.
import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { textoDeDia, textoDeDiaCompleto } from "../dominio/fechas";
import type { Lectura, Meta } from "../datos/base";
import { lecturasDeMeta } from "../datos/consultas";
import { avanceDe, siguienteLogro, textoDeAvance, textoDeTramos, textoDeValor } from "../nucleo/avance";
import { cuentaDeMedicion, serieDe, TEXTO_DE_FALTA, type PasoDeSerie } from "../nucleo/medicion";
import { leerDia, leerEntero } from "../nucleo/entrada";
import { cuando, detalleDeFicha } from "../nucleo/textos";
import { Boton, Campo, Chip, Encabezado, Fila, Nota, Seccion } from "../interfaz/piezas";
import { F, useTema } from "../interfaz/tema";
import { useAxiom, useClave, type MetaInicial } from "../interfaz/tienda";
import { Anillo, Glifo } from "../interfaz/vivo";

/** Registrar avance: «Sumar» añade a lo que llevas; «Fijar total» lo reemplaza. La cuenta se ve antes de confirmar. */
export function RegistrarAvance({ meta, modoInicial, alTerminar }: { meta: Meta; modoInicial: "total" | "incremento"; alTerminar: () => void }) {
  const { s } = useTema();
  const a = useAxiom();
  const [clave, renovar] = useClave();
  const [modo, ponerModo] = useState(modoInicial);
  const [texto, ponerTexto] = useState("");
  const [error, ponerError] = useState("");
  const cantidad = leerEntero(texto);
  const cuenta = cantidad === null ? null : cuentaDeMedicion(modo, cantidad, meta.valor);
  return (
    <View style={s.propuesta} testID="registrar-avance">
      <Text style={s.marca}>Registrar avance</Text>
      <View style={s.envuelve}>
        <Chip t="Sumar a lo que llevo" prueba="modo-sumar" activo={modo === "incremento"} fn={() => ponerModo("incremento")} />
        <Chip t="Fijar mi total" prueba="modo-total" activo={modo === "total"} fn={() => ponerModo("total")} />
      </View>
      <Campo nombre={modo === "incremento" ? "Cuánto avanzaste" : "Cuánto llevas en total"} testID="avance-cantidad" placeholder={modo === "incremento" ? `¿Cuántas ${meta.unidad} más?` : `¿Cuántas ${meta.unidad} llevas en total?`} keyboardType="number-pad" value={texto} onChangeText={(t) => { ponerTexto(t); ponerError(""); }} />
      {cuenta !== null && typeof cuenta !== "string" && (
        <Text testID="avance-cuenta" style={s.fuerte}>
          {meta.nombre}: {cuenta.anterior === null ? "sin datos" : `${cuenta.anterior}`} → {cuenta.nuevo} {meta.unidad}
          {modo === "incremento" ? ` (${cuenta.anterior} + ${cuenta.cantidad})` : ""}
        </Text>
      )}
      {typeof cuenta === "string" && <Nota tono="alerta" t={TEXTO_DE_FALTA[cuenta]} />}
      {texto !== "" && cantidad === null && <Nota tono="alerta" t="Usa un número entero, sin letras." />}
      {!!error && <Nota tono="error" t={error} />}
      <Boton
        t={modo === "incremento" ? "Sumar" : "Fijar total"}
        prueba="avance-confirmar"
        apagado={cuenta === null || typeof cuenta === "string"}
        fn={() => {
          if (cantidad === null) return;
          const i = a.intentar({ tipo: "medir", meta: meta.id, modo, cantidad, origen: "teclado" }, clave);
          if (!i.ok) return ponerError(i.error.message);
          renovar();
          a.decir({ texto: `Registrado · ${textoDeValor({ ...meta, valor: typeof cuenta === "object" && cuenta ? cuenta.nuevo : meta.valor })}`, tono: "ok" });
          alTerminar();
        }}
      />
      <Boton tono="linea" t="No registrar" fn={alTerminar} />
    </View>
  );
}

function Tarjeta({ m }: { m: Meta }) {
  const { color, s } = useTema();
  const a = useAxiom();
  const [registrando, registrar] = useState<null | "total" | "incremento">(null);
  const av = avanceDe(m);
  const vinculados = a.datos.fichas.filter((f) => f.meta === m.id && !f.hecha).length;
  const estado = av.lograda ? "Lograda" : m.corte < a.hoy ? "Pasó su fecha" : "Objetivo";
  return (
    <View style={s.panel} testID={"meta-" + m.nombre}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir la meta ${m.nombre}. ${textoDeValor(m)}. ${textoDeAvance(m)}`} testID={"meta-abrir-" + m.nombre} onPress={() => a.abrir({ tipo: "meta", id: m.id })} style={{ gap: 8, minHeight: 48 }}>
        <View style={[s.linea, { gap: 12 }]}>
          <Glifo semilla={m.nombre} tamano={46} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.marca, estado === "Pasó su fecha" ? { color: color.atencion } : estado === "Objetivo" ? { color: color.tintaSuave } : null]}>
              {estado} · {textoDeDia(m.corte, a.hoy)}
            </Text>
            <Text style={s.h}>{m.nombre}</Text>
          </View>
          <ChevronRight size={20} color={color.tintaSuave} />
        </View>
        <View style={[s.linea, { gap: 14 }]}>
          <Anillo p={av.porcentaje} tamano={72} grosor={8} nombre={`Avance de ${m.nombre}`}>
            <Text style={[s.cifra, { fontSize: 18, letterSpacing: -0.5 }]}>{av.porcentaje === null ? "—" : `${av.porcentaje}%`}</Text>
          </Anillo>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.fuerte, { fontSize: 20, lineHeight: 26 }]}>{textoDeValor(m)}</Text>
            <Text style={s.txt}>{textoDeAvance(m)}</Text>
          </View>
        </View>
        {vinculados > 0 && <Text style={s.txt}>{vinculados === 1 ? "1 pendiente vinculado" : `${vinculados} pendientes vinculados`}</Text>}
      </Pressable>
      {registrando ? (
        <RegistrarAvance meta={m} modoInicial={registrando} alTerminar={() => registrar(null)} />
      ) : (
        <View style={[s.linea, { gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Boton tono="secundario" t="Sumar" prueba={"sumar-" + m.nombre} nombre={`Sumar avance a ${m.nombre}`} apagado={m.valor === null} fn={() => registrar("incremento")} />
          </View>
          <View style={{ flex: 1 }}>
            <Boton tono="linea" t="Fijar total" prueba={"total-" + m.nombre} nombre={`Fijar el total de ${m.nombre}`} fn={() => registrar("total")} />
          </View>
        </View>
      )}
    </View>
  );
}

function NuevaMeta({ alTerminar, inicial }: { alTerminar: () => void; inicial?: MetaInicial }) {
  const { s } = useTema();
  const a = useAxiom();
  const [clave] = useClave();
  const [nombre, ponerNombre] = useState(inicial?.nombre ?? "");
  const [unidad, ponerUnidad] = useState(inicial?.unidad ?? "");
  const [fin, ponerFin] = useState(inicial?.fin ? String(inicial.fin) : "");
  const [base, ponerBase] = useState("");
  const [corte, ponerCorte] = useState(inicial?.corte ?? "");
  // Lo que no se dijo al dictar se pide aquí, con sus palabras: nunca se inventa un número ni una fecha.
  const falto = inicial ? [...(inicial.fin === null ? ["cuánto quieres lograr y en qué se mide"] : []), ...(inicial.corte === null ? ["la fecha límite"] : [])] : [];
  const [error, ponerError] = useState("");
  function guardar() {
    const objetivo = leerEntero(fin);
    const partida = base.trim() ? leerEntero(base) : 0;
    const dia = leerDia(corte);
    if (!nombre.trim() || !unidad.trim()) return ponerError("Escribe el nombre y en qué se mide (por ejemplo: páginas).");
    if (objetivo === null || objetivo < 1) return ponerError("El objetivo debe ser un número entero mayor que cero.");
    if (partida === null) return ponerError("El punto de partida debe ser un número entero.");
    if (!dia || dia < a.hoy) return ponerError("Escribe la fecha límite así: 2027-03-15. No puede ser un día que ya pasó.");
    const i = a.intentar({ tipo: "meta", nombre, unidad, fin: objetivo, corte: dia, base: partida }, clave);
    if (!i.ok) return ponerError(i.error.message);
    a.decir({ texto: `Meta creada · ${nombre.trim()}`, tono: "ok" });
    alTerminar();
  }
  return (
    <View style={s.panel} testID="nueva-meta">
      <Text style={s.marca}>Nueva meta</Text>
      {!!inicial && <Nota t={falto.length ? `Esto entendí. Falta ${falto.join(" y ")}.` : "Esto entendí. Revísalo y guárdalo; todavía no se ha guardado nada."} />}
      {!!inicial?.corte && inicial.anioSupuesto && corte === inicial.corte && <Nota t={`No dijiste el año: puse ${textoDeDiaCompleto(inicial.corte)}. Cámbialo si es otro.`} />}
      <Campo nombre="Nombre de la meta" testID="meta-nombre" placeholder="Nombre, por ejemplo Leer Pedro Páramo" maxLength={64} value={nombre} onChangeText={ponerNombre} />
      <Campo nombre="Unidad de medida" testID="meta-unidad" placeholder="¿En qué se mide? Por ejemplo páginas" maxLength={24} autoCapitalize="none" value={unidad} onChangeText={ponerUnidad} />
      <Campo nombre="Objetivo" testID="meta-fin" placeholder="Objetivo, por ejemplo 240" keyboardType="number-pad" value={fin} onChangeText={ponerFin} />
      <Campo nombre="Punto de partida, opcional" placeholder="¿Desde cuánto empiezas? (opcional, 0 si no escribes)" keyboardType="number-pad" value={base} onChangeText={ponerBase} />
      <Campo nombre="Fecha límite" testID="meta-corte" placeholder="Fecha límite, por ejemplo 2027-03-15" autoCapitalize="none" keyboardType="numbers-and-punctuation" value={corte} onChangeText={ponerCorte} />
      {!!error && <Nota tono="error" t={error} />}
      <Boton t="Guardar meta" prueba="meta-guardar" fn={guardar} />
      <Boton tono="linea" t="No crear" fn={alTerminar} />
    </View>
  );
}

/** La meta que se dictó («nueva meta…»), en su propia hoja: se revisa y se guarda con la misma orden de siempre. */
export function MetaNueva({ inicial }: { inicial?: MetaInicial }) {
  const a = useAxiom();
  return (
    <>
      <Encabezado titulo="Nueva meta" atras={a.cerrar} />
      <NuevaMeta inicial={inicial} alTerminar={a.cerrar} />
    </>
  );
}

export function Metas() {
  const { s } = useTema();
  const a = useAxiom();
  const [creando, crear] = useState(false);
  return (
    <>
      {creando ? <NuevaMeta alTerminar={() => crear(false)} /> : <Boton t="Crear una meta" prueba="crear-meta" fn={() => crear(true)} />}
      {a.datos.metas.map((m) => (
        <Tarjeta key={m.id} m={m} />
      ))}
      {!a.datos.metas.length && !creando && <Text style={s.txt}>Una meta se mide con números: por ejemplo, leer 240 páginas antes del 15 de marzo. Completar tareas no la mueve; la mueve lo que tú registras.</Text>}
    </>
  );
}

function Renglon({ p, meta, alCorregir }: { p: PasoDeSerie; meta: Meta; alCorregir: (l: Lectura) => void }) {
  const { color, s } = useTema();
  const a = useAxiom();
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };
  const anulada = p.modo === "anulada";
  const que = anulada ? "Lectura anulada" : p.modo === "total" ? `Total: ${p.cantidad} ${meta.unidad}` : `+${p.cantidad} ${meta.unidad}`;
  return (
    <View style={{ gap: 2, paddingVertical: 6, borderTopWidth: 1, borderTopColor: color.riel }}>
      <View style={[s.linea, { justifyContent: "space-between" }]}>
        <Text style={[s.fuerte, anulada && { textDecorationLine: "line-through", color: color.tintaSuave }]}>{que}</Text>
        <Text style={s.fuerte}>{p.total === null || anulada ? "" : `→ ${p.total}`}</Text>
      </View>
      <Text style={s.txt}>
        {cuando(p.original.instante, marco)}
        {p.corregida ? ` · Corregida (antes: ${p.original.modo === "total" ? "total " : "+"}${p.original.cantidad ?? p.original.valor})` : ""}
      </Text>
      {!anulada && <Chip t="Corregir" nombre={`Corregir la lectura ${que}`} fn={() => alCorregir(p.efectiva)} />}
    </View>
  );
}

export function DetalleDeMeta({ id }: { id: string }) {
  const { color, s } = useTema();
  const a = useAxiom();
  const m = a.datos.metas.find((x) => x.id === id) ?? null;
  const lecturas = useMemo(() => lecturasDeMeta(a.base, id), [a.base, id, a.datos]);
  const [registrando, registrar] = useState<null | "total" | "incremento">(null);
  const [corrigiendo, corregir] = useState<Lectura | null>(null);
  const [texto, ponerTexto] = useState("");
  const [error, ponerError] = useState("");
  const [clave, renovar] = useClave();
  if (!m) {
    return (
      <>
        <Encabezado titulo="Meta" atras={a.cerrar} />
        <Nota tono="alerta" t="Esta meta ya no existe." />
      </>
    );
  }
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };
  const av = avanceDe(m);
  const serie = serieDe(lecturas, m.base).reverse();
  const vinculadas = a.datos.fichas.filter((f) => f.meta === m.id);
  const sigue = siguienteLogro(m);
  const aplicarCorreccion = (modo: "total" | "incremento" | "anulada") => {
    if (!corrigiendo) return;
    const cantidad = modo === "anulada" ? 0 : leerEntero(texto);
    if (cantidad === null) return ponerError("Usa un número entero.");
    const i = a.intentar({ tipo: "corregir", lectura: corrigiendo.id, modo, cantidad }, clave);
    if (!i.ok) return ponerError(i.error.message);
    renovar();
    corregir(null);
    ponerError("");
    a.decir({ texto: modo === "anulada" ? "Lectura anulada. Sigue visible en el historial." : "Lectura corregida. La anterior sigue en el historial.", tono: "ok" });
  };
  return (
    <>
      <Encabezado titulo="Meta" atras={a.cerrar} />
      <Text style={[s.titulo, { fontSize: 26 }]}>{m.nombre}</Text>
      <View style={s.heroe}>
        <View style={[s.linea, { gap: 16 }]}>
          <Anillo p={av.porcentaje} tamano={104} grosor={10} nombre={`Avance de ${m.nombre}`}>
            <Text style={[s.cifra, { fontSize: 26 }]}>{av.porcentaje === null ? "—" : `${av.porcentaje}%`}</Text>
          </Anillo>
          <View style={{ flex: 1, gap: 6 }}>
            <Text testID="meta-valor" style={{ color: color.tinta, fontSize: 24, lineHeight: 29, fontFamily: F.negrita, letterSpacing: -0.4 }}>
              {textoDeValor(m)}
            </Text>
            <Text testID="meta-avance" style={[s.txt, { color: color.tintaSuave }]}>
              {textoDeAvance(m)}
            </Text>
          </View>
        </View>
        <Text style={[s.txt, { color: color.acento, fontFamily: F.semi }]}>
          {textoDeTramos(m)}
          {sigue ? "\n" + sigue : ""}
        </Text>
        <Text style={[s.txt, { color: color.tintaSuave }]}>
          Fecha límite: {textoDeDia(m.corte, a.hoy)}
          {m.base ? ` · Empezaste en ${m.base}` : ""}
        </Text>
      </View>

      {registrando ? (
        <RegistrarAvance meta={m} modoInicial={registrando} alTerminar={() => registrar(null)} />
      ) : (
        <View style={[s.linea, { gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Boton t="Sumar" prueba="detalle-sumar" apagado={m.valor === null} fn={() => registrar("incremento")} />
          </View>
          <View style={{ flex: 1 }}>
            <Boton tono="secundario" t="Fijar total" prueba="detalle-total" fn={() => registrar("total")} />
          </View>
        </View>
      )}
      {m.valor === null && <Text style={s.txt}>Aún no hay datos. Empieza con «Fijar total»: escribe cuánto llevas (puede ser 0).</Text>}

      <Seccion t="Siguiente paso" />
      <Text style={s.txt}>Un pendiente vinculado te recuerda avanzar. Completarlo no mueve la meta.</Text>
      <Boton tono="linea" t="Crear siguiente paso" prueba="crear-paso" fn={() => a.abrir({ tipo: "nueva", meta: m.id })} />
      {vinculadas.map((f) => (
        <Fila key={f.id} titulo={f.titulo} detalle={detalleDeFicha(f, a.avisos[f.id], marco)} hecha={!!f.hecha} alMarcar={() => a.orden({ tipo: f.hecha ? "abrir" : "cerrar", id: f.id })} alAbrir={() => a.abrir({ tipo: "ficha", id: f.id })} />
      ))}

      <Seccion t={`Lecturas · ${serie.length}`} />
      {corrigiendo && (
        <View style={s.propuesta}>
          <Text style={s.marca}>Corregir lectura</Text>
          <Text style={s.txt}>La lectura original no se borra: queda marcada como corregida.</Text>
          <Campo nombre="Cantidad correcta" testID="corregir-cantidad" placeholder={corrigiendo.modo === "total" ? "Total correcto" : "Cantidad correcta"} keyboardType="number-pad" value={texto} onChangeText={ponerTexto} />
          {!!error && <Nota tono="error" t={error} />}
          <Boton t="Guardar corrección" prueba="corregir-guardar" fn={() => aplicarCorreccion(corrigiendo.modo === "total" ? "total" : "incremento")} />
          <Boton tono="peligro" t="Anular esta lectura" fn={() => aplicarCorreccion("anulada")} />
          <Boton tono="linea" t="No corregir" fn={() => { corregir(null); ponerError(""); }} />
        </View>
      )}
      <View style={s.panel} testID="lecturas">
        {serie.map((p) => (
          <Renglon key={p.original.id} p={p} meta={m} alCorregir={(l) => { ponerTexto(String(l.cantidad ?? l.valor)); ponerError(""); corregir(l); }} />
        ))}
        {!serie.length && <Text style={s.txt}>Sin lecturas todavía.</Text>}
      </View>
    </>
  );
}
