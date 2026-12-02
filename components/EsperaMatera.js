'use client';

// Mientras la planta muestra datos simulados porque su matera todavía no ha
// enviado lecturas, pregunta cada pocos segundos; cuando llega la primera, recarga
// la página para pasar a los datos reales. No dibuja nada.
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { leerPanelMatera } from '../app/acciones';

const REVISAR_CADA = 10000; // ms

export default function EsperaMatera({ plantaId }) {
  const router = useRouter();

  useEffect(() => {
    let vivo = true;
    const revisar = () => {
      if (document.visibilityState !== 'visible') return;
      leerPanelMatera(plantaId)
        .then((r) => {
          if (vivo && r?.ultima) router.refresh();
        })
        .catch(() => {});
    };
    const reloj = setInterval(revisar, REVISAR_CADA);
    return () => {
      vivo = false;
      clearInterval(reloj);
    };
  }, [plantaId, router]);

  return null;
}
