// Nemi 0.17.0: el dueño pidió «casi casi un juego dinámico con el personaje y sea increíble… hazlo excepcional».
// Tres juegos con el compañero: «A brincar» (correr y brincar), «Lluvia de fruta» (atrapar) y «Pares» (memoria).
// Aquí se prueban las reglas puras: que toda pista se pueda pasar, que la misma semilla dé la misma partida, los
// puntos, las medallas, el reto de hoy, el empujón de lo que cumples y que la partida se guarde por la puerta de
// escritura sin cambiar nada más. Solo datos ficticios. Lo que se ve y se toca se prueba en los recorridos (P102…).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { COSAS_DE_JUEGO, FRANJAS } from "../nucleo/arteDeJuego.ts";
import { AIRE, EL, MEDIDAS, PASO, PISTA, cajaDeEl, cuerpoDe, esObstaculo, holguraEn, margenDe, metrosDe, nuevaCarrera, pasoDeCarrera, puntosDeCarrera, puntosPor, robotDeCarrera } from "../nucleo/carrera.ts";
import { HUERTO, LADO_DE_FRUTA, LEJOS_DEL_ABEJORRO, RECOLECTOR, bordeDeCanasta, xDelDedo, multiplicadorDe, nuevaCosecha, pasoDeCosecha, quedaDe, robotDeCosecha } from "../nucleo/cosecha.ts";
import { ESPECIES, PREMIOS } from "../nucleo/criaturas.ts";
import { estadoDelCompanero } from "../nucleo/companero.ts";
import { JUEGOS, MEDALLAS_POSIBLES, esJuego, estaturaDe, fraseDeResultado, impulsosDe, juegoDe, leerPartida, marcasDe, medallaDe, medallasGanadas, partidaCreible, retoCumplido, retoDe, retosCumplidos, semillaDe, semillaDePartida, siguienteMedalla, textoDeImpulso } from "../nucleo/juegos.ts";
import { PAREJAS, esconder, nuevosPares, puntosDePares, voltear } from "../nucleo/pares.ts";
import { entradaDelCompanero } from "../datos/companero.ts";
import { leer } from "../datos/consultas.ts";
import { exportar } from "../datos/respaldo.ts";
import { base, ejecutar, a, DIA, ZONA } from "./apoyo.mjs";

const AQUI = new URL("../", import.meta.url);
const fuente = (ruta) => readFileSync(new URL(ruta, AQUI), "utf8");
const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const SEMILLAS = Array.from({ length: 24 }, (_, i) => (i + 1) * 104729);

/** Juega una carrera con quien decida cuándo tocar. Devuelve la carrera y lo que pasó. */
function correr(semilla, segundos, toca, vidas = 1, marca = 0) {
  const e = nuevaCarrera(semilla, vidas, marca);
  const pasaron = [];
  while (!e.fin && e.t < segundos) {
    pasoDeCarrera(e, toca(e));
    for (const x of e.sucesos) pasaron.push({ ...x, t: e.t });
    e.sucesos.length = 0;
  }
  return { e, pasaron };
}

function cosechar(semilla, impulsos, lleva) {
  const e = nuevaCosecha(semilla, impulsos);
  const pasaron = [];
  let fuera = 0;
  while (!e.fin) {
    pasoDeCosecha(e, lleva(e));
    for (const x of e.sucesos) pasaron.push(x);
    e.sucesos.length = 0;
    if (e.x < RECOLECTOR.canasta.ancho / 2 - 0.01 || e.x > HUERTO.ancho - RECOLECTOR.canasta.ancho / 2 + 0.01) fuera++;
  }
  return { e, pasaron, fuera };
}

/** La caja de choque de una cosa de «A brincar», como la calculan las reglas. */
function cajaDeCosa(c) {
  const m = MEDIDAS[c.tipo];
  const x0 = c.x + m.caja.dx;
  const h1 = c.h + m.alto - m.caja.dy;
  return { x0, x1: x0 + m.caja.ancho, h0: h1 - m.caja.alto, h1 };
}

/** Una carrera recién empezada con una sola cosa puesta a mano (la pista todavía no pone nada: tarda más de dos segundos). */
function conCosa(tipo, x, h = 0, vidas = 1) {
  const e = nuevaCarrera(1, vidas);
  e.cosas.push({ n: 999, tipo, x, h, viva: true, cerca: 99 });
  return e;
}

/** Corre esos pasos tocando solo en el paso `toque` (o nunca) y junta lo que pasó. */
function pasosCon(e, pasos, toque = -1, cadaPaso = null) {
  const pasaron = [];
  for (let i = 0; i < pasos && !e.fin; i++) {
    pasoDeCarrera(e, i === toque);
    pasaron.push(...e.sucesos.map((x) => x.tipo));
    e.sucesos.length = 0;
    if (cadaPaso) cadaPaso(e);
  }
  return pasaron;
}

