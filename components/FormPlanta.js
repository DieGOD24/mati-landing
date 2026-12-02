'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { guardarPlanta } from '../app/acciones';
import { ESPECIES, MAX_RIEGO_CADA } from '../lib/plantas';

// Formulario para agregar una planta o editarla (si llega `planta`).
export default function FormPlanta({ planta }) {
  const [estado, accion, enviando] = useActionState(guardarPlanta, { errores: {}, valores: planta || {} });
  const e = estado.errores || {};
  const v = estado.valores || {};
  const editando = Boolean(planta);
  const [especie, setEspecie] = useState(v.especie || '');
  const formulario = useRef(null);

  // Al terminar el envío React limpia el formulario y desmarca la especie;
  // si volvió con errores, se vuelve a marcar la que había elegido la persona.
  useEffect(() => {
    const opcion = formulario.current?.querySelector(`input[name="especie"][value="${especie}"]`);
    if (opcion) opcion.checked = true;
    // Solo después de cada envío: al cambiar de opción ya lo hace React.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  return (
    <form ref={formulario} action={accion} className="auth-form form-planta" noValidate>
      {editando && <input type="hidden" name="id" value={planta.id} />}
      {estado.error && (
        <p className="aviso" role="alert">
          {estado.error}
        </p>
      )}

      <label className="campo">
        <span>Nombre de la planta</span>
        <input name="nombre" defaultValue={v.nombre} placeholder="Lulú" maxLength={30} aria-invalid={!!e.nombre} />
        {e.nombre ? <small className="error">{e.nombre}</small> : <small>Así te va a hablar la matera.</small>}
      </label>

      <fieldset className="campo especies">
        <legend>Especie</legend>
        <div className="especies-opciones">
          {ESPECIES.map((esp) => (
            <label key={esp.id} className="especie">
              <input
                type="radio"
                name="especie"
                value={esp.id}
                checked={especie === esp.id}
                onChange={() => setEspecie(esp.id)}
              />
              <span>
                <b>{esp.nombre}</b>
                <i>{esp.cientifico}</i>
              </span>
            </label>
          ))}
        </div>
        {e.especie ? (
          <small className="error">{e.especie}</small>
        ) : (
          <small>Con la especie sabemos cada cuánto regarla y abonarla.</small>
        )}
      </fieldset>

      {especie === 'otra' && (
        <div className="campos-2 otra-especie">
          <label className="campo">
            <span>¿Qué planta es?</span>
            <input
              name="especiePersonal"
              defaultValue={v.especiePersonal}
              placeholder="Begonia"
              maxLength={40}
              aria-invalid={!!e.especiePersonal}
            />
            {e.especiePersonal && <small className="error">{e.especiePersonal}</small>}
          </label>
          <label className="campo">
            <span>¿Cada cuántos días la riegas?</span>
            <input
              name="riegoCada"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_RIEGO_CADA}
              defaultValue={v.riegoCada}
              placeholder="7"
              aria-invalid={!!e.riegoCada}
            />
            {e.riegoCada ? <small className="error">{e.riegoCada}</small> : <small>Con esto calculamos sus recordatorios.</small>}
          </label>
        </div>
      )}

      <label className="campo">
        <span>¿Dónde está?</span>
        <input name="ubicacion" defaultValue={v.ubicacion} placeholder="Sala, junto a la ventana" maxLength={40} aria-invalid={!!e.ubicacion} />
        {e.ubicacion && <small className="error">{e.ubicacion}</small>}
      </label>

      <label className="campo">
        <span>Código de la matera (opcional por ahora)</span>
        <input
          name="codigo"
          defaultValue={v.codigo}
          placeholder="MT-0123"
          autoCapitalize="characters"
          maxLength={8}
          aria-invalid={!!e.codigo}
        />
        {e.codigo ? (
          <small className="error">{e.codigo}</small>
        ) : (
          <small>Viene impreso debajo de la matera. Mientras no lo tengas, verás tu matera con datos simulados.</small>
        )}
      </label>

      <button className="btn btn-main btn-block" disabled={enviando}>
        {enviando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Agregar planta'}
      </button>
      <Link href={editando ? `/plantas/${planta.id}` : '/plantas'} className="enlace-sutil centrado">
        Cancelar
      </Link>
    </form>
  );
}
