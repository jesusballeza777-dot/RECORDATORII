import type { Entrada } from '../../compartido/esquemas';
import type { OperacionDeDatos } from '../../compartido/tipos';
import type { Tx } from '../datos/ejecutar';
import { cancelar } from './cancelar';
import { capturar } from './capturar';
import type { Ctx } from './comun';
import { completar } from './completar';
import { editarFicha } from './editarFicha';
import { moverEstado } from './moverEstado';

/** Catalogo del apartado 14.2: un archivo por operacion. No existe otra forma de modificar datos. */
export const catalogo: { [K in OperacionDeDatos]: (tx: Tx, e: Entrada<K>, ctx: Ctx) => unknown } = {
  capturar,
  editarFicha,
  moverEstado,
  completar,
  cancelar,
};
