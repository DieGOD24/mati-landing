'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CUENTAS_DEMO, DEMO } from '../lib/contenido';
import {
  DURACION_SESION,
  cerrarSesion,
  crearUsuario,
  iniciarSesion
} from '../lib/usuarios';
import { COOKIE, tokenActual, usuarioActual } from '../lib/sesion';
import { cambiarEstado, crearPedido } from '../lib/pedidos';
import { esAdmin } from '../lib/roles';
import { avisosSinLeer } from '../lib/avisos';
import { rutaInterna, validarComprador, validarEnvio, validarPago } from '../lib/tienda';
import {
  actualizarPlanta,
  borrarCuidado,
  crearPlanta,
  eliminarPlanta,
  posponerRecordatorio,
  registrarCuidado
} from '../lib/materas';
import { diaDe } from '../lib/cuidados';
import { guardarEstado } from '../lib/estados';
import { cambiarClave, panelMatera, registrarDispositivo, regarMatera } from '../lib/dispositivos';

const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

const destinoSeguro = (valor, otro = '/plantas') => rutaInterna(String(valor || '')) || otro;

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
  // Sin destino, va directo a la planta de ese perfil, que es la que se muestra en la presentación.
  redirect(destinoSeguro(siguiente, cuenta.matera ? `/plantas/${cuenta.matera.id}` : '/plantas'));
}

// MIS PLANTAS

// Crea una planta, o la edita si el formulario trae su id.
export async function guardarPlanta(_estado, form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/plantas');
  if (esAdmin(usuario)) redirect('/admin');

  const id = String(form.get('id') || '');
  const valores = {
    nombre: String(form.get('nombre') || ''),
    especie: String(form.get('especie') || ''),
    ubicacion: String(form.get('ubicacion') || ''),
    codigo: String(form.get('codigo') || ''),
    especiePersonal: String(form.get('especiePersonal') || ''),
    riegoCada: String(form.get('riegoCada') || ''),
    ultimoRiego: id ? '' : String(form.get('ultimoRiego') || '')
  };
  const r = id ? await actualizarPlanta(usuario.id, id, valores) : await crearPlanta(usuario.id, valores);
  if (r.errores) return { errores: r.errores, valores };
  if (r.error) return { error: r.error, errores: {}, valores };

  redirect(`/plantas/${r.planta.id}`);
}

// La pantalla de la matera llama a esta acción con cada cambio: el estado
// completo de la simulación y las acciones que hizo la persona.
// Devuelve { actividad, guardado } o { error }.
export async function sincronizarPlanta(plantaId, texto, eventos = []) {
  const token = await tokenActual();
  const usuario = await usuarioActual();
  if (!usuario) return { error: 'Tu sesión terminó. Vuelve a entrar para guardar los cambios.' };
  return guardarEstado(usuario, token, String(plantaId), texto, Array.isArray(eventos) ? eventos : []);
}

export async function borrarPlanta(form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/plantas');
  await eliminarPlanta(usuario.id, String(form.get('id') || ''));
  redirect('/plantas');
}

// TIENDA

const texto = (form, campo) => String(form.get(campo) || '');

// Paga el carrito con la pasarela simulada y crea el pedido.
// El carrito llega como JSON; los precios se recalculan en lib/tienda.js.
export async function pagar(_estado, form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/tienda/pagar');
  if (esAdmin(usuario)) return { error: 'Las cuentas del equipo no hacen compras. Usa una cuenta de cliente.', errores: {}, valores: {} };

  let items = [];
  try {
    items = JSON.parse(texto(form, 'carrito'));
  } catch {
    items = [];
  }

  const comprador = {
    tipoDocumento: texto(form, 'tipoDocumento'),
    documento: texto(form, 'documento'),
    correo: texto(form, 'correo')
  };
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
  const valores = { ...comprador, ...envio, metodo, titular: pago.titular, banco: pago.banco, celularNequi: pago.celularNequi };
  const errores = { ...validarComprador(comprador), ...validarEnvio(envio), ...validarPago(metodo, pago) };
  if (Object.keys(errores).length) return { errores, valores };

  const r = await crearPedido(usuario.id, { items, comprador, envio, metodo, pago });
  if (r.error) return { error: r.error, errores: {}, valores };

  redirect(`/pedidos/${r.pedido.id}`);
}

// El cliente confirma que recibió su pedido o lo cancela (lib/flujoPedido.js).
export async function moverMiPedido(form) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/pedidos');
  const id = texto(form, 'id');
  await cambiarEstado(id, texto(form, 'accion'), 'cliente', { usuarioId: usuario.id });
  revalidatePath('/pedidos');
  redirect(`/pedidos/${encodeURIComponent(id)}`);
}