test("J01 A brincar: la misma semilla y los mismos toques dan la misma carrera; otra semilla, otra pista", () => {
  const cadaMedio = (e) => Math.round(e.t / PASO) % 60 === 0;
  const uno = correr(7, 12, cadaMedio, 3).e;
  const dos = correr(7, 12, cadaMedio, 3).e;
  assert.deepEqual(JSON.parse(JSON.stringify(uno)), JSON.parse(JSON.stringify(dos)));
  const otra = correr(8, 12, cadaMedio, 3).e;
  assert.notDeepEqual(uno.cosas.map((c) => [c.tipo, Math.round(c.x)]), otra.cosas.map((c) => [c.tipo, Math.round(c.x)]));
  // Las reglas no miran el reloj ni usan el azar del teléfono: todo sale de la semilla.
  for (const ruta of ["nucleo/carrera.ts", "nucleo/cosecha.ts", "nucleo/pares.ts", "nucleo/juegos.ts"]) {
    const t = sinComentarios(fuente(ruta));
    assert.equal(/Date\.|Math\.random|performance\./.test(t), false, `${ruta} mira el reloj o usa el azar del teléfono`);
    const importa = [...t.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    assert.ok(importa.every((i) => i.startsWith("./")), `${ruta} sale del núcleo: ${importa}`);
  }
});

test("J02 A brincar es justa: quien brinca a tiempo pasa TODAS las pistas un minuto entero sin un solo golpe", () => {
  let estrellas = 0;
  for (const semilla of SEMILLAS) {
    const { e, pasaron } = correr(semilla, 60, (c) => robotDeCarrera(c));
    assert.equal(pasaron.filter((x) => x.tipo === "golpe").length, 0, `semilla ${semilla}: hubo un golpe imposible de evitar`);
    assert.equal(e.fin, false);
    assert.ok(e.t >= 60);
    estrellas += e.estrellas;
  }
  assert.ok(estrellas / SEMILLAS.length > 60, "brincando bien se juntan estrellas de camino");
});

test("J03 A brincar: empieza suave, se pone difícil poco a poco y no brincar termina la carrera", () => {
  for (const semilla of SEMILLAS.slice(0, 12)) {
    // Sin tocar nunca: el primer obstáculo tarda más de dos segundos en llegar, y ahí se acaba con un corazón.
    const { e, pasaron } = correr(semilla, 30, () => false);
    const golpe = pasaron.find((x) => x.tipo === "golpe");
    assert.ok(golpe && golpe.t > 2, `semilla ${semilla}: el primer golpe llegó a los ${golpe?.t}`);
    assert.equal(e.fin, true);
    assert.ok(pasaron.some((x) => x.tipo === "fin"));
    // Con tres corazones dura más: después de cada golpe hay un rato sin poder chocar.
    const con3 = correr(semilla, 30, () => false, 3).e;
    assert.ok(con3.t > e.t + 1.5, "tres corazones duran más que uno");
    assert.equal(con3.fin, true);
  }
  // La velocidad sube y tiene tope; la tolerancia baja y tiene piso.
  const larga = correr(5, 90, (c) => robotDeCarrera(c)).e;
  assert.ok(larga.v > 140 && larga.v <= 150);
  assert.ok(holguraEn(0) > holguraEn(30) && holguraEn(30) > holguraEn(600));
  assert.equal(holguraEn(600), 0.05);
  // Los corazones van de uno a tres, pase lo que pase.
  assert.equal(nuevaCarrera(1, 0).vidas, 1);
  assert.equal(nuevaCarrera(1, 9).vidas, 3);
  assert.equal(nuevaCarrera(1, 2.4).vidas, 2);
});

test("J04 A brincar: un brinco, un segundo brinco en el aire y nada más; el toque un pelín antes de caer sí cuenta", () => {
  const e = nuevaCarrera(3, 3);
  const eventos = [];
  const paso = (toca) => {
    pasoDeCarrera(e, toca);
    eventos.push(...e.sucesos.map((x) => x.tipo));
    e.sucesos.length = 0;
  };
  paso(true);
  assert.ok(e.h > 0 || e.vh > 0, "despega");
  for (let i = 0; i < 20; i++) paso(false);
  const alto1 = e.h;
  paso(true);
  for (let i = 0; i < 5; i++) paso(false);
  assert.ok(eventos.includes("brinco") && eventos.includes("doble"));
  paso(true); // un tercer toque en el aire no hace nada
  assert.equal(eventos.filter((x) => x === "doble").length, 1);
  let tope = alto1;
  while (e.h > 0 || e.vh > 0) {
    tope = Math.max(tope, e.h);
    paso(false);
  }
  assert.ok(tope > alto1 + 10, "el segundo brinco lo sube más");
  assert.ok(eventos.includes("aterriza"));
  assert.equal(eventos.filter((x) => x === "brinco").length, 1, "un toque dado muy arriba se olvida: al caer no brinca solo");
  // El toque guardado: ya sin brincos en el aire, tocar un instante antes de caer lo hace brincar al tocar el piso.
  paso(true);
  paso(false);
  paso(true);
  let tocado = false;
  for (let n = 0; n < 4000 && (e.h > 0 || e.vh > 0); n++) {
    const ya = !tocado && e.vh < 0 && e.h < 3;
    tocado = tocado || ya;
    paso(ya);
  }
  assert.ok(tocado);
  assert.equal(eventos.filter((x) => x === "brinco").length, 3, "el toque dado un instante antes de caer se respeta");
  // Dos toques casi juntos, al despegar, nunca suben menos que uno solo (el segundo brinco no frena al primero).
  const alturaCon = (segundoToque) => {
    const c = nuevaCarrera(3, 3);
    let tope = 0;
    for (let i = 0; i < 200; i++) {
      pasoDeCarrera(c, i === 0 || i === segundoToque);
      c.sucesos.length = 0;
      tope = Math.max(tope, c.h);
      if (i > 0 && c.h <= 0) break;
    }
    return tope;
  };
  const unSolo = alturaCon(-1);
  assert.ok(unSolo > 30 && unSolo < 34, `un brinco sube ${unSolo}`);
  for (const k of [1, 2, 3, 4, 6, 8, 12, 20]) assert.ok(alturaCon(k) >= unSolo - 0.01, `con el segundo toque ${k} pasos después sube ${alturaCon(k)}, menos que con uno (${unSolo})`);
  // El rato en el aire es el que usan las pistas para dejar espacio.
  assert.ok(AIRE > 0.5 && AIRE < 0.8);
  assert.ok(EL.x + EL.lado < PISTA.ancho / 2, "corre del lado izquierdo para ver lo que viene");
});

test("J05 A brincar: puntos = metros + 5 por estrella + 10 por pasar por poquito, y la marca anterior se avisa una sola vez", () => {
  assert.equal(metrosDe({ avance: 1239 }), 123);
  assert.equal(puntosDeCarrera({ avance: 1239, estrellas: 4, cerquitas: 2 }), 123 + 20 + 20);
  const { e, pasaron } = correr(11, 40, (c) => robotDeCarrera(c), 1, 50);
  assert.equal(pasaron.filter((x) => x.tipo === "marca").length, 1);
  assert.ok(puntosDeCarrera(e) > 50);
  assert.equal(correr(11, 40, (c) => robotDeCarrera(c), 1, 0).pasaron.filter((x) => x.tipo === "marca").length, 0, "sin marca anterior no hay aviso");
  // Cada estrella que se junta se avisa con su lugar, para el destello.
  const juntadas = pasaron.filter((x) => x.tipo === "estrella");
  assert.equal(juntadas.length, e.estrellas);
  assert.ok(juntadas.every((x) => Number.isFinite(x.x) && Number.isFinite(x.y)));
  // Una maceta sola deja un rato cómodo para brincar a cualquier velocidad (lo difícil lo ponen los grupos, no la prisa).
  const maceta = [{ x0: 300, x1: 310, h0: 0, h1: 14 }];
  const lento = margenDe(maceta, 80);
  const rapido = margenDe(maceta, 150);
  assert.ok(lento && lento.hasta - lento.desde > 0.2, "al principio hay más de dos décimas de segundo para atinarle");
  assert.ok(rapido && rapido.hasta - rapido.desde > 0.2, "a toda velocidad también");
  assert.equal(margenDe([{ x0: 100, x1: 400, h0: 0, h1: 14 }], 80), null, "algo demasiado largo no se puede brincar: la pista nunca lo pone");
  assert.equal(puntosPor(123, 4, 2), 163);
  // Cada cosa sola llega cuando ya deja, para brincarla, el doble de la holgura del momento (como los grupos de dos).
  const primeraVez = {};
  for (const semilla of SEMILLAS) {
    const c = nuevaCarrera(semilla, 3);
    let vistas = 0;
    while (c.t < 40) {
      pasoDeCarrera(c, robotDeCarrera(c));
      c.sucesos.length = 0;
      for (const x of c.cosas) {
        if (x.n < vistas) continue;
        vistas = x.n + 1;
        primeraVez[x.tipo] = Math.min(primeraVez[x.tipo] ?? 99, c.t);
      }
    }
  }
  for (const tipo of ["maceta", "cubeta", "tronco", "nopal"]) {
    const t = primeraVez[tipo];
    assert.ok(t !== undefined, `en 24 pistas de 40 segundos nunca salió ${tipo}`);
    const v = Math.min(150, 80 + 1.1 * t);
    const m = margenDe([cajaDeCosa({ tipo, x: 300, h: 0 })], v);
    // (El rato se mide en pasos de 1/120 y cuenta los dos extremos: por eso se le suma un paso.)
    assert.ok(m && m.hasta - m.desde + PASO >= 2 * holguraEn(t), `${tipo} salió a los ${t.toFixed(1)} s y solo deja ${m ? (m.hasta - m.desde).toFixed(3) : 0} s para brincarlo (se piden ${(2 * holguraEn(t)).toFixed(3)})`);
  }
  assert.ok(primeraVez.tronco > 14 && primeraVez.nopal > 18 && primeraVez.pajaro > 20, "lo que pide más puntería llega después");
});

test("J05b A brincar: por poquito, la burbuja, el corazón y el imán hacen lo que dicen", () => {
  // Por poquito: brincando una maceta, hay momentos que pasan rozando y dan 10 puntos; ninguno de esos es un golpe.
  let rozando = 0;
  let limpios = 0;
  for (let toque = 0; toque < 130; toque++) {
    const e = conCosa("maceta", 130);
    const pasaron = pasosCon(e, 200, toque);
    if (pasaron.includes("golpe")) continue;
    limpios++;
    if (pasaron.includes("cerquita")) {
      rozando++;
      assert.equal(e.cerquitas, 1);
      assert.equal(puntosDeCarrera(e), metrosDe(e) + 10);
    } else assert.equal(e.cerquitas, 0);
  }
  assert.ok(limpios > 20 && rozando >= 2 && rozando < limpios, `de ${limpios} brincos limpios, ${rozando} pasaron por poquito`);
  // Recién golpeado atraviesa las cosas: eso no es un golpe y tampoco es «por poquito», aunque el parpadeo se acabe a medio cruce.
  for (const tipo of ["maceta", "pajaro"]) {
    for (let intocable = 0.3; intocable < 1.3; intocable += 0.05) {
      for (const toque of [-1, 30, 50, 70]) {
        const e = conCosa(tipo, 110, tipo === "pajaro" ? 32 : 0, 3);
        e.intocable = intocable;
        let encimado = false;
        const pasaron = pasosCon(e, 170, toque, (c) => {
          const cosa = c.cosas.find((x) => x.n === 999);
          if (!cosa) return;
          const k = cajaDeCosa(cosa);
          const yo = cajaDeEl(c.h);
          if (k.x0 < yo.x1 && k.x1 > yo.x0 && k.h0 < yo.h1 && k.h1 > yo.h0) encimado = true;
        });
        if (encimado) assert.equal(pasaron.includes("cerquita"), false, `${tipo}: lo atravesó (parpadeo ${intocable.toFixed(2)}, toque ${toque}) y contó como por poquito`);
      }
    }
  }
  // La burbuja aguanta un golpe: no quita corazón, se gasta y deja un momento de respiro.
  const conBurbuja = conCosa("burbuja", 100, 6, 2);
  assert.ok(pasosCon(conBurbuja, 80).includes("poder"));
  assert.equal(conBurbuja.escudo, true);
  conBurbuja.cosas.push({ n: 1000, tipo: "maceta", x: 120, h: 0, viva: true, cerca: 99 });
  const choque = pasosCon(conBurbuja, 150);
  assert.ok(choque.includes("escudo") && choque.includes("golpe"));
  assert.equal(conBurbuja.vidas, 2, "la burbuja se llevó el golpe");
  assert.equal(conBurbuja.escudo, false);
  // Sin burbuja, el mismo choque quita un corazón; con uno solo, termina.
  const sinNada = conCosa("maceta", 120, 0, 2);
  pasosCon(sinNada, 150);
  assert.equal(sinNada.vidas, 1);
  const ultimo = conCosa("maceta", 120, 0, 1);
  assert.ok(pasosCon(ultimo, 150).includes("fin"));
  assert.equal(ultimo.fin, true);
  // El corazón suma uno, hasta tres.
  const conCorazon = conCosa("corazon", 100, 6, 1);
  pasosCon(conCorazon, 80);
  assert.equal(conCorazon.vidas, 2);
  const lleno = conCosa("corazon", 100, 6, 3);
  pasosCon(lleno, 80);
  assert.equal(lleno.vidas, 3);
  // El imán: una estrella alta, que sin brincar no se alcanza, llega sola.
  const alta = () => ({ n: 1001, tipo: "estrella", x: 150, h: 44, viva: true, cerca: 99 });
  const sinIman = nuevaCarrera(1, 1);
  sinIman.cosas.push(alta());
  pasosCon(sinIman, 200);
  assert.equal(sinIman.estrellas, 0);
  const conIman = conCosa("iman", 90, 6, 1);
  conIman.cosas.push(alta());
  pasosCon(conIman, 200);
  assert.ok(conIman.iman > 0, "el imán dura varios segundos");
  assert.equal(conIman.estrellas, 1);
});

test("J06 Lluvia de fruta: dura un minuto (más cinco segundos por empujón, hasta dos) y la misma semilla da la misma lluvia", () => {
  assert.equal(nuevaCosecha(1, 0).dura, 60);
  assert.equal(nuevaCosecha(1, 1).dura, 65);
  assert.equal(nuevaCosecha(1, 2).dura, 70);
  assert.equal(nuevaCosecha(1, 7).dura, 70);
  assert.equal(quedaDe({ t: 0, dura: 60 }), 60);
  assert.equal(quedaDe({ t: 59.2, dura: 60 }), 1);
  assert.equal(quedaDe({ t: 61, dura: 60 }), 0);
  const uno = cosechar(21, 0, (e) => robotDeCosecha(e)).e;
  const dos = cosechar(21, 0, (e) => robotDeCosecha(e)).e;
  assert.deepEqual(JSON.parse(JSON.stringify(uno)), JSON.parse(JSON.stringify(dos)));
  assert.equal(uno.fin, true);
  assert.ok(uno.t >= 60 && uno.t < 60.1);
  // Cada cinco seguidas vale más, hasta ×4.
  assert.deepEqual([0, 4, 5, 9, 10, 15, 40].map(multiplicadorDe), [1, 1, 2, 2, 3, 4, 4]);
});

test("J07 Lluvia de fruta es justa: yendo derecho por la fruta se atrapa toda y ningún abejorro pica; sin moverse, casi nada", () => {
  let robot = 0;
  let quieto = 0;
  for (const semilla of SEMILLAS.slice(0, 16)) {
    for (const impulsos of [0, 2]) {
      const r = cosechar(semilla, impulsos, (e) => robotDeCosecha(e));
      assert.equal(r.e.caidas, 0, `semilla ${semilla}: se cayeron ${r.e.caidas} frutas que no se podían alcanzar`);
      assert.equal(r.e.picadas, 0, `semilla ${semilla}: un abejorro picó a quien iba derecho por la fruta`);
      assert.equal(r.fuera, 0);
      assert.equal(r.e.mejorRacha, r.e.atrapadas);
      // La cuenta cuadra: lo atrapado es lo que se avisó.
      assert.equal(r.pasaron.filter((x) => x.tipo === "atrapa" || x.tipo === "dorada").length, r.e.atrapadas);
      assert.equal(r.pasaron.filter((x) => x.tipo === "dorada").length, r.e.doradas);
      assert.equal(r.pasaron.filter((x) => x.tipo === "fin").length, 1);
      if (impulsos === 0) robot += r.e.puntos;
    }
    const parado = cosechar(semilla, 0, () => null);
    quieto += parado.e.puntos;
    assert.equal(parado.pasaron.filter((x) => x.tipo === "cae").length, parado.e.caidas);
    assert.equal(parado.pasaron.filter((x) => x.tipo === "pica").length, parado.e.picadas);
  }
  assert.ok(robot / 16 > 350, `jugando perfecto se pasa de 350 puntos (promedio ${robot / 16})`);
  assert.ok(quieto / 16 < 60, `sin moverse no se llega lejos (promedio ${quieto / 16})`);
  // La regla que lo hace justo, vista paso a paso: el abejorro cae a un lado de TODA la fruta que está cayendo, lejos.
  let abejorros = 0;
  for (const semilla of SEMILLAS.slice(0, 8)) {
    const e = nuevaCosecha(semilla, 2);
    const vistos = new Set();
    while (!e.fin) {
      pasoDeCosecha(e, robotDeCosecha(e));
      e.sucesos.length = 0;
      for (const b of e.frutas) {
        if (!b.viva || b.tipo !== "abejorro") continue;
        vistos.add(b.n);
        const lados = new Set();
        for (const f of e.frutas) {
          if (!f.viva || f.tipo === "abejorro") continue;
          assert.ok(Math.abs(f.x - b.x0) >= LEJOS_DEL_ABEJORRO, `semilla ${semilla}, ${e.t.toFixed(2)} s: una fruta en ${f.x} y el abejorro en ${b.x0}`);
          lados.add(f.x < b.x0);
        }
        assert.ok(lados.size <= 1, `semilla ${semilla}, ${e.t.toFixed(2)} s: el abejorro quedó entre dos frutas`);
      }
    }
    abejorros += vistos.size;
  }
  assert.ok(abejorros / 8 >= 12, `siguen saliendo abejorros (${abejorros / 8} por partida): el juego no se volvió un paseo`);
  // Y sí pica a quien se le pone debajo: lo aturde un momento (no se mueve) y le corta la racha.
  const e = nuevaCosecha(SEMILLAS[0], 0);
  let picado = null;
  while (!e.fin && !picado) {
    const bicho = e.frutas.find((f) => f.viva && f.tipo === "abejorro");
    pasoDeCosecha(e, bicho ? bicho.x0 : robotDeCosecha(e));
    if (e.sucesos.some((x) => x.tipo === "pica")) picado = { x: e.x, racha: e.racha, aturdido: e.aturdido };
    e.sucesos.length = 0;
  }
  assert.ok(picado, "ponerse debajo del abejorro sí pica");
  assert.equal(picado.racha, 0);
  assert.ok(picado.aturdido > 0.5);
  pasoDeCosecha(e, picado.x > 80 ? 20 : 140);
  assert.equal(e.x, picado.x, "aturdido no camina");
  assert.equal(e.picadas, 1);
  // Aunque el dedo pida irse fuera, se queda dentro; y toda fruta cae dentro del patio.
  for (const lado of [-500, 5000]) {
    const r = cosechar(9, 0, () => lado);
    assert.equal(r.fuera, 0);
  }
  const libre = nuevaCosecha(33, 0);
  while (!libre.fin) {
    pasoDeCosecha(libre, null);
    for (const f of libre.frutas) assert.ok(f.x >= LADO_DE_FRUTA / 2 && f.x <= HUERTO.ancho - LADO_DE_FRUTA / 2, `una fruta salió en ${f.x}`);
    libre.sucesos.length = 0;
  }
});

test("J08 Pares: ocho parejas, la pareja se queda, lo que no es pareja se esconde, y el juego que se recibe no se toca", () => {
  const p = nuevosPares(5);
  assert.equal(p.cartas.length, 2 * PAREJAS);
  const cuenta = {};
  for (const c of p.cartas) cuenta[c.premio] = (cuenta[c.premio] ?? 0) + 1;
  assert.equal(Object.keys(cuenta).length, PAREJAS);
  assert.ok(Object.values(cuenta).every((n) => n === 2));
  assert.ok(Object.keys(cuenta).every((k) => PREMIOS[k]), "cada carta es un dibujo que existe");
  assert.deepEqual(nuevosPares(5), p);
  assert.notDeepEqual(nuevosPares(6).cartas.map((c) => c.premio), p.cartas.map((c) => c.premio));
  const foto = JSON.stringify(p);
  // Una que no es pareja.
  const i = 0;
  const pareja = p.cartas.findIndex((c, k) => k !== i && c.premio === p.cartas[i].premio);
  const otra = p.cartas.findIndex((c, k) => k !== i && k !== pareja);
  let q = voltear(p, i);
  assert.equal(JSON.stringify(p), foto, "voltear no cambia el juego que recibe");
  assert.equal(q.intentos, 0);
  assert.equal(voltear(q, i), q, "tocar la misma carta no cuenta");
  q = voltear(q, otra);
  assert.equal(q.intentos, 1);
  assert.deepEqual(q.espera, [i, otra]);
  assert.ok(q.cartas[i].vista && q.cartas[otra].vista);
  const escondidas = esconder(q);
  assert.ok(!escondidas.cartas[i].vista && !escondidas.cartas[otra].vista && escondidas.espera === null);
  // Tocar otra carta mientras esperan las esconde primero.
  q = voltear(q, i);
  assert.ok(q.cartas[i].vista && !q.cartas[otra].vista);
  q = voltear(q, pareja);
  assert.ok(q.cartas[i].hallada && q.cartas[pareja].hallada);
  assert.equal(q.halladas, 1);
  assert.equal(q.intentos, 2);
  assert.equal(voltear(q, i), q, "una carta ya hallada no se voltea");
  // Jugando perfecto: ocho intentos y cien puntos.
  let r = nuevosPares(77);
  const vistos = new Set();
  for (let k = 0; k < r.cartas.length; k++) {
    if (vistos.has(k)) continue;
    const su = r.cartas.findIndex((c, j) => j !== k && c.premio === r.cartas[k].premio);
    r = voltear(voltear(r, k), su);
    vistos.add(k).add(su);
  }
  assert.equal(r.fin, true);
  assert.equal(r.intentos, PAREJAS);
  assert.equal(puntosDePares(r.intentos), 100);
  assert.deepEqual([8, 9, 14, 23, 40].map(puntosDePares), [100, 94, 64, 10, 10]);
  assert.equal(voltear(r, 0), r, "terminado, ya no se voltea nada");
});

test("J09 medallas y marcas: bronce, plata y oro por puntos; la mejor marca, la de hoy y lo que falta para la siguiente", () => {
  assert.deepEqual(JUEGOS.map((j) => j.clave), ["carrera", "cosecha", "pares"]);
  for (const j of JUEGOS) {
    assert.ok(j.medallas[0] < j.medallas[1] && j.medallas[1] < j.medallas[2]);
    assert.equal(medallaDe(j.clave, j.medallas[0] - 1), 0);
    assert.equal(medallaDe(j.clave, j.medallas[0]), 1);
    assert.equal(medallaDe(j.clave, j.medallas[1]), 2);
    assert.equal(medallaDe(j.clave, j.medallas[2]), 3);
    assert.ok(PREMIOS[j.dibujo], `${j.nombre} tiene dibujo`);
    assert.ok(j.como.length >= 2 && j.como.every((l) => l.length <= 90), "las instrucciones son dos o tres renglones cortos");
    assert.equal(juegoDe(j.clave), j);
  }
  assert.equal(juegoDe("ajedrez"), null);
  assert.ok(esJuego("pares") && !esJuego("ajedrez") && !esJuego(3));
  // Pares: oro con 12 intentos o menos, plata con 15 o menos, bronce con 20 o menos.
  assert.deepEqual([8, 12, 13, 15, 16, 20, 21, 30].map((n) => medallaDe("pares", puntosDePares(n))), [3, 3, 2, 2, 1, 1, 0, 0]);
  // El oro se gana con memoria, no con suerte: quien recuerda todo lo que ha visto lo saca seguido y nunca baja de plata.
  let oros = 0;
  let peor = 0;
  const JUGADAS = 400;
  for (let semilla = 1; semilla <= JUGADAS; semilla++) {
    let p = nuevosPares(semilla * 7919);
    const visto = new Map(); // dibujo → cartas suyas que ya se vieron
    const anota = (i) => {
      const premio = p.cartas[i].premio;
      const lista = visto.get(premio) ?? [];
      if (!lista.includes(i)) visto.set(premio, [...lista, i]);
    };
    for (let vuelta = 0; vuelta < 60 && !p.fin; vuelta++) {
      // Si ya se conocen las dos de una pareja, se toman.
      const sabida = [...visto.values()].find((l) => l.length === 2 && !p.cartas[l[0]].hallada);
      if (sabida) {
        p = voltear(voltear(p, sabida[0]), sabida[1]);
        continue;
      }
      const nueva = p.cartas.findIndex((c, i) => !c.hallada && ![...visto.values()].some((l) => l.includes(i)));
      p = voltear(p, nueva);
      anota(nueva);
      const suya = visto.get(p.cartas[nueva].premio);
      if (suya.length === 2) {
        p = voltear(p, suya.find((i) => i !== nueva));
        continue;
      }
      const otra = p.cartas.findIndex((c, i) => !c.hallada && i !== nueva && ![...visto.values()].some((l) => l.includes(i)));
      p = voltear(p, otra);
      anota(otra);
    }
    assert.equal(p.fin, true);
    if (medallaDe("pares", puntosDePares(p.intentos)) === 3) oros++;
    peor = Math.max(peor, p.intentos);
  }
  assert.ok(oros / JUGADAS > 0.35, `con memoria perfecta el oro sale ${Math.round((100 * oros) / JUGADAS)}% de las veces`);
  assert.ok(peor <= 16, `con memoria perfecta lo peor fueron ${peor} intentos`);
  assert.deepEqual(siguienteMedalla("carrera", 0), { medalla: 1, faltan: 250 });
  assert.deepEqual(siguienteMedalla("carrera", 260), { medalla: 2, faltan: 440 });
  assert.equal(siguienteMedalla("carrera", 1500), null);
  const partidas = [
    { juego: "carrera", puntos: 120, dia: "2027-01-03" },
    { juego: "carrera", puntos: 710, dia: "2027-01-03" },
    { juego: "carrera", puntos: 300, dia: DIA },
    { juego: "pares", puntos: 94, dia: DIA },
  ];
  const m = marcasDe(partidas, DIA);
  assert.deepEqual(m.carrera, { mejor: 710, veces: 3, hoy: 300, vecesHoy: 1, medalla: 2 });
  assert.deepEqual(m.cosecha, { mejor: 0, veces: 0, hoy: 0, vecesHoy: 0, medalla: 0 });
  assert.equal(m.pares.medalla, 3);
  assert.equal(medallasGanadas(m), 5);
  assert.equal(MEDALLAS_POSIBLES, 9);
  // Lo que se dice al terminar.
  assert.match(fraseDeResultado("carrera", 260, 100, "Pipo"), /Medalla de bronce/);
  assert.match(fraseDeResultado("carrera", 300, 260, "Pipo"), /Marca nueva.*260/);
  assert.match(fraseDeResultado("carrera", 40, 0, "Pipo"), /Primera partida con Pipo/);
  assert.match(fraseDeResultado("carrera", 100, 260, "Pipo"), /Tu mejor marca es 260\. Faltan 440 para plata/);
  assert.equal(fraseDeResultado("carrera", 260, 260, "Pipo"), "Igualaste tu mejor marca.");
  // «Primera partida» solo la primera vez, aunque la anterior haya quedado en cero.
  assert.match(fraseDeResultado("cosecha", 0, 0, "Pipo", 0), /Primera partida con Pipo/);
  assert.equal(fraseDeResultado("cosecha", 12, 0, "Pipo", 2), "¡Marca nueva!");
  assert.equal(fraseDeResultado("cosecha", 0, 0, "Pipo", 2), "Igualaste tu mejor marca.");
  for (const f of [fraseDeResultado("pares", 10, 94, "Pipo"), fraseDeResultado("cosecha", 0, 0, "Pipo"), fraseDeResultado("cosecha", 0, 0, "Pipo", 5)]) assert.equal(/fallaste|perdiste|mal\b/i.test(f), false, "nunca se regaña");
});

test("J10 el empujón: lo que cumples hoy ayuda en el juego (hasta dos), y jugar no ayuda en nada a lo demás", () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(impulsosDe), [0, 1, 2, 2, 2]);
  assert.match(textoDeImpulso("carrera", 0, "Pipo"), /Cumple algo hoy y Pipo empieza con 1 corazón más/);
  assert.match(textoDeImpulso("carrera", 2, "Pipo"), /2 corazones más/);
  assert.match(textoDeImpulso("cosecha", 1, "Pipo"), /5 segundos más.*10 segundos/);
  assert.match(textoDeImpulso("pares", 2, "Pipo"), /no lleva empujón/);
  // El reto: el mismo todo el día, uno distinto cada día de la semana, y siempre de un juego que existe.
  const semana = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"].map(retoDe);
  assert.equal(new Set(semana.map((r) => r.clave)).size, 7);
  assert.equal(retoDe("2027-01-11").clave, semana[0].clave, "a la semana vuelve el primero");
  // Avanza de uno en uno todos los días: tres años seguidos (con fin de mes, fin de año y 29 de febrero) sin saltos ni repeticiones.
  const dias = Array.from({ length: 1100 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
  assert.ok(dias.includes("2028-02-29") && dias.includes("2029-12-31"));
  const orden = semana.map((r) => r.clave);
  const inicio = orden.indexOf(retoDe(dias[0]).clave);
  dias.forEach((d, i) => assert.equal(retoDe(d).clave, orden[(inicio + i) % 7], `el reto del ${d} no es el que sigue`));
  assert.equal(retoDe("2028-02-29").clave, retoDe("2028-02-29").clave === retoDe("2028-03-01").clave ? "repetido" : retoDe("2028-02-29").clave);
  for (const r of semana) assert.ok(esJuego(r.juego) && r.texto.length <= 60);
  // Se cumple solo con una partida de ese día y de ese juego.
  const hoy = retoDe(DIA);
  const buena = [
    { juego: "carrera", puntos: 400, dia: DIA, metros: 320, estrellas: 31, cerquitas: 2 },
    { juego: "cosecha", puntos: 130, dia: DIA, racha: 14, doradas: 4 },
    { juego: "pares", puntos: 70, dia: DIA, intentos: 13 },
  ];
  assert.equal(retoCumplido(buena, DIA), true);
  assert.equal(retoCumplido(buena.map((p) => ({ ...p, dia: "2027-01-03" })), DIA), false, "lo de ayer no cumple el reto de hoy");
  assert.equal(retoCumplido(buena.filter((p) => p.juego !== hoy.juego), DIA), false);
  assert.equal(retoCumplido([], DIA), false);
  assert.equal(retosCumplidos([...buena, ...buena.map((p) => ({ ...p, dia: "2027-01-05" })), ...buena]), 2, "cuenta días, no partidas");
  // La semilla de cada partida sale del día, el juego y cuántas van: sin reloj y sin repetir.
  assert.equal(semillaDePartida(DIA, "carrera", 0), semillaDePartida(DIA, "carrera", 0));
  assert.equal(new Set([semillaDePartida(DIA, "carrera", 0), semillaDePartida(DIA, "carrera", 1), semillaDePartida(DIA, "cosecha", 0), semillaDePartida("2027-01-05", "carrera", 0)]).size, 4);
  assert.ok(Number.isInteger(semillaDe("hola")) && semillaDe("hola") >= 0);
});

test("J11 la partida se guarda por la puerta de escritura: queda en el historial, repetirla no duplica y no mueve nada más", () => {
  const b = base();
  ejecutar(b, "h1", { tipo: "alta", titulo: "Regar las plantas", dia: DIA, aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("09:00"));
  ejecutar(b, "h2", { tipo: "cerrar", id: "h1" }, a("09:30"));
  const antes = leer(b);
  const companero = JSON.stringify(estadoDelCompanero(entradaDelCompanero(antes, ZONA, DIA)));
  assert.deepEqual(antes.partidas, []);
  const orden = { tipo: "partida", juego: "carrera", puntos: 263, dia: DIA, metros: 123, estrellas: 24, cerquitas: 2 };
  ejecutar(b, "p1", orden, a("10:00"));
  ejecutar(b, "p1", orden, a("10:00"));
  ejecutar(b, "p1", orden, a("10:05"));
  ejecutar(b, "p2", { tipo: "partida", juego: "pares", puntos: 94, dia: DIA, intentos: 9 }, a("10:10"));
  const despues = leer(b);
  assert.deepEqual(despues.partidas, [
    { juego: "carrera", puntos: 263, dia: DIA, metros: 123, estrellas: 24, cerquitas: 2 },
    { juego: "pares", puntos: 94, dia: DIA, intentos: 9 },
  ]);
  const renglones = b.getAllSync("SELECT tipo, orden FROM historial WHERE tipo='partida' ORDER BY id");
  assert.deepEqual(renglones.map((r) => r.orden), ["p1", "p2"], "repetir la orden no duplica");
  // Jugar no cambia al compañero, ni los pendientes, ni los objetivos.
  assert.equal(JSON.stringify(estadoDelCompanero(entradaDelCompanero(despues, ZONA, DIA))), companero);
  assert.deepEqual(despues.fichas, antes.fichas);
  assert.deepEqual(despues.habitos, antes.habitos);
  assert.deepEqual(despues.marcas, antes.marcas);
  assert.deepEqual(despues.cuidados, antes.cuidados);
  // Lo que no es una partida de verdad no entra.
  const malas = [
    { tipo: "partida", juego: "ajedrez", puntos: 10, dia: DIA },
    { tipo: "partida", juego: "cosecha", puntos: -1, dia: DIA },
    { tipo: "partida", juego: "cosecha", puntos: 1.5, dia: DIA },
    { tipo: "partida", juego: "cosecha", puntos: 1_000_001, dia: DIA },
    { tipo: "partida", juego: "cosecha", puntos: 10, dia: "2027-01-09" },
    { tipo: "partida", juego: "cosecha", puntos: 10, dia: "2026-12-25" },
    { tipo: "partida", juego: "cosecha", puntos: 10, dia: "ayer" },
    { tipo: "partida", juego: "cosecha", puntos: 10, dia: DIA, racha: "muchas" },
    // Los números tienen que cuadrar con el juego.
    { tipo: "partida", juego: "cosecha", puntos: 5000, dia: DIA },
    { tipo: "partida", juego: "cosecha", puntos: 10, dia: DIA, racha: 1_000_000 },
    { tipo: "partida", juego: "cosecha", puntos: 10, dia: DIA, doradas: -2 },
    { tipo: "partida", juego: "carrera", puntos: 500, dia: DIA },
    { tipo: "partida", juego: "carrera", puntos: 500, dia: DIA, metros: 100, estrellas: 3 },
    { tipo: "partida", juego: "carrera", puntos: 7, dia: DIA, metros: -3, estrellas: 2 },
    { tipo: "partida", juego: "pares", puntos: 100, dia: DIA },
    { tipo: "partida", juego: "pares", puntos: 100, dia: DIA, intentos: 0 },
    { tipo: "partida", juego: "pares", puntos: 100, dia: DIA, intentos: 12 },
    { tipo: "partida", juego: "pares", puntos: 1_000_000, dia: DIA, intentos: 8 },
  ];
  // Y lo que sí cuadra, entra: las tres formas que manda la pantalla.
  for (const buena of [
    { juego: "cosecha", puntos: 130, dia: DIA, racha: 14, doradas: 4 },
    { juego: "carrera", puntos: 0, dia: DIA, metros: 0, estrellas: 0, cerquitas: 0 },
    { juego: "pares", puntos: 76, dia: DIA, intentos: 12 },
  ])
    assert.equal(partidaCreible(buena), true, JSON.stringify(buena));
  malas.forEach((mala, i) => assert.throws(() => ejecutar(b, `mala${i}`, mala, a("11:00")), `entró una partida inválida: ${JSON.stringify(mala)}`));
  assert.equal(leer(b).partidas.length, 2);
  // Viaja con el respaldo, como todo el historial.
  const respaldo = exportar(b, a("12:00"), ZONA, "0.17.0");
  assert.equal(respaldo.tablas.historial.filter((h) => h.tipo === "partida").length, 2);
  // Un renglón raro en el historial no rompe la lectura: simplemente no cuenta.
  assert.equal(leerPartida({ juego: "carrera", puntos: 5, dia: DIA, metros: -3, estrellas: 2 }).metros, undefined);
  assert.equal(leerPartida({ juego: "carrera", puntos: "5", dia: DIA }), null);
  assert.equal(leerPartida(null), null);
});

test("J14 cada compañero juega con su estatura: la canasta va en su cabeza, choca con su cuerpo, y todo se sigue pudiendo pasar", () => {
  // Qué parte de su cuadro ocupa cada dibujo: las crías son bajitas y los grandes lo llenan.
  for (const e of ESPECIES) {
    const [cria, joven, grande] = e.formas.map(estaturaDe);
    assert.ok(cria >= 0.4 && cria < joven && joven < grande && grande <= 1, `${e.clave}: ${cria}, ${joven}, ${grande}`);
    assert.ok(grande > 0.85, `${e.clave} de grande llena su cuadro`);
  }
  assert.equal(estaturaDe(["....", ".AA.", "AAAA", "AAAA"]), 0.75);
  assert.equal(estaturaDe(["....", "...."]), 1, "un dibujo vacío no rompe nada");
  assert.equal(estaturaDe([]), 1);
  // A brincar: la caja del cuerpo nunca pasa de la que arma las pistas, y nunca es ridícula.
  assert.equal(cuerpoDe(36), 31);
  assert.ok(cuerpoDe(17.4) >= 10 && cuerpoDe(17.4) < 16);
  assert.equal(nuevaCarrera(1, 1, 0, 99).alto, 31);
  assert.equal(nuevaCarrera(1, 1, 0, 3).alto, 10);
  assert.equal(nuevaCarrera(1, 1).alto, 31);
  assert.ok(cajaDeEl(0, 12).h1 < cajaDeEl(0).h1 && cajaDeEl(0, 12).h0 === cajaDeEl(0).h0, "la caja baja por arriba; los pies no cambian");
  // Un pájaro que al más alto le pega brincando de más, al bajito le pasa por encima: chocan con su cuerpo de verdad.
  const golpes = (alto) => {
    let n = 0;
    for (let toque = 0; toque < 90; toque++) {
      const e = nuevaCarrera(1, 1, 0, alto);
      e.cosas.push({ n: 999, tipo: "pajaro", x: 130, h: 38, viva: true, cerca: 99 });
      if (pasosCon(e, 200, toque).includes("golpe")) n++;
    }
    return n;
  };
  assert.ok(golpes(12) < golpes(31) && golpes(31) > 0, `al bajito le pegan ${golpes(12)} de 90 brincos y al alto ${golpes(31)}`);
  // Y con cualquier estatura, quien brinca a tiempo pasa todo y junta lo mismo (lo bueno se junta con la caja grande).
  for (const alto of [12, 28]) {
    for (const semilla of SEMILLAS.slice(0, 6)) {
      const alta = correr(semilla, 45, (e) => robotDeCarrera(e), 1);
      const e = nuevaCarrera(semilla, 1, 0, alto);
      let golpeado = 0;
      while (!e.fin && e.t < 45) {
        pasoDeCarrera(e, robotDeCarrera(e));
        for (const x of e.sucesos) if (x.tipo === "golpe") golpeado++;
        e.sucesos.length = 0;
      }
      assert.equal(golpeado, 0, `estatura ${alto}, semilla ${semilla}: hubo un golpe`);
      assert.equal(e.estrellas, alta.e.estrellas, "las estrellas se juntan igual de fácil con cualquier estatura");
    }
  }
  // Lluvia de fruta: la canasta baja con la cabeza, y yendo derecho por la fruta se sigue atrapando toda sin piquetes.
  assert.equal(nuevaCosecha(1, 0).cabeza, RECOLECTOR.lado);
  assert.equal(nuevaCosecha(1, 0, 5).cabeza, 14);
  assert.equal(nuevaCosecha(1, 0, 99).cabeza, RECOLECTOR.lado);
  assert.ok(bordeDeCanasta(17) > bordeDeCanasta(36), "la canasta de una cría queda más abajo");
  assert.equal(bordeDeCanasta(17) - bordeDeCanasta(36), 19);
  for (const cabeza of [17, 28]) {
    for (const semilla of SEMILLAS.slice(0, 8)) {
      const e = nuevaCosecha(semilla, 1, cabeza);
      while (!e.fin) {
        pasoDeCosecha(e, robotDeCosecha(e));
        e.sucesos.length = 0;
      }
      assert.equal(e.caidas, 0, `cabeza ${cabeza}, semilla ${semilla}: se cayeron ${e.caidas}`);
      assert.equal(e.picadas, 0, `cabeza ${cabeza}, semilla ${semilla}: lo picaron ${e.picadas} veces`);
      assert.ok(e.atrapadas > 80);
    }
  }
});

test("J15 A brincar: un toque centésimas antes de caer del primer brinco es el brinco que sigue, no un segundo brinco a ras del piso", () => {
  // A 110 de velocidad, un nopal puesto donde se libra brincando justo al caer del brinco anterior.
  const jugar = (segundoToque, x) => {
    const e = nuevaCarrera(1, 1);
    e.t = (110 - 80) / 1.1;
    e.proximo = Infinity;
    if (x !== null) e.cosas.push({ n: 1, tipo: "nopal", x, h: 0, viva: true, cerca: 99 });
    const r = { golpe: false, dobles: 0, cae: -1, tope: 0 };
    for (let i = 0; i < 260; i++) {
      pasoDeCarrera(e, i === 0 || i === segundoToque);
      for (const s of e.sucesos) {
        if (s.tipo === "golpe") r.golpe = true;
        if (s.tipo === "doble") r.dobles++;
        if (s.tipo === "aterriza" && r.cae < 0) r.cae = i;
      }
      e.sucesos.length = 0;
      if (i > segundoToque) r.tope = Math.max(r.tope, e.h);
    }
    return r;
  };
  const cae = jugar(-1, null).cae;
  assert.ok(cae > 60 && cae < 90, `el primer brinco cae en el paso ${cae}`);
  for (const x of [137, 145]) {
    assert.equal(jugar(cae, x).golpe, false, "brincando justo al caer se libra");
    // Desde seis centésimas antes de caer: vale igual que tocar al caer (antes daba un brinquito que chocaba).
    for (let antes = 1; antes <= 7; antes++) {
      const r = jugar(cae - antes, x);
      assert.equal(r.golpe, false, `tocar ${antes} pasos antes de caer (nopal en ${x}) no debe chocar`);
      assert.equal(r.dobles, 0, "y no se gasta como segundo brinco");
      assert.ok(r.tope > 30, `el brinco que sale es completo (subió ${r.tope.toFixed(1)})`);
    }
  }
  // Más arriba sigue siendo lo de siempre: un segundo brinco en el aire.
  assert.equal(jugar(Math.round(cae / 2), null).dobles, 1, "a media altura el toque es el segundo brinco");
  assert.equal(jugar(cae - 20, null).dobles, 1, "bajando pero todavía alto, también");
});

test("J16 A brincar: nadie atraviesa al pájaro a la vista: ni el compañero más grande, dando pasitos, alcanza su dibujo", () => {
  // A qué altura vuela: la de un pájaro de una pista de verdad.
  let vuelo = null;
  for (let semilla = 1; semilla < 40 && vuelo === null; semilla++) {
    const e = nuevaCarrera(semilla, 1);
    while (!e.fin && e.t < 60 && vuelo === null) {
      pasoDeCarrera(e, robotDeCarrera(e));
      e.sucesos.length = 0;
      vuelo = e.cosas.find((c) => c.tipo === "pajaro")?.h ?? null;
    }
  }
  assert.ok(vuelo !== null, "en un minuto sale algún pájaro");
  // Dónde empieza el dibujo del pájaro (sus dos alas traen filas vacías abajo) y hasta dónde llega cada compañero.
  const porCuadrito = MEDIDAS.pajaro.alto / COSAS_DE_JUEGO.pajaro.filas.length;
  const vacias = (d) => {
    let n = 0;
    for (let r = d.filas.length - 1; r >= 0 && !/[^. ]/.test(d.filas[r]); r--) n++;
    return n;
  };
  const empieza = vuelo + Math.min(vacias(COSAS_DE_JUEGO.pajaro), vacias(COSAS_DE_JUEGO.pajaro2)) * porCuadrito;
  const PASITO = 1.4;
  for (const e of ESPECIES) {
    for (const forma of e.formas) {
      const llega = EL.lado * estaturaDe(forma) + PASITO;
      assert.ok(llega < empieza, `${e.clave}: su dibujo llega a ${llega.toFixed(1)} y el del pájaro empieza en ${empieza}`);
    }
  }
  // Y la regla va con el dibujo: parado, el más alto no choca; con un brinco, sí.
  assert.ok(cajaDeEl(0).h1 < vuelo, "la caja del más alto pasa por debajo");
  const pasa = (toca) => {
    const e = nuevaCarrera(1, 1);
    e.proximo = Infinity;
    e.cosas.push({ n: 1, tipo: "pajaro", x: 90, h: vuelo, viva: true, cerca: 99 });
    return pasosCon(e, 160, toca).includes("golpe");
  };
  assert.equal(pasa(-1), false, "sin brincar se pasa");
  assert.ok([20, 30, 40].some((k) => pasa(k)), "brincando debajo, se choca");
});

test("J17 Lluvia de fruta: el dedo se mide contra el tablero, no contra lo que haya debajo del dedo", () => {
  // En el teléfono, lo que toca el dedo puede ser un letrero: por eso se usa su lugar en la pantalla menos la orilla.
  assert.equal(xDelDedo(24, 24, 2), 0);
  assert.equal(xDelDedo(24 + 160, 24, 2), 80);
  assert.equal(xDelDedo(24 + 320, 24, 2), HUERTO.ancho);
  assert.equal(xDelDedo(0, 24, 2), 0, "a la izquierda del tablero: la orilla");
  assert.equal(xDelDedo(9999, 24, 2), HUERTO.ancho, "a la derecha: la otra orilla");
  assert.equal(xDelDedo(100, 20, 2.5), 32);
  assert.equal(xDelDedo(Number.NaN, 24, 2), null, "sin dato no se inventa un lugar");
  assert.equal(xDelDedo(100, 24, 0), null);
});

test("J12 los dibujos de los juegos: cada cosa tiene el suyo al doble de su medida, y los fondos se repiten a lo ancho de la pista", () => {
  const todosLosColores = (d) => {
    const usadas = new Set(d.filas.join("").replace(/\./g, ""));
    for (const letra of usadas) assert.match(d.colores[letra] ?? "", /^#[0-9A-F]{6}$/i, `la letra ${letra} no tiene color`);
    assert.ok(d.filas.every((f) => f.length === d.filas[0].length), "todas las filas miden lo mismo");
    return usadas.size;
  };
  for (const [tipo, m] of Object.entries(MEDIDAS)) {
    const d = COSAS_DE_JUEGO[tipo];
    assert.ok(d, `falta el dibujo de ${tipo}`);
    assert.equal(d.filas[0].length, 2 * m.ancho, `${tipo}: ancho`);
    assert.equal(d.filas.length, 2 * m.alto, `${tipo}: alto`);
    assert.ok(todosLosColores(d) >= 3);
    // La caja con la que choca es más chica que el dibujo: rozarlo no es chocar.
    assert.ok(m.caja.dx >= 0 && m.caja.dy >= 0 && m.caja.dx + m.caja.ancho <= m.ancho && m.caja.dy + m.caja.alto <= m.alto);
    if (esObstaculo(tipo)) assert.ok(m.caja.ancho < m.ancho, `${tipo}: la caja perdona las orillas`);
  }
  for (const fruta of ["manzana", "naranja", "pera", "dorada", "abejorro", "abejorro2"]) {
    const d = COSAS_DE_JUEGO[fruta];
    assert.equal(d.filas.length, 2 * LADO_DE_FRUTA);
    assert.equal(d.filas[0].length, 2 * LADO_DE_FRUTA);
    todosLosColores(d);
  }
  assert.equal(COSAS_DE_JUEGO.pajaro2.filas.length, COSAS_DE_JUEGO.pajaro.filas.length);
  assert.notDeepEqual(COSAS_DE_JUEGO.pajaro2.filas, COSAS_DE_JUEGO.pajaro.filas, "el pájaro aletea: dos dibujos");
  assert.equal(COSAS_DE_JUEGO.canasta.filas[0].length, 2 * RECOLECTOR.canasta.ancho);
  assert.equal(COSAS_DE_JUEGO.canasta.filas.length, 2 * RECOLECTOR.canasta.alto);
  assert.ok(COSAS_DE_JUEGO.escudo.filas.length >= 2 * EL.lado, "la burbuja lo cubre entero");
  for (const [nombre, d] of Object.entries(FRANJAS)) {
    assert.equal(d.filas[0].length, PISTA.ancho, `${nombre} mide lo ancho de la pista`);
    todosLosColores(d);
  }
  // El suelo tapa del piso hasta abajo, sin huecos.
  assert.ok(FRANJAS.suelo.filas.length >= PISTA.alto - PISTA.piso);
  assert.ok(FRANJAS.suelo.filas.every((f) => !f.includes(".")));
  assert.ok(FRANJAS.lomas.filas.at(-1).indexOf(".") === -1, "bajo las lomas no se asoma el cielo");
});

test("J13 el motor de los juegos: corre solo mientras se juega, se apaga al salir y no mira el reloj ni escribe", () => {
  const juego = sinComentarios(fuente("interfaz/juego.tsx"));
  // Un solo motor, y solo aquí.
  const archivos = ["App.tsx", ...readdirSync(new URL("pantallas/", AQUI)).map((f) => "pantallas/" + f), ...readdirSync(new URL("interfaz/", AQUI)).map((f) => "interfaz/" + f)].filter((f) => /\.tsx?$/.test(f));
  for (const ruta of archivos.filter((r) => r !== "interfaz/juego.tsx")) assert.equal(/requestAnimationFrame/.test(sinComentarios(fuente(ruta))), false, `${ruta} arma su propio motor`);
  const motor = juego.slice(juego.indexOf("export function useBucle("), juego.indexOf("\n}\n", juego.indexOf("export function useBucle(")));
  assert.ok(motor.includes("if (!activo) return;"), "apagado no pide ni un cuadro");
  assert.ok(motor.includes("cancelAnimationFrame(id)") && motor.includes("oye.remove()"), "al salir se apaga");
  assert.ok(motor.includes('AppState.addEventListener("change"') && motor.includes('estado !== "active"'), "si la app se va al fondo, se pausa");
  assert.ok(/Math\.min\(0\.1,/.test(motor), "un atorón no adelanta el juego de golpe");
  assert.equal((juego.match(/requestAnimationFrame\(/g) ?? []).length, 2, "solo el motor pide cuadros");
  // Los dos tableros que se mueven lo prenden con «jugando» y nada más.
  assert.equal((juego.match(/useBucle\(\s*jugando,/g) ?? []).length, 2);
  assert.equal((juego.match(/useBucle\(/g) ?? []).length, 3);
  // Nada de animaciones sueltas, intervalos, reloj, azar ni escrituras.
  assert.equal(/Animated\.(timing|spring|loop|decay|sequence|parallel)|LayoutAnimation|setInterval/.test(juego), false);
  assert.equal(/Date\.now|new Date|Math\.random|performance\.now/.test(juego), false, "el tiempo lo da el motor y el azar, la semilla");
  assert.equal(/\.orden\(|ejecutar\(|guardarAjuste|runSync/.test(juego), false, "el tablero no escribe: avisa con alTerminar");
  // Con «reducir movimiento»: sin polvo, destellos, sacudidas ni estirones.
  assert.ok((juego.match(/soltar\("(luz|polvo|golpe)"/g) ?? []).length >= 8);
  for (const m of juego.matchAll(/^.*soltar\("(?:luz|polvo|golpe)".*$/gm)) {
    const desde = juego.lastIndexOf("if (mueve)", m.index + m[0].length);
    assert.ok(desde >= 0 && m.index - desde < 200, `un destello no pregunta si se puede mover: ${m[0].trim()}`);
  }
  assert.match(juego, /capas\.tiembla = 0\.25;/);
  assert.ok(juego.lastIndexOf("if (mueve)", juego.indexOf("capas.tiembla = 0.25;")) > juego.indexOf("capas.tiembla = 0.25;") - 200);
  // La pantalla es quien guarda, una vez por partida terminada, y nada más escribe.
  const pantalla = sinComentarios(fuente("pantallas/Juegos.tsx"));
  assert.equal((pantalla.match(/\.orden\(/g) ?? []).length, 1);
  assert.match(pantalla, /a\.orden\(\{ tipo: "partida", \.\.\.nueva \}, nuevaClave\(\)\)/);
  assert.equal(/a\.ajustar\(|gesticular\(|tipo: "marcar"|tipo: "cuidar"/.test(pantalla), false, "jugar no marca objetivos ni alimenta al compañero");
  assert.match(pantalla, /if \(guardada && a\.ajustes\.sonidos && puntos > antes\) sonar\(/, "el sonido respeta el ajuste y solo suena con marca nueva");
});
