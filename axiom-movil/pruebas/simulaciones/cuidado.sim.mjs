// Simulación del cuidado del compañero (0.10.0): historias al azar de marcar, dar premios, deshacer y dejar pasar días.
// Lo que siempre debe cumplirse: las barras viven entre su piso y su tope, bajan poco a poco y nunca de golpe; lo guardado
// nunca es negativo; solo se puede dar lo que hay; dar o descuidar jamás cambia la energía ni el nivel; deshacer deja todo
// como estaba; el historial solo crece, y un respaldo trae el cuidado idéntico. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { ejecutar } from "../../datos/ordenes.ts";
import { leer, registroDeCuidados } from "../../datos/consultas.ts";
import { entradaDelCompanero } from "../../datos/companero.ts";
import { exportar, restaurar, leerContenido } from "../../datos/respaldo.ts";
import { OBJETIVOS } from "../../nucleo/catalogo.ts";
import { estadoDelCompanero } from "../../nucleo/companero.ts";
import { BAJA_POR_DIA, PISO_DE_BARRA, TOPE_DE_BARRA, estadoDeCuidado, fraseDeVitalidad, loQueNecesita } from "../../nucleo/cuidado.ts";
import { VERSION_DE_AXIOM } from "../../nucleo/textos.ts";
import { base } from "../apoyo.mjs";
import { azar, diaMas, instantesDe, invariantes } from "./apoyo-sim.mjs";

const SEMILLAS = Number(process.env.HISTORIAS ?? 24);
const DIAS = 70;
const zona = "America/Monterrey";

const vista = (b, hoy) => {
  const t = leer(b);
  const e = entradaDelCompanero(t, zona, hoy);
  const c = estadoDelCompanero(e);
  return { c, cuidado: estadoDeCuidado({ habitos: e.habitos, cuidados: t.cuidados, ganados: c.premios, hoy }), entrada: { habitos: e.habitos, cuidados: t.cuidados, ganados: c.premios, hoy } };
};
const esError = (fn, codigo) => assert.throws(fn, (e) => e.codigo === codigo);

