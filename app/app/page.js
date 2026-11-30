import { redirect } from 'next/navigation';
import { usuarioActual } from '../../lib/sesion';

// Entrada directa a la app web (el enlace para compartir): /app
// Con sesión abre "Mis plantas"; sin sesión, el inicio de sesión con las cuentas demo.
export default async function EntradaApp() {
  redirect((await usuarioActual()) ? '/plantas' : '/ingresar');
}
