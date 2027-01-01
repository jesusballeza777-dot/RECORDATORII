// Ajustes de Claude: aquí se conecta (o se apaga) la inteligencia por internet. Nemi funciona completo sin esto.
// La llave se escribe una sola vez en esta pantalla y se guarda en el almacén seguro del teléfono: no va a la base,
// ni al respaldo, ni a ningún registro, y nunca se vuelve a mostrar entera.
import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { disponibleDeClaude } from "../datos/platica";
import { NOMBRE_DE_MODELO, modeloPara, textoDeMicros } from "../nucleo/modelos";
import { CAUSA_DE_FALLA } from "../nucleo/orquesta";
import { FORMA_DE_LLAVE_DE_CLAUDE, llaveDisfrazada } from "../nucleo/peticion";
import { probarLlave } from "../nativo/claude";
import { borrarLlaveDeClaude, guardarLlaveDeClaude, leerLlaveDeClaude } from "../nativo/secreto";
import { Barra, Boton, Campo, Encabezado, Interruptor, Nota, Opciones, Seccion } from "../interfaz/piezas";
import { useTema } from "../interfaz/tema";
import { useAxiom } from "../interfaz/tienda";

const TOPES = [100, 300, 500, 1000] as const;

export function Claude() {
  const a = useAxiom();
  const { s } = useTema();
  const [escrita, ponerEscrita] = useState("");
  const [error, ponerError] = useState("");
  const [prueba, ponerPrueba] = useState<{ ok: boolean; texto: string } | null>(null);
  const [probando, ponerProbando] = useState(false);
  const [quitando, ponerQuitando] = useState(false);
  // La llave se lee cada vez que algo cambia (a.datos cambia con refrescar()).
  const llave = useMemo(() => leerLlaveDeClaude(), [a.datos, a.claudeListo]);
  const cuenta = useMemo(() => disponibleDeClaude(a.base, a.ahora, a.zona), [a.base, a.datos, a.ahora, a.zona]);
  const porcentaje = cuenta.tope > 0 ? Math.min(100, Math.round((cuenta.gastado / cuenta.tope) * 100)) : null;
  const preferencia = a.ajustes.modeloDeClaude;

  function guardar() {
    ponerError("");
    ponerPrueba(null);
    const limpia = escrita.trim();
    if (!FORMA_DE_LLAVE_DE_CLAUDE.test(limpia)) return ponerError("Eso no parece una llave de Claude. Empieza con «sk-ant-» y es larga. Cópiala completa desde la Consola de Claude.");
    if (!guardarLlaveDeClaude(limpia)) return ponerError("El teléfono no dejó guardar la llave. Intenta otra vez.");
    ponerEscrita("");
    a.refrescar();
    a.decir({ texto: "Llave guardada en el almacén seguro del teléfono", tono: "ok" });
  }

  async function probar() {
    if (!llave || probando) return;
    ponerProbando(true);
    ponerPrueba(null);
    const r = await probarLlave(llave);
    ponerProbando(false);
    ponerPrueba(r.ok ? { ok: true, texto: "Claude contestó. La llave funciona." } : { ok: false, texto: `${CAUSA_DE_FALLA[r.motivo]} No se cambió nada.` });
  }

  return (
    <>
      <Encabezado titulo="Claude" atras={a.cerrar} />
      <Text style={s.txt}>Tu compañero ya contesta dentro del teléfono, sin internet. Si conectas Claude, entiende preguntas más difíciles y puede leer fotos y PDF. Si un día no hay internet o se acaba el saldo, nada se rompe: contesta el teléfono.</Text>

      {!a.hayInternet && <Nota tono="alerta" t="Este Nemi se instaló sin permiso de internet, así que aquí Claude no se puede encender. Para usarlo instala el archivo «Nemi con Claude»: es la misma app, con tus mismos datos, y solo agrega ese permiso." />}

      <Seccion t="1. Tu llave" />
      {llave ? (
        <View style={s.panel} testID="llave-guardada">
          <Text style={s.fuerte}>Llave guardada: {llaveDisfrazada(llave)}</Text>
          <Text style={s.txt}>Vive en el almacén seguro de este teléfono. No entra al respaldo ni se puede leer desde aquí.</Text>
          {a.hayInternet && <Boton tono="claro" t={probando ? "Probando…" : "Probar la conexión"} prueba="claude-probar" apagado={probando} fn={() => void probar()} />}
          {!!prueba && <Nota tono={prueba.ok ? "info" : "error"} t={prueba.texto} />}
          {!quitando ? (
            <Boton tono="linea" t="Quitar la llave" prueba="claude-quitar" fn={() => ponerQuitando(true)} />
          ) : (
            <>
              <Text style={s.txt}>Se borra de este teléfono y Claude se apaga. Tu plática y tus papeles se quedan.</Text>
              <Boton
                tono="peligro"
                t="Sí, quitar la llave"
                prueba="claude-quitar-si"
                fn={() => {
                  void borrarLlaveDeClaude().then((ok) => {
                    ponerQuitando(false);
                    ponerPrueba(null);
                    if (!ok) return a.decir({ texto: "El teléfono no dejó borrar la llave. Intenta otra vez.", tono: "error" });
                    a.ajustar("claude", false);
                    a.decir({ texto: "Llave borrada. Claude quedó apagado.", tono: "ok" });
                  });
                }}
              />
              <Boton tono="linea" t="No quitarla" fn={() => ponerQuitando(false)} />
            </>
          )}
        </View>
      ) : (
        <>
          <Campo nombre="Llave de Claude" testID="claude-llave" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" spellCheck={false} maxLength={320} placeholder="Pega aquí tu llave (sk-ant-…)" value={escrita} onChangeText={ponerEscrita} />
          {!!error && <Nota tono="error" t={error} />}
          <Boton t="Guardar la llave" prueba="claude-guardar" apagado={!escrita.trim()} fn={guardar} />
          <View style={s.panel}>
            <Text style={s.fuerte}>Cómo conseguir tu llave</Text>
            <Text style={s.txt}>1. En el navegador entra a platform.claude.com (la Consola de Claude) y crea tu cuenta. Es distinta de la de claude.ai.</Text>
            <Text style={s.txt}>2. Ponle saldo (con 5 dólares alcanza para mucho) y, si puedes, un límite de gasto.</Text>
            <Text style={s.txt}>3. En «API keys» crea una llave nueva y cópiala.</Text>
            <Text style={s.txt}>4. Pégala aquí. No la mandes por chat ni por correo, y no la escribas en ningún otro lado.</Text>
          </View>
        </>
      )}

      <Seccion t="2. Tu permiso" />
      <View style={s.panel} testID="claude-que-sale">
        <Text style={s.fuerte}>Qué sale de tu teléfono cuando Claude contesta</Text>
        <Text style={s.txt}>• Tu pregunta.</Text>
        <Text style={s.txt}>• Los pedacitos de tus papeles, notas y recuerdos que sirven para contestarla (no todo lo demás).</Text>
        <Text style={s.txt}>• Tus pendientes de hoy y de mañana, y los últimos turnos de la plática.</Text>
        <Text style={s.txt}>• Un PDF o una foto, solo cuando tú apruebas leer ese papel, uno por uno.</Text>
        <Text style={s.txt}>Lo recibe Anthropic, la empresa que hace Claude. Nunca salen contraseñas, NIP ni tarjetas: esos ni siquiera se guardan. Tampoco sale tu llave de Claude a ningún otro lado. Cada envío queda anotado en «Lo que hizo el asistente».</Text>
      </View>
      <Interruptor
        prueba="claude-encender"
        titulo="Usar Claude por internet"
        detalle={a.claudeListo ? "Encendido. Cuando el teléfono no alcanza a contestar, pregunta a Claude." : !a.hayInternet ? "No disponible en esta instalación." : !llave ? "Primero guarda tu llave." : "Apagado. Todo se contesta dentro del teléfono."}
        valor={a.ajustes.claude && !!a.ajustes.permisoDeClaude}
        alCambiar={(v) => {
          if (v && !a.hayInternet) return a.decir({ texto: "Esta instalación no tiene permiso de internet.", tono: "error" });
          if (v && !llave) return a.decir({ texto: "Primero guarda tu llave de Claude.", tono: "error" });
          if (v) a.ajustar("permisoDeClaude", a.ahora);
          a.ajustar("claude", v);
        }}
      />

      <Seccion t="3. Cuánto puede gastar" />
      <Opciones nombre="Tope de gasto al mes, en dólares" prueba="claude-tope" valor={String(a.ajustes.topeDeClaude)} alElegir={(v) => a.ajustar("topeDeClaude", Number(v))} opciones={[...new Set<number>([...TOPES, a.ajustes.topeDeClaude])].sort((x, y) => x - y).map((c) => ({ v: String(c), t: `$${c / 100}` }))} />
      <Text testID="claude-gasto" style={s.fuerte}>
        Este mes: {textoDeMicros(cuenta.gastado)} de {textoDeMicros(cuenta.tope)}
      </Text>
      <Barra p={porcentaje} nombre={`Gasto del mes: ${porcentaje ?? 0} por ciento del tope`} />
      <Text style={s.txt}>Al llegar al tope, Claude deja de usarse hasta el mes siguiente y contesta el teléfono. Además, ninguna respuesta puede pasar de 5 centavos de dólar.</Text>

      <Seccion t="4. Qué tan listo" />
      <Opciones
        nombre="Modelo de Claude"
        prueba="claude-modelo"
        valor={preferencia}
        alElegir={(v) => a.ajustar("modeloDeClaude", v)}
        opciones={[
          { v: "automatico", t: "Automático" },
          { v: "rapido", t: "Económico" },
          { v: "capaz", t: "El más capaz" },
        ]}
      />
      <Text testID="claude-modelo-texto" style={s.txt}>
        {preferencia === "automatico" ? "Recomendado. " : preferencia === "rapido" ? "Gasta lo menos posible. " : "Contesta mejor lo difícil, pero cuesta varias veces más. "}
        Para platicar usa {NOMBRE_DE_MODELO[modeloPara("platica", preferencia)]}; para preguntas sobre tus papeles, {NOMBRE_DE_MODELO[modeloPara("papel", preferencia)]}; para leer fotos y PDF, {NOMBRE_DE_MODELO[modeloPara("leer", preferencia)]}.
      </Text>

      <Boton tono="linea" t="Ver todo lo que hizo el asistente" prueba="claude-actividad" fn={() => a.abrir({ tipo: "actividad" })} />
    </>
  );
}
