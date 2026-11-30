'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { guardarPlanta } from '../app/acciones';
import { ESPECIES } from '../lib/plantas';

// Formulario para agregar una planta o editarla (si llega `planta`).
export default function FormPlanta({ planta }) {
  const [estado, accion, enviando] = useActionState(guardarPlanta, { errores: {}, valores: planta || {} });
  const e = estado.errores || {};
  const v = estado.valores || {};
  const editando = Boolean(planta);

  return (
    <form action={accion} className="auth-form form-planta" noValidate>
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
              <input type="radio" name="especie" value={esp.id} defaultChecked={v.especie === esp.id} />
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
          <small>La matera usa los rangos de humedad, pH y luz de la especie.</small>
        )}
      </fieldset>

      <label className="campo">
        <span>¿Dónde está?</span>
        <input name="ubicacion" defaultValue={v.ubicacion} placeholder="Sala, junto a la ventana" maxLength={40} aria-invalid={!!e.ubicacion} />
        {e.ubicacion && <small className="error">{e.ubicacion}</small>}
      </label>

      <label className="campo">
        <span>Código de la matera</span>
        <input
          name="codigo"
          defaultValue={v.codigo}
          placeholder="MT-0123"
          autoCapitalize="characters"
          maxLength={8}
          aria-invalid={!!e.codigo}
        />
        {e.codigo ? <small className="error">{e.codigo}</small> : <small>Viene impreso debajo de la matera.</small>}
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
