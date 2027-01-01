// Sonidos en la vista previa: no suena nada. Lo que habría sonado queda anotado en `window.axiom.sonidos`
// para que las pruebas de pantalla puedan comprobarlo.
export type Sonido = "premio" | "nivel";

const anotados: Sonido[] = [];
const g = globalThis as unknown as { axiom?: { sonidos?: Sonido[] } };
if (g.axiom) g.axiom.sonidos = anotados;

export function sonar(cual: Sonido): void {
  if (g.axiom && g.axiom.sonidos !== anotados) g.axiom.sonidos = anotados;
  anotados.push(cual);
}
