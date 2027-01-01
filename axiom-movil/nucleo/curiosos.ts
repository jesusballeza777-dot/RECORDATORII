// Datos curiosos que el compañero cuenta. Es una lista fija, escrita a mano y comprobada (1 de enero de 2027):
// cada dato lleva la fuente donde se verificó. No se genera nada: si un dato no está aquí, el compañero no lo dice.
// Regla del proyecto: nada inventado. Para agregar uno, primero se comprueba y se anota su fuente.
export interface DatoCurioso {
  clave: string;
  /** Si habla de una especie de compañero, su clave: quien tiene ese compañero lo oye primero. */
  especie?: string;
  texto: string;
  /** Dónde se comprobó. No se muestra en la burbuja; se puede ver en «Mi avance». */
  fuente: string;
}

export const DATOS_CURIOSOS: readonly DatoCurioso[] = [
  { clave: "ajolote", especie: "ajolote", texto: "El ajolote puede volver a formar una pata completa, y hasta partes de su corazón y de su cerebro.", fuente: "Gaceta UNAM, «Investigaciones universitarias para preservar el ajolote»" },
  { clave: "colibri", especie: "colibri", texto: "En pleno vuelo, el corazón de un colibrí puede latir más de mil veces por minuto.", fuente: "National Geographic en Español, «Cómo se adaptan los colibríes»" },
  { clave: "xolo", especie: "xolo", texto: "El xoloitzcuintle es una raza mexicana muy antigua: acompaña a la gente de aquí desde hace unos tres mil años.", fuente: "Estándar FCI n.º 234 y Gaceta UNAM" },
  { clave: "jaguar", especie: "jaguar", texto: "El jaguar es el felino más grande de América y el tercero del mundo, después del tigre y el león.", fuente: "WWF, ficha del jaguar" },
  { clave: "teporingo", especie: "conejo", texto: "El teporingo es el segundo conejo más pequeño del mundo y solo vive en los volcanes del centro de México.", fuente: "National Geographic, «Volcano rabbit»" },
  { clave: "tlacuache", especie: "tlacuache", texto: "El tlacuache es marsupial: sus crías terminan de crecer en una bolsa. Y cuando se asusta, se hace el muerto.", fuente: "Mongabay Latam y SEP, «El tlacuache»" },
  { clave: "tortuga", especie: "tortuga", texto: "El caparazón de una tortuga es parte de su esqueleto: está unido a sus costillas y a su columna.", fuente: "EcuRed, «Tortugas»; Wikipedia, «Turtle shell»" },
  { clave: "tecolote", especie: "tecolote", texto: "Un tecolote puede girar la cabeza hasta unos 270 grados sin cortarse la sangre al cerebro.", fuente: "Johns Hopkins, 2013 (National Geographic)" },
  { clave: "monarca", especie: "monarca", texto: "La mariposa monarca vuela más de 4,000 kilómetros desde Canadá hasta los bosques del centro de México.", fuente: "UICN y WWF, «La gran migración de la mariposa monarca»" },
  { clave: "nopal", especie: "nopal", texto: "El águila del Escudo Nacional está parada sobre un nopal.", fuente: "Ley sobre el Escudo, la Bandera y el Himno Nacionales, artículo 2" },
  { clave: "habito66", texto: "En un estudio, volver algo un hábito tomó en promedio 66 días. A unos les tomó 18 y a otros muchos más: cada quien a su paso.", fuente: "Lally y otros, European Journal of Social Psychology, 2010" },
  { clave: "undia", texto: "En ese mismo estudio, fallar un día no echó a perder el hábito. Lo que cuenta es volver.", fuente: "Lally y otros, European Journal of Social Psychology, 2010" },
  { clave: "150", texto: "Para un adulto se recomiendan 150 minutos de actividad moderada a la semana: son 30 minutos, cinco días.", fuente: "CDC, «Adult Activity: An Overview»" },
  { clave: "siete", texto: "Para un adulto se recomienda dormir siete horas o más cada noche.", fuente: "Academia Estadounidense de Medicina del Sueño, consenso de 2015" },
];
