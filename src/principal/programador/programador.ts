import { createHash, randomUUID } from 'node:crypto';
import type { MotivoDeAviso } from '../../compartido/tipos';
import { agruparParaPC, enSilencio, finDelSilencio, tocaRepaso } from '../../dominio/avisos';
import { aMilisegundos, horaLocal, hoyLocal, inicioDelDia, proximaHoraLocal } from '../../dominio/fechas';
import { faltanOcurrencias } from '../datos/rutinas';
import { leerConfiguracion, leerDato } from '../datos/configuracion';
import type { Datos } from '../datos/nucleo';
import { hechosSinAviso, promesasVigiladas, proximoInstante } from '../datos/vigilancia';
import type { AvisoPC, Salidas } from '../escritorio/notificador';

// Programador de avisos (apartados 10.1 y 10.6).
// Orden que no se rompe: primero se guarda el aviso, despues se llama a Windows.
// Este modulo es, junto con las operaciones y los respaldos, el unico que escribe en la base:
// marca que un aviso ya se mostro y por que canal, y recuerda el dia del ultimo repaso.

export interface TextosDeAviso {
  numero(n: number): string;                                    // "P-041"
  motivos: Record<MotivoDeAviso, string>;                       // 10.3: sin montos, nombres ni condiciones
  varios(asuntos: number): string;                              // "Tienes 5 asuntos por atender"
  repasoTitulo: string;                                         // "AXIOM: buenos días"
  repaso(vencidos: number, porSeguir: number): string;          // "2 vencidos, 3 por dar seguimiento"
}

export interface PiezasDelProgramador {
  datos: Datos;
  mostrar(a: AvisoPC, s: Salidas): void;                        // mostrarEnPC del notificador
  retirar(fichaId: string): void;                               // retirarDePC
  abrirFicha(fichaId: string): void;
  abrirAvisos(): void;                                          // centro de avisos
  alCambiar(fichas: string[]): void;                            // las pantallas vuelven a consultar
  textos: TextosDeAviso;
}

interface Fila {
  id: string; ficha_id: string; numero: number; titulo: string | null; motivo: MotivoDeAviso;
  atrasado: number; mostrar_desde: string;
}
const DATO_REPASO = 'estado.repaso';

