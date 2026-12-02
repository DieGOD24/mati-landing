// Contraseñas y huellas. Solo se usa en el servidor.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function cifrar(contrasena, sal = randomBytes(16).toString('hex')) {
  return `${sal}:${scryptSync(contrasena, sal, 64).toString('hex')}`;
}

export function coincide(contrasena, guardada) {
  const [sal, hash] = String(guardada || '').split(':');
  if (!sal || !hash) return false;
  const esperado = Buffer.from(hash, 'hex');
  const calculado = scryptSync(contrasena, sal, 64);
  return esperado.length === calculado.length && timingSafeEqual(esperado, calculado);
}

// Huella corta de un token de sesión, para las claves del estado de las materas demo.
export const huella = (token) => createHash('sha256').update(String(token)).digest('hex').slice(0, 24);
