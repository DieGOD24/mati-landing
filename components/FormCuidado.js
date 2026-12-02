'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { anotarCuidado } from '../app/acciones';
import { TIPOS } from '../lib/cuidados';

// "Anotar un cuidado": qué le hiciste, cuándo y una nota opcional.
// hoy y minimo llegan del servidor ("AAAA-MM-DD"), para no depender del reloj del celular.
// tipos: qué cuidados se pueden anotar (por defecto, todos).
export default function FormCuidado({ plantaId, hoy, minimo, tipos = Object.keys(TIPOS) }) {
  const [estado, accion, enviando] = useActionState(anotarCuidado, { errores: {}, valores: { tipo: tipos[0] } });
  const [tipo, setTipo] = useState(estado.valores?.tipo || tipos[0]);
  const [listo, setListo] = useState(false);
  const form = useRef(null);
  const e = estado.errores || {};
  const v = estado.valores || {};

  // Después de anotar, el formulario queda limpio y muestra la confirmación un momento.
  useEffect(() => {
    if (!estado.ok) return;
    form.current?.reset();
    setListo(true);
    const t = setTimeout(() => setListo(false), 3000);
    return () => clearTimeout(t);
  }, [estado.anotado, estado.ok]);

  return (
    <form ref={form} action={accion} className="form-cuidado" noValidate>
      <input type="hidden" name="planta" value={plantaId} />
      <input type="hidden" name="tipo" value={tipo} />

      <div className="tipos-cuidado" role="radiogroup" aria-label="Qué le hiciste">
        {tipos.map((id) => [id, TIPOS[id]]).map(([id, t]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={tipo === id}
            className={`tipo-cuidado${tipo === id ? ' activo' : ''}`}
            onClick={() => setTipo(id)}
          >
            <span aria-hidden="true">{t.icono}</span>
            {t.accion}
          </button>
        ))}
      </div>
      {e.tipo && <small className="error">{e.tipo}</small>}

      <div className="campos-2">
        <label className="campo">
          <span>¿Cuándo?</span>
          <input type="date" name="fecha" defaultValue={v.fecha || hoy} min={minimo} max={hoy} aria-invalid={!!e.fecha} />
          {e.fecha && <small className="error">{e.fecha}</small>}
        </label>
        {tipo === 'sitio' && (
          <label className="campo">
            <span>¿A dónde la moviste?</span>
            <input name="sitio" defaultValue={v.sitio} placeholder="Junto a la ventana" maxLength={40} aria-invalid={!!e.sitio} />
            {e.sitio && <small className="error">{e.sitio}</small>}
          </label>
        )}
      </div>

      <label className="campo">
        <span>{tipo === 'nota' ? 'Nota' : 'Nota (opcional)'}</span>
        <input
          name="nota"
          defaultValue={v.nota}
          maxLength={200}
          placeholder={tipo === 'nota' ? 'Le salió una hoja nueva' : 'Con abono líquido para plantas verdes'}
          aria-invalid={!!e.nota}
        />
        {e.nota && <small className="error">{e.nota}</small>}
      </label>

      {estado.error && (
        <p className="aviso" role="alert">
          {estado.error}
        </p>
      )}
      <button className="btn btn-main btn-block" disabled={enviando}>
        {enviando ? 'Guardando…' : listo ? '✓ Anotado' : 'Anotar cuidado'}
      </button>
    </form>
  );
}
