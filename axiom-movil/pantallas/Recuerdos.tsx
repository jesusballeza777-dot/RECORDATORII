// Lo que el compañero recuerda de ti. Tú decides qué se queda: cada recuerdo dice de dónde salió y qué tan seguro es,
// se puede corregir, olvidar (deja de usarse, pero se puede recuperar) o borrar para siempre. Y hay temas de los que
// puedes pedir que no guarde nada. Nunca se guardan contraseñas, NIP, tarjetas ni CLABE.
import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import type { Recuerdo } from "../datos/base";
import { recuerdosOlvidados } from "../datos/consultas";
import { esSensible, NOMBRE_DE_NIVEL, nivelDe } from "../nucleo/memoria";
import { cuando } from "../nucleo/textos";
import { nombreDelCompanero } from "../interfaz/companero";
import { Boton, Campo, Chip, Nota, Seccion } from "../interfaz/piezas";
import { F, useTema } from "../interfaz/tema";
import { useAxiom, useClave } from "../interfaz/tienda";

export function Recuerdos() {
  const { color, s } = useTema();
  const a = useAxiom();
  const [clave, otraClave] = useClave();
  const [claveDeRegla, otraClaveDeRegla] = useClave();
  const [texto, ponerTexto] = useState("");
  const [regla, ponerRegla] = useState("");
  const [editando, ponerEditando] = useState<{ id: string; version: number; texto: string } | null>(null);
  const [verOlvidados, ponerVerOlvidados] = useState(false);
  const [borrando, ponerBorrando] = useState<string | null>(null);
  const [error, ponerError] = useState("");
  const olvidados = useMemo(() => (verOlvidados ? recuerdosOlvidados(a.base) : []), [a.base, a.datos, verOlvidados]);
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };
  const nombre = nombreDelCompanero(a.ajustes) === "Tu compañero" ? "Nemi" : nombreDelCompanero(a.ajustes);
  const tituloDe = (id: string | null): string | null => a.datos.papeles.find((p) => p.id === id)?.titulo ?? null;

  function guardar() {
    ponerError("");
    const i = a.intentar({ tipo: "recuerdo", texto, fuente: "dicho", certeza: 10000, sensible: esSensible(texto), dia: a.hoy, origen: "teclado" }, clave);
    if (!i.ok) return ponerError(i.error.message);
    ponerTexto("");
    otraClave();
    a.decir({ texto: "Recuerdo guardado", tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "recuerdo_archivar", id: clave, archivado: true }) } });
  }

  function olvidar(r: Recuerdo, archivado: boolean) {
    if (!a.orden({ tipo: "recuerdo_archivar", id: r.id, archivado })) return;
    a.decir({ texto: archivado ? "Olvidado. Ya no se usa para contestar." : "Recuerdo recuperado", tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "recuerdo_archivar", id: r.id, archivado: !archivado }) } });
  }

  const origenDe = (r: Recuerdo): string => {
    if (r.fuente === "dicho") return "lo dijiste tú";
    if (r.fuente === "deducido") return "lo dedujo de la plática";
    if (r.fuente === "apunte") return "salió de una nota tuya";
    const titulo = tituloDe(r.fuente_id);
    return titulo ? `salió de «${titulo}»${r.fuente_pagina ? `, página ${r.fuente_pagina}` : ""}` : "salió de un papel";
  };

  const tarjeta = (r: Recuerdo, olvidado: boolean) => (
    <View key={r.id} style={s.panel} testID="recuerdo">
      {editando?.id === r.id ? (
        <>
          <Campo nombre="Texto del recuerdo" testID="recuerdo-editar-texto" style={{ minHeight: 72, textAlignVertical: "top" }} multiline maxLength={400} value={editando.texto} onChangeText={(t) => ponerEditando({ ...editando, texto: t })} />
          <Boton
            t="Guardar cambios"
            prueba="recuerdo-editar-guardar"
            fn={() => {
              const i = a.intentar({ tipo: "recuerdo_editar", id: r.id, version: editando.version, texto: editando.texto });
              if (!i.ok) return a.decir({ texto: i.error.message, tono: "error" });
              ponerEditando(null);
            }}
          />
          <Boton tono="linea" t="No cambiar nada" fn={() => ponerEditando(null)} />
        </>
      ) : (
        <>
          <Text testID="recuerdo-texto" style={s.fuerte}>
            {r.texto}
          </Text>
          <Text style={s.txt}>
            <Text style={{ fontFamily: F.negrita, color: nivelDe(r.certeza) === "verificado" ? color.acento : color.atencion }}>{NOMBRE_DE_NIVEL[nivelDe(r.certeza)]}</Text>
            {` · ${origenDe(r)} · ${cuando(r.creado, marco)}`}
            {r.sensible ? " · delicado" : ""}
          </Text>
          {borrando === r.id ? (
            <>
              <Text style={s.txt}>Se borra su texto de este teléfono y de la plática. Esto no se puede deshacer.</Text>
              <Boton
                tono="peligro"
                t="Sí, borrarlo para siempre"
                prueba="recuerdo-borrar-si"
                fn={() => {
                  ponerBorrando(null);
                  if (a.orden({ tipo: "recuerdo_borrar", id: r.id })) a.decir({ texto: "Recuerdo borrado para siempre", tono: "ok" });
                }}
              />
              <Boton tono="linea" t="No borrar" fn={() => ponerBorrando(null)} />
            </>
          ) : (
            <View style={s.envuelve}>
              {olvidado ? (
                <>
                  <Chip t="Recuperar" prueba="recuerdo-recuperar" nombre="Recuperar este recuerdo" fn={() => olvidar(r, false)} />
                  <Chip t="Borrar para siempre" prueba="recuerdo-borrar" nombre="Borrar este recuerdo para siempre" fn={() => ponerBorrando(r.id)} />
                </>
              ) : (
                <>
                  <Chip t="Corregir" prueba="recuerdo-editar" nombre="Corregir este recuerdo" fn={() => ponerEditando({ id: r.id, version: r.version, texto: r.texto })} />
                  <Chip t="Olvidar" prueba="recuerdo-olvidar" nombre="Olvidar este recuerdo" fn={() => olvidar(r, true)} />
                  {r.fuente === "papel" && !!tituloDe(r.fuente_id) && <Chip t="Ver el papel" fn={() => a.abrir({ tipo: "papel", id: r.fuente_id!, pagina: r.fuente_pagina })} />}
                </>
              )}
            </View>
          )}
        </>
      )}
    </View>
  );

  return (
    <>
      <Text style={s.txt}>Lo que {nombre} recuerda de ti para contestarte mejor. Solo guarda lo que tú apruebas, y nunca contraseñas, NIP, tarjetas ni CLABE.</Text>
      <Campo nombre="Recuerdo nuevo" testID="recuerdo-texto-nuevo" style={{ minHeight: 64, textAlignVertical: "top" }} multiline maxLength={400} placeholder="Algo tuyo que quieres que recuerde, por ejemplo: mi talla de camisa es mediana" value={texto} onChangeText={ponerTexto} />
      {!!error && <Nota tono="error" t={error} />}
      <Boton t="Guardar recuerdo" prueba="recuerdo-guardar" apagado={!texto.trim()} fn={guardar} />

      <Seccion t={`Lo que recuerda · ${a.datos.recuerdos.length}`} />
      {a.datos.recuerdos.map((r) => tarjeta(r, false))}
      {!a.datos.recuerdos.length && <Text style={s.txt}>Todavía no recuerda nada. En la plática dile «recuerda que…» y te pedirá guardarlo.</Text>}

      <Boton tono="linea" t={verOlvidados ? "Ocultar lo olvidado" : "Ver lo olvidado"} prueba="recuerdos-olvidados" fn={() => ponerVerOlvidados(!verOlvidados)} />
      {verOlvidados && olvidados.map((r) => tarjeta(r, true))}
      {verOlvidados && !olvidados.length && <Text style={s.txt}>No hay nada olvidado.</Text>}

      <Seccion t={`De esto no guarda nada · ${a.datos.olvidos.length}`} />
      {a.datos.olvidos.map((o) => (
        <View key={o.id} style={[s.renglon, { justifyContent: "space-between", gap: 10, paddingVertical: 6 }]} testID="regla-de-olvido">
          <Text style={[s.fuerte, { flex: 1 }]}>{o.texto}</Text>
          <Chip t="Quitar" nombre={`Quitar la regla de no recordar ${o.texto}`} prueba="regla-quitar" fn={() => a.orden({ tipo: "olvido_quitar", id: o.id })} />
        </View>
      ))}
      <Campo nombre="Tema del que no debe guardar nada" testID="regla-texto" maxLength={120} placeholder="Un tema, por ejemplo: mi sueldo" value={regla} onChangeText={ponerRegla} />
      <Boton
        tono="secundario"
        t="No recordar nada de esto"
        prueba="regla-guardar"
        apagado={regla.trim().length < 2}
        fn={() => {
          if (!a.orden({ tipo: "olvido", texto: regla }, claveDeRegla)) return;
          ponerRegla("");
          otraClaveDeRegla();
        }}
      />
      <Text style={s.txt}>También en la plática: «olvida lo de…» o «no recuerdes nada de…».</Text>
    </>
  );
}
