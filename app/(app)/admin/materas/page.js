import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import FormMatera, { BotonNuevaClave } from '../../../../components/FormMatera';
import { listarDispositivos } from '../../../../lib/dispositivos';
import { CADA_SEGUNDOS } from '../../../../lib/lecturas';
import { formato } from '../../../../lib/matera';
import { esAdmin } from '../../../../lib/roles';
import { usuarioActual } from '../../../../lib/sesion';
import { fechaLarga } from '../../../../lib/tienda';

export const metadata = { title: 'Materas · Operación · Mati' };

const { num } = formato;

function lecturaTexto(u) {
  if (!u) return 'Sin lecturas';
  return [
    u.humedad != null && `${num(u.humedad)} % humedad`,
    u.ph != null && `pH ${num(u.ph, 1)}`,
    u.luz != null && `${num(u.luz)} lx`
  ]
    .filter(Boolean)
    .join(' · ');
}

// Las materas físicas (ESP32): el equipo las registra aquí antes de entregarlas.
export default async function Materas() {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/admin/materas');
  if (!esAdmin(usuario)) redirect('/plantas');

  const materas = await listarDispositivos();
  const h = await headers();
  const servidor = `${h.get('x-forwarded-proto') || 'http'}://${h.get('x-forwarded-host') || h.get('host')}`;
  const enLinea = materas.filter((m) => m.enLinea).length;

  return (
    <main className="pagina-app">
      <div className="app-encabezado">
        <div>
          <span className="eyebrow">Operación · Equipo Mati</span>
          <h1>Materas</h1>
          <p>Las materas físicas registradas, a qué planta están conectadas y su última lectura.</p>
        </div>
      </div>

      <section className="admin-resumen">
        <div>
          <span>Registradas</span>
          <b>{materas.length}</b>
          <small>con código y clave</small>
        </div>
        <div>
          <span>Conectadas a una planta</span>
          <b>{materas.filter((m) => m.planta).length}</b>
          <small>de algún cliente</small>
        </div>
        <div>
          <span>En línea</span>
          <b>{enLinea}</b>
          <small>enviaron lecturas hace poco</small>
        </div>
        <div>
          <span>Con bomba</span>
          <b>{materas.filter((m) => m.bomba).length}</b>
          <small>pueden regar solas</small>
        </div>
      </section>

      <section className="detalle-caja">
        <h2>Registrar una matera</h2>
        <FormMatera />
      </section>

      {materas.length ? (
        <div className="admin-tabla-caja">
          <table className="admin-tabla">
            <thead>
              <tr>
                <th>Matera</th>
                <th>Conectada a</th>
                <th>Estado</th>
                <th>Última lectura</th>
                <th>Clave</th>
              </tr>
            </thead>
            <tbody>
              {materas.map((m) => (
                <tr key={m.codigo}>
                  <td>
                    <b>{m.codigo}</b>
                    <small>{m.nota || 'Sin nota'}</small>
                    <small>
                      {m.ultimaConexion ? (m.bomba ? 'Con bomba' : 'Sin bomba') : 'Sin datos todavía'}
                      {m.firmware ? ` · firmware ${m.firmware}` : ''}
                    </small>
                  </td>
                  <td>
                    {m.planta ? (
                      <>
                        {m.planta.nombre}
                        <small>{m.planta.dueno}</small>
                      </>
                    ) : (
                      <small>Sin conectar</small>
                    )}
                  </td>
                  <td>
                    <span className={`estado ${m.enLinea ? 'estado-entregado' : m.ultimaConexion ? 'estado-cancelado' : 'estado-pagado'}`}>
                      {m.enLinea ? 'En línea' : m.ultimaConexion ? 'Sin conexión' : 'Nunca conectada'}
                    </span>
                    {m.ultimaConexion && <small>{fechaLarga(m.ultimaConexion, true)}</small>}
                  </td>
                  <td>
                    {lecturaTexto(m.ultima)}
                    <small>{m.lecturas} lecturas guardadas</small>
                  </td>
                  <td>
                    <BotonNuevaClave codigo={m.codigo} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="sin-alertas">Todavía no hay materas registradas.</p>
      )}

      <section className="detalle-caja">
        <h2>Cómo se conecta la ESP32</h2>
        <p>
          Cada {CADA_SEGUNDOS} s la matera envía sus lecturas con su código y su clave. En la respuesta recibe cuántos segundos
          debe regar (0 si nada) y cada cuánto volver a enviar.
        </p>
        <pre className="bloque-codigo">{`POST ${servidor}/matera/lecturas
Content-Type: application/json

{ "codigo": "MT-0001", "clave": "…", "humedad": 45.2, "ph": 6.3, "luz": 1800, "bomba": false, "firmware": "0.1.0" }

→ { "ok": true, "regar": 0, "cada": ${CADA_SEGUNDOS}, "problemas": [] }`}</pre>
        <small>Los sensores que la matera no tenga se omiten. “bomba” dice si la matera puede regar sola.</small>
      </section>
    </main>
  );
}
