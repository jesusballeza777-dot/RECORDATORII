// Ajustes, búsqueda y pendientes cancelados.
import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { buscar, canceladas, MAXIMO_DE_BUSQUEDA, MAXIMO_DE_CANCELADAS } from "../datos/consultas";
import { versionDe } from "../datos/migraciones";
import { permisoDeAvisos, type PermisoDeAvisos } from "../nativo/avisos";
import { diasEntre } from "../dominio/fechas";
import { estadoDeFicha, textoDeDiaCorto, VERSION_DE_AXIOM } from "../nucleo/textos";
import type { Ficha } from "../datos/base";
import { Boton, Campo, Encabezado, Fila, Interruptor, Nota, Opciones, Seccion } from "../interfaz/piezas";
import { leerLlegada, resumenDeLlegada } from "../nucleo/llegada";
import { useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";
import { variante } from "../nativo/diagnostico";

/** El Muestrario es una pantalla interna: solo la ofrecen la variante de desarrollo y la vista previa del navegador. */
const esDePrueba = ["desarrollo", "vista previa"].includes(variante());

/** Cada cuántos días se recuerda hacer un respaldo. Lo eligió la persona: una vez por semana. */
export const DIAS_ENTRE_RESPALDOS = 7;

const PERMISO: Record<PermisoDeAvisos, string> = {
  concedido: "Los avisos están permitidos en este teléfono.",
  sin_preguntar: "Aún no se pide permiso para avisos. Se pedirá cuando guardes tu primer aviso.",
  denegado: "Los avisos están bloqueados para Nemi. Tus tareas se guardan igual, pero no sonarán. Actívalos en los ajustes del teléfono.",
};

type Repaso = "" | "21:00" | "21:30" | "22:00";
const REPASOS: readonly { v: Repaso; t: string }[] = [
  { v: "", t: "Apagado" },
  { v: "21:00", t: "9:00 pm" },
  { v: "21:30", t: "9:30 pm" },
  { v: "22:00", t: "10:00 pm" },
];

export function Ajustes() {
  const { s } = useTema();
  const a = useAxiom();
  const [permiso, ponerPermiso] = useState<PermisoDeAvisos | null>(null);
  useEffect(() => {
    void permisoDeAvisos().then(ponerPermiso, () => ponerPermiso(null));
  }, [a.avisos]);
  const fallidos = Object.values(a.avisos).filter((x) => x.estado === "fallo").length;
  // El recordatorio de respaldar vive solo aquí, y solo cuando ya hay algo que perder: no persigue a nadie por la app.
  const diasSinRespaldo = a.ajustes.ultimoRespaldo ? diasEntre(a.ajustes.ultimoRespaldo, a.ahora) : null;
  const sinRespaldo = a.datos.fichas.length + a.datos.metas.length + a.datos.habitos.length + a.datos.apuntes.length + a.datos.papeles.length + a.datos.recuerdos.length >= 5 && (diasSinRespaldo === null || diasSinRespaldo >= DIAS_ENTRE_RESPALDOS);
  return (
    <>
      <Encabezado titulo="Ajustes" atras={a.cerrar} />
      <Seccion t="Compañero y objetivos" />
      <Boton tono="linea" t="Mi compañero" prueba="abrir-companero" fn={() => a.abrir({ tipo: "companero" })} />
      <Boton tono="linea" t="Mi avance" prueba="abrir-avance" fn={() => a.abrir({ tipo: "avance" })} />
      <Interruptor prueba="ajuste-burbuja" titulo="Compañero flotante" detalle={a.ajustes.burbuja ? "Te acompaña en todas las pantallas y te dice algo cada vez que abres Nemi. Puedes arrastrarlo a donde no estorbe." : "Guardado. Lo sigues viendo en Hoy y en su pantalla."} valor={a.ajustes.burbuja} alCambiar={(v) => a.ajustar("burbuja", v)} />
      <Boton tono="linea" t="Elegir un objetivo nuevo" prueba="abrir-objetivos" fn={() => a.abrir({ tipo: "objetivos" })} />
      <Interruptor prueba="ajuste-sonidos" titulo="Sonidos cortos" detalle={a.ajustes.sonidos ? "Un sonido cortito al ganar un premio o subir de nivel. Usa el volumen de multimedia y no corta tu música." : "Sin sonidos. Nemi nunca vibra."} valor={a.ajustes.sonidos} alCambiar={(v) => a.ajustar("sonidos", v)} />
      <Text style={s.fuerte}>Repaso del día: «¿Cumpliste hoy?»</Text>
      <Opciones
        nombre="Hora del repaso del día"
        prueba="ajuste-repaso"
        valor={REPASOS.some((r) => r.v === a.ajustes.repaso) ? (a.ajustes.repaso as Repaso) : ""}
        alElegir={(v) => a.ajustar("repaso", v)}
        opciones={REPASOS}
      />
      <Text style={s.txt}>{a.ajustes.repaso ? `Un solo aviso a las ${a.ajustes.repaso}, y solo los días en que te queda algún objetivo por marcar. Tocarlo abre el repaso; el aviso nunca marca nada por ti.` : "Sin aviso de repaso. Puedes abrirlo tú desde «Mi compañero»."}</Text>
      <Seccion t="Asistente" />
      <Boton tono="secundario" t={a.claudeListo ? "Claude: encendido" : "Claude: conectar la inteligencia por internet"} prueba="abrir-claude" fn={() => a.abrir({ tipo: "claude" })} />
      <Boton tono="linea" t="Qué puede hacer mi compañero" prueba="abrir-funciones" fn={() => a.abrir({ tipo: "funciones" })} />
      <Boton tono="linea" t="Lo que hizo el asistente" prueba="abrir-actividad" fn={() => a.abrir({ tipo: "actividad" })} />
      <Text style={s.txt}>{a.claudeListo ? "Tu compañero contesta con lo que hay en tu teléfono y, si hace falta, le pregunta a Claude. Cada envío queda anotado." : "Tu compañero contesta dentro de tu teléfono. Nada sale a internet."}</Text>
      <Seccion t="Hábitos, notas y reportes" />
      <Boton tono="linea" t="Mis hábitos" prueba="abrir-habitos" fn={() => a.abrir({ tipo: "habitos" })} />
      <Boton tono="linea" t="Mis notas" prueba="abrir-notas" fn={() => a.abrir({ tipo: "notas" })} />
      <Boton tono="linea" t="Reporte de la semana, el mes o el trimestre" prueba="abrir-reporte" fn={() => a.abrir({ tipo: "reporte" })} />
      <Boton tono="linea" t="Lo que Nemi sabe de ti" prueba="abrir-aprendido" fn={() => a.abrir({ tipo: "aprendido" })} />
      <Text style={s.txt}>Los reportes y las sugerencias de «Nemi nota» se calculan en este teléfono con tus propios datos. No hay ningún servicio detrás y nada se decide solo.</Text>
      <Seccion t="Apariencia" />
      <Opciones
        nombre="Tema de la app"
        prueba="ajuste-tema"
        valor={a.ajustes.tema}
        alElegir={(v) => a.ajustar("tema", v)}
        opciones={[
          { v: "automatico", t: "Automático" },
          { v: "claro", t: "Claro" },
          { v: "oscuro", t: "Oscuro" },
        ]}
      />
      <Text style={s.txt}>{a.ajustes.tema === "automatico" ? "Sigue al teléfono: claro de día y oscuro cuando el teléfono está en modo oscuro." : a.ajustes.tema === "claro" ? "Siempre claro, aunque el teléfono esté en modo oscuro." : "Siempre oscuro, aunque el teléfono esté en modo claro."}</Text>
      <Seccion t="Voz" />
      <Interruptor prueba="ajuste-revisar" titulo="Revisar siempre antes de guardar" detalle="Si lo enciendes, ningún dictado se guarda sin tu confirmación." valor={a.ajustes.revisarSiempre} alCambiar={(v) => a.ajustar("revisarSiempre", v)} />
      <Seccion t="Avisos" />
      <Boton tono="secundario" t="Haz que tus avisos lleguen" prueba="abrir-llegada" fn={() => a.abrir({ tipo: "llegada" })} />
      <Text style={s.txt} testID="llegada-resumen">{resumenDeLlegada(leerLlegada(a.ajustes.llegada))}</Text>
      <Interruptor prueba="ajuste-pulsos" titulo="Avisos de tu compañero" detalle={a.ajustes.pulsos ? "Tu compañero te dice cómo vas. Nunca marca nada por ti." : "Apagado. Siguen sonando los avisos de tus pendientes, de tus hábitos y el repaso."} valor={a.ajustes.pulsos} alCambiar={(v) => a.ajustar("pulsos", v)} />
      {a.ajustes.pulsos && (
        <>
          <Opciones
            nombre="Cuántos avisos"
            prueba="ajuste-ritmo"
            valor={a.ajustes.ritmoDeAvisos}
            alElegir={(v) => a.ajustar("ritmoDeAvisos", v)}
            opciones={[
              { v: "pocos", t: "Uno o dos al día" },
              { v: "tres_horas", t: "Cada tres horas" },
            ]}
          />
          <Text style={s.txt} testID="ajuste-ritmo-detalle">
            {a.ajustes.ritmoDeAvisos === "pocos"
              ? "A las 8:30 de la mañana, lo de tu día. A las 5:30 de la tarde, solo si todavía queda algo. Si pasas tres días sin abrir Nemi, deja de avisar hasta que vuelvas."
              : "De 8:30 de la mañana a 10 de la noche: seis al día. Dice lo que sigue, lo que falta o una palabra de ánimo."}
          </Text>
        </>
      )}
      <Interruptor prueba="ajuste-ocultar" titulo="Ocultar el contenido de los avisos" detalle={a.ajustes.ocultarContenido ? "El aviso solo dice «Tienes un recordatorio» o «Tienes un hábito por hoy». Nadie lee tu tarea en la pantalla bloqueada." : "El aviso muestra el título de la tarea, también con la pantalla bloqueada."} valor={a.ajustes.ocultarContenido} alCambiar={(v) => a.ajustar("ocultarContenido", v)} />
      {permiso && <Nota tono={permiso === "denegado" ? "alerta" : "info"} t={PERMISO[permiso]} />}
      {fallidos > 0 && (
        <Nota tono="error" t={fallidos === 1 ? "Hay 1 aviso sin programar." : `Hay ${fallidos} avisos sin programar.`}>
          <Boton tono="linea" t="Reintentar ahora" fn={a.conciliar} />
        </Nota>
      )}
      <Seccion t="Tus datos" />
      <Boton tono="linea" t="Buscar en todos mis pendientes" prueba="abrir-buscar" fn={() => a.abrir({ tipo: "buscar" })} />
      <Boton tono="linea" t="Ver pendientes cancelados" prueba="abrir-canceladas" fn={() => a.abrir({ tipo: "canceladas" })} />
      <Boton tono="secundario" t="Respaldo en un archivo cifrado" prueba="abrir-respaldo" fn={() => a.abrir({ tipo: "respaldo" })} />
      <Boton tono="secundario" t="Widgets para tu pantalla de inicio" prueba="abrir-widgets" fn={() => a.abrir({ tipo: "widgets" })} />
      <Boton tono="linea" t="Diagnóstico del teléfono y de Nemi" prueba="abrir-diagnostico" fn={() => a.abrir({ tipo: "diagnostico" })} />
      {esDePrueba && <Boton tono="linea" t="Muestrario" prueba="abrir-muestrario" fn={() => a.abrir({ tipo: "muestrario" })} />}
      {sinRespaldo && <Nota tono="alerta" t={a.ajustes.ultimoRespaldo ? `Tu último respaldo tiene ${diasSinRespaldo} días. Lo que hayas guardado después solo existe en este teléfono.` : "Aún no tienes ningún respaldo. Si el teléfono se pierde o se daña, se pierde todo."} />}
      <Text style={s.txt}>
        Todo se guarda solo en este teléfono, cifrado, sin cuenta y sin internet. No hay copia en la nube: si desinstalas la app se pierden los datos y su llave; solo regresan con un respaldo y su contraseña.{"\n"}Nemi {VERSION_DE_AXIOM} · Estructura de datos: versión {versionDe(a.base)} · Zona: {a.zona}
      </Text>
    </>
  );
}

function Lista({ fichas, vacio }: { fichas: Ficha[]; vacio: string }) {
  const { s } = useTema();
  const a = useAxiom();
  return (
    <>
      {fichas.map((f) => (
        <Fila key={f.id} titulo={f.titulo} detalle={`${estadoDeFicha(f)} · ${textoDeDiaCorto(f.dia, a.hoy)}${f.cancelada && f.motivo ? "\nMotivo: " + f.motivo : ""}`} hecha={!!f.hecha} alMarcar={() => a.abrir({ tipo: "ficha", id: f.id })} alAbrir={() => a.abrir({ tipo: "ficha", id: f.id })} />
      ))}
      {!fichas.length && <Text style={s.txt}>{vacio}</Text>}
    </>
  );
}

export function Buscar() {
  const { s } = useTema();
  const a = useAxiom();
  const [texto, ponerTexto] = useState("");
  const hallados = useMemo(() => buscar(a.base, texto), [a.base, texto, a.datos]);
  return (
    <>
      <Encabezado titulo="Buscar" atras={a.cerrar} />
      <Campo nombre="Buscar en mis pendientes" testID="buscar-texto" placeholder="Escribe una palabra, por ejemplo mama" autoFocus autoCapitalize="none" value={texto} onChangeText={ponerTexto} />
      <Text style={s.txt}>Busca sin acentos ni mayúsculas, también en hechas y canceladas.</Text>
      {hallados.length >= MAXIMO_DE_BUSQUEDA && <Nota t={`Hay más resultados. Se muestran los ${MAXIMO_DE_BUSQUEDA} más recientes; escribe más letras para afinar.`} />}
      {!!texto.trim() && <Lista fichas={hallados} vacio="Sin resultados." />}
    </>
  );
}

export function Canceladas() {
  const { s } = useTema();
  const a = useAxiom();
  const lista = useMemo(() => canceladas(a.base), [a.base, a.datos]);
  return (
    <>
      <Encabezado titulo="Cancelados" atras={a.cerrar} />
      <Text style={s.txt}>No se borran. Abre uno para ver su motivo o recuperarlo.</Text>
      {lista.length >= MAXIMO_DE_CANCELADAS && <Nota t={`Se muestran los ${MAXIMO_DE_CANCELADAS} más recientes. Los demás siguen guardados: encuéntralos con Buscar.`} />}
      <Lista fichas={lista} vacio="No has cancelado ningún pendiente." />
    </>
  );
}
