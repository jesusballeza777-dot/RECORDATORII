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
    baseDanada: 'Tiene un problema. No se modificó nada',
    baseMasNueva: 'Es de una versión más nueva de AXIOM. Instala la versión más reciente',
    baseLista: (version: string) => `Lista (SQLite ${version})`,
    baseFalla: 'No abrió. Avisa a quien te ayuda con AXIOM.',
    avisos: 'Avisos de la computadora',
    avisosListos: 'Esta computadora puede mostrarlos',
    avisosNo: 'Esta computadora no puede mostrarlos',
    identificador: 'Identificador para Windows',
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

  /** Lo que dice el aviso de prueba. Sin montos, nombres ni condiciones (10.3). */
  avisoDePrueba: {
    numero: 'P-000',
    motivos: ['Aviso de prueba de AXIOM', 'Si lo ves, los avisos funcionan.'],
  },

  prueba: {
    titulo: 'Prueba de aviso',
    ayuda: 'Comprueba que Windows te muestra los avisos de AXIOM aunque esta ventana esté cerrada.',
    pasos: [
      'Pulsa «Probar en 10 segundos».',
      'Cierra esta ventana con la X.',
      'Espera el aviso junto al reloj. Dirá «P-000» y «Aviso de prueba de AXIOM».',
      'Haz clic en el aviso. Esta ventana debe volver a aparecer.',
    ],
    en10: 'Probar en 10 segundos',
    ahora: 'Probar aviso ahora',
    pedidoEn10: 'Listo. El aviso llegará en 10 segundos: cierra esta ventana con la X y espera.',
    pedidoAhora: 'Listo. El aviso debe aparecer junto al reloj en este momento.',
    sinSoporte: 'Esta computadora no puede mostrar avisos. '
      + 'En Windows abre Configuración › Sistema › Notificaciones y activa AXIOM.',
    fallo: 'No se pudo pedir el aviso. Vuelve a intentarlo.',
  },

  respuesta: {
    titulo: 'Lo que respondió Windows',
    ayuda: 'Aquí se anota cada paso del aviso de prueba. Lo más reciente va arriba.',
    vacio: 'Todavía no has pedido ningún aviso de prueba.',
    copiar: 'Copiar todo',
    copiado: 'Copiado. Ya puedes pegarlo.',
    paraCopiar: 'Texto para copiar',
    tipos: {
      solicitado: 'Pediste un aviso de prueba',
      enviado: 'Windows aceptó el aviso',
      fallido: 'Windows no mostró el aviso',
      abrir: 'Clic en el aviso o en «Abrir»',
      posponer: 'Clic en «Posponer 15 min» (por ahora solo se anota)',
      activacion: 'Texto que entregó Windows',
    },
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
