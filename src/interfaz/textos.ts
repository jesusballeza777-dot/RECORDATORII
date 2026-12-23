// Todos los textos visibles de AXIOM viven aqui: español de Mexico, cortos y sin codigos.

export const textos = {
  programa: 'AXIOM',
  cargando: 'Cargando…',
  reintentar: 'Reintentar',

  estado: {
    titulo: 'Estado del programa',
    ayuda: 'Si todo aparece en verde, AXIOM quedó bien instalado en esta computadora.',
    version: 'Versión de AXIOM',
    instalado: 'Programa instalado',
    enDesarrollo: 'Abierto desde el código, sin instalar',
    sistema: 'Sistema',
    herramientas: 'Electron y Node',
    base: 'Base de datos',
    baseLista: (version: string) => `Lista (SQLite ${version})`,
    baseFalla: 'No abrió. Avisa a quien te ayuda con AXIOM.',
    avisos: 'Avisos de la computadora',
    avisosListos: 'Esta computadora puede mostrarlos',
    avisosNo: 'Esta computadora no puede mostrarlos',
    atajo: 'Atajo Ctrl + Alt + A',
    atajoListo: 'Listo para capturar',
    atajoOcupado: 'Otro programa lo está usando',
    bien: 'Bien',
    revisar: 'Revisar',
  },

  segundoPlano: {
    titulo: 'AXIOM sigue abierto aunque cierres esta ventana',
    ayuda: 'Al cerrar con la X, el programa se queda junto al reloj para poder avisarte. '
      + 'Para apagarlo de verdad, haz clic derecho en su icono y elige Salir.',
  },

  captura: {
    pendiente: 'La captura rápida todavía no está lista. Llega en un paso posterior.',
    cerrar: 'Entendido',
  },

  errores: {
    porDefecto: 'Algo falló y no se guardó. Tu texto sigue aquí.',
    sinEstado: 'No se pudo leer el estado del programa.',
  } as const,
};

const TEXTO_POR_CODIGO: Record<string, string> = {
  ERROR_INTERNO: textos.errores.porDefecto,
};

/** El codigo nunca se muestra solo (apartado 14.3). */
export const textoDeError = (codigo: string): string =>
  TEXTO_POR_CODIGO[codigo] ?? textos.errores.porDefecto;

const SISTEMAS: Record<string, string> = { win32: 'Windows', linux: 'Linux', darwin: 'macOS' };
export const nombreDeSistema = (plataforma: string): string => SISTEMAS[plataforma] ?? plataforma;
