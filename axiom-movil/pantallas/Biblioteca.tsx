// La Biblioteca: los papeles que guardas para preguntarle después al compañero (pólizas, recibos, contratos, recetas).
// Un texto se guarda tal cual, dentro del teléfono. Un PDF o una foto hay que leerlos con Claude, por internet: antes de
// mandar cada uno, Nemi dice qué sale del teléfono y espera tu sí. Borrar un papel lo borra de verdad.
import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { FileText } from "lucide-react-native";
import type { Papel } from "../datos/base";
import { anotarActividad } from "../datos/charla";
import { papelesArchivados, papelPorId, trozosDe } from "../datos/consultas";
import { disponibleDeClaude } from "../datos/platica";
import { textoPlano } from "../dominio/texto";
import { AVISO_DE_ORDENES, traeOrdenes } from "../nucleo/guardian";
import { CERTEZA_DE_LECTURA, paginasLeidas } from "../nucleo/instrucciones";
import { NOMBRE_DE_NIVEL, nivelDe } from "../nucleo/memoria";
import { costoEnMicros, costoEstimado, modeloPara, textoDeMicros, TIEMPO_DE_LECTURA_MS } from "../nucleo/modelos";
import { CAUSA_DE_FALLA } from "../nucleo/orquesta";
import { textoDe } from "../nucleo/peticion";
import { cuando, mayuscula } from "../nucleo/textos";
import { leerConClaude } from "../nativo/claude";
import { elegirPapel, type PapelElegido } from "../nativo/papeles";
import { nuevaClave } from "../nativo/reloj";
import { Boton, Campo, Chip, Encabezado, Nota, Seccion } from "../interfaz/piezas";
import { F, letra, useTema } from "../interfaz/tema";
import { useAxiom, useClave } from "../interfaz/tienda";

const CLASE: Record<Papel["clase"], string> = { texto: "Texto", archivo: "Archivo de texto", foto: "Foto", pdf: "PDF" };
const paginasDichas = (n: number): string => (n === 1 ? "1 página" : `${n} páginas`);

/** «PDF · 2 páginas · leído con Claude». */
export const resumenDePapel = (p: Papel): string => `${CLASE[p.clase]} · ${paginasDichas(p.paginas)}${p.lector === "claude" ? " · leído con Claude" : ""}`;

