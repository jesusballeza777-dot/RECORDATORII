/** Franja roja con lo que falta o lo que fallo. Un renglon por cosa. */
export function Fallas({ textos, prueba }: { textos: string[]; prueba?: string }) {
  if (textos.length === 0) return null;
  return (
    <div className="franja franja-roja" role="alert" data-prueba={prueba ?? 'fallas'}>
      {textos.length === 1 ? <span>{textos[0]}</span> : <ul className="lista-simple">{textos.map((t) => <li key={t}>{t}</li>)}</ul>}
    </div>
  );
}