test("S63 cuidar al compañero: historias de 70 días; las barras bajan poco a poco, nunca se da lo que no hay y nada le quita nivel", () => {
  const cuenta = { dados: 0, deshechos: 0, rechazados: 0, radiante: 0, cansado: 0, deUnToque: 0, bajadas: 0 };
  for (let semilla = 1; semilla <= SEMILLAS; semilla++) {
    const r = azar(semilla * 104729);
    const b = base(instantesDe("2027-01-04", "07:00", zona)[0]);
    let n = 0;
    const orden = (o, ahora) => ejecutar(b, `c${semilla}-${++n}`, o, ahora);
    for (const o of [r.uno(OBJETIVOS), r.uno(OBJETIVOS), r.uno(OBJETIVOS)]) {
      try {
        orden({ tipo: "habito", nombre: o.nombre, ritmo: o.ritmo, veces: o.veces, clase: o.clave }, instantesDe("2027-01-04", "07:30", zona)[0]);
      } catch (e) {
        if (e.codigo !== "invalida" && e.codigo !== "repetida") throw e; // el mismo objetivo dos veces
      }
    }
    let ayer = null;
    let historialPrevio = 0;
    for (let d = 0; d < DIAS; d++) {
      const hoy = diaMas("2027-01-04", d);
      const [manana] = instantesDe(hoy, "08:00", zona);
      const [noche] = instantesDe(hoy, "21:00", zona);
      // Al amanecer: cada barra alimentada y en uso bajó, como mucho, lo de un día; ninguna subió sola; nunca bajo el piso.
      const alba = vista(b, hoy);
      if (ayer)
        for (const [clave, barra] of Object.entries(alba.cuidado.barras)) {
          const antes = ayer.cuidado.barras[clave];
          assert.ok(barra.valor <= antes.valor, `semilla ${semilla}, día ${d}: ${clave} subió sola`);
          assert.ok(antes.valor - barra.valor <= BAJA_POR_DIA, `semilla ${semilla}, día ${d}: ${clave} bajó de golpe (${antes.valor} → ${barra.valor})`);
          if (!antes.alimentada) assert.equal(barra.valor, antes.valor, "una barra sin estrenar no baja");
          if (barra.valor < antes.valor) cuenta.bajadas++;
        }
      if (ayer) assert.deepEqual([alba.c.energia, alba.c.nivel], [ayer.c.energia, ayer.c.nivel], "amaneció con otra energía");
      // Temporadas enteras sin abrir la app (para ver bajar las barras hasta el piso).
      const ausente = d % 35 >= 24 || r.si(0.1);
      if (!ausente) {
        for (const h of leer(b).habitos) if (r.si(0.65)) orden({ tipo: "marcar", habito: h.id, dia: hoy }, noche);
        if (r.si(0.5)) {
          const clave = `c${semilla}-${++n}`;
          ejecutar(b, clave, { tipo: "alta", titulo: "Pendiente " + d, dia: hoy, aviso: null, meta: null, origen: "teclado", zona }, manana);
          if (r.si(0.8)) orden({ tipo: "cerrar", id: clave }, noche);
        }
        const antes = vista(b, hoy);
        // Pedir más de lo guardado se rechaza entero y no deja nada.
        if (r.si(0.15)) {
          const g = antes.cuidado.guardados[0];
          const filas = registroDeCuidados(b, 9999).length;
          esError(() => orden({ tipo: "cuidar", premios: { [g?.premio ?? "pesa"]: (g?.cuantos ?? 0) + 1 }, dia: hoy, zona, origen: "teclado" }, noche), "invalida");
          assert.equal(registroDeCuidados(b, 9999).length, filas);
          assert.deepEqual(vista(b, hoy).cuidado, antes.cuidado);
          cuenta.rechazados++;
        }
        // Darle premios: a veces «lo que necesita» de un toque, a veces uno suelto.
        const plan = loQueNecesita(antes.entrada);
        const deUnToque = r.si(0.4) && Object.keys(plan).length > 0;
        const suelto = antes.cuidado.guardados.length ? r.uno(antes.cuidado.guardados) : null;
        const premios = deUnToque ? plan : suelto && r.si(0.5) ? { [suelto.premio]: r.entero(1, Math.min(3, suelto.cuantos)) } : null;
        if (premios) {
          const clave = `c${semilla}-${++n}`;
          ejecutar(b, clave, { tipo: "cuidar", premios, dia: hoy, zona, origen: "teclado" }, noche);
          const despues = vista(b, hoy);
          cuenta.dados++;
          if (deUnToque) cuenta.deUnToque++;
          assert.deepEqual([despues.c.energia, despues.c.nivel, despues.c.premios], [antes.c.energia, antes.c.nivel, antes.c.premios], "darle premios no cambia lo ganado");
          for (const [clave2, barra] of Object.entries(despues.cuidado.barras)) assert.ok(barra.valor >= antes.cuidado.barras[clave2].valor, "darle un premio nunca baja una barra");
          const total = Object.values(premios).reduce((x, y) => x + y, 0);
          assert.equal(despues.cuidado.dados, antes.cuidado.dados + total);
          for (const [premio, cuantos] of Object.entries(premios)) {
            const de = (v) => v.cuidado.guardados.find((p) => p.premio === premio)?.cuantos ?? 0;
            assert.equal(de(despues), de(antes) - cuantos, "lo guardado baja justo en lo que se dio");
          }
          // Repetir la misma orden no lo da dos veces.
          assert.equal(ejecutar(b, clave, { tipo: "cuidar", premios, dia: hoy, zona, origen: "teclado" }, noche).repetida, true);
          assert.deepEqual(vista(b, hoy).cuidado, despues.cuidado);
          // A veces se arrepiente: deshacer deja todo exactamente como estaba, y el renglón queda en el registro.
          if (r.si(0.2)) {
            orden({ tipo: "descuidar", id: clave }, noche);
            assert.deepEqual(vista(b, hoy).cuidado, antes.cuidado, "deshacer devuelve los premios y las barras");
            assert.ok(registroDeCuidados(b, 9999).some((c) => c.id === clave && c.anulado === 1), "lo deshecho queda en el registro");
            cuenta.deshechos++;
          }
        }
      }
      const fin = vista(b, hoy);
      for (const [clave, barra] of Object.entries(fin.cuidado.barras)) {
        assert.ok(barra.valor >= PISO_DE_BARRA && barra.valor <= TOPE_DE_BARRA && Number.isInteger(barra.valor), `semilla ${semilla}, día ${d}: ${clave} vale ${barra.valor}`);
        assert.equal(barra.nivel === "nueva", !barra.alimentada);
      }
      for (const g of fin.cuidado.guardados) assert.ok(g.cuantos > 0, "lo guardado nunca es negativo ni cero");
      assert.ok(fin.cuidado.vitalidad === null || (fin.cuidado.vitalidad >= PISO_DE_BARRA && fin.cuidado.vitalidad <= TOPE_DE_BARRA));
      assert.equal(fin.cuidado.estado === "nuevo", fin.cuidado.vitalidad === null);
      if (fin.cuidado.necesita) assert.equal(fin.cuidado.barras[fin.cuidado.necesita].nivel, "baja");
      const frase = fraseDeVitalidad(fin.cuidado, "Balam");
      assert.ok(frase.length > 10 && frase.length <= 90 && !/fallaste|descuidaste|culpa|mal cuidado|abandon/i.test(frase), "la frase nunca regaña: " + frase);
      if (fin.cuidado.estado === "radiante") cuenta.radiante++;
      if (fin.cuidado.estado === "cansado") cuenta.cansado++;
      // El historial solo crece y la base entera sigue sana.
      const renglones = b.getAllSync("SELECT COUNT(*) n FROM historial")[0].n;
      assert.ok(renglones >= historialPrevio);
      historialPrevio = renglones;
      if (d % 10 === 9) invariantes(b, noche);
      ayer = fin;
    }
    // El respaldo trae el cuidado idéntico, también lo deshecho.
    const ultimo = diaMas("2027-01-04", DIAS - 1);
    const [cierre] = instantesDe(ultimo, "23:00", zona);
    const otro = base(cierre);
    restaurar(otro, leerContenido(JSON.stringify(exportar(b, cierre, zona, VERSION_DE_AXIOM))), cierre);
    assert.deepEqual(vista(otro, ultimo).cuidado, vista(b, ultimo).cuidado);
    assert.deepEqual(registroDeCuidados(otro, 9999), registroDeCuidados(b, 9999));
  }
  console.log(`S63 · ${SEMILLAS} historias de ${DIAS} días · ${JSON.stringify(cuenta)}`);
  assert.ok(cuenta.dados > 200 && cuenta.deshechos > 20 && cuenta.rechazados > 50 && cuenta.deUnToque > 50 && cuenta.radiante > 20 && cuenta.cansado > 20 && cuenta.bajadas > 500, "la simulación pasó por todos los casos");
});
