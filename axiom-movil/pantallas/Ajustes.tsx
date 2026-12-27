// Ajustes, búsqueda y pendientes cancelados.
import React, { useEffect, useMemo, useState } from "react";
import { Switch, Text, View } from "react-native";
import { buscar, canceladas, MAXIMO_DE_BUSQUEDA, MAXIMO_DE_CANCELADAS } from "../datos/consultas";
import { versionDe } from "../datos/migraciones";
import { permisoDeAvisos, type PermisoDeAvisos } from "../nativo/avisos";
import { estadoDeFicha, textoDeDiaCorto } from "../nucleo/textos";
import type { Ficha } from "../datos/base";
import { Boton, Campo, Encabezado, Fila, Nota } from "../interfaz/piezas";
import { color, s } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

function Interruptor({ titulo, detalle, valor, alCambiar, prueba }: { titulo: string; detalle: string; valor: boolean; alCambiar: (v: boolean) => void; prueba: string }) {
  return (
    <View style={[s.panel, s.linea, { justifyContent: "space-between" }]}>
      <View style={{ flex: 1 }}>
        <Text style={s.fuerte}>{titulo}</Text>
        <Text style={s.txt}>{detalle}</Text>
      </View>
      <Switch accessibilityLabel={titulo} testID={prueba} value={valor} onValueChange={alCambiar} trackColor={{ true: color.verde, false: color.linea }} />
    </View>
  );
}

const PERMISO: Record<PermisoDeAvisos, string> = {
  concedido: "Los avisos están permitidos en este teléfono.",
  sin_preguntar: "Aún no se pide permiso para avisos. Se pedirá cuando guardes tu primer aviso.",
  denegado: "Los avisos están bloqueados para AXIOM. Tus tareas se guardan igual, pero no sonarán. Actívalos en los ajustes del teléfono.",
};

export function Ajustes() {
  const a = useAxiom();
  const [permiso, ponerPermiso] = useState<PermisoDeAvisos | null>(null);
  useEffect(() => {
    void permisoDeAvisos().then(ponerPermiso, () => ponerPermiso(null));
  }, [a.avisos]);
  const fallidos = Object.values(a.avisos).filter((x) => x.estado === "fallo").length;
  return (
    <>
      <Encabezado titulo="Ajustes" atras={a.cerrar} />
      <Text style={s.seccion}>VOZ</Text>
      <Interruptor prueba="ajuste-revisar" titulo="Revisar siempre antes de guardar" detalle="Si lo enciendes, ningún dictado se guarda sin tu confirmación." valor={a.ajustes.revisarSiempre} alCambiar={(v) => a.ajustar("revisarSiempre", v)} />
      <Text style={s.seccion}>AVISOS</Text>
      <Interruptor prueba="ajuste-ocultar" titulo="Ocultar el contenido de los avisos" detalle={a.ajustes.ocultarContenido ? "El aviso solo dice «Tienes un recordatorio». Nadie lee tu tarea en la pantalla bloqueada." : "El aviso muestra el título de la tarea, también con la pantalla bloqueada."} valor={a.ajustes.ocultarContenido} alCambiar={(v) => a.ajustar("ocultarContenido", v)} />
      {permiso && <Nota tono={permiso === "denegado" ? "alerta" : "info"} t={PERMISO[permiso]} />}
      {fallidos > 0 && (
        <Nota tono="error" t={fallidos === 1 ? "Hay 1 aviso sin programar." : `Hay ${fallidos} avisos sin programar.`}>
          <Boton tono="linea" t="Reintentar ahora" fn={a.conciliar} />
        </Nota>
      )}
      <Text style={s.seccion}>TUS DATOS</Text>
      <Boton tono="linea" t="Buscar en todos mis pendientes" prueba="abrir-buscar" fn={() => a.abrir({ tipo: "buscar" })} />
      <Boton tono="linea" t="Ver pendientes cancelados" prueba="abrir-canceladas" fn={() => a.abrir({ tipo: "canceladas" })} />
      <Text style={s.txt}>
        Todo se guarda solo en este teléfono, sin cuenta y sin internet. No hay copia en la nube: si desinstalas la app, se pierde.{"\n"}Estructura de datos: versión {versionDe(a.base)} · Zona: {a.zona}
      </Text>
    </>
  );
}

function Lista({ fichas, vacio }: { fichas: Ficha[]; vacio: string }) {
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
