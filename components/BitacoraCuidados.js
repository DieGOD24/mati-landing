import { cuidadoDeHoy, posponer, quitarCuidado } from '../app/acciones';
import { DIAS_ATRAS, TIPOS, diaDe, diasEntre, estadoCuidados, nombreDia, sumarDias } from '../lib/cuidados';
import FormCuidado from './FormCuidado';

// Lo que la matera no mide y la persona anota: abono, cambios de sitio, trasplantes,
// podas y notas. El agua la vigila la matera, así que el riego no se anota aquí
// (los riegos que se hacen desde la app sí aparecen en el historial).
const TIPOS_BITACORA = ['abono', 'sitio', 'trasplante', 'poda', 'nota'];

const fechaCorta = (iso) =>
  new Date(iso).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Bogota' });

const hace = (iso, ahora) => {
  const n = diasEntre(iso, ahora);
  return n === 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`;
};

export default function BitacoraCuidados({ planta }) {
  const ahora = new Date();
  const hoy = diaDe(ahora);
  const est = estadoCuidados(planta, ahora);
  const alertaAbono = est.alertas.find((a) => a.tipo === 'abono');
  const proximoAbono = est.proximos.find((p) => p.tipo === 'abono');
  const cuidados = [...(planta.cuidados || [])].sort((a, b) => b.fecha.localeCompare(a.fecha));

  return (
    <section className="bitacora" aria-labelledby="titulo-bitacora">
      <div className="bitacora-head">
        <h2 id="titulo-bitacora">Bitácora de cuidados</h2>
        <p>Lo que la matera no mide: abono, cambios de sitio, trasplantes, podas y tus notas.</p>
      </div>

      <div className="cuidados-grid">
        <div className="tarjeta">
          <h3>Abono</h3>
          {alertaAbono ? (
            <div className="alerta-cuidado nivel-aviso">
              <b>{alertaAbono.titulo}</b>
              <span>{alertaAbono.detalle}</span>
              <div className="alerta-botones">
                <form action={cuidadoDeHoy}>
                  <input type="hidden" name="planta" value={planta.id} />
                  <input type="hidden" name="tipo" value="abono" />
                  <button className="btn btn-main btn-sm">Ya le puse abono</button>
                </form>
                <form action={posponer}>
                  <input type="hidden" name="planta" value={planta.id} />
                  <input type="hidden" name="tipo" value="abono" />
                  <button className="btn btn-ghost btn-sm">Recordar mañana</button>
                </form>
              </div>
            </div>
          ) : (
            <p className="tarjeta-sub">
              {est.ultimoAbono
                ? `Último abono ${hace(est.ultimoAbono.fecha, ahora)}. El próximo: ${nombreDia(proximoAbono.dia, ahora)}${proximoAbono.pospuesto ? ' (pospuesto)' : ''}.`
                : `Anota el último abono y te recordamos el siguiente (esta especie se abona cada ${est.frecuencia.abono} días).`}
            </p>
          )}

          <h3>Anotar</h3>
          <FormCuidado plantaId={planta.id} hoy={hoy} minimo={sumarDias(hoy, -DIAS_ATRAS)} tipos={TIPOS_BITACORA} />
        </div>

        <div className="tarjeta">
          <h3>Historial</h3>
          {cuidados.length ? (
            <ol className="historial-cuidados">
              {cuidados.slice(0, 30).map((c) => (
                <li key={c.id}>
                  <span className="historial-icono" aria-hidden="true">
                    {TIPOS[c.tipo]?.icono}
                  </span>
                  <div>
                    <b>
                      {TIPOS[c.tipo]?.nombre}
                      {c.sitio ? ` → ${c.sitio}` : ''}
                    </b>
                    {c.nota && <span>{c.nota}</span>}
                    <time dateTime={c.fecha}>{fechaCorta(c.fecha)}</time>
                  </div>
                  <form action={quitarCuidado}>
                    <input type="hidden" name="planta" value={planta.id} />
                    <input type="hidden" name="cuidado" value={c.id} />
                    <button className="quitar" aria-label={`Borrar ${TIPOS[c.tipo]?.nombre} del ${fechaCorta(c.fecha)}`} title="Borrar">
                      ×
                    </button>
                  </form>
                </li>
              ))}
            </ol>
          ) : (
            <p className="sin-alertas">Todavía no hay nada anotado. Cuando abones, podes o la cambies de sitio, anótalo aquí.</p>
          )}
        </div>
      </div>
    </section>
  );
}
