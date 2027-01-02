// Agenda: lo que viene por día y, si se da permiso, el tiempo ocupado de un calendario del teléfono (solo lectura).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { horaLocal } from "../dominio/fechas";
import { aHora, aMinutosDelDia } from "../dominio/calculos";
import { agendaDelDia, textoDeHueco, textoDeMinutos, type AgendaDelDia } from "../nucleo/libre";
import { resumenDelDia } from "../nucleo/dia";
import { detalleDeFicha, textoDeDiaCorto } from "../nucleo/textos";
import { calendariosVisibles, eventosDelDia, hayPermisoDeCalendario, pedirPermisoDeCalendario, type CalendarioVisible } from "../nativo/calendario";
import type { Ficha } from "../datos/base";
import { Boton, Chip, Fila, Nota, Recorrido, Seccion } from "../interfaz/piezas";
import { F, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";
import { aprendidasDe, claseDeFicha, CLASES, nombreDeClase, type Clase } from "../nucleo/clases";
import { EtiquetaDeClase } from "../interfaz/clases";

const VENTANA = { inicio: 7 * 60, fin: 22 * 60 };
const MINUTOS = 30;

type Estado =
  | { tipo: "sin_permiso" }
  | { tipo: "elegir"; calendarios: CalendarioVisible[] }
  | { tipo: "leyendo" }
  | { tipo: "listo"; nombre: string; dia: string; agenda: AgendaDelDia }
  | { tipo: "error"; mensaje: string };

const porciento = (minuto: number): `${number}%` => `${Math.max(0, Math.min(100, ((minuto - VENTANA.inicio) * 100) / (VENTANA.fin - VENTANA.inicio)))}%`;
const ancho = (t: { inicio: number; fin: number }): `${number}%` => `${Math.max(0, ((Math.min(t.fin, VENTANA.fin) - Math.max(t.inicio, VENTANA.inicio)) * 100) / (VENTANA.fin - VENTANA.inicio))}%`;

/** El día como una cinta: lo ocupado, el siguiente hueco y la hora actual. Es un dibujo de lo mismo que dice el texto de abajo. */
function Cinta({ agenda, minuto }: { agenda: AgendaDelDia; minuto: number }) {
  const { color, s } = useTema();
  const horas = [VENTANA.inicio, 12 * 60, 17 * 60, VENTANA.fin];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ gap: 6, pointerEvents: "none" }}>
      <View style={{ height: 30, borderRadius: 10, backgroundColor: color.riel, overflow: "hidden" }}>
        {agenda.hueco && <View style={{ position: "absolute", top: 0, bottom: 0, left: porciento(agenda.hueco.inicio), width: ancho(agenda.hueco), backgroundColor: color.acentoSuave, borderLeftWidth: 2, borderRightWidth: 2, borderColor: color.contorno }} />}
        {agenda.bloques.map((b) => (
          <View key={b.inicio} style={{ position: "absolute", top: 0, bottom: 0, left: porciento(b.inicio), width: ancho(b), backgroundColor: color.acento, borderRadius: 6 }} />
        ))}
        {minuto >= VENTANA.inicio && minuto <= VENTANA.fin && <View style={{ position: "absolute", top: 0, bottom: 0, left: porciento(minuto), width: 3, marginLeft: -1.5, backgroundColor: color.tinta }} />}
      </View>
      <View style={[s.linea, { justifyContent: "space-between" }]}>
        {horas.map((h) => (
          <Text key={h} style={{ color: color.tintaSuave, fontSize: 12.5, fontFamily: F.semi }}>
            {aHora(h)}
          </Text>
        ))}
      </View>
      <View style={[s.envuelve, { gap: 14 }]}>
        {[
          { t: "Ocupado", c: color.acento, b: color.acento },
          { t: "Siguiente hueco", c: color.acentoSuave, b: color.contorno },
          { t: "Ahora", c: color.tinta, b: color.tinta },
        ].map((x) => (
          <View key={x.t} style={[s.linea, { gap: 6 }]}>
            <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: x.c, borderWidth: 1.5, borderColor: x.b }} />
            <Text style={{ color: color.tintaSuave, fontSize: 12.5, fontFamily: F.semi }}>{x.t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Agenda() {
  const { s } = useTema();
  const a = useAxiom();
  const aprendidas = useMemo(() => aprendidasDe(a.datos.fichas), [a.datos.fichas]);
  const [estado, poner] = useState<Estado>({ tipo: "leyendo" });
  const [soloTipo, ponerSoloTipo] = useState<Clase | null>(null);
  const { hoy, zona, ahora } = a;
  const elegido = a.ajustes.calendario;

  const consultar = useCallback(
    async (pedir: boolean) => {
      try {
        if (!(await hayPermisoDeCalendario()) && !(pedir && (await pedirPermisoDeCalendario()))) return poner({ tipo: "sin_permiso" });
        const calendarios = await calendariosVisibles();
        const c = calendarios.find((x) => x.id === elegido);
        if (!c) return poner({ tipo: "elegir", calendarios });
        poner({ tipo: "leyendo" });
        const eventos = await eventosDelDia(c.id, hoy, zona);
        poner({ tipo: "listo", nombre: c.nombre, dia: hoy, agenda: agendaDelDia(eventos, hoy, zona, VENTANA, MINUTOS, aMinutosDelDia(horaLocal(ahora, zona)) + 1) });
      } catch {
        poner({ tipo: "error", mensaje: "No pude leer el calendario del teléfono. Tus pendientes siguen aquí." });
      }
    },
    // La hora se toma al consultar; no hace falta volver a leer el calendario cada vez que avanza el reloj.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [elegido, hoy, zona],
  );
  useEffect(() => {
    void consultar(false);
  }, [consultar]);

  const todo = resumenDelDia(a.datos.fichas, hoy, ahora);
  // Listas por tipo: un filtro de un toque con los tipos que sí hay entre lo pendiente. No cambia nada guardado.
  const porHacer = [...todo.anteriores, ...todo.porHacer, ...todo.proximas];
  const cuentas = new Map<Clase, number>();
  for (const f of porHacer) {
    const c = claseDeFicha(f, aprendidas);
    cuentas.set(c, (cuentas.get(c) ?? 0) + 1);
  }
  const tipos = CLASES.filter((c) => cuentas.has(c.clave));
  const filtro = soloTipo && cuentas.has(soloTipo) ? soloTipo : null;
  const pasa = (f: Ficha): boolean => !filtro || claseDeFicha(f, aprendidas) === filtro;
  const r = { ...todo, anteriores: todo.anteriores.filter(pasa), porHacer: todo.porHacer.filter(pasa), proximas: todo.proximas.filter(pasa) };
  const marco = { hoy, zona, ahora };
  const porDia = new Map<string, Ficha[]>();
  for (const f of r.proximas) porDia.set(f.dia, [...(porDia.get(f.dia) ?? []), f]);
  const fila = (f: Ficha) => (
    <Fila key={f.id} prueba={"agenda-" + f.titulo} titulo={f.titulo} tipo={f.hecha ? undefined : <EtiquetaDeClase clase={claseDeFicha(f, aprendidas)} />} detalle={detalleDeFicha(f, a.avisos[f.id], marco)} hecha={!!f.hecha} alMarcar={() => a.orden({ tipo: f.hecha ? "abrir" : "cerrar", id: f.id })} alAbrir={() => a.abrir({ tipo: "ficha", id: f.id })} />
  );

  return (
    <>
      <View style={s.panel} testID="calendario">
        <Text style={s.marca}>Tu tiempo de hoy</Text>
        {estado.tipo === "sin_permiso" && (
          <>
            <Nota tono="alerta" t="Sin permiso para leer tu calendario. No sé si tienes tiempo libre u ocupado: por eso no muestro nada aquí." />
            <Text style={s.txt}>Si lo permites, Nemi solo lee los horarios de un calendario que tú elijas. No guarda los títulos y nunca escribe en él.</Text>
            <Boton t="Permitir leer mi calendario" prueba="calendario-permitir" fn={() => void consultar(true)} />
          </>
        )}
        {estado.tipo === "elegir" && (
          <>
            <Text style={s.txt}>{estado.calendarios.length ? "¿Qué calendario quieres consultar? Solo se usa ese." : "No encontré calendarios en este teléfono."}</Text>
            <View style={s.envuelve}>
              {estado.calendarios.map((c) => (
                <Chip key={c.id} t={c.nombre} fn={() => a.ajustar("calendario", c.id)} />
              ))}
            </View>
          </>
        )}
        {estado.tipo === "leyendo" && <Text style={s.txt}>Leyendo horarios…</Text>}
        {estado.tipo === "error" && (
          <Nota tono="error" t={estado.mensaje}>
            <Boton tono="linea" t="Intentar otra vez" fn={() => void consultar(false)} />
          </Nota>
        )}
        {estado.tipo === "listo" && (
          <>
            <Cinta agenda={estado.agenda} minuto={aMinutosDelDia(horaLocal(ahora, zona))} />
            <Text testID="calendario-resumen" style={s.h}>
              {estado.agenda.minutosOcupados ? `${textoDeMinutos(estado.agenda.minutosOcupados)} ocupados` : "Tiempo libre"} · {textoDeMinutos(estado.agenda.minutosLibres)} libres
            </Text>
            {estado.agenda.bloques.map((b) => (
              <Text key={b.inicio} style={s.fuerte}>
                {aHora(b.inicio)} – {aHora(b.fin)} · Ocupado
              </Text>
            ))}
            <Text testID="calendario-hueco" style={s.fuerte}>
              {estado.agenda.hueco ? `Siguiente hueco de ${MINUTOS} min: ${textoDeHueco(estado.agenda.hueco)}` : `Ya no queda un hueco de ${MINUTOS} min antes de las ${aHora(VENTANA.fin)}`}
            </Text>
            <Text style={s.txt}>
              Según el calendario «{estado.nombre}», entre {aHora(VENTANA.inicio)} y {aHora(VENTANA.fin)}. Los eventos que se enciman se cuentan una sola vez
              {estado.agenda.ignorados ? `; ${estado.agenda.ignorados} ${estado.agenda.ignorados === 1 ? "evento marcado como libre o cancelado no cuenta" : "eventos marcados como libres o cancelados no cuentan"}` : ""}. No se reserva nada.
            </Text>
            <View style={s.envuelve}>
              <Chip t="Actualizar" fn={() => void consultar(false)} />
              <Chip t="Cambiar de calendario" fn={() => a.ajustar("calendario", null)} />
            </View>
          </>
        )}
      </View>

      {tipos.length >= 2 && (
        <View style={[s.envuelve, { marginTop: 12 }]} testID="filtro-de-tipo" accessibilityLabel="Ver solo un tipo de pendiente">
          <Chip t={`Todo · ${porHacer.length}`} prueba="filtro-todo" activo={!filtro} fn={() => ponerSoloTipo(null)} />
          {tipos.map((c) => (
            <Chip key={c.clave} t={`${c.nombre} · ${cuentas.get(c.clave)}`} prueba={"filtro-" + c.clave} activo={filtro === c.clave} fn={() => ponerSoloTipo(filtro === c.clave ? null : c.clave)} />
          ))}
        </View>
      )}
      {!!r.anteriores.length && (
        <>
          <Seccion t={`De días anteriores · ${r.anteriores.length}`} />
          <Recorrido>{r.anteriores.map(fila)}</Recorrido>
        </>
      )}
      <Seccion t={`Hoy · ${r.porHacer.length}`} />
      {!!r.porHacer.length && <Recorrido>{r.porHacer.map(fila)}</Recorrido>}
      {!r.porHacer.length && <Text style={s.txt}>{filtro ? `Nada de ${nombreDeClase(filtro)} para hoy.` : r.total ? "Terminaste lo de hoy." : "Nada planeado para hoy."}</Text>}
      {[...porDia.entries()].map(([dia, fichas]) => (
        <React.Fragment key={dia}>
          <Seccion t={`${textoDeDiaCorto(dia, hoy)} · ${fichas.length}`} />
          <Recorrido>{fichas.map(fila)}</Recorrido>
        </React.Fragment>
      ))}
      {!r.proximas.length && <Text style={s.txt}>{filtro ? `Sin pendientes de ${nombreDeClase(filtro)} para los próximos días.` : "Sin pendientes para los próximos días."}</Text>}
    </>
  );
}
