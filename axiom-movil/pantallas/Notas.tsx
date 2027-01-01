// Notas: cosas que quieres recordar y que no son un pendiente. No tienen fecha de entrega ni se «completan».
// Se guardan por voz («Nota: el plomero cobra 500») o aquí. Archivar no borra: se pueden recuperar.
import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { apuntesArchivados } from "../datos/consultas";
import type { Apunte } from "../datos/base";
import { textoPlano } from "../dominio/texto";
import { cuando, mayuscula } from "../nucleo/textos";
import { Boton, Campo, Chip, Encabezado, Nota, Seccion } from "../interfaz/piezas";
import { useTema } from "../interfaz/tema";
import { useAxiom, useClave } from "../interfaz/tienda";

const ORIGEN: Record<string, string> = { voz: " · por voz", teclado: "" };

export function Notas({ enSeccion = false }: { enSeccion?: boolean }) {
  const { s } = useTema();
  const a = useAxiom();
  const [clave, otraClave] = useClave();
  const [texto, ponerTexto] = useState("");
  const [busca, ponerBusca] = useState("");
  const [editando, ponerEditando] = useState<{ id: string; version: number; texto: string } | null>(null);
  const [verArchivadas, ponerVerArchivadas] = useState(false);
  const [error, ponerError] = useState("");
  const archivadas = useMemo(() => (verArchivadas ? apuntesArchivados(a.base) : []), [a.base, a.datos, verArchivadas]);
  const marco = { hoy: a.hoy, zona: a.zona, ahora: a.ahora };
  const q = textoPlano(busca).trim();
  const visibles = q ? a.datos.apuntes.filter((p) => textoPlano(p.texto).includes(q)) : a.datos.apuntes;

  function guardar() {
    ponerError("");
    if (!texto.trim()) return ponerError("Escribe la nota.");
    const i = a.intentar({ tipo: "apunte", texto, dia: a.hoy, origen: "teclado" }, clave);
    if (!i.ok) return ponerError(i.error.message);
    ponerTexto("");
    otraClave();
    a.decir({ texto: "Nota guardada", tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "apunte_archivar", id: clave, archivado: true }) } });
  }

  function archivar(p: Apunte, archivado: boolean) {
    if (!a.orden({ tipo: "apunte_archivar", id: p.id, archivado })) return;
    a.decir({ texto: archivado ? "Nota archivada. No se borra." : "Nota recuperada", tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "apunte_archivar", id: p.id, archivado: !archivado }) } });
  }

  const tarjeta = (p: Apunte, archivada: boolean) => (
    <View key={p.id} style={s.panel} testID="nota">
      {editando?.id === p.id ? (
        <>
          <Campo nombre="Texto de la nota" testID="nota-editar-texto" style={{ minHeight: 96, textAlignVertical: "top" }} multiline maxLength={2000} value={editando.texto} onChangeText={(t) => ponerEditando({ ...editando, texto: t })} />
          <Boton
            t="Guardar cambios"
            prueba="nota-editar-guardar"
            fn={() => {
              const i = a.intentar({ tipo: "apunte_editar", id: p.id, version: editando.version, texto: editando.texto });
              if (!i.ok) return a.decir({ texto: i.error.message, tono: "error" });
              ponerEditando(null);
            }}
          />
          <Boton tono="linea" t="No cambiar nada" fn={() => ponerEditando(null)} />
        </>
      ) : (
        <>
          <Text style={s.fuerte}>{p.texto}</Text>
          <Text style={s.txt}>
            {cuando(p.creado, marco)}
            {ORIGEN[p.origen ?? ""] ?? ""}
          </Text>
          <View style={s.envuelve}>
            {archivada ? (
              <Chip t="Recuperar" nombre="Recuperar esta nota" fn={() => archivar(p, false)} />
            ) : (
              <>
                <Chip t="Editar" prueba="nota-editar" nombre="Editar esta nota" fn={() => ponerEditando({ id: p.id, version: p.version, texto: p.texto })} />
                <Chip t="Hacerla pendiente" nombre="Crear un pendiente con esta nota" fn={() => a.abrir({ tipo: "nueva", titulo: mayuscula(p.texto.split("\n")[0]!.slice(0, 220)) })} />
                <Chip t="Archivar" prueba="nota-archivar" nombre="Archivar esta nota" fn={() => archivar(p, true)} />
              </>
            )}
          </View>
        </>
      )}
    </View>
  );

  return (
    <>
      {!enSeccion && <Encabezado titulo="Notas" atras={a.cerrar} />}
      <Campo nombre="Nota nueva" testID="nota-texto" style={{ minHeight: 84, textAlignVertical: "top" }} multiline maxLength={2000} placeholder="Algo que quieres recordar, por ejemplo: el plomero cobra 500 pesos" value={texto} onChangeText={(t) => { ponerTexto(t); ponerError(""); }} />
      {!!error && <Nota tono="error" t={error} />}
      <Boton t="Guardar nota" prueba="nota-guardar" apagado={!texto.trim()} fn={guardar} />
      <Text style={s.txt}>También por voz: di «Nota: …» o «Toma nota de que…». Una nota no es un pendiente: no tiene fecha ni se completa.</Text>

      <Seccion t={`Mis notas · ${a.datos.apuntes.length}`} />
      {a.datos.apuntes.length > 4 && <Campo nombre="Buscar en mis notas" testID="nota-buscar" placeholder="Buscar en mis notas" autoCapitalize="none" value={busca} onChangeText={ponerBusca} />}
      {visibles.map((p) => tarjeta(p, false))}
      {!a.datos.apuntes.length && <Text style={s.txt}>Aún no tienes notas.</Text>}
      {!!a.datos.apuntes.length && !visibles.length && <Text style={s.txt}>Ninguna nota contiene eso.</Text>}

      <Boton tono="linea" t={verArchivadas ? "Ocultar archivadas" : "Ver notas archivadas"} prueba="notas-archivadas" fn={() => ponerVerArchivadas(!verArchivadas)} />
      {verArchivadas && archivadas.map((p) => tarjeta(p, true))}
      {verArchivadas && !archivadas.length && <Text style={s.txt}>No has archivado ninguna nota.</Text>}
    </>
  );
}
