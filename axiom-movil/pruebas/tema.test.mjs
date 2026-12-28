// Los colores también se prueban: que todo texto se lea y que la paleta conserve su identidad.
import test from "node:test";
import assert from "node:assert/strict";
import { PALETAS, PALETA_DE_AXIOM, contraste, faseDe, parejasDe } from "../interfaz/paletas.ts";

const HEX = /^#[0-9A-F]{6}$/;

/** Tono (0 a 360) y saturación (0 a 1) de un color, para comprobar que una familia lo es de verdad. */
function tonoDe(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return { tono: 0, saturacion: 0 };
  const t = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { tono: (t * 60 + 360) % 360, saturacion: d / max };
}

test("M130 contraste: cada pareja de letra y fondo que usa la app se puede leer, en las tres paletas", () => {
  for (const [nombre, p] of Object.entries(PALETAS)) {
    for (const par of parejasDe(p)) {
      const c = contraste(par.letra, par.fondo);
      assert.ok(c >= par.minimo, `${nombre}: ${par.que} (${par.letra} sobre ${par.fondo}) mide ${c.toFixed(2)} y necesita ${par.minimo}`);
    }
  }
});

test("M131 formato: todos los colores son #RRGGBB, sin transparencias escondidas", () => {
  for (const [nombre, p] of Object.entries(PALETAS)) {
    const todos = Object.entries(p).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : Array.isArray(v) ? v.map((x, i) => [`${k}[${i}]`, x]) : typeof v === "object" ? Object.entries(v).flatMap(([f, par]) => par.map((x, i) => [`${k}.${f}[${i}]`, x])) : []));
    assert.ok(todos.length >= 30, `${nombre}: se esperaban al menos 30 colores`);
    for (const [k, v] of todos) assert.match(v, HEX, `${nombre}.${k} = ${v}`);
  }
});

test("M132 calma: la paleta de AXIOM es clara, de un solo matiz y sin colores chillones", () => {
  const p = PALETAS[PALETA_DE_AXIOM];
  assert.equal(PALETA_DE_AXIOM, "agave");
  assert.equal(p.oscura, false);
  // Superficies muy claras y casi sin color: la saturación baja es lo que da calma.
  for (const k of ["fondo", "panel", "panelAlto", "riel", "linea"]) assert.ok(tonoDe(p[k]).saturacion <= 0.08, `${k} tiene demasiado color`);
  // Marca: toda en el mismo matiz azul agave (entre 185 y 205 grados), nunca saturada a tope.
  for (const k of ["acento", "acentoMedio", "acentoBorde", "acentoSuave", "tinta", "suave"]) {
    const { tono } = tonoDe(p[k]);
    assert.ok(tono >= 185 && tono <= 205, `${k} se salió del matiz de marca: ${tono.toFixed(0)}`);
  }
  assert.ok(tonoDe(p.acento).saturacion <= 0.8);
});

test("M133 identidad: el acento no se parece al naranja, al verde esmeralda ni al morado de otros asistentes", () => {
  const { tono } = tonoDe(PALETAS[PALETA_DE_AXIOM].acento);
  const lejos = (otro) => Math.min(Math.abs(tono - otro), 360 - Math.abs(tono - otro));
  assert.ok(lejos(tonoDe("#D97757").tono) >= 90, "muy cerca del naranja terracota");
  assert.ok(lejos(tonoDe("#10A37F").tono) >= 25, "muy cerca del verde esmeralda");
  assert.ok(lejos(tonoDe("#8B5CF6").tono) >= 50, "muy cerca del morado");
  assert.ok(lejos(tonoDe("#2563EB").tono) >= 25, "muy cerca del azul eléctrico");
});

test("M134 estados: atención y error se distinguen del acento y entre sí por matiz, no solo por claridad", () => {
  for (const [nombre, p] of Object.entries(PALETAS)) {
    const [acento, ambar, rojo] = [p.acento, p.ambar, p.rojo].map((c) => tonoDe(c).tono);
    const lejos = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    assert.ok(lejos(acento, ambar) >= 60, `${nombre}: ámbar muy cerca del acento`);
    assert.ok(lejos(acento, rojo) >= 60, `${nombre}: rojo muy cerca del acento`);
    assert.ok(lejos(ambar, rojo) >= 20, `${nombre}: ámbar y rojo se confunden`);
  }
});

test("M135 fases: cada hora del día cae en una fase y cada fase tiene sus dos brumas", () => {
  assert.equal(faseDe("04:59"), "noche");
  assert.equal(faseDe("05:00"), "amanecer");
  assert.equal(faseDe("09:00"), "dia");
  assert.equal(faseDe("17:00"), "tarde");
  assert.equal(faseDe("21:00"), "noche");
  for (const p of Object.values(PALETAS)) for (const fase of ["amanecer", "dia", "tarde", "noche"]) assert.equal(p.luces[fase].length, 2);
});