// OPERACIÓN: el equipo de Mati mueve los pedidos (solo cuentas administradoras).
// Devuelve { errores } si falta algo, o recarga el pedido.
export async function moverPedido(_estado, form) {
  const usuario = await usuarioActual();
  if (!esAdmin(usuario)) redirect('/plantas');
  const id = texto(form, 'id');
  const accion = texto(form, 'accion');
  const datos = { transportadora: texto(form, 'transportadora'), guia: texto(form, 'guia'), nota: texto(form, 'nota') };
  const r = await cambiarEstado(id, accion, 'equipo', { nombre: usuario.nombre }, datos);
  if (r.errores) return { accion, errores: r.errores, valores: datos };
  revalidatePath('/admin');
  redirect(`/admin/pedidos/${encodeURIComponent(id)}`);
}

// MATERAS FÍSICAS

// La pantalla de la planta pregunta cada pocos segundos por las lecturas nuevas.
export async function leerPanelMatera(plantaId) {
  const usuario = await usuarioActual();
  if (!usuario) return { error: 'Tu sesión terminó. Vuelve a entrar.' };
  return (await panelMatera(usuario.id, String(plantaId))) || { error: 'No encontramos esa planta.' };
}

// "Regar ahora" (matera con bomba) o "Ya la regué" (sin bomba).
export async function regarDesdeApp(plantaId) {
  const usuario = await usuarioActual();
  if (!usuario) return { error: 'Tu sesión terminó. Vuelve a entrar.' };
  const r = await regarMatera(usuario.id, String(plantaId));
  if (!r.error) revalidatePath(`/plantas/${plantaId}`);
  return r;
}

// El equipo registra una matera nueva o le cambia la clave. Devuelve { codigo, clave } o { error }.
export async function registrarMatera(_estado, form) {
  const usuario = await usuarioActual();
  if (!esAdmin(usuario)) redirect('/plantas');
  const r = await registrarDispositivo({ codigo: texto(form, 'codigo'), nota: texto(form, 'nota') });
  if (!r.error) revalidatePath('/admin/materas');
  return { ...r, valores: r.error ? { codigo: texto(form, 'codigo'), nota: texto(form, 'nota') } : {} };
}

export async function nuevaClaveMatera(_estado, form) {
  const usuario = await usuarioActual();
  if (!esAdmin(usuario)) redirect('/plantas');
  return cambiarClave(texto(form, 'codigo'));
}

// AVISOS: el menú pregunta cuántos hay sin leer al cambiar de página y cada
// cierto tiempo, porque el diseño de la app no se vuelve a pedir al navegar.
export async function contarAvisos() {
  const usuario = await usuarioActual();
  return usuario ? avisosSinLeer(usuario.id) : 0;
}

// CUIDADOS: lo que el usuario le hace a su planta, con la fecha real.

async function usuarioOIngresar(plantaId) {
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/plantas/${encodeURIComponent(plantaId)}`);
  return usuario;
}

// Formulario "Anotar un cuidado". Devuelve { ok } o { errores, valores }.
export async function anotarCuidado(_estado, form) {
  const plantaId = texto(form, 'planta');
  const usuario = await usuarioOIngresar(plantaId);
  const valores = {
    tipo: texto(form, 'tipo'),
    fecha: texto(form, 'fecha'),
    nota: texto(form, 'nota'),
    sitio: texto(form, 'sitio')
  };
  const r = await registrarCuidado(usuario.id, plantaId, valores);
  if (r.errores) return { errores: r.errores, valores };
  if (r.error) return { error: r.error, errores: {}, valores };
  revalidatePath(`/plantas/${plantaId}`);
  return { ok: true, anotado: r.cuidado.id, errores: {}, valores: { tipo: valores.tipo } };
}

// Botón de una alerta ("Ya la regué", "Ya le puse abono"): anota el cuidado de hoy.
export async function cuidadoDeHoy(form) {
  const plantaId = texto(form, 'planta');
  const usuario = await usuarioOIngresar(plantaId);
  await registrarCuidado(usuario.id, plantaId, { tipo: texto(form, 'tipo'), fecha: diaDe(new Date()), nota: '' });
  revalidatePath(`/plantas/${plantaId}`);
}

export async function quitarCuidado(form) {
  const plantaId = texto(form, 'planta');
  const usuario = await usuarioOIngresar(plantaId);
  await borrarCuidado(usuario.id, plantaId, texto(form, 'cuidado'));
  revalidatePath(`/plantas/${plantaId}`);
}

export async function posponer(form) {
  const plantaId = texto(form, 'planta');
  const usuario = await usuarioOIngresar(plantaId);
  await posponerRecordatorio(usuario.id, plantaId, texto(form, 'tipo'));
  revalidatePath(`/plantas/${plantaId}`);
}
