// Rol de administrador u operador: el equipo de Mati que gestiona los pedidos.
//
// Las cuentas del equipo se definen con la variable de entorno ADMIN_CORREOS
// (correos separados por comas), por ejemplo en Coolify:
//   ADMIN_CORREOS=equipo@mati.co,otra@correo.com
// Esas personas se registran normalmente en /registro y, al entrar, ven la
// sección "Operación". Las cuentas demo nunca son administradoras.

export function correosAdmin(valor = process.env.ADMIN_CORREOS) {
  return String(valor || '')
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
}

export const esAdmin = (usuario, lista = correosAdmin()) =>
  Boolean(usuario && !usuario.demo && lista.includes(String(usuario.correo || '').toLowerCase()));
