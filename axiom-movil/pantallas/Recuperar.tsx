// Cuando la base está en el teléfono pero no se puede abrir. No crea otra base ni otra llave por su cuenta:
// explica qué pasó y solo empieza de nuevo si la persona lo confirma. La base que no abre se guarda aparte, no se borra.
import React, { useState } from "react";
import { Text, View } from "react-native";
import type { MotivoDeRecuperar } from "../datos/apertura";
import { Boton, Nota } from "../interfaz/piezas";
import { useTema } from "../interfaz/tema";

const TITULO: Record<MotivoDeRecuperar, string> = {
  falta_llave: "Tus datos están aquí, pero falta la llave que los abre",
  no_abre: "La llave de este teléfono no abre tus datos",
  sin_cifrado: "Esta instalación no trae el cifrado",
};

const EXPLICACION: Record<MotivoDeRecuperar, string> = {
  falta_llave:
    "AXIOM guarda tus datos cifrados y deja la llave en el almacén seguro del teléfono. La base sigue en su lugar, pero la llave ya no está. Suele pasar cuando el teléfono se restauró desde una copia o se borraron sus datos seguros. Sin esa llave nadie puede leer la base, tampoco AXIOM.",
  no_abre: "La base sigue en su lugar y hay una llave guardada, pero no la abre. El archivo puede estar dañado o ser de otra instalación.",
  sin_cifrado: "Esta versión se compiló sin la pieza que cifra la base. Para no dejar tus datos a la vista, AXIOM no guardó nada. Instala el archivo correcto de AXIOM Personal y vuelve a abrir.",
};

export function Recuperar({ motivo, alReintentar, alEmpezarDeNuevo }: { motivo: MotivoDeRecuperar; alReintentar: () => void; alEmpezarDeNuevo: () => void }) {
  const { s } = useTema();
  const [confirmando, confirmar] = useState(false);
  return (
    <View style={{ gap: 14 }} testID={"recuperar-" + motivo}>
      <Text accessibilityRole="header" style={[s.titulo, { fontSize: 26, lineHeight: 32 }]}>
        {TITULO[motivo]}
      </Text>
      <Text style={s.txt}>{EXPLICACION[motivo]}</Text>
      <Nota t="No se borró ni se cambió nada." />
      <Boton t="Intentar otra vez" prueba="recuperar-reintentar" fn={alReintentar} />
      {motivo !== "sin_cifrado" &&
        (confirmando ? (
          <Nota tono="alerta" t="Vas a empezar con AXIOM vacío. La base que no se puede abrir no se borra: se guarda aparte en el teléfono, con otro nombre. Enseguida podrás restaurar tu respaldo con su contraseña.">
            <Boton t="Sí, empezar de nuevo y restaurar" prueba="recuperar-confirmar" fn={alEmpezarDeNuevo} />
            <Boton tono="linea" t="Todavía no" prueba="recuperar-cancelar" fn={() => confirmar(false)} />
          </Nota>
        ) : (
          <Boton tono="linea" t="Tengo un respaldo: empezar de nuevo y restaurarlo" prueba="recuperar-empezar" fn={() => confirmar(true)} />
        ))}
      <Text style={s.txt}>Si no tienes un respaldo, no toques «empezar de nuevo» todavía: la base sigue guardada y quizá se pueda recuperar la llave.</Text>
    </View>
  );
}
