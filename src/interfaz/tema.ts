import { useEffect } from 'react';
import type { Configuracion } from '../dominio/configuracion';
import { useConsulta } from './api';

/**
 * Aplica el tema elegido en Configuracion (11.11) marcando <html data-tema="claro|oscuro">.
 * "El de Windows" sigue al sistema y cambia solo si Windows cambia.
 */
export function useTema(): void {
  const { datos } = useConsulta<Configuracion>('configuracion');
  const tema = datos?.programa.tema ?? 'sistema';
  useEffect(() => {
    const sistema = window.matchMedia('(prefers-color-scheme: dark)');
    const aplicar = (): void => {
      document.documentElement.dataset.tema = tema === 'sistema' ? (sistema.matches ? 'oscuro' : 'claro') : tema;
    };
    aplicar();
    sistema.addEventListener('change', aplicar);
    return () => sistema.removeEventListener('change', aplicar);
  }, [tema]);
}
