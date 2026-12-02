// Materas físicas (ESP32): registro, lecturas y órdenes de riego.
// Solo se usa en el servidor. Tablas dispositivos, lecturas y ordenes_riego (lib/esquema.js).
//
// Recorrido:
// 1. El equipo registra la matera en Operación → Materas y obtiene su código y su clave.
// 2. Esos dos datos se cargan en el firmware de la ESP32.
// 3. La persona escribe el código al agregar o editar su planta. Mientras no lo
//    tenga, o mientras la matera no envíe nada, la app muestra datos simulados.
// 4. La ESP32 envía cada CADA_SEGUNDOS una lectura a POST /matera/lecturas.
//    El servidor la guarda, revisa si la planta tiene un problema nuevo (y le
//    avisa a la persona) y responde si hay una orden de riego pendiente.
import { randomBytes } from 'node:crypto';
import { agregarAviso } from './avisos.js';
import { cifrar, coincide } from './claves.js';
import { armarCuidado, diaDe } from './cuidados.js';
import { ejecutar, insertarCuidado, todos, transaccion, uno } from './db.js';
import {
  CADA_SEGUNDOS,
  DIAS_LECTURAS,
  MINIMO_ENTRE_LECTURAS,
  ORDEN_VENCE_MINUTOS,
  SEGUNDOS_RIEGO,
  avisoProblema,
  enLinea,
  evaluarLectura
} from './lecturas.js';

// Clave fácil de copiar al firmware: 16 letras y números sin ambigüedad (sin 0/O ni 1/l).
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789';
const nuevaClave = () => [...randomBytes(16)].map((b) => LETRAS[b % LETRAS.length]).join('');

function siguienteCodigo() {
  const usados = new Set(todos('SELECT codigo FROM dispositivos').map((d) => d.codigo));
  for (let n = 1; n <= 9999; n++) {
    const codigo = `MT-${String(n).padStart(4, '0')}`;
    if (!usados.has(codigo)) return codigo;
  }
  return null;
}

// La planta (y su dueño) a la que está conectada una matera, si alguna.
// Las plantas de las cuentas demo traen códigos de ejemplo: no cuentan.
const plantaConectada = (codigo) =>
  uno(
    `SELECT p.usuario_id, p.id, p.nombre, p.especie, u.nombre AS dueno
     FROM plantas p JOIN usuarios u ON u.id = p.usuario_id
     WHERE p.codigo = ? AND u.demo = 0
     ORDER BY p.creada LIMIT 1`,
    codigo
  );

const filaALectura = (f) => (f ? { fecha: f.fecha, humedad: f.humedad, ph: f.ph, luz: f.luz } : null);
const ultimaLectura = (codigo) => filaALectura(uno('SELECT * FROM lecturas WHERE codigo = ? ORDER BY id DESC LIMIT 1', codigo));

// EQUIPO

// Registra una matera nueva. La clave se muestra una sola vez: en la base queda cifrada.
// Devuelve { codigo, clave } o { error }.
export async function registrarDispositivo({ codigo, nota } = {}) {
  return transaccion(() => {
    const elegido = String(codigo || '').trim().toUpperCase() || siguienteCodigo();
    if (!/^MT-\d{4}$/.test(elegido || '')) return { error: 'El código debe ser MT- y 4 números (por ejemplo, MT-0007).' };
    if (uno('SELECT 1 AS si FROM dispositivos WHERE codigo = ?', elegido)) return { error: `La matera ${elegido} ya está registrada.` };
    const clave = nuevaClave();
    ejecutar(
      'INSERT INTO dispositivos (codigo, clave, nota, creado) VALUES (?, ?, ?, ?)',
      elegido,
      cifrar(clave),
      String(nota || '').trim().slice(0, 60),
      new Date().toISOString()
    );
    return { codigo: elegido, clave };
  });
}

// Genera una clave nueva (la anterior deja de servir). Devuelve { codigo, clave } o { error }.
export async function cambiarClave(codigo) {
  const clave = nuevaClave();
  const r = ejecutar('UPDATE dispositivos SET clave = ? WHERE codigo = ?', cifrar(clave), String(codigo));
  return r.changes ? { codigo, clave } : { error: 'No encontramos esa matera.' };
}

export async function listarDispositivos(ahora = new Date()) {
  return todos('SELECT codigo, nota, creado, bomba, firmware, ultima_conexion FROM dispositivos ORDER BY codigo').map((d) => {
    const planta = plantaConectada(d.codigo);
    return {
      codigo: d.codigo,
      nota: d.nota,
      creado: d.creado,
      bomba: Boolean(d.bomba),
      firmware: d.firmware,
      ultimaConexion: d.ultima_conexion,
      enLinea: enLinea(d.ultima_conexion, ahora),
      ultima: ultimaLectura(d.codigo),
      lecturas: uno('SELECT COUNT(*) AS n FROM lecturas WHERE codigo = ?', d.codigo).n,
      planta: planta ? { nombre: planta.nombre, dueno: planta.dueno } : null
    };
  });
}

