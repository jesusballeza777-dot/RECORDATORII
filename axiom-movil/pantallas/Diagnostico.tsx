// Diagnóstico: qué teléfono es, qué versión corre y si lo importante está en orden. No enseña nada de lo que guardaste.
import React, { useEffect, useMemo, useState } from "react";
import { Share, Text, View } from "react-native";
import { versionDe } from "../datos/migraciones";
import { permisoDeAvisos } from "../nativo/avisos";
import { estadoDelCifrado } from "../nativo/base";
import { permisoDeMicrofono, telefono, variante, vozEnEspanol } from "../nativo/diagnostico";
import { renglonesDeDiagnostico, resumenDeDiagnostico, type Diagnostico as Datos, type Permiso } from "../nucleo/diagnostico";
import { VERSION_DE_AXIOM } from "../nucleo/textos";
import { Boton, Encabezado, Nota } from "../interfaz/piezas";
import { useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

export function Diagnostico() {
  const { color, s } = useTema();
  const a = useAxiom();
  const [avisos, ponerAvisos] = useState<Permiso>("desconocido");
  const [microfono, ponerMicrofono] = useState<Permiso>("desconocido");
  const [voz, ponerVoz] = useState<Datos["voz"]>({ estado: "desconocido", idioma: null });
  useEffect(() => {
    let vivo = true;
    void permisoDeAvisos().then((p) => vivo && ponerAvisos(p), () => undefined);
    void permisoDeMicrofono().then((p) => vivo && ponerMicrofono(p));
    void vozEnEspanol().then((v) => vivo && ponerVoz(v));
    return () => {
      vivo = false;
    };
  }, []);
  const datos = useMemo<Datos>(() => {
    const cifrado = estadoDelCifrado();
    return {
      ...telefono(),
      axiom: VERSION_DE_AXIOM,
      variante: variante(),
      estructura: versionDe(a.base),
      zona: a.zona,
      cifrado: cifrado.version,
      baseEnClaro: cifrado.enClaro,
      avisos,
      microfono,
      voz,
      ultimoRespaldo: a.ajustes.ultimoRespaldo,
      ultimaTareaDeFondo: null,
    };
  }, [a.base, a.zona, a.ajustes.ultimoRespaldo, avisos, microfono, voz]);
  const resumen = resumenDeDiagnostico(datos);
  const compartir = () => {
    void Share.share({ message: resumen }).catch(() => a.decir({ texto: "No se pudo abrir el menú para compartir. Puedes seleccionar el texto y copiarlo.", tono: "alerta" }));
  };
  return (
    <>
      <Encabezado titulo="Diagnóstico" atras={a.cerrar} />
      <Text style={s.txt}>Lo que AXIOM sabe de este teléfono y de esta instalación. Sirve para encontrar por qué algo no funciona. No incluye nada de lo que has guardado.</Text>
      {datos.cifrado !== null && datos.baseEnClaro === true && <Nota tono="error" t="El archivo de tus datos se puede leer por fuera. Esto no debería pasar: no guardes nada importante y avisa a quien te dio esta versión." />}
      <View style={[s.panel, { gap: 0, paddingVertical: 4 }]} testID="diagnostico-datos">
        {renglonesDeDiagnostico(datos).map(([nombre, valor], i) => (
          <View key={nombre} style={{ paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: color.linea, gap: 2 }}>
            <Text style={[s.txt, { fontSize: 14 }]}>{nombre}</Text>
            <Text selectable style={s.fuerte}>
              {valor}
            </Text>
          </View>
        ))}
      </View>
      <Boton t="Compartir resumen" prueba="diagnostico-compartir" fn={compartir} />
      <Text style={s.txt}>Se abre el menú del teléfono, donde también puedes copiarlo. El resumen solo lleva los renglones de arriba.</Text>
    </>
  );
}
