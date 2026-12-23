/** Texto para comparar al buscar: sin mayusculas ni acentos. "Bitácora" y "bitacora" son lo mismo para quien busca. */
export const textoPlano = (t: string): string => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Nombre para comparar (9.4): sin acentos, mayusculas ni espacios dobles. "Frenos  Prueba" = "frenos prueba". */
export const nombreNormalizado = (t: string): string => textoPlano(t).trim().replace(/\s+/g, ' ');