/** Identificador fijo para una accion que llega desde Windows: dos clics al mismo aviso valen por uno (T38). */
function idFijo(texto: string): string {
  const h = createHash('sha256').update(texto).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function crearProgramador(p: PiezasDelProgramador) {
  const { datos } = p;
  const { db, espacioId, zona } = datos;
  const agrupados = new Set<string>();                          // avisos que salieron dentro de un resumen
  // Si el programa se cerro entre guardar un aviso y entregarlo a Windows, ese aviso no se mostro:
  // queda como fallido para que el icono y Hoy lo digan, en vez de perderse en silencio.
  db.prepare(`UPDATE aviso SET canal_pc = 'fallido' WHERE estado = 'mostrado' AND canal_pc = 'sin_intentar'
    AND ficha_id IN (SELECT id FROM ficha WHERE espacio_id = ?)`).run(espacioId);
  // Fichas con aviso visible en Windows. Se reconstruye al abrir: Windows conserva los avisos aunque AXIOM se cierre.
  const conAviso = new Set<string>(db.prepare(`SELECT DISTINCT a.ficha_id FROM aviso a JOIN ficha f ON f.id = a.ficha_id
    WHERE f.espacio_id = ? AND a.canal_pc = 'enviado' AND a.estado IN ('mostrado', 'pospuesto', 'atendido', 'invalidado')
      AND a.mostrado_en IS NOT NULL`).pluck().all(espacioId) as string[]);
  let repasoEnCurso: { anterior: string | null } | null = null; // para reintentar si Windows lo rechaza
  let intentosDeRepaso = 0;
  let diaDeLosIntentos = '';

  // CROSS JOIN fija el orden: primero los avisos que tocan (por su índice) y de cada uno su ficha, no al revés (H10.3).
  const SELECCION = `SELECT a.id, a.ficha_id, f.numero, f.titulo, a.motivo, a.atrasado, a.mostrar_desde
    FROM aviso a CROSS JOIN ficha f ON f.id = a.ficha_id WHERE f.espacio_id = ?`;
  const porMostrar = (ahora: string): Fila[] => db.prepare(
    `${SELECCION} AND a.estado IN ('pendiente', 'pospuesto') AND a.mostrar_desde <= ? ORDER BY a.programado_en, a.rowid`)
    .all(espacioId, ahora) as Fila[];
  /** Avisos que ya se mostraron antes de hoy y siguen sin atender: materia del repaso. */
  const deDiasAnteriores = (inicioDeHoy: string): Fila[] => db.prepare(
    `${SELECCION} AND a.estado = 'mostrado' AND a.mostrado_en < ? ORDER BY a.programado_en, a.rowid`)
    .all(espacioId, inicioDeHoy) as Fila[];

  function marcarMostrados(ids: string[], ahora: string): void {
    // primera_vez_en se escribe una sola vez: un aviso pospuesto que vuelve a salir conserva el dia en que salio primero.
    const marcar = db.prepare(`UPDATE aviso SET estado = 'mostrado', mostrado_en = ?, primera_vez_en = COALESCE(primera_vez_en, ?),
      canal_pc = 'sin_intentar' WHERE id = ?`);
    db.transaction(() => { for (const id of ids) marcar.run(ahora, ahora, id); }).immediate();
  }

  const salidas: Salidas = {
    abrir(clave) {
      const fichaId = /^ficha-(.+)$/.exec(clave)?.[1];
      if (fichaId) p.abrirFicha(fichaId); else p.abrirAvisos();
    },
    posponer(clave, minutos) {
      const fichaId = /^ficha-(.+)$/.exec(clave)?.[1];
      if (!fichaId) return;
      const visibles = db.prepare(`${SELECCION} AND a.ficha_id = ? AND a.estado = 'mostrado'`).all(espacioId, fichaId) as Fila[];
      for (const a of visibles) {
        try {
          datos.ordenar('posponerAviso', idFijo(`posponer:${a.id}:${a.mostrar_desde}`), { avisoId: a.id, hasta: { minutos } });
        } catch (e) { console.error('POSPONER_FALLO', e instanceof Error ? e.message : 'Error'); }
      }
      sincronizar();
      p.alCambiar([fichaId]);
    },
    resultado(avisoIds, canal) {
      // Un repaso que Windows rechazo se vuelve a intentar en el siguiente ciclo, hasta tres veces en el dia.
      if (repasoEnCurso && canal === 'fallido' && intentosDeRepaso < 3) guardarRepaso(repasoEnCurso.anterior);
      repasoEnCurso = null;
      const anotar = db.prepare('UPDATE aviso SET canal_pc = ? WHERE id = ?');
      db.transaction(() => {
        for (const id of avisoIds) anotar.run(canal === 'fallido' ? 'fallido' : agrupados.has(id) ? 'agrupado' : 'enviado', id);
      }).immediate();
      for (const id of avisoIds) agrupados.delete(id);
      p.alCambiar([]);
    },
  };

  const guardarRepaso = (dia: string | null): void => {
    db.prepare(`INSERT INTO configuracion (espacio_id, clave, valor) VALUES (?,?,?)
      ON CONFLICT (espacio_id, clave) DO UPDATE SET valor = excluded.valor`).run(espacioId, DATO_REPASO, JSON.stringify({ dia }));
  };
  /** Si Windows lanza al mostrar, el aviso queda como fallido y los demas siguen su camino. */
  function entregar(a: AvisoPC): void {
    try { p.mostrar(a, salidas); } catch (e) {
      console.error('AVISO_FALLO', e instanceof Error ? e.name : 'Error');
      salidas.resultado(a.avisoIds, 'fallido');
    }
  }
  const motivosVisibles = db.prepare(
    "SELECT DISTINCT motivo FROM aviso WHERE ficha_id = ? AND estado = 'mostrado' ORDER BY programado_en, rowid").pluck();

  /** Hasta 3 fichas: un aviso por ficha con todos sus motivos. Mas de 3: un solo resumen (T42). */
  function mostrarGrupo(filas: Fila[], ahora: string, conTitulo: boolean): void {
    const grupo = agruparParaPC(filas.map((a) => ({ fichaId: a.ficha_id, motivo: a.motivo, clave: a.id, programadoEn: '' })));
    marcarMostrados(filas.map((a) => a.id), ahora);             // guardado ANTES de llamar a Windows
    if (grupo.resumen) {
      for (const a of filas) agrupados.add(a.id);
      entregar({
        avisoIds: filas.map((a) => a.id), fichaId: null, numero: '', atrasado: false,
        motivos: [p.textos.varios(grupo.fichas.length)],
      });
      return;
    }
    for (const fichaId of grupo.fichas) {
      const suyos = filas.filter((a) => a.ficha_id === fichaId);
      const primero = suyos[0]!;
      // Un renglon por motivo, incluidos los que ya se habian avisado y siguen sin atender (10.3):
      // el aviso nuevo de una ficha sustituye al anterior en Windows y no debe borrar su motivo.
      const motivos = (motivosVisibles.all(fichaId) as MotivoDeAviso[]).map((m) => p.textos.motivos[m]);
      conAviso.add(fichaId);
      entregar({
        avisoIds: suyos.map((a) => a.id), fichaId,
        numero: `${p.textos.numero(primero.numero)}${conTitulo && primero.titulo ? ` · ${primero.titulo}` : ''}`,
        motivos, atrasado: suyos.some((a) => a.atrasado === 1),
      });
    }
  }

  function mostrarRepaso(todos: Fila[], nuevos: Fila[], ahora: string, repasoAnterior: string | null): void {
    marcarMostrados(nuevos.map((a) => a.id), ahora);
    for (const a of nuevos) agrupados.add(a.id);
    const vencidos = todos.filter((a) => a.motivo === 'limite_vencido').length;
    intentosDeRepaso += 1;
    repasoEnCurso = { anterior: repasoAnterior };
    entregar({
      avisoIds: nuevos.map((a) => a.id), fichaId: null, numero: '', atrasado: false,
      titulo: p.textos.repasoTitulo, motivos: [p.textos.repaso(vencidos, todos.length - vencidos)],
    });
  }

  /** Quita de Windows los avisos de fichas que ya no tienen nada visible (se atendio, se cerro o se pospuso). */
  function sincronizar(): void {
    const visible = db.prepare("SELECT 1 FROM aviso WHERE ficha_id = ? AND estado = 'mostrado'").pluck();
    for (const fichaId of [...conAviso]) {
      if (visible.get(fichaId) === undefined) { conAviso.delete(fichaId); p.retirar(fichaId); }
    }
  }

  /** Un ciclo completo (flujos 8a y 8b). Se llama al abrir, al reanudar, al desbloquear y cada 60 s como maximo. */
  function revisar(): void {
    const ahora = datos.ahora();
    let cambiadas: string[] | null = null;
    if (hechosSinAviso(datos, ahora).length > 0) {
      const r = datos.ordenar('revisarReloj', randomUUID(), {}) as { creados: number; fichas: string[] };
      if (r.creados > 0) cambiadas = r.fichas;
    }
    // Rutinas (R10): las fichas de hoy y de los 7 dias siguientes. Primero se pregunta (solo lee); se ordena solo si falta alguna.
    // Abrir el programa varias veces no duplica: la pareja rutina + fecha es unica en la base.
    if (faltanOcurrencias(datos, ahora)) {
      try {
        const r = datos.ordenar('generarOcurrencias', randomUUID(), {}) as { creadas: number; fichas: string[] };
        if (r.creadas > 0) cambiadas = [...(cambiadas ?? []), ...r.fichas];
      } catch (e) { console.error('RUTINAS_FALLO', e instanceof Error ? e.message : 'Error'); }
    }
    const cfg = leerConfiguracion(db, espacioId);
    if (!enSilencio(ahora, zona, cfg.avisos.silencioDesde, cfg.avisos.silencioHasta)) {
      // Una promesa se incumple un segundo despues de su hora. Si en ese mismo segundo la ficha ya tiene algo que avisar
      // (lo comun: «volver a preguntar a la hora prometida»), su aviso espera ese segundo y sale uno solo con los dos renglones (7.4).
      const enPuerta = new Set([...promesasVigiladas(datos)].filter(([, ps]) => ps.some((x) => x.venceEn === ahora)).map(([fichaId]) => fichaId));
      const nuevos = porMostrar(ahora).filter((a) => !enPuerta.has(a.ficha_id));
      const hoy = hoyLocal(ahora, zona);
      const ultimo = leerDato<{ dia: string }>(db, espacioId, DATO_REPASO)?.dia ?? null;
      const reglas = { activo: cfg.avisos.repasoManana, dias: cfg.jornada.dias, inhabiles: cfg.jornada.inhabiles, inicio: cfg.jornada.inicio };
      let repaso: Fila[] = [];
      if (tocaRepaso(ahora, zona, reglas, ultimo)) {
        repaso = deDiasAnteriores(inicioDelDia(hoy, zona));
        if (diaDeLosIntentos !== hoy) { diaDeLosIntentos = hoy; intentosDeRepaso = 0; }
        // Se anota el dia aunque no haya nada que repasar: un solo repaso por dia (T46).
        guardarRepaso(hoy);
      }
      if (repaso.length > 0) { mostrarRepaso([...repaso, ...nuevos], nuevos, ahora, ultimo); cambiadas ??= []; }
      else if (nuevos.length > 0) { mostrarGrupo(nuevos, ahora, cfg.avisos.mostrarTitulo); cambiadas ??= []; }
    }
    sincronizar();
    if (cambiadas) p.alCambiar(cambiadas);
  }

  /** Milisegundos (desde 1970) del proximo momento que hay que vigilar; null si no hay ninguno. */
  function siguienteHecho(): number | null {
    const ahora = datos.ahora();
    const cfg = leerConfiguracion(db, espacioId);
    const candidatos: string[] = [];
    const proximo = proximoInstante(datos, ahora);
    if (proximo) candidatos.push(proximo);
    if (enSilencio(ahora, zona, cfg.avisos.silencioDesde, cfg.avisos.silencioHasta) && porMostrar(ahora).length > 0) {
      candidatos.push(finDelSilencio(ahora, zona, cfg.avisos.silencioHasta));
    }
    if (cfg.avisos.repasoManana && horaLocal(ahora, zona) < cfg.jornada.inicio) {
      candidatos.push(proximaHoraLocal(ahora, zona, cfg.jornada.inicio));
    }
    return candidatos.length === 0 ? null : aMilisegundos(candidatos.reduce((a, b) => (a < b ? a : b)));
  }

  return { revisar, siguienteHecho, salidas, sincronizar };
}
export type Programador = ReturnType<typeof crearProgramador>;
