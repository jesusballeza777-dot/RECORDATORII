import { Component, type ReactNode } from 'react';
import { textos } from './textos';

/**
 * Si una pantalla falla al dibujarse, React quita todo lo que habia: la ventana se quedaria en blanco y sin menu.
 * Esta barrera se queda con el tropiezo: enseña un aviso corto, deja el menu en su lugar y permite intentarlo otra vez.
 * No guarda ni manda nada: lo que ya estaba en la base sigue igual.
 */
export class BarreraDeErrores extends Component<{ children: ReactNode }, { fallo: boolean }> {
  override state = { fallo: false };

  static getDerivedStateFromError(): { fallo: boolean } {
    return { fallo: true };
  }

  override render(): ReactNode {
    if (!this.state.fallo) return this.props.children;
    return (
      <div className="franja franja-roja" role="alert" data-prueba="pantalla-fallo">
        <span><strong>{textos.errores.pantalla}</strong> {textos.errores.pantallaAyuda}</span>
        <button type="button" className="boton" data-prueba="pantalla-reintentar" onClick={() => this.setState({ fallo: false })}>{textos.errores.reintentar}</button>
      </div>
    );
  }
}
