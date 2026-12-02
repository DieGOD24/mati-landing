import Link from 'next/link';
import { redirect } from 'next/navigation';
import BarraDemo from '../../../components/BarraDemo';
import Cara from '../../../components/Cara';
import { MAX_PLANTAS, esProtegida, nombreEspecie } from '../../../lib/plantas';
import { carasReales } from '../../../lib/dispositivos';
import { claveEstado, leerEstados } from '../../../lib/estados';
import { esAdmin } from '../../../lib/roles';
import { tokenActual, usuarioActual } from '../../../lib/sesion';

export const metadata = { title: 'Mis plantas · Mati' };

const NOMBRES_CARA = { feliz: 'Feliz', sedienta: 'Sedienta', ahogada: 'Ahogada', sueno: 'Con sueño', mareada: 'Mareada' };

export default async function MisPlantas() {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/plantas');
  // El equipo no tiene plantas ni compra: su lugar es el panel de operación.
  if (esAdmin(usuario)) redirect('/admin');

  const plantas = usuario.materas || [];
  const lleno = plantas.length >= MAX_PLANTAS;
  // La cara de cada planta sale de su matera: de la última lectura real si la
  // matera ya se conectó; si no, de sus datos simulados.
  const token = await tokenActual();
  const reales = usuario.demo ? {} : await carasReales(usuario.id);
  const estados = await leerEstados(plantas.filter((p) => !reales[p.id]).map((p) => claveEstado(usuario, token, p.id)));
  const caraDe = (p) => reales[p.id] || estados[claveEstado(usuario, token, p.id)]?.sim?.cara || 'feliz';

  return (
    <main className="pagina-app">
      <BarraDemo usuario={usuario} />

      <header className="app-encabezado">
        <div>
          <span className="eyebrow">Hola, {usuario.nombre.split(' ')[0]}</span>
          <h1>Mis plantas</h1>
          <p>
            {plantas.length
              ? `${plantas.length} ${plantas.length === 1 ? 'planta' : 'plantas'}. Toca una para ver cómo está.`
              : 'Agrega la planta que vive en tu matera Mati.'}
          </p>
        </div>
      </header>

      {plantas.length === 0 ? (
        <section className="vacio">
          <div className="vacio-art" aria-hidden="true">
            <svg width="120" height="108" viewBox="0 0 190 170">
              <path d="M95 50 c-4 -22 8 -38 30 -44 c2 22 -10 38 -30 44z" fill="#2E8A57" />
              <path d="M95 52 c-2 -18 -14 -30 -34 -32 c0 20 12 32 34 32z" fill="#4FAE78" />
              <path d="M40 58 h110 l-14 104 h-82z" fill="#E7D9C8" />
              <rect x="34" y="50" width="122" height="16" rx="6" fill="#D9C6AF" />
              <circle cx="95" cy="108" r="30" fill="#12201A" />
              <circle cx="86" cy="106" r="2.6" fill="#BFF2D3" opacity="0.5" />
              <circle cx="95" cy="106" r="2.6" fill="#BFF2D3" opacity="0.75" />
              <circle cx="104" cy="106" r="2.6" fill="#BFF2D3" />
            </svg>
          </div>
          <h2>Todavía no tienes plantas</h2>
          <p>Agrégala aunque tu matera aún no esté conectada: mientras tanto verás cómo funciona con datos simulados.</p>
          <Link href="/plantas/nueva" className="btn btn-main btn-block">
            Agregar mi primera planta
          </Link>
          <Link href="/tienda" className="enlace-sutil centrado">
            Comprar una Mati en la tienda →
          </Link>
          <small>Cuando conectes tu Mati, la humedad, el pH y la luz se medirán solos.</small>
        </section>
      ) : (
        <ul className="plantas-grid">
          {plantas.map((p) => (
            <li key={p.id}>
              <Link href={`/plantas/${p.id}`} className="planta-tarjeta">
                <div className={`planta-cara cara-${caraDe(p)}`}>
                  <span className="disc">
                    <Cara id={caraDe(p)} titulo={NOMBRES_CARA[caraDe(p)]} />
                  </span>
                  <span className="planta-cara-nombre">{NOMBRES_CARA[caraDe(p)]}</span>
                </div>
                <div className="planta-datos">
                  <b>{p.nombre}</b>
                  <span>{nombreEspecie(p)}</span>
                  <span className="planta-meta">
                    {p.ubicacion}
                    {p.codigo ? (
                      <>
                        {' · '}
                        <code>{p.codigo}</code>
                      </>
                    ) : (
                      ' · Datos simulados'
                    )}
                  </span>
                  {esProtegida(p) && <span className="planta-etiqueta">Planta de la demo</span>}
                </div>
              </Link>
            </li>
          ))}
          {lleno ? (
            <li className="planta-lleno">
              <p>Llegaste al máximo de {MAX_PLANTAS} plantas por cuenta. Para agregar otra, elimina una que ya no tengas.</p>
            </li>
          ) : (
            <li>
              <Link href="/plantas/nueva" className="planta-tarjeta planta-nueva">
                <span className="planta-mas" aria-hidden="true">
                  +
                </span>
                <b>Agregar planta</b>
              </Link>
            </li>
          )}
        </ul>
      )}
    </main>
  );
}
