// Todos los textos visibles de AXIOM viven aqui: español de Mexico, cortos y sin codigos.

export const textos = {
  programa: 'AXIOM',
  cargando: 'Cargando…',
  reintentar: 'Reintentar',
  cancelar: 'Cancelar',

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
    atajo: (a: string) => `Atajo ${a}`,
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

  /** Textos de los avisos de Windows (10.3). Sin montos, nombres de proveedores ni condiciones. */
  avisosPC: {
    motivos: {
      revision_exigible: 'Toca dar seguimiento',
      promesa_incumplida: 'No llegó lo prometido',
      limite_vencido: 'Venció el límite',
    },
    varios: (asuntos: number) => `Tienes ${asuntos} asuntos por atender`,
    repasoTitulo: 'AXIOM: buenos días',
    repaso: (vencidos: number, porSeguir: number) => [
      vencidos > 0 ? `${vencidos} ${vencidos === 1 ? 'vencido' : 'vencidos'}` : '',
      porSeguir > 0 ? `${porSeguir} por dar seguimiento` : '',
    ].filter(Boolean).join(', '),
  },
  icono: { normal: 'AXIOM', conFalla: 'AXIOM · Windows no mostró un aviso. Ábrelo para verlo.' },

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

  nav: {
    capturar: '+ Capturar',
    hoy: 'Hoy',
    configuracion: 'Configuración',
    avisos: 'Avisos',
    bandeja: 'Bandeja',
    abiertas: 'Pendientes',
    cerradas: 'Archivo',
    diagnostico: 'Diagnóstico',
    principal: 'Menú principal',
  },

  origenes: {
    whatsapp: 'WhatsApp', correo: 'Correo', llamada: 'Llamada', junta: 'Junta', sistema360: '360', manual: 'Otro',
  },

  estados: {
    bandeja: 'En Bandeja', lista: 'Lista', en_curso: 'En curso', en_espera: 'En espera', bloqueada: 'Bloqueada',
    por_validar: 'Por validar', completada: 'Completada', cancelada: 'Cancelada',
  },

  captura: {
    titulo: 'Capturar',
    texto: 'Texto del pendiente',
    ejemplo: 'Pega o escribe el pendiente. Enter guarda; Mayús + Enter agrega un renglón.',
    origen: 'De dónde llegó',
    guardar: 'Guardar · Enter',
    guardarDeTodosModos: 'Guardar de todos modos · Enter',
    reintentar: 'Reintentar · Enter',
    cancelar: 'Cancelar · Esc',
    guardado: (numero: string) => `Guardado ${numero}`,
    sinGuardar: 'Sin guardar. Tu texto sigue aquí.',
    repetido: (numeros: string) => `Ya capturaste este mismo texto: ${numeros}.`,
    abrirAnterior: (numero: string) => `Abrir ${numero}`,
  },

  fechas: { hoy: 'Hoy', manana: 'Mañana', dia: 'Día', hora: 'Hora' },

  configuracion: {
    titulo: 'Configuración',
    guardar: 'Guardar',
    guardado: 'Guardado',
    avisos: {
      titulo: 'Avisos',
      mostrarTitulo: 'Mostrar el título de la ficha en el aviso',
      mostrarTituloAyuda: 'Apagado, el aviso solo dice el número (P-041). Así nadie más lee de qué trata.',
      silencio: 'Silencio',
      silencioAyuda: 'En ese horario los avisos se guardan y salen al terminar. No se mueve ninguna fecha.',
      desde: 'Desde', hasta: 'Hasta',
      repaso: 'Repaso de la mañana',
      repasoAyuda: 'Un solo aviso al empezar tu jornada con lo que sigue sin atender.',
    },
    programa: {
      titulo: 'Programa',
      inicio: 'Abrir AXIOM al encender la computadora',
      inicioAyuda: 'Arranca oculto, junto al reloj, y te muestra lo atrasado.',
      inicioReal: (si: boolean) => (si ? 'Windows lo tiene activado.' : 'Windows lo tiene desactivado.'),
      inicioNoAplica: 'Solo aplica en el programa instalado.',
      atajo: 'Atajo para capturar',
      atajoAyuda: 'Funciona desde cualquier programa. Usa al menos Ctrl o Alt.',
      tecla: 'Tecla',
      atajoEnUso: (a: string) => `En uso: ${a}`,
      atajoOcupado: (a: string) => `Otro programa usa ${a}. Elige otro atajo y guarda.`,
      atajoFalta: 'Elige Ctrl o Alt además de la tecla.',
      tema: 'Tema',
      temas: { claro: 'Claro', oscuro: 'Oscuro', sistema: 'El de Windows' },
    },
    jornada: {
      titulo: 'Jornada',
      dias: 'Días laborales',
      nombres: { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 7: 'Dom' } as Record<number, string>,
      inicio: 'Entrada', fin: 'Salida',
      reserva: 'Comida y pausas (minutos)',
      util: (min: number) => `Jornada útil: ${min} minutos`,
      inhabiles: 'Días inhábiles',
      sinInhabiles: 'Ninguno.',
      agregar: 'Agregar día',
      quitar: (d: string) => `Quitar ${d}`,
      horario: 'La salida debe ser después de la entrada.',
    },
    datos: {
      titulo: 'Datos',
      carpeta: 'Carpeta de respaldo',
      sinCarpeta: 'Sin elegir. Si puedes, elige una carpeta fuera de esta computadora (USB o carpeta permitida por la empresa).',
      elegir: 'Elegir carpeta…',
      quitar: 'Quitar',
    },
    acerca: {
      titulo: 'Acerca de',
      version: 'Versión', base: 'Base de datos', ultimoAviso: 'Último aviso enviado', nunca: 'Ninguno todavía',
    },
  },

  buscador: {
    etiqueta: 'Buscar fichas',
    ejemplo: 'Buscar por texto o número · Ctrl + K',
    nada: 'Ninguna ficha coincide.',
  },

  hoy: {
    titulo: 'Hoy',
    intervenir: 'Intervén ahora',
    planeadas: 'Planeado para hoy',
    anteriores: 'De días anteriores',
    nadaUrgente: 'Nada urgente. No hay revisiones programadas.',
    nadaUrgenteCon: (numero: string, cuando: string) => `Nada urgente. Tu siguiente revisión es ${numero}, ${cuando}.`,
    limiteEn: (d: string) => `Límite en ${d}`,
    sigue: (accion: string) => `Sigue: ${accion}`,
    atajoOcupado: (a: string) => `Otro programa usa ${a}. El atajo para capturar no funciona.`,
    elegirAtajo: 'Elegir otro atajo',
    sinAvisos: {
      titulo: 'Windows no está mostrando los avisos de AXIOM.',
      pasos: [
        'Abre Configuración de Windows › Sistema › Notificaciones.',
        'Enciende las notificaciones y, en la lista, las de AXIOM.',
        'Revisa que "No molestar" esté apagado y prueba el aviso en Diagnóstico.',
      ],
      boton: 'Abrir Diagnóstico',
    },
  },

  recordatorio: {
    titulo: 'Recordatorio',
    ninguno: 'Sin recordatorio.',
    activo: (cuando: string) => `Te aviso ${cuando}`,
    yaToco: 'ya tocó',
    poner: 'Poner recordatorio',
    cambiar: 'Cambiar recordatorio',
    guardar: 'Guardar recordatorio',
    falta: 'Elige el día y la hora.',
    yaPaso: 'Esa hora ya pasó. Si la dejas, el aviso sale enseguida.',
    dejarla: 'Dejar esa hora',
    enCaptura: 'Recordarme',
    sinRecordar: 'No',
    hoyA: (hora: string) => `hoy ${hora}`,
    mananaA: (hora: string) => `mañana ${hora}`,
    otra: 'otra fecha',
  },

  avisos: {
    titulo: (n: number) => (n === 0 ? 'Avisos' : `Avisos · ${n} sin atender`),
    ayuda: 'Ver o cerrar un aviso no lo resuelve. Se atiende al reprogramar con motivo, cambiar el límite o cerrar la ficha.',
    vacio: 'Sin avisos pendientes.',
    enFicha: 'Avisos sin atender',
    atrasado: 'atrasado',
    horaOriginal: (cuando: string) => `Hora original: ${cuando}`,
    pospuesto: (cuando: string) => `Pospuesto hasta ${cuando}`,
    porMostrar: 'Se mostrará al terminar el silencio',
    fallido: 'Windows no lo mostró',
    franjaFallidos: 'Windows no está mostrando los avisos de AXIOM. Revisa Diagnóstico para activarlos.',
    abrir: 'Abrir ficha',
    posponer15: 'Posponer 15 min',
    posponer: 'Posponer…',
    posponerHasta: 'Posponer hasta',
    reprogramar: 'Reprogramar…',
    reprogramarPara: 'Nuevo recordatorio',
    motivo: '¿Por qué se reprograma?',
    confirmarPosponer: 'Posponer',
    confirmarReprogramar: 'Reprogramar',
    rebasaLimite: 'Pospuesto. Ojo: esa hora ya pasa del límite de la ficha.',
    resolverEnFicha: 'Se resuelve en la ficha: cambia el límite con motivo o ciérrala.',
  },

  bandeja: {
    titulo: (n: number) => (n === 0 ? 'Bandeja' : `Bandeja · ${n} sin clasificar`),
    vacia: 'Bandeja vacía. Todo lo capturado ya tiene destino.',
    lista: 'Capturas sin clasificar',
    antigua: 'Más de 2 días',
    pregunta: (numero: string) => `¿Qué es ${numero}?`,
    destino: 'Destino',
    destinos: { lista: 'Lo hago yo', completada: 'Ya quedó', cancelada: 'No procede' },
    ayuda: 'Elige con las teclas 1, 4 o 5. Con las flechas cambias de ficha.',
    accion: '¿Qué sigue?',
    accionEjemplo: 'Ejemplo: llamar para confirmar',
    fecha: '¿Cuándo lo harás?',
    resultado: '¿Cómo quedó? (opcional)',
    motivo: '¿Por qué no procede?',
    clasificar: 'Clasificar y seguir · Enter',
    abrir: 'Abrir ficha',
  },

  ficha: {
    volver: 'Volver',
    textoOriginal: 'Texto original',
    capturadaDesde: (origen: string) => `Capturada desde ${origen}`,
    cerrada: (cuando: string) => `Cerrada ${cuando}`,
  },

  fichas: {
    abiertas: { titulo: 'Pendientes', vacia: 'No hay pendientes clasificados. Lo nuevo está en la Bandeja.' },
    cerradas: { titulo: 'Archivo', vacia: 'Todavía no hay fichas completadas ni canceladas.' },
    archivada: 'Archivada',
    plan: (dia: string) => `Plan: ${dia}`,
  },

  acciones: {
    titulo: 'Qué hacer con esta ficha',
    loHagoYo: 'Lo hago yo',
    iniciar: 'Iniciar',
    pausar: 'Pausar',
    devolver: 'Regresar a En curso',
    enviarAValidar: 'Pasar a Por validar',
    completar: 'Completar',
    cancelar: 'No procede',
    reabrir: 'Reabrir',
    archivar: 'Archivar',
    archivada: 'Esta ficha está archivada: ya no aparece en las vistas del día.',
    motivoCancelar: '¿Por qué no procede?',
    motivoReabrir: '¿Por qué se reabre?',
    evidencia: 'Evidencia',
    agregarEvidencia: 'Agregar evidencia',
    adjuntarYConfirmar: 'Adjuntar y confirmar',
    confirmar: { lista: 'Pasar a Lista', completar: 'Completar', adjuntar: 'Adjuntar y confirmar', cancelar: 'Cancelar la ficha', reabrir: 'Reabrir' },
  },

  definicion: {
    titulo: 'Definición',
    campos: {
      titulo: 'Título', resultadoEsperado: 'Resultado esperado', criterio: '¿Cómo sabré que quedó bien?',
      siguienteAccion: 'Qué sigue', planFecha: 'Cuándo lo haré', duracionMin: 'Minutos que tomará',
      requiereEvidencia: 'Pide evidencia para cerrar', requiereValidacion: 'Se revisa antes de cerrar',
    },
    guardar: 'Guardar cambios',
    descartar: 'Descartar',
    guardado: 'Guardado',
    duracionInvalida: 'Los minutos van de 1 a 1440.',
    conflicto: {
      titulo: 'Esta ficha cambió mientras la editabas.',
      ayuda: 'Elige qué se queda en cada campo.',
      campo: 'Campo', guardado: 'Lo que está guardado', escrito: 'Lo que escribiste',
      guardar: 'Guardar lo elegido',
    },
  },

  limite: {
    titulo: 'Límite',
    sinLimite: 'Sin fecha límite.',
    fijar: 'Poner límite',
    cambiar: 'Cambiar límite',
    tipo: 'Tipo de límite',
    tipos: { instante: 'Día y hora', dia: 'Día completo' },
    fecha: 'Día',
    hora: 'Hora',
    motivo: '¿Por qué cambia?',
    guardar: 'Guardar límite',
    faltaFecha: 'Elige el día y, si aplica, la hora.',
    faltan: (d: string) => `faltan ${d}`,
    vencido: (d: string) => `venció hace ${d}`,
    original: (cuando: string) => `Límite original: ${cuando}`,
  },

  evidencia: {
    titulo: 'Evidencia',
    opcional: 'Opcional.',
    obligatoriaFalta: 'Obligatoria · aún sin registrar',
    obligatoriaLista: 'Obligatoria · registrada',
    tipo: 'Tipo de evidencia',
    tipos: { nota: 'Nota', referencia: 'Referencia', archivo: 'Archivo' },
    contenido: 'Evidencia',
    ejemploNota: 'Ejemplo: recibí la carta firmada por correo',
    ejemploReferencia: 'Ejemplo: folio, liga o nombre del documento',
    agregar: 'Agregar evidencia',
    vacia: 'Escribe la evidencia.',
  },

  historial: {
    titulo: 'Historial',
    vacio: 'vacío', si: 'sí', no: 'no',
    motivo: 'Motivo',
    puntual: 'a tiempo', tarde: 'tarde',
    actores: { francisco: '', reloj: 'automático', sistema: 'programa' },
    tipos: {
      capturada: 'Capturada', editada: 'Editada', estado: 'Cambio de estado', completada: 'Completada',
      cancelada: 'Cancelada', reabierta: 'Reabierta', limite: 'Límite', evidencia: 'Evidencia', archivada: 'Archivada',
      revision: 'Recordatorio', aviso: 'Aviso creado', aviso_pospuesto: 'Aviso pospuesto', aviso_atendido: 'Aviso atendido',
    },
    resoluciones: { reprogramar: 'se reprogramó', cambiarLimite: 'cambió el límite', completar: 'se completó', cancelar: 'se canceló' },
    campos: {
      titulo: 'Título', resultado_esperado: 'Resultado esperado', criterio: 'Criterio', estado: 'Estado',
      requiere_validacion: 'Se revisa antes de cerrar', requiere_evidencia: 'Pide evidencia',
      siguiente_accion: 'Qué sigue', duracion_min: 'Duración', plan_fecha: 'Plan',
      limite_original: 'Límite original', limite_vigente: 'Límite', resultado_real: 'Resultado',
      cerrada_en: 'Cierre', motivo_cierre: 'Motivo del cierre', archivada_en: 'Archivada',
      vence_en: 'Para', mostrar_desde: 'Mostrar', motivo: 'Por', programado_en: 'Hora original', atrasado: 'Atrasado',
      resolucion: 'Cómo',
    },
  },

  errores: {
    porDefecto: 'Algo falló y no se guardó. Tu texto sigue aquí.',
    sinEstado: 'No se pudo leer el estado del programa.',
  } as const,
};

