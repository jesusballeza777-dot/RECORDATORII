import type { ReactNode } from 'react';

// Iconos dibujados aqui mismo: sin archivos externos ni fuentes de iconos. Todos son decorativos (aria-hidden);
// el texto o la etiqueta del boton dice lo que hacen.
const TRAZOS: Record<string, ReactNode> = {
  hoy: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
  avisos: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  bandeja: <><path d="M3 13l3-8h12l3 8v6H3z" /><path d="M3 13h5l1 3h6l1-3h5" /></>,
  abiertas: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></>,
  cerradas: <><path d="M3 5h18v4H3z" /><path d="M5 9v10h14V9M10 13h4" /></>,
  proveedores: <><path d="M3 20V9l9-5 9 5v11" /><path d="M9 20v-6h6v6M3 20h18" /></>,
  seguimiento: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M17 7v4l2.5 1.5" /></>,
  notas: <><path d="M5 3h14v12l-6 6H5z" /><path d="M19 15h-6v6M8 8h8M8 12h5" /></>,
  bitacora: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  configuracion: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
  diagnostico: <><path d="M3 12h4l2-6 4 12 2-6h6" /></>,
  agenda: <><path d="M4 6h16v14H4z" /><path d="M4 10h16M8 3v5M16 3v5" /></>,
  credito: <><path d="M5 19L19 5" /><circle cx="7.5" cy="7.5" r="2.5" /><circle cx="16.5" cy="16.5" r="2.5" /></>,
  piloto: <><path d="M5 21V4" /><path d="M5 4h13l-2.5 4 2.5 4H5" /></>,
  repetir: <><path d="M4 11a8 8 0 0 1 14-5l2 2" /><path d="M20 4v4h-4" /><path d="M20 13a8 8 0 0 1-14 5l-2-2" /><path d="M4 20v-4h4" /></>,
  mas: <path d="M12 5v14M5 12h14" />,
  listo: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  reloj: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  ojo: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  ojoCerrado: <><path d="M3 3l18 18M10.6 5.2A9.7 9.7 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.5 6.6A17 17 0 0 0 2 12s4 7 10 7a9.6 9.6 0 0 0 4-.9" /></>,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  menos: <path d="M5 12h14" />,
  abajo: <path d="M6 9l6 6 6-6" />,
  arriba: <path d="M6 15l6-6 6 6" />,
  ventana: <><path d="M4 5h16v14H4z" /><path d="M4 9h16" /></>,
  mover: <><circle cx="9" cy="7" r="1" /><circle cx="15" cy="7" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="9" cy="17" r="1" /><circle cx="15" cy="17" r="1" /></>,
  alfiler: <><path d="M9 3h6l-1 6 3 3H7l3-3z" /><path d="M12 12v9" /></>,
  rayo: <path d="M13 2L5 13h6l-1 9 8-11h-6z" />,
  plan: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  rendimiento: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  lapiz: <><path d="M4 20l1-4L16 5l3 3L8 19z" /><path d="M14 7l3 3" /></>,
};
export type NombreDeIcono = keyof typeof TRAZOS;

export function Icono({ nombre, tamano = 18 }: { nombre: NombreDeIcono; tamano?: number }) {
  return (
    <svg className="icono" width={tamano} height={tamano} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {TRAZOS[nombre]}
    </svg>
  );
}

/** Anillo que se vacia conforme se acerca la hora. porcion: de 0 (ya es) a 1 (faltan 2 horas o mas). */
export function Anillo({ porcion, tamano = 64, children }: { porcion: number; tamano?: number; children?: ReactNode }) {
  const r = 26, largo = 2 * Math.PI * r;
  return (
    <span className="anillo" style={{ width: tamano, height: tamano }}>
      <svg width={tamano} height={tamano} viewBox="0 0 60 60" aria-hidden="true" focusable="false">
        <circle className="anillo-fondo" cx="30" cy="30" r={r} />
        <circle className="anillo-avance" cx="30" cy="30" r={r} strokeDasharray={largo} strokeDashoffset={largo * (1 - Math.max(0, Math.min(1, porcion)))} transform="rotate(-90 30 30)" />
      </svg>
      <span className="anillo-centro">{children}</span>
    </span>
  );
}