export function Papeles() {
  const { color, s } = useTema();
  const a = useAxiom();
  const [busca, ponerBusca] = useState("");
  const [verArchivados, ponerVerArchivados] = useState(false);
  const archivados = useMemo(() => (verArchivados ? papelesArchivados(a.base) : []), [a.base, a.datos, verArchivados]);
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };
  const q = textoPlano(busca).trim();
  const papeles = a.datos.papeles;
  const visibles = q ? papeles.filter((p) => textoPlano(p.titulo).includes(q)) : papeles;

  const fila = (p: Papel) => (
    <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.titulo}. ${resumenDePapel(p)}. Abrir`} testID="papel" onPress={() => a.abrir({ tipo: "papel", id: p.id })} style={({ pressed }) => [s.renglon, { gap: 12, paddingVertical: 10, opacity: pressed ? 0.6 : 1 }]}>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: color.acentoSuave, alignItems: "center", justifyContent: "center" }}>
        <FileText size={20} color={color.acento} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={2} style={s.fuerte}>
          {p.titulo}
        </Text>
        <Text style={s.txt}>
          {resumenDePapel(p)} · {cuando(p.creado, marco)}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <>
      <Boton t="Guardar un papel" prueba="papel-nuevo" fn={() => a.abrir({ tipo: "papel_nuevo" })} />
      <Text style={s.txt}>Guarda aquí tus pólizas, recibos, contratos o recetas. Después pregúntale a tu compañero: «¿cuándo vence mi póliza?». Te contesta y te enseña la página.</Text>

      <Seccion t={`Mis papeles · ${papeles.length}`} />
      {papeles.length > 4 && <Campo nombre="Buscar en mis papeles" testID="papel-buscar" placeholder="Buscar por nombre" autoCapitalize="none" value={busca} onChangeText={ponerBusca} />}
      {visibles.map(fila)}
      {!papeles.length && <Text style={s.txt}>Aún no guardas ningún papel.</Text>}
      {!!papeles.length && !visibles.length && <Text style={s.txt}>Ningún papel se llama así.</Text>}

      <Boton tono="linea" t={verArchivados ? "Ocultar archivados" : "Ver papeles archivados"} prueba="papeles-archivados" fn={() => ponerVerArchivados(!verArchivados)} />
      {verArchivados && archivados.map(fila)}
      {verArchivados && !archivados.length && <Text style={s.txt}>No has archivado ningún papel.</Text>}
    </>
  );
}

export function DetalleDePapel({ id, pagina }: { id: string; pagina?: number | null }) {
  const { color, s } = useTema();
  const a = useAxiom();
  const p = useMemo(() => papelPorId(a.base, id), [a.base, a.datos, id]);
  const paginas = useMemo(() => {
    const porPagina = new Map<number, string[]>();
    for (const t of p ? trozosDe(a.base, id) : []) porPagina.set(t.pagina, [...(porPagina.get(t.pagina) ?? []), t.texto]);
    return [...porPagina.entries()].sort((x, y) => x[0] - y[0]);
  }, [a.base, a.datos, id, p]);
  const [titulo, ponerTitulo] = useState<string | null>(null);
  const [borrando, ponerBorrando] = useState(false);
  if (!p)
    return (
      <>
        <Encabezado titulo="Papel" atras={a.cerrar} />
        <Nota t="Este papel ya no existe. Si lo borraste, su texto se borró de verdad." />
      </>
    );
  const nivel = nivelDe(p.certeza);
  const conOrdenes = paginas.some(([, trozos]) => traeOrdenes(trozos.join("\n")));
  const preguntar = (frase: string) => a.platicar(frase);
  return (
    <>
      <Encabezado titulo={p.titulo} atras={a.cerrar} />
      <Text testID="papel-resumen" style={s.txt}>
        {resumenDePapel(p)} · {cuando(p.creado, { hoy: a.hoy, zona: a.zona, ahora: a.ahora })}
        {p.archivado ? " · archivado" : ""}
      </Text>
      {nivel !== "verificado" && <Nota tono="alerta" t={`Lectura: ${NOMBRE_DE_NIVEL[nivel].toLowerCase()}. Salió de una imagen que no se leía del todo bien: lo que salga de este papel se te presenta como «Probable». Compáralo con el original.`} />}
      {conOrdenes && <Nota tono="alerta" t={AVISO_DE_ORDENES} />}

      {!p.archivado && (
        <>
          <Seccion t="Pregúntale a tu compañero" />
          <View style={s.envuelve}>
            <Chip t="¿Qué dice?" prueba="papel-que-dice" fn={() => preguntar(`¿Qué dice ${p.titulo}?`)} />
            <Chip t="Datos clave" prueba="papel-datos" fn={() => preguntar(`Datos clave de ${p.titulo}`)} />
            <Chip t="Sacar pendientes" prueba="papel-pendientes" fn={() => preguntar(`Saca los pendientes de ${p.titulo}`)} />
          </View>
        </>
      )}

      <Seccion t="Lo que dice" />
      {paginas.map(([n, trozos]) => (
        <View key={n} testID={`pagina-${n}`} style={[s.panel, pagina === n && { borderColor: color.acento, borderWidth: 2 }]}>
          <Text style={s.marca}>
            Página {n}
            {pagina === n ? " · de aquí salió la respuesta" : ""}
          </Text>
          <Text selectable style={{ color: color.tinta, fontSize: letra.apoyo, lineHeight: 22, fontFamily: F.regular }}>
            {trozos.join("\n")}
          </Text>
        </View>
      ))}

      <Seccion t="Este papel" />
      {titulo === null ? (
        <Boton tono="linea" t="Cambiarle el nombre" prueba="papel-renombrar" fn={() => ponerTitulo(p.titulo)} />
      ) : (
        <>
          <Campo nombre="Nombre del papel" testID="papel-titulo-nuevo" maxLength={120} value={titulo} onChangeText={ponerTitulo} />
          <Boton
            t="Guardar el nombre"
            prueba="papel-titulo-guardar"
            apagado={!titulo.trim()}
            fn={() => {
              if (a.orden({ tipo: "papel_titulo", id: p.id, version: p.version, titulo })) ponerTitulo(null);
            }}
          />
        </>
      )}
      <Boton
        tono="linea"
        t={p.archivado ? "Recuperar este papel" : "Archivar (no se borra)"}
        prueba="papel-archivar"
        fn={() => {
          const archivado = !p.archivado;
          if (!a.orden({ tipo: "papel_archivar", id: p.id, archivado })) return;
          a.decir({ texto: archivado ? "Papel archivado. Ya no se usa para contestar, pero no se borró." : "Papel recuperado", tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "papel_archivar", id: p.id, archivado: !archivado }) } });
        }}
      />
      {!borrando ? (
        <Boton tono="linea" t="Borrar para siempre" prueba="papel-borrar" fn={() => ponerBorrando(true)} />
      ) : (
        <View style={[s.panel, { borderColor: color.rojo }]}>
          <Text style={s.fuerte}>¿Borrar «{p.titulo}» para siempre?</Text>
          <Text style={s.txt}>Se borra su texto, lo que tu compañero aprendió de él y lo que platicaron sobre él. Esto no se puede deshacer. Los pendientes que ya aprobaste se quedan.</Text>
          <Boton
            tono="peligro"
            t="Sí, borrarlo para siempre"
            prueba="papel-borrar-si"
            fn={() => {
              if (!a.orden({ tipo: "papel_borrar", id: p.id })) return;
              a.cerrar();
              a.decir({ texto: "Papel borrado. Su texto ya no existe en este teléfono.", tono: "ok" });
            }}
          />
          <Boton tono="linea" t="No borrar" prueba="papel-borrar-no" fn={() => ponerBorrando(false)} />
        </View>
      )}
    </>
  );
}

type Leido = { paginas: string[]; certeza: number; ilegibles: number; incompleto: boolean };
const tamano = (bytes: number): string => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const sinExtension = (nombre: string): string => mayuscula(nombre.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_-]+/g, " ").trim()).slice(0, 120);

export function NuevoPapel() {
  const { color, s } = useTema();
  const a = useAxiom();
  const [clave] = useClave();
  const [titulo, ponerTitulo] = useState("");
  const [texto, ponerTexto] = useState("");
  const [deArchivo, ponerDeArchivo] = useState(false);
  const [elegido, ponerElegido] = useState<Extract<PapelElegido, { ok: true; clase: "pdf" | "foto" }> | null>(null);
  const [leido, ponerLeido] = useState<Leido | null>(null);
  const [leyendo, ponerLeyendo] = useState(false);
  const [error, ponerError] = useState("");

  const modelo = modeloPara("leer", a.ajustes.modeloDeClaude);
  const estimado = elegido ? costoEstimado(modelo, { paginas: elegido.clase === "pdf" ? Math.max(1, Math.round(elegido.bytes / 90_000)) : 1, salida: 1500 }) : 0;

  async function elegir() {
    ponerError("");
    const r = await elegirPapel();
    if (!r.ok) {
      if (r.motivo === "grande") ponerError("Ese archivo es demasiado grande. Prueba con una foto de una sola hoja o con un PDF de menos de 12 MB.");
      else if (r.motivo === "desconocido") ponerError("Nemi lee archivos de texto, PDF y fotos. Ese archivo es de otra clase.");
      else if (r.motivo === "error") ponerError("No se pudo abrir ese archivo.");
      return;
    }
    if (!titulo.trim()) ponerTitulo(sinExtension(r.nombre));
    ponerLeido(null);
    if (r.clase === "texto") {
      ponerElegido(null);
      ponerTexto(r.texto);
      ponerDeArchivo(true);
    } else {
      ponerElegido(r);
      ponerTexto("");
    }
  }

  async function mandarALeer() {
    if (!elegido || leyendo) return;
    ponerError("");
    if (disponibleDeClaude(a.base, a.ahora, a.zona).disponible < estimado) return ponerError("Ya no alcanza el tope del mes que pusiste para Claude. Puedes subirlo en Ajustes de Claude, o escribir aquí lo importante del papel.");
    ponerLeyendo(true);
    const paso = nuevaClave();
    // Queda anotado que la persona aprobó mandar este papel, antes de mandarlo.
    anotarActividad(a.base, `permiso:${paso}`, "permiso", { que: elegido.clase, nombre: titulo.trim() || elegido.nombre, bytes: elegido.bytes }, 0, a.ahora);
    const r = await leerConClaude(elegido.archivo, modelo, TIEMPO_DE_LECTURA_MS);
    ponerLeyendo(false);
    if (!r.ok) {
      anotarActividad(a.base, `leer:${paso}`, "claude_fallo", { que: "leer", falla: r.motivo }, 0, a.ahora);
      a.refrescar();
      return ponerError(CAUSA_DE_FALLA[r.motivo] + " El papel no se leyó. Puedes intentar otra vez o escribir lo importante.");
    }
    const micros = costoEnMicros(modelo, r.uso);
    const dicho = textoDe(r.bloques);
    const lectura = paginasLeidas(dicho);
    anotarActividad(a.base, `leer:${paso}`, "papel_leido", { que: elegido.clase, modelo, paginas: lectura.paginas.length }, micros, a.ahora);
    a.refrescar();
    if (r.paro === "refusal" || !lectura.paginas.length) return ponerError("Claude no pudo leer ese papel. Prueba con una foto más clara o escribe aquí lo importante.");
    const incompleto = r.paro === "max_tokens";
    ponerLeido({ ...lectura, certeza: incompleto ? Math.min(lectura.certeza, CERTEZA_DE_LECTURA.media) : lectura.certeza, incompleto });
  }

  function guardar() {
    ponerError("");
    const nombre = titulo.trim();
    if (!nombre) return ponerError("Ponle un nombre al papel, por ejemplo: Póliza del auto.");
    const orden = leido && elegido ? ({ tipo: "papel", titulo: nombre, clase: elegido.clase, lector: "claude", paginas: leido.paginas, certeza: leido.certeza, dia: a.hoy, origen: "teclado" } as const) : ({ tipo: "papel", titulo: nombre, clase: deArchivo ? "archivo" : "texto", lector: "telefono", paginas: texto.split("\f"), certeza: deArchivo ? 9500 : 10000, dia: a.hoy, origen: "teclado" } as const);
    const i = a.intentar(orden, clave);
    if (!i.ok) return ponerError(i.error.message);
    a.cerrar();
    a.abrir({ tipo: "papel", id: clave });
    a.decir({ texto: "Papel guardado en tu Biblioteca", tono: "ok" });
  }

  const nivel = leido ? nivelDe(leido.certeza) : null;
  return (
    <>
      <Encabezado titulo="Guardar un papel" atras={a.cerrar} />
      <Campo nombre="Nombre del papel" testID="papel-titulo" maxLength={120} placeholder="Nombre, por ejemplo: Póliza del auto" value={titulo} onChangeText={ponerTitulo} />

      {!elegido && (
        <>
          <Campo
            nombre="Texto del papel"
            testID="papel-texto"
            style={{ minHeight: 140, textAlignVertical: "top" }}
            multiline
            placeholder="Pega o escribe aquí lo que dice el papel"
            value={texto}
            onChangeText={(t) => {
              ponerTexto(t);
              if (!t) ponerDeArchivo(false);
            }}
          />
          <Text style={s.txt}>Lo que pegues o escribas se guarda dentro de tu teléfono. No sale a ningún lado.</Text>
          <Boton t="Guardar en mi Biblioteca" prueba="papel-guardar" apagado={!texto.trim()} fn={guardar} />
          <Boton tono="linea" t="Elegir un archivo, un PDF o una foto" prueba="papel-elegir" fn={() => void elegir()} />
        </>
      )}

      {!!elegido && !leido && (
        <View testID="permiso-de-lectura" style={[s.propuesta, { gap: 12 }]}>
          <Text style={s.marca}>Antes de mandarlo</Text>
          <Text style={s.fuerte}>
            Para leer {elegido.clase === "pdf" ? "este PDF" : "esta foto"} hay que mandar{elegido.clase === "pdf" ? "lo" : "la"} a Claude por internet.
          </Text>
          <Text style={s.txt}>
            Sale de tu teléfono: el archivo «{elegido.nombre}» ({tamano(elegido.bytes)}). Lo recibe Anthropic, la empresa que hace Claude, solo para copiarlo a texto. El texto regresa y se guarda aquí, cifrado. Costo aproximado: {textoDeMicros(estimado)}.
          </Text>
          {!a.claudeListo ? (
            <>
              <Nota tono="alerta" t={a.hayInternet ? "Para leer fotos y PDF primero hay que encender Claude y poner tu llave." : "Este Nemi se instaló sin permiso de internet, así que no puede leer fotos ni PDF. Puedes escribir aquí lo importante del papel."} />
              {a.hayInternet && <Boton t="Ir a Ajustes de Claude" prueba="permiso-ir-a-claude" fn={() => a.abrir({ tipo: "claude" })} />}
            </>
          ) : (
            <Boton t={leyendo ? "Leyendo…" : "Sí, mandarlo a leer"} prueba="permiso-si" apagado={leyendo} fn={() => void mandarALeer()} />
          )}
          <Boton tono="linea" t="No mandarlo" prueba="permiso-no" apagado={leyendo} fn={() => ponerElegido(null)} />
        </View>
      )}

      {!!leido && !!elegido && (
        <>
          <Seccion t={`Esto se leyó · ${paginasDichas(leido.paginas.length)}`} />
          {nivel !== "verificado" && <Nota tono="alerta" t={leido.incompleto ? "El papel es largo y solo se leyó una parte. Lo que salga de él se te presentará como «Probable»." : "La imagen no se leía del todo bien. Lo que salga de este papel se te presentará como «Probable», nunca como verificado."} />}
          {leido.paginas.some(traeOrdenes) && <Nota tono="alerta" t={AVISO_DE_ORDENES} />}
          {leido.paginas.map((p, i) => (
            <View key={i} style={s.panel} testID="pagina-leida">
              <Text style={s.marca}>Página {i + 1}</Text>
              <Text style={{ color: color.tinta, fontSize: letra.apoyo, lineHeight: 22, fontFamily: F.regular }}>{p}</Text>
            </View>
          ))}
          <Boton t="Guardar en mi Biblioteca" prueba="papel-guardar" fn={guardar} />
          <Boton tono="linea" t="No guardarlo" prueba="papel-descartar" fn={() => (ponerLeido(null), ponerElegido(null))} />
        </>
      )}
      {!!error && <Nota tono="error" t={error} />}
    </>
  );
}