/** Textos del apartado 14.3. El codigo nunca se muestra solo. */
const TEXTO_POR_CODIGO: Record<string, string> = {
  ERROR_INTERNO: textos.errores.porDefecto,
  OPERACION_REUTILIZADA: 'Este guardado ya se usó con otros datos. Vuelve a intentarlo.',
  CONFLICTO_VERSION: 'Esta ficha cambió mientras la editabas. Revisa las diferencias.',
  NO_ENCONTRADA: 'No encontramos esta ficha.',
  TRANSICION_NO_PERMITIDA: 'No se puede pasar directo a ese estado.',
  FALTA_SIGUIENTE_ACCION: 'Escribe qué sigue.',
  FALTA_FECHA: 'Elige cuándo lo harás o cuándo lo revisarás.',
  FALTA_SOLICITUD: 'Indica a quién se lo pediste y qué le pediste.',
  FALTA_REVISION: 'Elige cuándo volverás a preguntar.',
  FALTA_CAUSA: 'Escribe qué lo detiene.',
  FALTA_RESPONSABLE: 'Indica quién puede resolverlo.',
  FALTA_ENTREGA: 'Registra qué recibiste o agrega evidencia.',
  DEBE_VALIDARSE: 'Este resultado se revisa antes de cerrar.',
  FALTA_EVIDENCIA: 'Agrega la evidencia para cerrar.',
  FALTA_FOLIO_360: 'Anota el folio o la referencia del 360.',
  FALTA_FECHA_360: 'Anota cuándo se hizo en el 360.',
  FALTA_MOTIVO: 'Escribe el motivo.',
  FECHA_INVALIDA: 'Esa fecha u hora no existe.',
  SIN_DIAS_LABORALES: 'Configura tus días laborales para calcular esta fecha.',
  BASE_OCUPADA: 'No se pudo guardar. Tu texto sigue aquí.',
  BASE_DANADA: 'La base de datos tiene un problema. No se modificó nada.',
  BASE_MAS_NUEVA: 'Estos datos son de una versión más nueva de AXIOM. Instala la versión más reciente.',
  FRASE_INCORRECTA_O_ARCHIVO_DANADO: 'La frase no abre este respaldo o el archivo está dañado.',
  RESPALDO_INVALIDO: 'La frase no abre este respaldo o el archivo está dañado.',
  RELACIONES_ROTAS: 'La frase no abre este respaldo o el archivo está dañado.',
  ATAJO_OCUPADO: 'Otro programa ya usa ese atajo. Elige otro.',
  CARPETA_NO_DISPONIBLE: 'No se puede guardar en esa carpeta. Elige otra.',
  ENTRADA_INVALIDA: 'Revisa lo que escribiste: falta un dato o no tiene el formato esperado.',
  FECHA_PASADA: 'Esa hora ya pasó. Elige una hora futura.',
  FICHA_CERRADA: 'Esta ficha está cerrada. Reábrela para seguir.',
  AVISO_INACTIVO: 'Este aviso ya estaba resuelto.',
};

/** El codigo nunca se muestra solo (apartado 14.3). */
export const textoDeError = (codigo: string): string =>
  TEXTO_POR_CODIGO[codigo] ?? textos.errores.porDefecto;

/** P-041: asi se muestra el numero de una ficha. */
export const numeroDeFicha = (numero: number): string => `P-${String(numero).padStart(3, '0')}`;

const SISTEMAS: Record<string, string> = { win32: 'Windows', linux: 'Linux', darwin: 'macOS' };
export const nombreDeSistema = (plataforma: string): string => SISTEMAS[plataforma] ?? plataforma;
