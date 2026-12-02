'use client';

// Abre el diálogo de impresión del navegador; ahí se elige "Guardar como PDF".
export default function BotonImprimir({ children = 'Descargar / imprimir' }) {
  return (
    <button type="button" className="btn btn-main" onClick={() => window.print()}>
      {children}
    </button>
  );
}
