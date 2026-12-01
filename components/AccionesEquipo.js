'use client';

import { useActionState, useState } from 'react';
import { moverPedido } from '../app/acciones';
import { ACCIONES, TRANSPORTADORAS } from '../lib/flujoPedido';

// Botones del equipo para avanzar un pedido. "Enviar" pide transportadora y
// guía; "Cancelar" pide el motivo que verá el cliente.
export default function AccionesEquipo({ pedidoId, acciones }) {
  const [estado, enviar, enviando] = useActionState(moverPedido, { errores: {}, valores: {} });
  const [abierta, setAbierta] = useState(estado.accion || null);
  const e = estado.errores || {};
  const v = estado.valores || {};
  const actual = abierta || estado.accion;
  const pideDatos = (a) => a === 'enviar' || a === 'cancelar';

  return (
    <div className="acciones-equipo">
      <div className="acciones-botones">
        {acciones.map((a) =>
          pideDatos(a) ? (
            <button
              key={a}
              type="button"
              className={a === 'cancelar' ? 'btn btn-ghost' : 'btn btn-main'}
              aria-expanded={actual === a}
              onClick={() => setAbierta(actual === a ? null : a)}
            >
              {ACCIONES[a].boton}
            </button>
          ) : (
            <form key={a} action={enviar}>
              <input type="hidden" name="id" value={pedidoId} />
              <input type="hidden" name="accion" value={a} />
              <button className="btn btn-main" disabled={enviando}>
                {ACCIONES[a].boton}
              </button>
            </form>
          )
        )}
      </div>

      {actual === 'enviar' && acciones.includes('enviar') && (
        <form action={enviar} className="acciones-form">
          <input type="hidden" name="id" value={pedidoId} />
          <input type="hidden" name="accion" value="enviar" />
          <div className="campos-2">
            <label className="campo">
              <span>Transportadora</span>
              <select name="transportadora" defaultValue={v.transportadora || ''} aria-invalid={!!e.transportadora}>
                <option value="" disabled>
                  Elige una
                </option>
                {TRANSPORTADORAS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              {e.transportadora && <small className="error">{e.transportadora}</small>}
            </label>
            <label className="campo">
              <span>Número de guía</span>
              <input name="guia" defaultValue={v.guia} maxLength={40} placeholder="Ej. 2401587733" aria-invalid={!!e.guia} />
              {e.guia && <small className="error">{e.guia}</small>}
            </label>
          </div>
          <button className="btn btn-main" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Confirmar envío'}
          </button>
        </form>
      )}

      {actual === 'cancelar' && acciones.includes('cancelar') && (
        <form action={enviar} className="acciones-form">
          <input type="hidden" name="id" value={pedidoId} />
          <input type="hidden" name="accion" value="cancelar" />
          <label className="campo">
            <span>Motivo (lo verá el cliente)</span>
            <input
              name="nota"
              defaultValue={v.nota}
              maxLength={300}
              placeholder="Ej. No tenemos cobertura de envío en esa ciudad"
              aria-invalid={!!e.nota}
            />
            {e.nota && <small className="error">{e.nota}</small>}
          </label>
          <button className="btn btn-main" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Cancelar y reembolsar'}
          </button>
        </form>
      )}

      {e.accion && <p className="error">{e.accion}</p>}
    </div>
  );
}
