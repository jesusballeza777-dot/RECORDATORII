import { useState } from 'react';
import { MEDIOS, type Contacto, type Medio, type ResultadoGuardarContacto } from '../../compartido/tipos';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { textoDeError, textos } from '../textos';

const t = textos.proveedores.contactos;
const OTRA = 'otra';

/**
 * Alta o edicion de un contacto. proveedorId null = persona de la empresa.
 * La zona se elige de una lista corta de Mexico; "Otra" deja escribir cualquier zona valida.
 */
export function FormaDeContacto({ proveedorId, contacto, zonaInicial, prefijo, alTerminar }: {
  proveedorId: string | null; contacto?: Contacto; zonaInicial: string; prefijo: string; alTerminar: () => void;
}) {
  const zonaDeInicio = contacto?.zona ?? zonaInicial;
  const [nombre, setNombre] = useState(contacto?.nombre ?? '');
  const [puesto, setPuesto] = useState(contacto?.puesto ?? '');
  const [medio, setMedio] = useState<Medio | ''>(contacto?.medio ?? '');
  const [eleccion, setEleccion] = useState(zonaDeInicio in textos.zonas ? zonaDeInicio : OTRA);
  const [zonaLibre, setZonaLibre] = useState(zonaDeInicio in textos.zonas ? '' : zonaDeInicio);
  const [activo, setActivo] = useState(contacto?.activo ?? true);
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  async function guardar(): Promise<void> {
    if (nombre.trim() === '') { setFallas([textos.proveedores.faltaNombre]); return; }
    const zona = eleccion === OTRA ? zonaLibre.trim() : eleccion;
    if (zona === '') { setFallas([textoDeError('ZONA_INVALIDA')]); return; }
    const r = await ordenar<ResultadoGuardarContacto>('guardarContacto', operacionId, {
      ...(contacto ? { contactoId: contacto.id } : {}), proveedorId, nombre, puesto: puesto || null, medio: medio || null, zona, activo,
    });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alTerminar();
  }

  const id = (campo: string): string => `${prefijo}-${campo}`;
  return (
    <form className="formulario forma-catalogo" data-prueba={`${prefijo}-forma`} onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <div className="fila-campos">
        <div className="campo campo-ancho">
          <label htmlFor={id('nombre')}>{t.nombre}</label>
          <input id={id('nombre')} className="entrada" value={nombre} maxLength={200} autoFocus autoComplete="off"
            data-prueba={id('nombre')} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div className="campo campo-ancho">
          <label htmlFor={id('puesto')}>{t.puesto}</label>
          <input id={id('puesto')} className="entrada" value={puesto} maxLength={200} autoComplete="off"
            data-prueba={id('puesto')} onChange={(e) => setPuesto(e.target.value)} />
        </div>
      </div>
      <div className="fila-campos">
        <div className="campo">
          <label htmlFor={id('medio')}>{t.medio}</label>
          <select id={id('medio')} className="entrada" value={medio} data-prueba={id('medio')} onChange={(e) => setMedio(e.target.value as Medio | '')}>
            <option value="">{t.sinMedio}</option>
            {MEDIOS.map((m) => <option key={m} value={m}>{textos.medios[m]}</option>)}
          </select>
        </div>
        <div className="campo campo-ancho">
          <label htmlFor={id('zona')}>{t.zona}</label>
          <select id={id('zona')} className="entrada" value={eleccion} data-prueba={id('zona')} onChange={(e) => setEleccion(e.target.value)}>
            {Object.entries(textos.zonas).map(([z, nombreDeZona]) => <option key={z} value={z}>{nombreDeZona}</option>)}
            <option value={OTRA}>{t.otraZona}</option>
          </select>
        </div>
        {eleccion === OTRA && (
          <div className="campo campo-ancho">
            <label htmlFor={id('zona-libre')}>{t.zonaLibre}</label>
            <input id={id('zona-libre')} className="entrada" value={zonaLibre} maxLength={64} autoComplete="off" spellCheck={false}
              data-prueba={id('zona-libre')} onChange={(e) => setZonaLibre(e.target.value)} />
          </div>
        )}
      </div>
      {contacto && (
        <label className="casilla">
          <input type="checkbox" checked={activo} data-prueba={id('activo')} onChange={(e) => setActivo(e.target.checked)} />
          {textos.proveedores.activo}
        </label>
      )}
      <Fallas textos={fallas} prueba={id('fallas')} />
      <div className="botones">
        <button type="submit" className="boton boton-principal" data-prueba={id('guardar')}>{t.guardar}</button>
        <button type="button" className="boton" data-prueba={id('cancelar')} onClick={alTerminar}>{textos.cancelar}</button>
      </div>
    </form>
  );
}
