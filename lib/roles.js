// Rol de administrador u operador: el equipo de Mati que gestiona los pedidos y las materas.
//
// Las cuentas del equipo se definen con la variable de entorno ADMIN_CORREOS
// (correos separados por comas), por ejemplo en Coolify:
//   ADMIN_CORREOS=equipo@mati.co,otra@correo.com
// Esas personas se registran normalmente en /registro y, al entrar, ven el menú
// del equipo. Las cuentas demo nunca son administradoras.
//
// Si el servidor no tiene ADMIN_CORREOS, la administradora es ADMIN_POR_DEFECTO.
// Como el registro no verifica correos, esa cuenta debe estar ya registrada en el
// sitio por el equipo (así nadie más puede crearla).
export const ADMIN_POR_DEFECTO = 'admin@mail.com';

export function correosAdmin(valor = process.env.ADMIN_CORREOS) {
  const lista = String(valor || '')
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  return lista.length ? lista : [ADMIN_POR_DEFECTO];
}

export const esAdmin = (usuario, lista = correosAdmin()) =>
  Boolean(usuario && !usuario.demo && lista.includes(String(usuario.correo || '').toLowerCase()));