// PLANTAS

// Revisa que se pueda conectar esa matera a la planta. Devuelve un error o null.
// Se llama dentro de la transacción que guarda la planta.
export function revisarConexion(codigo, usuarioId, plantaId = null) {
  if (!uno('SELECT 1 AS si FROM dispositivos WHERE codigo = ?', codigo)) {
    return 'Ese código no es de ninguna matera Mati. Revisa el que viene impreso debajo de la matera.';
  }
  const actual = plantaConectada(codigo);
  if (actual && !(actual.usuario_id === usuarioId && actual.id === plantaId)) {
    return actual.usuario_id === usuarioId
      ? 'Esa matera ya está conectada a otra de tus plantas.'
      : 'Esa matera ya está conectada a otra cuenta.';
  }
  return null;
}

// Al conectar una matera a una planta, empieza sin problemas avisados.
export function reiniciarAvisos(codigo) {
  ejecutar("UPDATE dispositivos SET problemas = '' WHERE codigo = ?", codigo);
}

// Lo que muestra la pantalla de la planta: matera, última lectura, humedad de
// las últimas 24 h, orden de riego pendiente y últimos riegos.
export async function panelMatera(usuarioId, plantaId, ahora = new Date()) {
  const p = uno("SELECT * FROM plantas WHERE usuario_id = ? AND id = ? AND codigo <> ''", usuarioId, plantaId);
  if (!p) return null;
  const d = uno('SELECT codigo, bomba, firmware, ultima_conexion FROM dispositivos WHERE codigo = ?', p.codigo);
  if (!d) return { codigo: p.codigo, registrada: false };

  const desde = new Date(ahora - 24 * 3600_000).toISOString();
  const ultima = ultimaLectura(d.codigo);
  const estado = ultima ? evaluarLectura(ultima, p.especie, ultima.fecha) : null;
  const pendiente = uno(
    'SELECT segundos, pedida FROM ordenes_riego WHERE codigo = ? AND entregada IS NULL AND pedida >= ? ORDER BY id DESC LIMIT 1',
    d.codigo,
    new Date(ahora - ORDEN_VENCE_MINUTOS * 60_000).toISOString()
  );
  return {
    codigo: d.codigo,
    registrada: true,
    bomba: Boolean(d.bomba),
    firmware: d.firmware,
    ultimaConexion: d.ultima_conexion,
    enLinea: enLinea(d.ultima_conexion, ahora),
    ultima,
    problemas: estado?.problemas || [],
    cara: estado?.cara || null,
    // Objetos simples: las filas de node:sqlite no se pueden enviar tal cual al navegador.
    historial: todos('SELECT fecha, humedad FROM lecturas WHERE codigo = ? AND fecha >= ? AND humedad IS NOT NULL ORDER BY id', d.codigo, desde).map(
      (l) => ({ fecha: l.fecha, humedad: l.humedad })
    ),
    pendiente: pendiente ? { segundos: pendiente.segundos, pedida: pendiente.pedida } : null,
    riegos: todos(
      "SELECT fecha, nota FROM cuidados WHERE usuario_id = ? AND planta_id = ? AND tipo = 'riego' ORDER BY fecha DESC LIMIT 5",
      usuarioId,
      plantaId
    ).map((c) => ({ fecha: c.fecha, nota: c.nota })),
    cada: CADA_SEGUNDOS
  };
}

// Cara de cada planta cuya matera ya envió lecturas (para "Mis plantas").
// Las demás no aparecen: muestran la cara de sus datos simulados.
export async function carasReales(usuarioId) {
  const filas = todos(
    "SELECT p.id, p.codigo, p.especie FROM plantas p JOIN dispositivos d ON d.codigo = p.codigo WHERE p.usuario_id = ?",
    usuarioId
  );
  const caras = {};
  for (const p of filas) {
    const ultima = ultimaLectura(p.codigo);
    if (ultima) caras[p.id] = evaluarLectura(ultima, p.especie, ultima.fecha).cara;
  }
  return caras;
}

