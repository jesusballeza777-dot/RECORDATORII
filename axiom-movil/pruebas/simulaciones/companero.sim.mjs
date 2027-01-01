// Simulación del compañero: historias al azar de objetivos con días elegidos, marcas, deshacer, archivar y respaldo.
// Lo que siempre debe cumplirse: nunca pierde energía por no cumplir, deshacer deja todo como estaba, archivar no quita
// nada, el nivel sale solo de la energía, y un respaldo restaurado trae al compañero idéntico. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { ejecutar } from "../../datos/ordenes.ts";
import { leer } from "../../datos/consultas.ts";
import { exportar, restaurar, leerContenido } from "../../datos/respaldo.ts";
import { OBJETIVOS, PREMIOS_RAROS } from "../../nucleo/catalogo.ts";
import { entradaDelCompanero } from "../../datos/companero.ts";
import { energiaDelNivel, estadoDelCompanero, etapaDe, nivelDe } from "../../nucleo/companero.ts";
import { diasDe, estadoDeHabito, tocaEseDia } from "../../nucleo/habitos.ts";
import { habitoCuentaHoy } from "../../nucleo/agave.ts";
import { repasosDe } from "../../nucleo/recordatorios.ts";
import { hoyLocal } from "../../dominio/fechas.ts";
import { base } from "../apoyo.mjs";
import { azar, diaMas, instantesDe } from "./apoyo-sim.mjs";

const SEMILLAS = 30;
const DIAS = 90;
const zona = "America/Monterrey";

// El mismo camino que usa la app: de lo guardado a las reglas del compañero.
const estadoDe = (b, hoy) => estadoDelCompanero(entradaDelCompanero(leer(b), zona, hoy));
/** Los premios raros (medalla, trofeo, corona) no salen de una marca: se cuentan aparte. */
const RAROS = new Set(PREMIOS_RAROS);
/** Lo que archivar no debe tocar. El reto de esta semana sí puede cambiar: ya no pide lo del objetivo archivado. */
const loGanado = (e) => [e.energia, e.nivel, e.premios.filter((p) => !RAROS.has(p.premio)), e.atributos, e.semanas, e.trofeos];

