import type { Entrada } from '../../compartido/esquemas';
import type { OperacionDeDatos } from '../../compartido/tipos';
import type { Tx } from '../datos/ejecutar';
import { capturar } from './capturar';
import type { Ctx } from './comun';
import { editarFicha } from './editarFicha';

/** Catalogo del apartado 14.2: un archivo por operacion. No existe otra forma de modificar datos. */
export const catalogo: { [K in OperacionDeDatos]: (tx: Tx, e: Entrada<K>, ctx: Ctx) => unknown } = {
  capturar,
  editarFicha,
};
