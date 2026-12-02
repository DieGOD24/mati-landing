import Link from 'next/link';
import { redirect } from 'next/navigation';
import FormPlanta from '../../../../components/FormPlanta';
import { MAX_PLANTAS } from '../../../../lib/plantas';
import { esAdmin } from '../../../../lib/roles';
import { usuarioActual } from '../../../../lib/sesion';

export const metadata = { title: 'Agregar planta · Mati' };

export default async function NuevaPlanta() {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/plantas/nueva');
  // El equipo no tiene plantas ni compra: su lugar es el panel de operación.
  if (esAdmin(usuario)) redirect('/admin');
  if ((usuario.materas?.length || 0) >= MAX_PLANTAS) redirect('/plantas');

  return (
    <main className="pagina-app pagina-form">
      <div className="auth-head">
        <Link href="/plantas" className="volver" aria-label="Volver a mis plantas">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <h1>Agregar planta</h1>
      </div>
      <p className="auth-sub">Cuéntanos quién vive en tu matera Mati para que sepa cómo cuidarla.</p>
      <FormPlanta />
    </main>
  );
}