test("S62 el compañero: 30 historias de 90 días; nunca pierde energía por faltar, deshacer y archivar cuadran, y el respaldo lo trae idéntico", () => {
  let marcas = 0;
  let deshechas = 0;
  let tristes = 0;
  let dormidos = 0;
  let niveles = 0;
  let archivados = 0;
  let maximoDeMedallas = 0;
  for (let semilla = 1; semilla <= SEMILLAS; semilla++) {
    const r = azar(semilla * 7919);
    const b = base(instantesDe("2027-01-04", "07:00", zona)[0]);
    let n = 0;
    const orden = (o, ahora) => ejecutar(b, `s${semilla}-${++n}`, o, ahora);
    let anterior = null;
    for (let d = 0; d < DIAS; d++) {
      const hoy = diaMas("2027-01-04", d);
      const [manana] = instantesDe(hoy, "08:00", zona);
      const [noche] = instantesDe(hoy, "20:00", zona);
      // 0.10.0: al despertar, antes de tocar nada, las medallas y los trofeos son los de anoche. Un reto cumplido no se
      // pierde por cambiar de semana, ni aunque haya objetivos archivados.
      if (anterior) {
        const alDespertar = estadoDe(b, hoy);
        assert.equal(alDespertar.medallas, anterior.medallas, `semilla ${semilla}, día ${d}: cambió de medallas mientras dormía`);
        assert.equal(alDespertar.trofeos, anterior.trofeos, `semilla ${semilla}, día ${d}: cambió de trofeos mientras dormía`);
      }
      // De vez en cuando nace un objetivo del catálogo, con días elegidos al azar.
      if (d === 0 || r.si(0.05)) {
        const o = r.uno(OBJETIVOS);
        const elegidos = [1, 2, 3, 4, 5, 6, 7].filter(() => r.si(0.55));
        const conDias = o.ritmo === "semanal" || r.si(0.3);
        const dias = conDias && elegidos.length ? elegidos.join(",") : null;
        orden({ tipo: "habito", nombre: o.nombre, ritmo: dias ? "semanal" : o.ritmo, veces: dias ? r.entero(1, elegidos.length) : o.veces, dias, clase: o.clave, hora: r.si(0.5) ? o.hora : null }, manana);
      }
      if (r.si(0.3)) orden({ tipo: "alta", titulo: "Pendiente " + d, dia: hoy, aviso: null, meta: null, origen: "teclado", zona }, manana);
      // Al empezar el día, antes de hacer nada: la energía es la de ayer (no cumplir no quita nada) y el ánimo nunca es «feliz».
      const alAmanecer = estadoDe(b, hoy);
      if (anterior) assert.equal(alAmanecer.energia, anterior.energia, `semilla ${semilla}, día ${d}: amaneció con otra energía`);
      assert.notEqual(alAmanecer.animo, "feliz");
      if (alAmanecer.animo === "triste") tristes++;
      if (alAmanecer.animo === "dormido") dormidos++;
      // Hay días enteros en que no se abre la app.
      const flojo = r.si(0.25);
      const vivos = leer(b).habitos;
      for (const h of flojo ? [] : vivos) {
        if (!r.si(0.6)) continue;
        const antes = estadoDe(b, hoy);
        const res = orden({ tipo: "marcar", habito: h.id, dia: hoy }, noche);
        const despues = estadoDe(b, hoy);
        if (res.sinCambios) {
          assert.deepEqual(despues, antes);
          continue;
        }
        marcas++;
        assert.ok(despues.energia >= antes.energia + 2, "cada marca da al menos 2 de energía");
        assert.ok(despues.energia <= antes.energia + 7, "y como mucho 2 más el premio de la semana");
        assert.equal(despues.animo, "feliz");
        if (despues.nivel > antes.nivel) niveles++;
        // A veces se arrepiente: deshacer deja al compañero exactamente como estaba.
        if (r.si(0.15)) {
          orden({ tipo: "desmarcar", habito: h.id, dia: hoy }, noche);
          assert.deepEqual(estadoDe(b, hoy), antes, "deshacer también deshace el premio");
          deshechas++;
        }
      }
      if (!flojo)
        for (const f of leer(b).fichas.filter((x) => !x.hecha && r.si(0.5))) {
          const antes = estadoDe(b, hoy);
          orden({ tipo: "cerrar", id: f.id }, noche);
          assert.equal(estadoDe(b, hoy).energia, antes.energia + 1);
          if (r.si(0.1)) {
            orden({ tipo: "abrir", id: f.id }, noche);
            assert.deepEqual(estadoDe(b, hoy), antes);
          }
        }
      // Archivar un objetivo no le quita nada al compañero; recuperarlo tampoco cambia nada.
      if (vivos.length > 1 && r.si(0.03)) {
        const h = r.uno(vivos);
        const antes = estadoDe(b, hoy);
        orden({ tipo: "habito_archivar", id: h.id, archivado: true }, noche);
        const sin = estadoDe(b, hoy);
        assert.deepEqual(loGanado(sin), loGanado(antes));
        archivados++;
        if (r.si(0.5)) orden({ tipo: "habito_archivar", id: h.id, archivado: false }, noche);
      }
      const e = estadoDe(b, hoy);
      // El nivel y la etapa salen solo de la energía; la energía es la suma de las cualidades; el avance está dentro del nivel.
      assert.equal(e.nivel, nivelDe(e.energia));
      assert.equal(e.etapa, etapaDe(e.nivel));
      assert.equal(Object.values(e.atributos).reduce((x, y) => x + y, 0), e.energia);
      assert.ok(e.avance.tiene >= 0 && e.avance.tiene < e.avance.pide);
      assert.equal(energiaDelNivel(e.nivel) + e.avance.tiene, e.energia);
      // 0.10.0: además de un premio por marca y por pendiente, hay premios raros (una medalla por reto cumplido y un trofeo
      // por cada cuatro semanas cumplidas). Se cuentan por separado; los raros no dan energía.
      const deRaros = (p) => e.premios.find((x) => x.premio === p)?.cuantos ?? 0;
      assert.equal(e.premios.filter((p) => !RAROS.has(p.premio)).reduce((x, p) => x + p.cuantos, 0), leer(b).marcas.filter((m) => m.dia <= hoy).length + leer(b).fichas.filter((f) => f.hecha).length, "un premio por cada marca y por cada pendiente hecho");
      assert.deepEqual([deRaros("medalla"), deRaros("trofeo")], [e.medallas, e.trofeos], "una medalla por reto cumplido y un trofeo por cada cuatro semanas");
      assert.equal(e.trofeos, Math.floor(e.semanas / 4));
      maximoDeMedallas = Math.max(maximoDeMedallas, e.medallas);
      // Las reglas de días elegidos: un hábito con días pesa en Hoy solo en sus días, y el repaso solo suena si algo falta.
      const t = leer(b);
      for (const h of t.habitos) {
        const suyos = new Set(t.marcas.filter((m) => m.habito === h.id).map((m) => m.dia));
        const creadoEl = hoyLocal(h.creado, zona);
        const eh = estadoDeHabito(h, suyos, hoy, creadoEl);
        assert.ok(eh.meta >= 1 && eh.meta <= 7);
        if (diasDe(h).length && !suyos.has(hoy)) assert.equal(habitoCuentaHoy(h, suyos, hoy, creadoEl), tocaEseDia(h, hoy) && !eh.cumplida);
        if (eh.reponer) assert.ok(eh.alcanza && !eh.cumplida && diasDe(h).length > 0);
      }
      const repasoDeHoy = repasosDe(t.habitos, t.marcas, noche, zona, "21:30", 1);
      const falta = t.habitos.some((h) => {
        const suyos = new Set(t.marcas.filter((m) => m.habito === h.id).map((m) => m.dia));
        return tocaEseDia(h, hoy) && !suyos.has(hoy) && !estadoDeHabito(h, suyos, hoy, hoyLocal(h.creado, zona)).cumplida;
      });
      assert.equal(repasoDeHoy.length, falta ? 1 : 0, `semilla ${semilla}, día ${d}: el repaso de hoy`);
      anterior = e;
    }
    // El respaldo trae al compañero idéntico.
    const fin = diaMas("2027-01-04", DIAS - 1);
    const [cierre] = instantesDe(fin, "23:00", zona);
    const otro = base(cierre);
    restaurar(otro, leerContenido(JSON.stringify(exportar(b, cierre, zona, "0.9.0"))), cierre);
    assert.deepEqual(estadoDe(otro, fin), estadoDe(b, fin));
  }
  console.log(`    ${marcas} marcas, ${deshechas} deshechas, ${niveles} subidas de nivel, ${tristes} amaneceres tristes y ${dormidos} dormidos: nunca perdió energía`);
  console.log(`    ${archivados} objetivos archivados a media historia; la historia con más medallas juntó ${maximoDeMedallas}`);
  assert.ok(marcas > 1000 && deshechas > 50 && niveles > 30 && tristes > 10 && dormidos > 0 && archivados > 20 && maximoDeMedallas >= 5);
});
