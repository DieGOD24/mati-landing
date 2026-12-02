'use client';

// Pantalla de una planta con matera física (ESP32). Muestra la última lectura
// que guardó el servidor y pregunta por lecturas nuevas cada pocos segundos.
// "Regar ahora" deja una orden que la matera recoge en su próxima lectura; si la
// matera no tiene bomba, el botón anota que la persona la regó a mano.
import { useEffect, useState, useTransition } from 'react';
import { leerPanelMatera, regarDesdeApp } from '../app/acciones';
import { PERFILES, formato } from '../lib/matera';
import { mensajePlanta, nivel } from '../lib/lecturas';
import Cara from './Cara';
import FichaBotanica from './FichaBotanica';

const { num } = formato;
const NOMBRES_CARA = { feliz: 'Feliz', sedienta: 'Sedienta', ahogada: 'Ahogada', sueno: 'Con sueño', mareada: 'Mareada' };
const REVISAR_CADA = 10000; // ms

const fechaHora = (iso) =>
  new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });

function hace(iso, ahora) {
  const s = Math.max(0, Math.round((ahora - new Date(iso)) / 1000));
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  return fechaHora(iso);
}

export default function MateraConectada({ planta, inicial }) {
  const [panel, setPanel] = useState(inicial);
  const [ahora, setAhora] = useState(() => Date.now());
  const [mensaje, setMensaje] = useState(null);
  const [regando, iniciarRiego] = useTransition();
  const perfil = PERFILES[planta.especie] || PERFILES.otra;

  // Lecturas nuevas mientras la pestaña está visible.
  useEffect(() => {
    let vivo = true;
    const revisar = () => {
      setAhora(Date.now());
      if (document.visibilityState !== 'visible') return;
      leerPanelMatera(planta.id)
        .then((r) => vivo && !r?.error && setPanel(r))
        .catch(() => {});
    };
    const reloj = setInterval(revisar, REVISAR_CADA);
    document.addEventListener('visibilitychange', revisar);
    return () => {
      vivo = false;
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', revisar);
    };
  }, [planta.id]);

  const regar = () =>
    iniciarRiego(async () => {
      const r = await regarDesdeApp(planta.id);
      if (r.error) setMensaje({ tipo: 'error', texto: r.error });
      else if (r.orden) setMensaje({ tipo: 'ok', texto: `Listo: la matera regará ${r.orden.segundos} s en su próxima conexión.` });
      else setMensaje({ tipo: 'ok', texto: 'Anotamos el riego. La humedad debería subir en la próxima lectura.' });
      const nuevo = await leerPanelMatera(planta.id);
      if (!nuevo?.error) setPanel(nuevo);
    });

  if (!panel?.registrada) {
    return (
      <section className="tarjeta matera-espera">
        <h2>Matera {panel?.codigo} sin registrar</h2>
        <p>Ese código no corresponde a una matera registrada. Edita la planta y revisa el código.</p>
      </section>
    );
  }

  const u = panel.ultima;
  const cara = panel.cara || 'feliz';
  const dicho = u ? mensajePlanta(cara, u, perfil) : null;
  const exceso = panel.problemas.includes('exceso');

  const medidas = [
    {
      clave: 'humedad',
      nombre: 'Humedad del suelo',
      valor: u?.humedad,
      texto: u?.humedad != null ? `${num(u.humedad)} %` : null,
      ideal: `Ideal ${perfil.humedad[0]}–${perfil.humedad[1]} %`,
      estado: nivel(u?.humedad, [perfil.humedad[0], perfil.humedadExceso]),
      barra: (u?.humedad ?? 0) / 100,
      banda: [perfil.humedad[0] / 100, perfil.humedad[1] / 100]
    },
    {
      clave: 'ph',
      nombre: 'pH del suelo',
      valor: u?.ph,
      texto: u?.ph != null ? num(u.ph, 1) : null,
      ideal: `Ideal ${num(perfil.ph[0], 1)}–${num(perfil.ph[1], 1)}`,
      estado: nivel(u?.ph, perfil.ph),
      barra: ((u?.ph ?? 4) - 4) / 4,
      banda: [(perfil.ph[0] - 4) / 4, (perfil.ph[1] - 4) / 4]
    },
    {
      clave: 'luz',
      nombre: 'Luz',
      valor: u?.luz,
      texto: u?.luz != null ? `${num(u.luz)} lx` : null,
      ideal: `De día, mínimo ${num(perfil.luz[0])} lx`,
      estado: panel.problemas.includes('luz') ? 'bajo' : u?.luz != null ? 'ok' : null,
      barra: Math.min(1, (u?.luz ?? 0) / 12000),
      banda: [perfil.luz[0] / 12000, Math.min(1, perfil.luz[1] / 12000)]
    }
  ];
  // Solo los sensores que la matera reporta (si aún no reporta nada, se muestran todos vacíos).
  const visibles = u ? medidas.filter((m) => m.valor != null) : medidas;

  return (
    <div className="demo matera-fisica">
      <div className="sim-bar">
        <span className={`tag-conexion ${panel.enLinea ? 'en-linea' : 'fuera-linea'}`}>
          <i aria-hidden="true" />
          {panel.enLinea ? 'Matera en línea' : u ? 'Matera sin conexión' : 'Esperando la primera lectura'}
        </span>
        <span className="reloj">
          Matera {panel.codigo}
          {u ? ` · última lectura ${hace(u.fecha, ahora)}` : ''}
        </span>
      </div>

      <div className="matera-dashboard-grid">
        <section className="tarjeta detalle">
          <div className="detalle-top">
            <div className={`disc cara-${cara}`}>
              <Cara id={cara} titulo={NOMBRES_CARA[cara]} size={104} />
            </div>
            <div className="detalle-txt">
              <span className="planta">
                {planta.nombre} <small>{perfil.especie === 'Otra especie' ? planta.especiePersonal || perfil.especie : perfil.especie} · {planta.ubicacion}</small>
              </span>
              {dicho ? (
                <>
                  <h2 aria-live="polite">{dicho.titulo}</h2>
                  <p>{dicho.texto}</p>
                </>
              ) : (
                <>
                  <h2>Conecta tu matera</h2>
                  <p>
                    Enciende la matera y conéctala al WiFi. Cuando envíe su primera lectura, aquí verás la humedad, el pH y la
                    luz de {planta.nombre}.
                  </p>
                </>
              )}
              <span className="conexion">
                <i /> {panel.enLinea ? `Conectada · mide cada ${panel.cada} s` : u ? `Última conexión: ${fechaHora(panel.ultimaConexion)}` : 'Sin lecturas todavía'}
              </span>
            </div>
          </div>

          <div className="medidas">
            {visibles.map((m) => (
              <div key={m.clave} className={`medida m-${m.clave}${m.estado && m.estado !== 'ok' ? ' fuera' : ''}`}>
                <div className="medida-fila">
                  <span>{m.nombre}</span>
                  <b>{m.texto ?? '—'}</b>
                </div>
                <div className="barra" aria-hidden="true">
                  <span className="banda" style={{ left: `${m.banda[0] * 100}%`, width: `${(m.banda[1] - m.banda[0]) * 100}%` }} />
                  {m.valor != null && <span className="punto" style={{ left: `${Math.min(1, Math.max(0, m.barra)) * 100}%` }} />}
                </div>
                <small>{m.ideal}</small>
              </div>
            ))}
          </div>

          {panel.pendiente && (
            <p className="riego-info" role="status">
              Riego de {panel.pendiente.segundos} s en camino: la matera lo hará en su próxima conexión.
            </p>
          )}

          {u && (
            <div className="acciones-riego">
              <button
                className={`btn btn-block btn-regar${panel.problemas.includes('sed') ? ' urgente' : ''}`}
                onClick={regar}
                disabled={regando || Boolean(panel.pendiente) || exceso}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" />
                </svg>
                {regando ? 'Enviando…' : panel.bomba ? 'Regar ahora · 5 s' : 'Ya la regué'}
              </button>
            </div>
          )}
          {exceso && <small className="nota-riego">No hace falta regar: la tierra tiene demasiada agua.</small>}
          {u && !panel.bomba && !exceso && (
            <small className="nota-info">
              Esta matera no tiene bomba: riégala a mano y toca “Ya la regué”. El sensor confirma el riego cuando sube la humedad.
            </small>
          )}
          {mensaje && (
            <p className={mensaje.tipo === 'error' ? 'aviso' : 'riego-info'} role="status">
              {mensaje.texto}
            </p>
          )}
        </section>

        <section className="tarjeta historial">
          <h2>Humedad, últimas 24 h</h2>
          <Grafica puntos={panel.historial} min={perfil.humedad[0]} max={perfil.humedad[1]} />
          <small>La banda verde es el rango ideal de humedad para {perfil.especie.toLowerCase()}.</small>
          <h3>Últimos riegos</h3>
          {panel.riegos.length ? (
            <ul className="riegos-lista">
              {panel.riegos.map((r) => (
                <li key={r.fecha}>
                  <time dateTime={r.fecha}>{fechaHora(r.fecha)}</time>
                  <span>{r.nota || 'Riego'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="historial-vacio">Todavía no hay riegos registrados.</p>
          )}
          <small className="matera-id">
            Matera {panel.codigo}
            {panel.firmware ? ` · firmware ${panel.firmware}` : ''}
            {u ? (panel.bomba ? ' · con bomba de riego' : ' · sin bomba') : ''}
          </small>
        </section>
      </div>

      <FichaBotanica especie={planta.especie} />
    </div>
  );
}

// Humedad de las últimas 24 h (una línea por lectura).
function Grafica({ puntos, min, max }) {
  if (puntos.length < 2) return <p className="historial-vacio">Todavía no hay suficientes lecturas.</p>;
  const W = 600;
  const H = 150;
  const y = (h) => H - (h / 100) * H;
  const t = puntos.map((p) => new Date(p.fecha).getTime());
  const inicio = t[0];
  const rango = Math.max(60_000, t[t.length - 1] - inicio);
  const x = (ms) => ((ms - inicio) / rango) * W;
  const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(t[i]).toFixed(1)},${y(p.humedad).toFixed(1)}`).join(' ');
  const ultimo = puntos[puntos.length - 1];
  return (
    <svg className="grafica" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Humedad actual ${num(ultimo.humedad)} %`}>
      <rect x="0" y={y(max)} width={W} height={y(min) - y(max)} className="g-banda" />
      <path d={linea} className="g-linea" />
    </svg>
  );
}
