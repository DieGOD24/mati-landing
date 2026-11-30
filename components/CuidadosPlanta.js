import Link from 'next/link';
import { cuidadoDeHoy, posponer, quitarCuidado } from '../app/acciones';
import { DIAS_ATRAS, TIPOS, diaDe, diasEntre, estadoCuidados, nombreDia, sumarDias } from '../lib/cuidados';
import { nombreEspecie } from '../lib/plantas';
import Cara from './Cara';
import FichaBotanica from './FichaBotanica';
import FormCuidado from './FormCuidado';

const NOMBRES_CARA = { feliz: 'Feliz', sedienta: 'Sedienta', ahogada: 'Ahogada', sueno: 'Con sueño', mareada: 'Mareada' };
const ACCION_ALERTA = { riego: 'Ya la regué', abono: 'Ya le puse abono' };

const fechaCorta = (iso) =>
  new Date(iso).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Bogota' });

const hace = (iso, ahora) => {
  const n = diasEntre(iso, ahora);
  return n === 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`;
};

// Pantalla de una planta de una cuenta real: su estado sale de los cuidados
// que anota la persona y del día de hoy, no de una simulación.
export default function CuidadosPlanta({ planta }) {
  const ahora = new Date();
  const hoy = diaDe(ahora);
  const est = estadoCuidados(planta, ahora);
  const [min, max] = est.frecuencia.riego;
  const cuidados = [...(planta.cuidados || [])].sort((a, b) => b.fecha.localeCompare(a.fecha));

  return (
    <div className="cuidados">
      <div className="cuidados-grid">
        {/* Estado de hoy */}
        <section className="tarjeta estado-hoy">
          <div className="estado-hoy-top">
            <div className={`disc cara-${est.cara}`}>
              <Cara id={est.cara} titulo={NOMBRES_CARA[est.cara]} size={96} />
            </div>
            <div>
              <span className="eyebrow">{NOMBRES_CARA[est.cara]}</span>
              <p className="estado-hoy-mensaje">{est.mensaje}</p>
            </div>
          </div>

          <dl className="estado-datos">
            <div>
              <dt>Último riego</dt>
              <dd>{est.ultimoRiego ? hace(est.ultimoRiego.fecha, ahora) : 'Sin anotar'}</dd>
            </div>
            <div>
              <dt>Riego ideal</dt>
              <dd>
                Cada {min}–{max} días
              </dd>
            </div>
            <div>
              <dt>Último abono</dt>
              <dd>{est.ultimoAbono ? hace(est.ultimoAbono.fecha, ahora) : 'Sin anotar'}</dd>
            </div>
          </dl>
        </section>

        {/* Alertas y recordatorios */}
        <section className="tarjeta">
          <h2>Alertas y recordatorios</h2>
          {est.alertas.length ? (
            <ul className="alertas-cuidado">
              {est.alertas.map((a) => (
                <li key={a.tipo + a.titulo} className={`alerta-cuidado nivel-${a.nivel}`}>
                  <b>{a.titulo}</b>
                  <span>{a.detalle}</span>
                  {a.accion && (
                    <div className="alerta-botones">
                      <form action={cuidadoDeHoy}>
                        <input type="hidden" name="planta" value={planta.id} />
                        <input type="hidden" name="tipo" value={a.accion} />
                        <button className="btn btn-main btn-sm">{ACCION_ALERTA[a.accion]}</button>
                      </form>
                      <form action={posponer}>
                        <input type="hidden" name="planta" value={planta.id} />
                        <input type="hidden" name="tipo" value={a.accion} />
                        <button className="btn btn-ghost btn-sm">Recordar mañana</button>
                      </form>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="sin-alertas">Todo en orden. Te avisamos aquí cuando {planta.nombre} necesite algo.</p>
          )}

          {est.proximos.length > 0 && (
            <>
              <h3>Próximos cuidados</h3>
              <ul className="proximos">
                {est.proximos.map((p) => (
                  <li key={p.tipo}>
                    <span aria-hidden="true">{TIPOS[p.tipo].icono}</span>
                    <b>{TIPOS[p.tipo].nombre}</b>
                    <span>
                      {p.dia < hoy ? `atrasado (tocaba ${nombreDia(p.dia, ahora)})` : nombreDia(p.dia, ahora)}
                      {p.pospuesto && ' (pospuesto)'}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* Anotar un cuidado */}
        <section className="tarjeta">
          <h2>Anotar un cuidado</h2>
          <p className="tarjeta-sub">Cada cuidado queda guardado en tu cuenta con su fecha.</p>
          <FormCuidado plantaId={planta.id} hoy={hoy} minimo={sumarDias(hoy, -DIAS_ATRAS)} />
        </section>

        {/* Historial */}
        <section className="tarjeta">
          <h2>Historial de cuidados</h2>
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
            <p className="sin-alertas">Todavía no has anotado cuidados. Empieza por el último riego.</p>
          )}
        </section>
      </div>

      <FichaBotanica especie={planta.especie} />

      <aside className="aviso-sensores">
        <div>
          <b>¿Tienes tu Mati?</b>
          <span>
            Con la matera conectada, la humedad, el pH y la luz de {planta.nombre} ({nombreEspecie(planta)}) se miden
            solos y el riego puede ser automático. Mientras tanto, la app calcula sus cuidados con lo que anotas.
          </span>
        </div>
        <Link href="/tienda" className="btn btn-ghost btn-sm">
          Ver la tienda
        </Link>
      </aside>
    </div>
  );
}
