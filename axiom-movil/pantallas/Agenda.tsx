// Agenda: lo que viene por día y, si se da permiso, el tiempo ocupado de un calendario del teléfono (solo lectura).
import React, { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { horaLocal } from "../dominio/fechas";
import { aHora, aMinutosDelDia } from "../dominio/calculos";
import { agendaDelDia, textoDeHueco, textoDeMinutos, type AgendaDelDia } from "../nucleo/libre";
import { resumenDelDia } from "../nucleo/dia";
import { detalleDeFicha, textoDeDiaCorto } from "../nucleo/textos";
import { calendariosVisibles, eventosDelDia, hayPermisoDeCalendario, pedirPermisoDeCalendario, type CalendarioVisible } from "../nativo/calendario";
import type { Ficha } from "../datos/base";
import { Boton, Chip, Fila, Nota } from "../interfaz/piezas";
import { s } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

const VENTANA = { inicio: 7 * 60, fin: 22 * 60 };
const MINUTOS = 30;

type Estado =
  | { tipo: "sin_permiso" }
  | { tipo: "elegir"; calendarios: CalendarioVisible[] }
  | { tipo: "leyendo" }
  | { tipo: "listo"; nombre: string; dia: string; agenda: AgendaDelDia }
  | { tipo: "error"; mensaje: string };

export function Agenda() {
  const a = useAxiom();
  const [estado, poner] = useState<Estado>({ tipo: "leyendo" });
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

  const r = resumenDelDia(a.datos.fichas, hoy, ahora);
  const marco = { hoy, zona, ahora };
  const porDia = new Map<string, Ficha[]>();
  for (const f of r.proximas) porDia.set(f.dia, [...(porDia.get(f.dia) ?? []), f]);
  const fila = (f: Ficha) => (
    <Fila key={f.id} titulo={f.titulo} detalle={detalleDeFicha(f, a.avisos[f.id], marco)} hecha={!!f.hecha} alMarcar={() => a.orden({ tipo: f.hecha ? "abrir" : "cerrar", id: f.id })} alAbrir={() => a.abrir({ tipo: "ficha", id: f.id })} />
  );

  return (
    <>
      <View style={s.panel} testID="calendario">
        <Text style={s.marca}>TU TIEMPO DE HOY</Text>
        {estado.tipo === "sin_permiso" && (
          <>
            <Nota tono="alerta" t="Sin permiso para leer tu calendario. No sé si tienes tiempo libre u ocupado: por eso no muestro nada aquí." />
            <Text style={s.txt}>Si lo permites, AXIOM solo lee los horarios de un calendario que tú elijas. No guarda los títulos y nunca escribe en él.</Text>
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

      {!!r.anteriores.length && (
        <>
          <Text style={s.seccion}>DE DÍAS ANTERIORES · {r.anteriores.length}</Text>
          {r.anteriores.map(fila)}
        </>
      )}
      <Text style={s.seccion}>HOY · {r.porHacer.length}</Text>
      {r.porHacer.map(fila)}
      {!r.porHacer.length && <Text style={s.txt}>{r.total ? "Terminaste lo de hoy." : "Nada planeado para hoy."}</Text>}
      {[...porDia.entries()].map(([dia, fichas]) => (
        <React.Fragment key={dia}>
          <Text style={s.seccion}>
            {textoDeDiaCorto(dia, hoy).toUpperCase()} · {fichas.length}
          </Text>
          {fichas.map(fila)}
        </React.Fragment>
      ))}
      {!r.proximas.length && <Text style={s.txt}>Sin pendientes para los próximos días.</Text>}
    </>
  );
}