// "Regar ahora". Con bomba, deja una orden que la matera recoge en su próxima lectura.
// Sin bomba, la persona riega a mano y queda anotado en sus cuidados.
// Devuelve { orden } o { anotado } o { error }.
export async function regarMatera(usuarioId, plantaId, ahora = new Date()) {
  return transaccion(() => {
    const p = uno("SELECT id, codigo FROM plantas WHERE usuario_id = ? AND id = ? AND codigo <> ''", usuarioId, plantaId);
    if (!p) return { error: 'No encontramos esa planta.' };
    const d = uno('SELECT codigo, bomba FROM dispositivos WHERE codigo = ?', p.codigo);
    if (!d) return { error: 'Esa matera no está registrada.' };

    if (!d.bomba) {
      const cuidado = armarCuidado({ tipo: 'riego', fecha: diaDe(ahora), nota: 'Regada a mano (matera sin bomba)' }, nuevoId(), ahora);
      insertarCuidado(usuarioId, plantaId, cuidado);
      ejecutar('UPDATE plantas SET pospuesto_riego = NULL WHERE usuario_id = ? AND id = ?', usuarioId, plantaId);
      return { anotado: cuidado };
    }

    const vence = new Date(ahora - ORDEN_VENCE_MINUTOS * 60_000).toISOString();
    if (uno('SELECT 1 AS si FROM ordenes_riego WHERE codigo = ? AND entregada IS NULL AND pedida >= ?', d.codigo, vence)) {
      return { error: 'Ya hay un riego en camino: la matera lo hará en su próxima conexión.' };
    }
    ejecutar(
      'INSERT INTO ordenes_riego (codigo, segundos, usuario_id, pedida) VALUES (?, ?, ?, ?)',
      d.codigo,
      SEGUNDOS_RIEGO,
      usuarioId,
      ahora.toISOString()
    );
    return { orden: { segundos: SEGUNDOS_RIEGO, pedida: ahora.toISOString() } };
  });
}

const nuevoId = () => randomBytes(6).toString('hex');

// LA MATERA

// Guarda una lectura que envió la ESP32 (ya validada con validarLectura).
// Devuelve { estado: 200, respuesta } o { estado: 401 | 429, error }.
export async function recibirLectura({ codigo, clave, lectura, bomba, firmware }, ahora = new Date()) {
  const d = uno('SELECT * FROM dispositivos WHERE codigo = ?', codigo);
  // La clave se revisa fuera de la transacción: scrypt tarda y no debe frenar a los demás.
  if (!d || !coincide(clave, d.clave)) return { estado: 401, error: 'Código o clave de la matera incorrectos.' };

  return transaccion(() => {
    const previa = uno('SELECT fecha FROM lecturas WHERE codigo = ? ORDER BY id DESC LIMIT 1', codigo);
    if (previa && (ahora - new Date(previa.fecha)) / 1000 < MINIMO_ENTRE_LECTURAS) {
      return { estado: 429, error: `Envía como máximo una lectura cada ${MINIMO_ENTRE_LECTURAS} s.`, cada: CADA_SEGUNDOS };
    }
    const fecha = ahora.toISOString();
    ejecutar('INSERT INTO lecturas (codigo, fecha, humedad, ph, luz) VALUES (?, ?, ?, ?, ?)', codigo, fecha, lectura.humedad ?? null, lectura.ph ?? null, lectura.luz ?? null);
    ejecutar('DELETE FROM lecturas WHERE codigo = ? AND fecha < ?', codigo, new Date(ahora - DIAS_LECTURAS * 86_400_000).toISOString());

    // Avisos: solo de los problemas que empiezan con esta lectura.
    const planta = plantaConectada(codigo);
    let problemas = [];
    if (planta) {
      const r = evaluarLectura(lectura, planta.especie, ahora);
      problemas = r.problemas;
      const antes = d.problemas ? d.problemas.split(',') : [];
      for (const tipo of problemas.filter((t) => !antes.includes(t))) {
        const aviso = avisoProblema(tipo, lectura, r.perfil, planta.nombre);
        if (aviso) agregarAviso(planta.usuario_id, { ...aviso, enlace: `/plantas/${planta.id}` });
      }
    }
    ejecutar(
      'UPDATE dispositivos SET ultima_conexion = ?, bomba = ?, firmware = ?, problemas = ? WHERE codigo = ?',
      fecha,
      bomba ? 1 : 0,
      firmware ?? null,
      problemas.join(','),
      codigo
    );

    // Orden de riego pendiente: se entrega una sola vez. Si la matera regó, queda en los cuidados.
    let regar = 0;
    const orden = uno(
      'SELECT id, segundos, usuario_id FROM ordenes_riego WHERE codigo = ? AND entregada IS NULL AND pedida >= ? ORDER BY id LIMIT 1',
      codigo,
      new Date(ahora - ORDEN_VENCE_MINUTOS * 60_000).toISOString()
    );
    if (orden && bomba && planta) {
      ejecutar('UPDATE ordenes_riego SET entregada = ? WHERE id = ?', fecha, orden.id);
      regar = orden.segundos;
      const cuidado = armarCuidado(
        { tipo: 'riego', fecha: diaDe(ahora), nota: `Riego desde la app: la matera regó ${orden.segundos} s` },
        nuevoId(),
        ahora
      );
      insertarCuidado(planta.usuario_id, planta.id, cuidado);
    }
    return { estado: 200, respuesta: { ok: true, regar, cada: CADA_SEGUNDOS, problemas } };
  });
}
