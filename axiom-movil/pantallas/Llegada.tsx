// «Haz que tus avisos lleguen»: los cuatro ajustes del teléfono que evitan que el sistema calle a Nemi, cada uno con
// su botón, y un aviso de prueba a los dos minutos para comprobarlo. Nada aquí toca lo que guardaste.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { BellRing, Check } from "lucide-react-native";
import { horaLocal } from "../dominio/fechas";
import { PASOS_DE_LLEGADA, MINUTOS_DE_PRUEBA, conPaso, conPrueba, escribirLlegada, estadoDePrueba, leerLlegada, pedirPrueba, type Llegada as Estado } from "../nucleo/llegada";
import { abrirAjuste, programarPrueba, pruebaALaVista } from "../nativo/llegada";
import { ahora as leerReloj } from "../nativo/reloj";
import { Boton, Chip, Encabezado, Nota, Seccion } from "../interfaz/piezas";
import { F, useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

export function Llegada({ llego = false }: { llego?: boolean }) {
  const { color, s } = useTema();
  const a = useAxiom();
  const estado = useMemo(() => leerLlegada(a.ajustes.llegada), [a.ajustes.llegada]);
  const [ocupado, ponerOcupado] = useState(false);
  const guardar = useCallback((l: Estado) => a.ajustar("llegada", escribirLlegada(l)), [a]);
  const prueba = estadoDePrueba(estado, a.ahora);

  // Llegar aquí tocando el aviso de prueba es la mejor señal de que sí llegó.
  useEffect(() => {
    if (llego && estado.prueba && estado.prueba.estado !== "llego") guardar(conPrueba(estado, "llego"));
    // Solo al entrar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [llego]);

  // Si ya pasó la hora y el aviso sigue a la vista en la barra del teléfono, llegó: no hace falta preguntar.
  useEffect(() => {
    if (prueba !== "preguntar") return;
    let vivo = true;
    void pruebaALaVista().then((si) => {
      if (vivo && si) guardar(conPrueba(leerLlegada(a.ajustes.llegada), "llego"));
    });
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prueba]);

  async function abrir(destino: (typeof PASOS_DE_LLEGADA)[number]["destino"]) {
    if (!(await abrirAjuste(destino))) a.decir({ texto: "No pude abrir ese ajuste. Entra a los Ajustes del teléfono y sigue la ruta escrita.", tono: "alerta" });
  }

  async function mandar() {
    if (ocupado) return;
    ponerOcupado(true);
    // Primero se guarda que se pidió; después se le encarga al teléfono; y solo si lo confirma se dice «programado».
    const pedida = pedirPrueba(estado, leerReloj());
    guardar(pedida);
    try {
      await programarPrueba(pedida.prueba!.instante);
      guardar(conPrueba(pedida, "programada"));
    } catch (e) {
      guardar(conPrueba(pedida, "fallo", e instanceof Error && e.message ? e.message : "No se pudo programar"));
    } finally {
      ponerOcupado(false);
    }
  }

  const hora = estado.prueba ? horaLocal(estado.prueba.instante, a.zona) : "";
  return (
    <>
      <Encabezado titulo="Haz que tus avisos lleguen" atras={a.cerrar} />
      <Text style={s.txt}>
        Algunos teléfonos, como los Honor, cierran las apps para ahorrar batería y con eso se pierden los avisos. Con estos {PASOS_DE_LLEGADA.length} ajustes y una prueba de {MINUTOS_DE_PRUEBA} minutos sabrás que sí llegan. Se hace una sola vez.
      </Text>
      {PASOS_DE_LLEGADA.map((p, i) => {
        const hecho = estado.hechos.includes(p.clave);
        return (
          <View key={p.clave} style={s.panel} testID={"llegada-paso-" + p.clave}>
            <View style={[s.linea, { gap: 10, alignItems: "flex-start" }]}>
              <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: hecho ? color.acento : color.fondo, borderWidth: 1, borderColor: hecho ? color.acento : color.linea }}>
                {hecho ? <Check size={17} color={color.sobre} /> : <Text style={{ color: color.tintaSuave, fontFamily: F.negrita, fontSize: 14 }}>{i + 1}</Text>}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.fuerte}>{p.titulo}</Text>
                <Text style={s.txt}>{p.detalle}</Text>
              </View>
            </View>
            {!!p.boton && <Boton tono="secundario" t={p.boton} prueba={"llegada-abrir-" + p.clave} fn={() => void abrir(p.destino)} />}
            <Chip t={hecho ? "Hecho" : "Ya lo hice"} prueba={"llegada-hecho-" + p.clave} activo={hecho} nombre={hecho ? `Quitar la marca de «${p.titulo}»` : `Marcar como hecho «${p.titulo}»`} fn={() => guardar(conPaso(estado, p.clave, !hecho))} />
          </View>
        );
      })}

      <Seccion t="La prueba" />
      <View style={s.panel} testID="llegada-prueba">
        <View style={[s.linea, { gap: 10 }]}>
          <BellRing size={22} color={color.acento} />
          <Text style={[s.fuerte, { flex: 1 }]} testID="llegada-estado">
            {prueba === "ninguna" && "Manda un aviso de prueba"}
            {prueba === "sin_confirmar" && "El teléfono todavía no confirma el aviso"}
            {prueba === "esperando" && `Aviso de prueba programado para las ${hora}`}
            {prueba === "preguntar" && `¿Llegó el aviso de las ${hora}?`}
            {prueba === "fallo" && "No se pudo programar el aviso de prueba"}
            {prueba === "llego" && "Tus avisos sí llegan"}
            {prueba === "no_llego" && "El aviso de prueba no llegó"}
          </Text>
        </View>
        <Text style={s.txt} testID="llegada-detalle">
          {prueba === "ninguna" && `Suena en ${MINUTOS_DE_PRUEBA} minutos. Para que la prueba sirva, al mandarlo bloquea el teléfono y déjalo quieto.`}
          {prueba === "sin_confirmar" && "Se pidió, pero el teléfono no contestó. Vuelve a mandarlo."}
          {prueba === "esperando" && "El teléfono lo confirmó. Ahora bloquea la pantalla y espera. Cuando suene, tócalo."}
          {prueba === "preguntar" && "Si lo viste o lo oíste, llegó. Si tocas el aviso, Nemi lo anota sola."}
          {prueba === "fallo" && (estado.prueba?.error === "Sin permiso de notificaciones" ? "Nemi no tiene permiso para mandar avisos. Haz el paso 1 y vuelve a intentarlo." : `${estado.prueba?.error ?? "El teléfono no lo aceptó"}. Vuelve a intentarlo.`)}
          {prueba === "llego" && "Con el teléfono como está ahora, Nemi puede avisarte. Si un día dejan de llegar, repite esta prueba."}
          {prueba === "no_llego" && "Revisa los pasos de arriba, sobre todo «Deja que Nemi se inicie sola» y el ahorro de batería, y manda otro."}
        </Text>
        {prueba === "preguntar" && (
          <View style={[s.linea, { gap: 8, flexWrap: "wrap" }]}>
            <Chip t="Sí llegó" prueba="llegada-si" fn={() => guardar(conPrueba(estado, "llego"))} />
            <Chip t="No llegó" prueba="llegada-no" fn={() => guardar(conPrueba(estado, "no_llego"))} />
          </View>
        )}
        {prueba !== "esperando" && <Boton t={prueba === "ninguna" ? "Mandar aviso de prueba" : "Mandar otro aviso de prueba"} tono={prueba === "ninguna" || prueba === "fallo" || prueba === "no_llego" || prueba === "sin_confirmar" ? "principal" : "linea"} apagado={ocupado} prueba="llegada-mandar" fn={() => void mandar()} />}
      </View>
      {prueba === "no_llego" && <Nota tono="alerta" t="En algunos Honor también hay que abrir Nemi al menos una vez después de reiniciar el teléfono." />}
      <Text style={s.txt}>Nemi no cambia ningún ajuste por ti: solo te lleva a la pantalla. Los nombres pueden variar un poco según la versión de MagicOS.</Text>
    </>
  );
}
