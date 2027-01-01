// «Prueba decir…»: tres frases de ejemplo bajo el micrófono. Primero lo que la persona todavía no ha usado; lo demás rota.
// Reglas puras: no lee reloj ni base. Ninguna frase se guarda sola: tocarla la lleva a revisar, igual que dictarla.

export interface UsoDeLaVoz {
  /** Pendientes guardados, con y sin aviso. */
  pendientes: number;
  conAviso: number;
  notas: number;
  objetivos: number;
  /** Días marcados en algún objetivo. */
  marcas: number;
  metas: number;
}

interface Ejemplo {
  frase: string;
  /** Qué enseña. La persona ya lo sabe cuando lo ha usado. */
  sabe: (u: UsoDeLaVoz) => boolean;
  /** Solo tiene sentido si… */
  aplica?: (u: UsoDeLaVoz) => boolean;
}

const EJEMPLOS: readonly Ejemplo[] = [
  { frase: "Gym 6:30", sabe: (u) => u.conAviso > 0 },
  { frase: "Cada martes y jueves clase de inglés a las 7 de la tarde", sabe: (u) => u.objetivos > 0 },
  { frase: "Idea: regalo para mamá", sabe: (u) => u.notas > 0 },
  { frase: "Ya fui al gym", sabe: (u) => u.marcas > 0, aplica: (u) => u.objetivos > 0 },
  { frase: "Salida con mis amigos a las 7 pm", sabe: (u) => u.conAviso > 1 },
  { frase: "Dentista mañana 10 am", sabe: (u) => u.conAviso > 2 },
  { frase: "Comprar pan y luego pasar por la tintorería", sabe: (u) => u.pendientes > 3 },
  { frase: "No olvidar el cargador", sabe: (u) => u.pendientes > 0 },
  { frase: "¿Qué me falta hoy?", sabe: (u) => u.pendientes > 5 },
  { frase: "Reporte de la semana", sabe: (u) => u.pendientes > 8 },
  { frase: "Recuérdame en 20 minutos sacar la ropa", sabe: (u) => u.conAviso > 4 },
  { frase: "Pagar la luz el 15", sabe: (u) => u.pendientes > 2 },
  // Preguntas como a un asistente: se contestan con lo guardado, sin internet.
  { frase: "¿Qué tengo mañana?", sabe: (u) => u.pendientes > 4 },
  { frase: "¿Qué sigue?", sabe: (u) => u.pendientes > 6 },
];

/** Todas las frases de ejemplo, para la lista completa de la pantalla. */
export const FRASES_DE_EJEMPLO: readonly string[] = EJEMPLOS.map((e) => e.frase);

/** Tres frases para enseñar. `turno` las va rotando (por ejemplo, el día del mes). */
export function sugerenciasDeVoz(uso: UsoDeLaVoz, turno: number, cuantas = 3): string[] {
  const validas = EJEMPLOS.filter((e) => !e.aplica || e.aplica(uso));
  const nuevas = validas.filter((e) => !e.sabe(uso));
  const sabidas = validas.filter((e) => e.sabe(uso));
  const girar = <T>(lista: T[], n: number): T[] => (lista.length ? [...lista.slice(n % lista.length), ...lista.slice(0, n % lista.length)] : lista);
  const t = Math.max(0, Math.floor(turno));
  return [...girar(nuevas, t), ...girar(sabidas, t)].slice(0, cuantas).map((e) => e.frase);
}
