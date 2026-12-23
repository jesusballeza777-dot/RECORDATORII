/** Texto para comparar al buscar: sin mayusculas ni acentos. "Bitácora" y "bitacora" son lo mismo para quien busca. */
export const textoPlano = (t: string): string => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
