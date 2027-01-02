// La ficha: todo lo que se puede hacer con un pendiente y su historial. Solo se muestran los campos que aplican.
import React, { useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { hoyLocal, horaLocal, sumarDias, textoDeDiaCompleto, textoDeInstante } from "../dominio/fechas";
import { fichaPorId, historialDeFicha } from "../datos/consultas";
import type { Ficha } from "../datos/base";
import type { CamposEditables } from "../datos/ordenes";
import { instanteDeAviso } from "../nucleo/entrada";
import { eventoDe, textoDeEvento } from "../nucleo/cita";
import { abrirCalendarioCon } from "../nativo/calendario";
import { avisoDeFicha, cuando, estadoDeFicha, textoDeDiaCorto, textoDeMovimiento } from "../nucleo/textos";
import { Boton, Campo, Chip, Encabezado, Nota, Seccion } from "../interfaz/piezas";
import { SelectorDeDia, SelectorDeHora } from "../interfaz/selectores";
import { F, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";
import { aprendidasDe, claseDe, claseDeFicha, nombreDeClase } from "../nucleo/clases";
import { SelectorDeClase } from "../interfaz/clases";

type Panel = null | "editar" | "dia" | "aviso" | "cancelar" | "reabrir";
interface Choque {
  campo: string;
  tuyo: unknown;
  guardado: unknown;
}
const NOMBRE: Record<string, string> = { titulo: "Título", nota: "Nota", paso: "Siguiente paso" };

export function DetalleDeFicha({ id }: { id: string }) {
  const { color, s } = useTema();
  const a = useAxiom();
  // Se lee de la base cada vez que cambian los datos: también muestra fichas canceladas.
  const abriendoCalendario = useRef(false);
  const f = useMemo(() => fichaPorId(a.base, id), [a.base, id, a.datos]);
  const historial = useMemo(() => historialDeFicha(a.base, id), [a.base, id, a.datos]);
  const [panel, ponerPanel] = useState<Panel>(null);
  const [error, ponerError] = useState("");
  const [titulo, ponerTitulo] = useState("");
  const [paso, ponerPaso] = useState("");
  const [nota, ponerNota] = useState("");
  const [visto, ponerVisto] = useState<CamposEditables>({});
  const [choques, ponerChoques] = useState<Choque[]>([]);
  const [dia, ponerDia] = useState("");
  const [queAviso, ponerQueAviso] = useState<"mover" | "conservar" | "quitar">("conservar");
  const [hora, ponerHora] = useState("");
  const [motivo, ponerMotivo] = useState("");

  if (!f) {
    return (
      <>
        <Encabezado titulo="Pendiente" atras={a.cerrar} />
        <Nota tono="alerta" t="Este pendiente ya no existe." />
      </>
    );
  }
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };
  const estado = estadoDeFicha(f);
  // Se aprende de los demás pendientes, no de este: así «por qué» no se explica con él mismo.
  const aprendidas = aprendidasDe(a.datos.fichas.filter((x) => x.id !== f.id));
  const deducida = claseDe(f.titulo, aprendidas);
  const pendiente = estado === "Pendiente";
  const evento = eventoDe(f, a.zona);
  const aviso = avisoDeFicha(f, a.avisos[f.id], marco);
  const avisoVivo = pendiente && f.aviso !== null && f.aviso > a.ahora;
  const nombres = Object.fromEntries(a.datos.metas.map((m) => [m.id, m.nombre]));

  const abrirPanel = (p: Panel) => {
    ponerError("");
    ponerChoques([]);
    ponerPanel(p);
  };
  /** Aplica una orden de esta ficha; si falla, lo explica aquí mismo y no cierra el panel. */
  const hacer = (o: Parameters<typeof a.intentar>[0], alTerminar?: () => void): boolean => {
    const i = a.intentar(o);
    if (!i.ok) {
      ponerError(i.error.message);
      return false;
    }
    ponerError("");
    ponerPanel(null);
    alTerminar?.();
    return true;
  };

  function empezarAEditar(actual: Ficha) {
    ponerTitulo(actual.titulo);
    ponerPaso(actual.paso ?? "");
    ponerNota(actual.nota ?? "");
    ponerVisto({ titulo: actual.titulo, paso: actual.paso, nota: actual.nota });
    abrirPanel("editar");
  }
  function guardarEdicion(vistoAhora = visto) {
    const i = a.intentar({ tipo: "editar", id: f!.id, visto: vistoAhora, cambios: { titulo, paso, nota } });
    if (i.ok) {
      ponerPanel(null);
      ponerChoques([]);
      ponerError("");
      if (i.r.sinCambios) a.decir({ texto: "No había nada que cambiar.", tono: "ok" });
      return;
    }
    const detalle = i.error.detalle as { campos?: Choque[] } | undefined;
    if (i.error.codigo === "conflicto" && detalle?.campos) ponerChoques(detalle.campos);
    ponerError(i.error.message);
  }

  return (
    <>
      <Encabezado titulo={estado} atras={a.cerrar} />
      <Text testID="ficha-titulo" style={[s.titulo, { fontSize: 26 }, estado !== "Pendiente" && { color: color.tintaSuave }]}>
        {f.titulo}
      </Text>
      {estado === "Cancelada" && <Nota tono="alerta" t={`Cancelada${f.cancelada_en ? " (" + textoDeInstante(f.cancelada_en, a.zona, a.hoy) + ")" : ""}. Motivo: ${f.motivo ?? "sin motivo"}`} />}
      {!!error && !panel && <Nota tono="error" t={error} />}

      {/* Acción principal, la de más contraste */}
      {pendiente && (
        <Boton
          t="Completar"
          prueba="ficha-completar"
          fn={() =>
            hacer({ tipo: "cerrar", id: f.id }, () => {
              a.cerrar();
              a.decir({ texto: `Completada · ${f.titulo}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "abrir", id: f.id }) } });
            })
          }
        />
      )}
      {estado === "Hecha" && panel !== "reabrir" && (
        <>
          <Boton t="Reabrir con un siguiente paso" prueba="ficha-reabrir" fn={() => { ponerPaso(""); ponerDia(a.hoy); abrirPanel("reabrir"); }} />
          <Boton tono="linea" t="Fue un error: dejarla pendiente" fn={() => hacer({ tipo: "abrir", id: f.id })} />
        </>
      )}
      {estado === "Cancelada" && <Boton t="Recuperar este pendiente" prueba="ficha-recuperar" fn={() => hacer({ tipo: "recuperar", id: f.id, version: f.version })} />}

      {panel === "reabrir" && (
        <View style={s.panel}>
          <Text style={s.marca}>Reabrir</Text>
          <Text style={s.txt}>El cierre anterior se queda en el historial.</Text>
          <Campo nombre="Siguiente paso" testID="reabrir-paso" placeholder="¿Cuál es el siguiente paso?" value={paso} maxLength={220} onChangeText={ponerPaso} />
          <SelectorDeDia dia={dia} hoy={a.hoy} alCambiar={ponerDia} />
          {!!error && <Nota tono="error" t={error} />}
          <Boton t="Reabrir" prueba="reabrir-guardar" fn={() => hacer({ tipo: "reabrir", id: f.id, version: f.version, paso, dia })} />
          <Boton tono="linea" t="No reabrir" fn={() => abrirPanel(null)} />
        </View>
      )}

      {/* Título, siguiente paso y nota */}
      {panel === "editar" ? (
        <View style={s.panel}>
          <Text style={s.marca}>Editar</Text>
          <Campo nombre="Título" testID="editar-titulo" value={titulo} maxLength={220} multiline onChangeText={ponerTitulo} />
          <Campo nombre="Siguiente paso" testID="editar-paso" placeholder="Siguiente paso (opcional)" value={paso} maxLength={220} onChangeText={ponerPaso} />
          <Campo nombre="Nota" placeholder="Nota (opcional)" value={nota} maxLength={2000} multiline onChangeText={ponerNota} />
          {!!choques.length && (
            <Nota tono="alerta" t="Alguien cambió esto mientras lo editabas. Compara:">
              {choques.map((c) => (
                <Text key={c.campo} style={s.txt}>
                  {NOMBRE[c.campo] ?? c.campo}
                  {"\n"}Guardado: {String(c.guardado ?? "nada")}
                  {"\n"}Lo tuyo: {String(c.tuyo ?? "nada")}
                </Text>
              ))}
              <Boton tono="linea" t="Quedarme con lo mío" fn={() => { const actual = fichaPorId(a.base, f.id); if (actual) guardarEdicion({ titulo: actual.titulo, paso: actual.paso, nota: actual.nota }); }} />
              <Boton tono="linea" t="Dejar lo guardado" fn={() => abrirPanel(null)} />
            </Nota>
          )}
          {!!error && !choques.length && <Nota tono="error" t={error} />}
          {!choques.length && <Boton t="Guardar cambios" prueba="editar-guardar" fn={() => guardarEdicion()} />}
          {!choques.length && <Boton tono="linea" t="Descartar" fn={() => abrirPanel(null)} />}
        </View>
      ) : estado === "Cancelada" && !f.paso && !f.nota ? null : (
        <View style={s.panel}>
          {!!f.paso && (
            <>
              <Text style={s.marca}>Siguiente paso</Text>
              <Text style={s.fuerte}>{f.paso}</Text>
            </>
          )}
          {!!f.nota && (
            <>
              <Text style={s.marca}>Nota</Text>
              <Text style={s.txt}>{f.nota}</Text>
            </>
          )}
          {estado !== "Cancelada" && <Boton tono="linea" t={f.paso || f.nota ? "Editar título, paso o nota" : "Editar título, agregar paso o nota"} prueba="ficha-editar" fn={() => empezarAEditar(f)} />}
        </View>
      )}

      {/* Día planeado */}
      <View style={s.panel}>
        <Text style={s.marca}>Día planeado</Text>
        <Text testID="ficha-dia" style={s.fuerte}>
          {textoDeDiaCorto(f.dia, a.hoy)} · {textoDeDiaCompleto(f.dia)}
        </Text>
        {pendiente && f.dia < a.hoy && <Text style={[s.txt, { color: color.atencion, fontFamily: F.negrita }]}>Quedó de un día anterior. Sigue con su fecha hasta que tú la cambies.</Text>}
        {pendiente && panel !== "dia" && <Boton tono="linea" t="Cambiar de día" prueba="ficha-cambiar-dia" fn={() => { ponerDia(f.dia < a.hoy ? a.hoy : sumarDias(f.dia, 1)); ponerQueAviso(avisoVivo ? "mover" : f.aviso ? "quitar" : "conservar"); abrirPanel("dia"); }} />}
        {panel === "dia" && (
          <>
            <SelectorDeDia dia={dia} hoy={a.hoy} alCambiar={ponerDia} />
            {!!f.aviso && (
              <>
                <Text style={s.txt}>Esta tarea tiene aviso ({textoDeInstante(f.aviso, a.zona, a.hoy)}). ¿Qué hago con él?</Text>
                <View style={s.envuelve}>
                  <Chip t="Mover también el aviso (misma hora)" activo={queAviso === "mover"} fn={() => ponerQueAviso("mover")} />
                  {avisoVivo && <Chip t="Dejar el aviso como está" activo={queAviso === "conservar"} fn={() => ponerQueAviso("conservar")} />}
                  <Chip t="Quitar el aviso" activo={queAviso === "quitar"} fn={() => ponerQueAviso("quitar")} />
                </View>
              </>
            )}
            {!!error && <Nota tono="error" t={error} />}
            <Boton t={"Pasar a " + textoDeDiaCorto(dia, a.hoy).toLowerCase()} prueba="dia-guardar" fn={() => hacer({ tipo: "mover", id: f.id, version: f.version, dia, aviso: queAviso, zona: a.zona })} />
            <Boton tono="linea" t="No cambiar" fn={() => abrirPanel(null)} />
          </>
        )}
      </View>

      {/* Calendario del teléfono (0.15.0): Nemi abre la app de calendario con el evento lleno; la persona lo guarda ahí. */}
      {pendiente && (
        <View style={s.panel}>
          <Text style={s.marca}>Tu calendario</Text>
          <Text testID="ficha-calendario-texto" style={s.txt}>
            {textoDeEvento(evento, horaLocal(evento.inicio, a.zona))} Nemi no escribe en tu calendario: te lo abre con todo lleno y tú lo guardas.
          </Text>
          <Boton
            tono="linea"
            t="Apuntar en mi calendario"
            prueba="ficha-calendario"
            fn={() => {
              // Un toque a la vez: el teléfono contesta hasta que se regresa del calendario, y dos toques abrirían dos.
              if (abriendoCalendario.current) return;
              abriendoCalendario.current = true;
              void abrirCalendarioCon(evento).then((abrio) => {
                abriendoCalendario.current = false;
                a.decir(abrio ? { texto: `Se abrió tu calendario con «${evento.titulo}». Guárdalo ahí para que quede apuntado.`, tono: "ok" } : { texto: "No se pudo abrir tu calendario. Revisa que el teléfono tenga una app de calendario.", tono: "error" });
              });
            }}
          />
        </View>
      )}

      {/* Aviso personal */}
      {pendiente && (
        <View style={s.panel}>
          <Text style={s.marca}>Aviso</Text>
          <Text testID="ficha-aviso" style={[s.fuerte, aviso.clase === "fallo" && { color: color.error }]}>
            {aviso.texto}
            {f.aviso && hoyLocal(f.aviso, a.zona) !== a.hoy ? " · " + textoDeDiaCorto(hoyLocal(f.aviso, a.zona), a.hoy) : ""}
          </Text>
          {aviso.clase === "fallo" && (
            <Nota tono="error" t={(a.avisos[f.id]?.error ?? "El teléfono no confirmó el aviso").replace(/\.$/, "") + ". La tarea sí quedó guardada."}>
              {avisoVivo && <Boton tono="linea" t="Reintentar" prueba="aviso-reintentar" fn={a.conciliar} />}
            </Nota>
          )}
          {aviso.clase === "pendiente" && <Text style={s.txt}>Guardado. Falta que el teléfono confirme el aviso.</Text>}
          {panel !== "aviso" ? (
            <View style={s.envuelve}>
              <Chip t={f.aviso ? "Cambiar hora" : "Poner aviso"} prueba="ficha-poner-aviso" fn={() => { ponerHora(""); abrirPanel("aviso"); }} />
              {!!f.aviso && <Chip t="Quitar aviso" fn={() => hacer({ tipo: "aviso", id: f.id, version: f.version, instante: null })} />}
            </View>
          ) : (
            <>
              <Text style={s.txt}>El aviso será {f.dia < a.hoy ? "hoy" : textoDeDiaCorto(f.dia, a.hoy).toLowerCase()}, a la hora que elijas.</Text>
              <SelectorDeHora valor={hora} alCambiar={ponerHora} dia={f.dia < a.hoy ? a.hoy : f.dia} hoy={a.hoy} ahora={a.ahora} zona={a.zona} />
              {!!error && <Nota tono="error" t={error} />}
              <Boton
                t="Guardar aviso"
                prueba="aviso-guardar"
                fn={() => {
                  const leido = instanteDeAviso(f.dia < a.hoy ? a.hoy : f.dia, hora, a.zona, a.ahora);
                  if (!leido.ok) return ponerError(leido.mensaje);
                  hacer({ tipo: "aviso", id: f.id, version: f.version, instante: leido.aviso });
                }}
              />
              <Boton tono="linea" t="No cambiar" fn={() => abrirPanel(null)} />
            </>
          )}
        </View>
      )}

      {/* Tipo: Nemi lo deduce del título; aquí se acomoda a mano y de eso aprende. */}
      {estado !== "Cancelada" && (
        <View style={s.panel} testID="panel-tipo">
          <Text style={s.marca}>Tipo</Text>
          <Text style={s.txt}>
            {f.clase ? "Tú lo acomodaste aquí. Nemi lo recuerda para los que se parezcan." : deducida.porque ? `Nemi lo puso en ${nombreDeClase(deducida.clase)} por «${deducida.porque}». Cámbialo si no es.` : "Nemi no reconoció de qué tipo es. Elige uno si quieres."}
          </Text>
          <SelectorDeClase valor={claseDeFicha(f, aprendidas)} alElegir={(c) => hacer({ tipo: "editar", id: f.id, visto: { clase: f.clase ?? null }, cambios: { clase: c === claseDe(f.titulo, aprendidasDe(a.datos.fichas.filter((x) => x.id !== f.id))).clase ? null : c } })} />
        </View>
      )}

      {/* Meta vinculada */}
      {estado !== "Cancelada" && !!a.datos.metas.length && (
        <View style={s.panel}>
          <Text style={s.marca}>Meta</Text>
          <Text style={s.txt}>{f.meta ? "Vinculada. Completar la tarea no cambia el avance: eso se registra en la meta." : "Sin meta. Puedes vincularla a una."}</Text>
          <View style={s.envuelve}>
            {a.datos.metas.map((m) => (
              <Chip key={m.id} t={m.nombre} activo={f.meta === m.id} fn={() => hacer({ tipo: "editar", id: f.id, visto: { meta: f.meta }, cambios: { meta: f.meta === m.id ? null : m.id } })} />
            ))}
          </View>
          {!!f.meta && <Boton tono="linea" t="Abrir la meta" fn={() => a.abrir({ tipo: "meta", id: f.meta! })} />}
        </View>
      )}

      {/* Cancelar */}
      {estado !== "Cancelada" &&
        (panel === "cancelar" ? (
          <View style={s.panel}>
            <Text style={s.marca}>Cancelar</Text>
            <Text style={s.txt}>No se borra: sale de tus listas y la puedes recuperar después.</Text>
            <Campo nombre="Motivo de la cancelación" testID="cancelar-motivo" placeholder="¿Por qué la cancelas?" value={motivo} maxLength={220} onChangeText={ponerMotivo} />
            {!!error && <Nota tono="error" t={error} />}
            <Boton tono="peligro" t="Cancelar este pendiente" prueba="cancelar-guardar" fn={() => hacer({ tipo: "cancelar", id: f.id, version: f.version, motivo }, () => { a.cerrar(); a.decir({ texto: `Cancelada · ${f.titulo}`, tono: "ok", accion: { t: "Recuperar", fn: () => a.orden({ tipo: "recuperar", id: f.id }) } }); })} />
            <Boton tono="linea" t="No cancelar" fn={() => abrirPanel(null)} />
          </View>
        ) : (
          <Boton tono="linea" t="Cancelar este pendiente…" prueba="ficha-cancelar" fn={() => { ponerMotivo(""); abrirPanel("cancelar"); }} />
        ))}

      {/* Historial */}
      <Seccion t={`Historial · ${historial.length}`} />
      <View style={s.panel} testID="ficha-historial">
        {historial.map((h) => (
          <View key={h.id} style={{ gap: 2, paddingVertical: 4 }}>
            <Text style={s.fuerte}>{textoDeMovimiento(h, marco, nombres)}</Text>
            <Text style={s.txt}>{cuando(h.instante, marco)}</Text>
          </View>
        ))}
        {!historial.length && <Text style={s.txt}>Sin movimientos registrados.</Text>}
      </View>
    </>
  );
}
