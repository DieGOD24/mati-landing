'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CUENTAS_DEMO, DEMO } from '../lib/contenido';
import {
  DURACION_SESION,
  agregarMateraDemo,
  cerrarSesion,
  crearUsuario,
  iniciarSesion
} from '../lib/usuarios';
import { COOKIE, usuarioActual } from '../lib/sesion';
import { cancelarPedido, crearPedido } from '../lib/pedidos';
import { rutaInterna, validarEnvio, validarPago } from '../lib/tienda';

const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

const destinoSeguro = (valor) => rutaInterna(String(valor || '')) || '/plantas';

async function abrirSesion(token) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DURACION_SESION / 1000
  });
}

export async function registrar(_estado, form) {
  const valores = {
    nombre: String(form.get('nombre') || ''),
    correo: String(form.get('correo') || ''),
    contrasena: String(form.get('contrasena') || '')
  };
  const errores = {};
  if (valores.nombre.trim().length < 2) errores.nombre = 'Escribe tu nombre.';
  if (!correoValido(valores.correo.trim())) errores.correo = 'Revisa el correo, parece incompleto.';
  if (valores.contrasena.length < 8) errores.contrasena = 'Debe tener mínimo 8 caracteres.';
  if (!form.get('terminos')) errores.terminos = 'Necesitamos que aceptes para crear la cuenta.';

  const { contrasena, ...visibles } = valores;
  if (Object.keys(errores).length) return { errores, valores: visibles };

  const r = await crearUsuario(valores);
  if (r.error) return { errores: { correo: r.error }, valores: visibles };

  await abrirSesion(r.token);
  redirect(destinoSeguro(form.get('siguiente')));
}

export async function ingresar(_estado, form) {
  const correo = String(form.get('correo') || '');
  const contrasena = String(form.get('contrasena') || '');
  if (!correo.trim() || !contrasena) {
    return { error: 'Escribe tu correo y tu contraseña.', valores: { correo } };
  }

  const r = await iniciarSesion({ correo, contrasena });
  if (r.error) return { error: r.error, valores: { correo } };

  await abrirSesion(r.token);
  redirect(destinoSeguro(form.get('siguiente')));
}

export async function salir() {
  const almacen = await cookies();
  const token = almacen.get(COOKIE)?.value;
  if (token) await cerrarSesion(token);
  almacen.delete(COOKIE);
  redirect('/');
}

// Entra con un clic a una de las cuentas demo (por perfil de consumidor o predeterminada).
export async function entrarDemo(formOtipo) {
  let tipo;
  let siguiente;
  if (typeof formOtipo === 'string') {
    tipo = formOtipo;
  } else if (formOtipo?.get) {
    tipo = formOtipo.get('tipo');
    siguiente = formOtipo.get('siguiente');
  }
  const cuenta = (tipo && CUENTAS_DEMO.find((c) => c.tipo === tipo)) || CUENTAS_DEMO[0] || DEMO;
  const r = await iniciarSesion({ correo: cuenta.correo, contrasena: cuenta.contrasena });
  if (r.token) await abrirSesion(r.token);
  redirect(destinoSeguro(siguiente));
}

export async function agregarMatera() {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar');
  await agregarMateraDemo(usuario.id);
  redirect('/plantas');
}

// TIENDA

const texto = (form, campo) => String(form.get(campo) || '');

// Paga el carrito con la pasarela simulada y crea el pedido.
// El carrito llega como JSON; los precios se recalculan en lib/tienda.js.
export async function pagar(_estado, form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/tienda/pagar');

  let items = [];
  try {
    items = JSON.parse(texto(form, 'carrito'));
  } catch {
    items = [];
  }

  const envio = {
    nombre: texto(form, 'nombre'),
    telefono: texto(form, 'telefono'),
    ciudad: texto(form, 'ciudad'),
    direccion: texto(form, 'direccion'),
    notas: texto(form, 'notas')
  };
  const metodo = texto(form, 'metodo');
  const pago = {
    titular: texto(form, 'titular'),
    numero: texto(form, 'numero'),
    vencimiento: texto(form, 'vencimiento'),
    cvv: texto(form, 'cvv'),
    banco: texto(form, 'banco'),
    celularNequi: texto(form, 'celularNequi')
  };

  // Lo que se devuelve para rellenar el formulario si hay errores (sin datos de la tarjeta).
  const valores = { ...envio, metodo, titular: pago.titular, banco: pago.banco, celularNequi: pago.celularNequi };
  const errores = { ...validarEnvio(envio), ...validarPago(metodo, pago) };
  if (Object.keys(errores).length) return { errores, valores };

  const r = await crearPedido(usuario.id, { items, envio, metodo, pago });
  if (r.error) return { error: r.error, errores: {}, valores };

  redirect(`/pedidos/${r.pedido.id}`);
}

export async function cancelar(form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/pedidos');
  const id = texto(form, 'id');
  await cancelarPedido(usuario.id, id);
  redirect(`/pedidos/${encodeURIComponent(id)}`);
}
