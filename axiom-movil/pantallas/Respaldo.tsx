// Respaldo: un archivo cifrado con todo lo guardado, que la persona pone donde quiera, y el camino de regreso.
// Nemi no sube nada a ningún lado: solo escribe el archivo en la carpeta elegida y lee el que se le entregue.
import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { textoDeInstanteCompleto, marcaDeArchivo } from "../dominio/fechas";
import { esErrorDeAxiom } from "../datos/base";
import { cuentaDe, estaVacia, leerContenido, type Contenido, type Cuenta } from "../datos/respaldo";
import { abrir, cerrar, claveSuficiente, esErrorDeCofre, leerSobre, CLAVE_MINIMA } from "../nucleo/cofre";
import { DIAS_ENTRE_RESPALDOS, nombreDeCarpeta, proximoRespaldo, TEXTO_DE_FALLO } from "../nucleo/respaldoAuto";
import { borrarClaveDeRespaldo, guardarClaveDeRespaldo, leerClaveDeRespaldo } from "../nativo/secreto";
import { azar, elegirArchivo, elegirCarpeta, guardarArchivo, DONDE_QUEDA } from "../nativo/archivos";
import { ahora as leerReloj } from "../nativo/reloj";
import { Barra, Boton, Campo, Chip, Encabezado, Interruptor, Nota, Seccion } from "../interfaz/piezas";
import { useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

type Aviso = { t: string; tono: "info" | "alerta" | "error" } | null;

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** «12 pendientes, 3 hechos, 2 metas y 5 avances», sin lo que está en cero. */
export function textoDeCuenta(c: Cuenta): string {
  const partes = [
    c.pendientes ? plural(c.pendientes, "pendiente", "pendientes") : "",
    c.hechos ? plural(c.hechos, "hecho", "hechos") : "",
    c.cancelados ? plural(c.cancelados, "cancelado", "cancelados") : "",
    c.metas ? plural(c.metas, "meta", "metas") : "",
    c.avances ? plural(c.avances, "avance", "avances") : "",
    c.habitos ? plural(c.habitos, "hábito", "hábitos") : "",
    c.notas ? plural(c.notas, "nota", "notas") : "",
    c.papeles ? plural(c.papeles, "papel", "papeles") : "",
    c.recuerdos ? plural(c.recuerdos, "recuerdo", "recuerdos") : "",
  ].filter(Boolean);
  if (!partes.length) return "nada todavía";
  return partes.length === 1 ? partes[0]! : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

const mensajeDe = (e: unknown, otro: string): string => (esErrorDeCofre(e) || esErrorDeAxiom(e) ? e.message : otro);

export function Respaldo() {
  const { s } = useTema();
  const a = useAxiom();
  // Se cuenta una vez por cambio en los datos, no en cada tecla de la contraseña.
  const aqui = useMemo(() => cuentaDe(a.exportar()), [a.datos]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Crear ---
  const [clave, ponerClave] = useState("");
  const [repite, ponerRepite] = useState("");
  const [visible, ponerVisible] = useState(false);
  const [paso, ponerPaso] = useState<"forma" | "cifrando" | "sin_guardar" | "listo">("forma");
  const [avance, ponerAvance] = useState(0);
  const [archivo, ponerArchivo] = useState<{ nombre: string; texto: string } | null>(null);
  const [aviso, ponerAviso] = useState<Aviso>(null);

  async function guardar(x: { nombre: string; texto: string }) {
    const r = await guardarArchivo(x.nombre, x.texto);
    if (r.ok) {
      a.ajustar("ultimoRespaldo", leerReloj());
      ponerArchivo({ nombre: r.nombre, texto: "" });
      ponerClave("");
      ponerRepite("");
      ponerAviso(null);
      return ponerPaso("listo");
    }
    ponerPaso("sin_guardar");
    ponerAviso({ t: r.motivo === "cancelado" ? "No elegiste dónde guardarlo. El respaldo todavía no existe fuera de la app." : "No se pudo escribir ahí. Elige otra carpeta.", tono: "alerta" });
  }

  async function crear() {
    if (!claveSuficiente(clave)) return ponerAviso({ t: `La contraseña necesita al menos ${CLAVE_MINIMA} letras o números.`, tono: "error" });
    if (clave !== repite) return ponerAviso({ t: "Las dos contraseñas no son iguales.", tono: "error" });
    ponerAviso(null);
    ponerAvance(0);
    ponerPaso("cifrando");
    try {
      const instante = leerReloj();
      const original = JSON.stringify(a.exportar());
      const texto = await cerrar(original, clave, azar, instante, (f) => ponerAvance(Math.round(f * 50)));
      // Antes de entregarlo se vuelve a abrir con la misma contraseña: si no regresa idéntico, no se entrega.
      const vuelta = await abrir(texto, clave, (f) => ponerAvance(50 + Math.round(f * 50)));
      if (vuelta.texto !== original) throw new Error("no coincide");
      const nuevo = { nombre: `nemi-respaldo-${marcaDeArchivo(instante, a.zona)}.nemi`, texto };
      ponerArchivo(nuevo);
      await guardar(nuevo);
    } catch (e) {
      ponerPaso("forma");
      ponerAviso({ t: mensajeDe(e, "No se pudo crear el respaldo. Tus datos siguen intactos en el teléfono."), tono: "error" });
    }
  }

  // --- Automático, cada semana ---
  const [claveAuto, ponerClaveAuto] = useState("");
  const [repiteAuto, ponerRepiteAuto] = useState("");
  const [armando, armar] = useState(false);
  const [trabajando, trabajar] = useState(false);
  const [avisoAuto, ponerAvisoAuto] = useState<Aviso>(null);
  const autoListo = a.ajustes.respaldoAuto && !!a.ajustes.carpetaDeRespaldo && leerClaveDeRespaldo() !== null;

  /** Crea el respaldo ahora mismo en la carpeta elegida y dice cómo quedó. */
  async function respaldarYa(alEncender = false) {
    trabajar(true);
    const r = await a.respaldarSolo();
    trabajar(false);
    if (r.ok) ponerAvisoAuto({ t: `${alEncender ? "Encendido. El primero ya quedó" : "Listo. Quedó"} guardado y comprobado: ${r.nombre}`, tono: "info" });
    else ponerAvisoAuto({ t: TEXTO_DE_FALLO[r.fallo], tono: "alerta" });
  }

  async function encender() {
    if (!claveSuficiente(claveAuto)) return ponerAvisoAuto({ t: `La contraseña necesita al menos ${CLAVE_MINIMA} letras o números.`, tono: "error" });
    if (claveAuto !== repiteAuto) return ponerAvisoAuto({ t: "Las dos contraseñas no son iguales.", tono: "error" });
    ponerAvisoAuto(null);
    const carpeta = await elegirCarpeta();
    if (!carpeta.ok) return ponerAvisoAuto({ t: carpeta.motivo === "cancelado" ? "No elegiste la carpeta. El respaldo automático sigue apagado." : "No se pudo usar esa carpeta. Elige otra.", tono: "alerta" });
    if (!guardarClaveDeRespaldo(claveAuto)) return ponerAvisoAuto({ t: "El teléfono no dejó guardar la contraseña en su almacén seguro. El respaldo automático sigue apagado.", tono: "error" });
    a.ajustar("carpetaDeRespaldo", carpeta.direccion);
    a.ajustar("intentoDeRespaldo", "");
    a.ajustar("falloDeRespaldo", "");
    a.ajustar("respaldoAuto", true);
    ponerClaveAuto("");
    ponerRepiteAuto("");
    armar(false);
    // El primero se crea en este momento, para ver que la carpeta y la contraseña funcionan.
    await respaldarYa(true);
  }

  async function cambiarCarpeta() {
    const carpeta = await elegirCarpeta();
    if (!carpeta.ok) return;
    a.ajustar("carpetaDeRespaldo", carpeta.direccion);
    a.ajustar("intentoDeRespaldo", "");
    a.ajustar("falloDeRespaldo", "");
    ponerAvisoAuto({ t: `Desde ahora se guarda en ${nombreDeCarpeta(carpeta.direccion)}. Los respaldos anteriores siguen donde estaban.`, tono: "info" });
  }

  async function apagar() {
    await borrarClaveDeRespaldo();
    a.ajustar("respaldoAuto", false);
    armar(false);
    ponerAvisoAuto({ t: "Apagado. La contraseña se quitó de este teléfono. Los archivos que ya se crearon siguen en su carpeta.", tono: "info" });
  }

  // --- Restaurar ---
  const [elegido, ponerElegido] = useState<{ nombre: string; texto: string; creado: string } | null>(null);
  const [claveDeAbrir, ponerClaveDeAbrir] = useState("");
  const [abriendo, ponerAbriendo] = useState<number | null>(null);
  const [abierto, ponerAbierto] = useState<Contenido | null>(null);
  const [avisoDeAbrir, ponerAvisoDeAbrir] = useState<Aviso>(null);

  async function elegir() {
    ponerAvisoDeAbrir(null);
    const r = await elegirArchivo();
    if (!r.ok) {
      if (r.motivo !== "cancelado") ponerAvisoDeAbrir({ t: r.motivo === "grande" ? "Ese archivo es demasiado grande para ser un respaldo de Nemi." : "No se pudo leer ese archivo.", tono: "error" });
      return;
    }
    try {
      const sobre = leerSobre(r.texto);
      ponerAbierto(null);
      ponerClaveDeAbrir("");
      ponerElegido({ nombre: r.nombre, texto: r.texto, creado: sobre.creado });
    } catch (e) {
      ponerElegido(null);
      ponerAvisoDeAbrir({ t: mensajeDe(e, "No se pudo leer ese archivo."), tono: "error" });
    }
  }

  async function abrirElegido() {
    if (!elegido) return;
    ponerAvisoDeAbrir(null);
    ponerAbriendo(0);
    try {
      const { texto } = await abrir(elegido.texto, claveDeAbrir, (f) => ponerAbriendo(Math.round(f * 100)));
      ponerAbierto(leerContenido(texto));
      ponerClaveDeAbrir("");
    } catch (e) {
      ponerAvisoDeAbrir({ t: mensajeDe(e, "No se pudo abrir el respaldo."), tono: "error" });
    } finally {
      ponerAbriendo(null);
    }
  }

  function restaurar() {
    if (!abierto) return;
    const r = a.restaurar(abierto);
    if (!r.ok) return ponerAvisoDeAbrir({ t: r.error, tono: "error" });
    const habia = !estaVacia(cuentaDe(r.previo));
    a.ir("Hoy");
    a.decir({
      texto: `Respaldo restaurado · ${textoDeCuenta(cuentaDe(abierto))}`,
      tono: "ok",
      // Lo que había antes de restaurar se puede recuperar mientras este mensaje siga en pantalla.
      fijo: habia,
      accion: habia
        ? {
            t: "Deshacer",
            fn: () => {
              const d = a.restaurar(r.previo);
              a.decir(d.ok ? { texto: "Volvió lo que tenías antes de restaurar.", tono: "ok" } : { texto: d.error, tono: "error" });
            },
          }
        : undefined,
    });
  }

  const ocupado = paso === "cifrando" || abriendo !== null;
  const hayAlgoAqui = !estaVacia(aqui);
  return (
    <>
      <Encabezado titulo="Respaldo" atras={a.cerrar} />
      <Text style={s.txt}>
        Un respaldo es un archivo cifrado con todo lo que tienes en Nemi. Tú decides dónde ponerlo; Nemi no lo sube a ningún lado.
      </Text>
      <Text testID="respaldo-ultimo" style={s.fuerte}>
        {a.ajustes.ultimoRespaldo ? `Último respaldo creado aquí: ${textoDeInstanteCompleto(a.ajustes.ultimoRespaldo, a.zona)}.` : "Todavía no has creado ningún respaldo en este teléfono."}
      </Text>

      <Seccion t="Automático, cada semana" />
      <View style={s.panel} testID="respaldo-auto">
        <Interruptor
          titulo="Respaldo automático cada semana"
          detalle={autoListo ? `Encendido. Se guarda en ${nombreDeCarpeta(a.ajustes.carpetaDeRespaldo)}.` : "Eliges una carpeta y una contraseña una sola vez. Después Nemi deja ahí un archivo cifrado nuevo cada 7 días, al abrir la app."}
          valor={autoListo || armando}
          prueba="respaldo-auto-interruptor"
          alCambiar={(v) => (v ? armar(true) : void apagar())}
        />
        {a.ajustes.respaldoAuto && !autoListo && !armando && <Nota tono="alerta" t={TEXTO_DE_FALLO[a.ajustes.carpetaDeRespaldo ? "clave" : "carpeta"]} />}
        {autoListo && (
          <>
            <Text testID="respaldo-auto-proximo" style={s.txt}>
              {(() => {
                const proximo = proximoRespaldo(a.ajustes.ultimoRespaldo);
                return !proximo || proximo <= a.ahora ? "El siguiente se crea la próxima vez que abras Nemi." : `El siguiente toca a partir del ${textoDeInstanteCompleto(proximo, a.zona)}, cuando abras Nemi.`;
              })()}
            </Text>
            {!!a.ajustes.falloDeRespaldo && <Nota tono="alerta" t={TEXTO_DE_FALLO[a.ajustes.falloDeRespaldo]} />}
            <Boton t={trabajando ? "Creando el respaldo…" : "Respaldar ahora"} tono="secundario" prueba="respaldo-auto-ahora" apagado={trabajando} fn={() => void respaldarYa()} />
            <Boton t="Cambiar la carpeta" tono="linea" prueba="respaldo-auto-carpeta" apagado={trabajando} fn={() => void cambiarCarpeta()} />
          </>
        )}
        {armando && !autoListo && (
          <>
            <Campo nombre="Contraseña del respaldo automático" testID="respaldo-auto-clave" placeholder={`Contraseña (mínimo ${CLAVE_MINIMA})`} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} value={claveAuto} onChangeText={ponerClaveAuto} />
            <Campo nombre="Repite la contraseña" testID="respaldo-auto-clave2" placeholder="Repítela" secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} value={repiteAuto} onChangeText={ponerRepiteAuto} />
            <Nota tono="alerta" t="Apunta la contraseña en un lugar seguro: con ella se abren todos los respaldos automáticos. Queda guardada solo en el almacén seguro de este teléfono, para no pedírtela cada semana." />
            <Boton t="Elegir la carpeta y encender" prueba="respaldo-auto-encender" apagado={!claveAuto || !repiteAuto || trabajando} fn={() => void encender()} />
            <Boton t="No encender" tono="linea" fn={() => { armar(false); ponerAvisoAuto(null); }} />
          </>
        )}
        {trabajando && <Text style={s.txt}>Cifrando y comprobando que abre… tarda unos segundos.</Text>}
        {!!avisoAuto && <Nota tono={avisoAuto.tono === "info" ? undefined : avisoAuto.tono} t={avisoAuto.t} />}
        <Text style={s.txt}>Cada semana es un archivo nuevo; Nemi nunca borra los anteriores ni sube nada a internet. Si un día cambias de teléfono, copia esa carpeta a tu PC.</Text>
      </View>

      <Seccion t="Crear un respaldo" />
      {paso === "listo" && archivo ? (
        <View style={s.propuesta} testID="respaldo-listo">
          <Text style={s.marca}>Guardado y comprobado</Text>
          <Text style={s.h}>{archivo.nombre}</Text>
          <Text style={s.txt}>
            Quedó {DONDE_QUEDA}. Antes de entregarlo se volvió a abrir con tu contraseña para comprobar que funciona.{"\n"}Para llevarlo a tu PC: conecta el teléfono con el cable, abre esa carpeta desde la PC y copia el archivo.
          </Text>
          <Boton tono="linea" t="Crear otro respaldo" fn={() => ponerPaso("forma")} />
        </View>
      ) : (
        <View style={s.panel}>
          <Text style={s.txt}>Se guardará todo: {textoDeCuenta(aqui)}, con su historial completo.</Text>
          {paso === "sin_guardar" && archivo ? (
            <>
              <Text style={s.fuerte}>El archivo ya está cifrado. Falta guardarlo.</Text>
              <Boton t="Elegir dónde guardarlo" prueba="respaldo-guardar" fn={() => void guardar(archivo)} />
              <Boton tono="linea" t="Empezar de nuevo" fn={() => { ponerArchivo(null); ponerAviso(null); ponerPaso("forma"); }} />
            </>
          ) : (
            <>
              <Campo nombre="Contraseña del respaldo" testID="respaldo-clave" placeholder={`Contraseña (mínimo ${CLAVE_MINIMA})`} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} editable={!ocupado} value={clave} onChangeText={ponerClave} />
              <Campo nombre="Repite la contraseña" testID="respaldo-clave2" placeholder="Repítela" secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} editable={!ocupado} value={repite} onChangeText={ponerRepite} />
              <View style={s.envuelve}>
                <Chip t={visible ? "Ocultar lo que escribo" : "Ver lo que escribo"} activo={visible} fn={() => ponerVisible(!visible)} />
              </View>
              <Nota tono="alerta" t="Apunta la contraseña en un lugar seguro. Si la olvidas, nadie puede abrir el respaldo: ni tú, ni yo." />
              {paso === "cifrando" ? (
                <View style={{ gap: 6 }} testID="respaldo-avance">
                  <Text style={s.fuerte}>{avance < 50 ? "Cifrando…" : "Comprobando que abre…"} {avance} %</Text>
                  <Barra p={avance} nombre="Avance del respaldo" />
                  <Text style={s.txt}>Tarda unos segundos a propósito: así es mucho más difícil adivinar la contraseña.</Text>
                </View>
              ) : (
                <Boton t="Crear archivo cifrado" prueba="respaldo-crear" apagado={ocupado || !clave || !repite} fn={() => void crear()} />
              )}
            </>
          )}
        </View>
      )}
      {aviso && <Nota tono={aviso.tono} t={aviso.t} />}

      <Seccion t="Restaurar desde un respaldo" />
      <View style={s.panel}>
        <Text style={s.txt}>Sirve al cambiar de teléfono o si desinstalaste la app. Trae de vuelta pendientes, metas, hábitos, notas, papeles, recuerdos e historial. La llave de Claude no viaja en el respaldo: se vuelve a escribir.</Text>
        {!elegido && <Boton tono="secundario" t="Elegir el archivo de respaldo" prueba="respaldo-elegir" apagado={ocupado} fn={() => void elegir()} />}
        {elegido && !abierto && (
          <>
            <Text style={s.fuerte}>{elegido.nombre}</Text>
            <Text style={s.txt}>Creado el {textoDeInstanteCompleto(elegido.creado, a.zona)}.</Text>
            <Campo nombre="Contraseña de ese respaldo" testID="respaldo-clave-abrir" placeholder="Su contraseña" secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!ocupado} value={claveDeAbrir} onChangeText={ponerClaveDeAbrir} />
            {abriendo !== null ? (
              <View style={{ gap: 6 }}>
                <Text style={s.fuerte}>Abriendo… {abriendo} %</Text>
                <Barra p={abriendo} nombre="Avance al abrir el respaldo" />
              </View>
            ) : (
              <Boton t="Abrir" prueba="respaldo-abrir" apagado={!claveDeAbrir} fn={() => void abrirElegido()} />
            )}
            <Boton tono="linea" t="Elegir otro archivo" apagado={ocupado} fn={() => { ponerElegido(null); ponerAvisoDeAbrir(null); }} />
          </>
        )}
        {elegido && abierto && (
          <View style={{ gap: 10 }} testID="respaldo-resumen">
            <Text style={s.marca}>Antes de restaurar</Text>
            <Text style={s.fuerte}>En el respaldo ({textoDeInstanteCompleto(abierto.creado, a.zona)}):</Text>
            <Text style={s.txt}>{textoDeCuenta(cuentaDe(abierto))}.</Text>
            <Text style={s.fuerte}>En este teléfono ahora:</Text>
            <Text style={s.txt}>{textoDeCuenta(aqui)}.</Text>
            {hayAlgoAqui && <Nota tono="alerta" t="Restaurar cambia todo lo de este teléfono por lo del respaldo. No se mezclan. Si quieres conservar lo de aquí, primero crea un respaldo arriba." />}
            <Boton tono={hayAlgoAqui ? "peligro" : "principal"} t={hayAlgoAqui ? "Reemplazar lo de este teléfono" : "Restaurar"} prueba="respaldo-restaurar" fn={restaurar} />
            <Boton tono="linea" t="No restaurar" fn={() => { ponerAbierto(null); ponerElegido(null); }} />
          </View>
        )}
      </View>
      {avisoDeAbrir && <Nota tono={avisoDeAbrir.tono} t={avisoDeAbrir.t} />}
    </>
  );
}
