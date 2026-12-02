// Modelo de datos de Mati (SQLite). Lo crea lib/db.js al arrancar si no existe.
//
//   usuarios ─┬─< sesiones
//             ├─< plantas ─┬─< cuidados
//             │            ├─< estados_matera (datos simulados; cuentas demo: uno por sesión)
//             │            └-- dispositivos (la matera física, por su código) ─┬─< lecturas
//             │                                                                 └─< ordenes_riego
//             ├─< pedidos ─┬─< lineas_pedido
//             │            ├── pagos (1 a 1)
//             │            ├── reembolsos (0 o 1)
//             │            └─< eventos_pedido (historial del flujo)
//             └─< avisos
//
// Las fechas se guardan como texto ISO 8601 (UTC). Los montos, en pesos enteros.
// Borrar un usuario o una planta borra en cascada lo que depende de ellos.

export const VERSION_ESQUEMA = 3;

// Cambios para bases creadas con una versión anterior del esquema.
// SQLite no tiene "ADD COLUMN IF NOT EXISTS", así que lib/db.js revisa qué
// columnas faltan en cada tabla y las agrega.
export const COLUMNAS_NUEVAS = {
  pedidos: {
    comprador_tipo_doc: "TEXT CHECK (comprador_tipo_doc IN ('CC', 'CE', 'NIT', 'PA'))",
    comprador_documento: 'TEXT',
    comprador_correo: 'TEXT'
  }
};

export const ESQUEMA = `
CREATE TABLE IF NOT EXISTS meta (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usuarios (
  id          TEXT PRIMARY KEY,
  nombre      TEXT NOT NULL,
  correo      TEXT NOT NULL UNIQUE,
  contrasena  TEXT NOT NULL,              -- sal:hash con scrypt, nunca en texto plano
  creado      TEXT NOT NULL,
  demo        INTEGER NOT NULL DEFAULT 0 CHECK (demo IN (0, 1)),
  tipo        TEXT,                       -- perfil de las cuentas demo
  rol         TEXT
);

CREATE TABLE IF NOT EXISTS sesiones (
  token       TEXT PRIMARY KEY,
  usuario_id  TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira      INTEGER NOT NULL            -- milisegundos desde 1970
);
CREATE INDEX IF NOT EXISTS sesiones_usuario ON sesiones(usuario_id);

CREATE TABLE IF NOT EXISTS plantas (
  usuario_id        TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  id                TEXT NOT NULL,
  orden             INTEGER NOT NULL DEFAULT 0,
  nombre            TEXT NOT NULL,
  especie           TEXT NOT NULL,
  especie_personal  TEXT,               -- solo para "Otra especie"
  riego_cada        INTEGER,            -- solo para "Otra especie"
  ubicacion         TEXT NOT NULL,
  codigo            TEXT NOT NULL DEFAULT '',  -- código de su matera (MT-0000); vacío = datos simulados
  escenario         TEXT,               -- simulación de las cuentas demo
  protegida         INTEGER NOT NULL DEFAULT 0 CHECK (protegida IN (0, 1)),
  pospuesto_riego   TEXT,               -- día hasta el que se pospuso el recordatorio
  pospuesto_abono   TEXT,
  creada            TEXT NOT NULL,
  actualizada       TEXT,
  PRIMARY KEY (usuario_id, id)
);

CREATE TABLE IF NOT EXISTS cuidados (
  id          TEXT PRIMARY KEY,
  usuario_id  TEXT NOT NULL,
  planta_id   TEXT NOT NULL,
  tipo        TEXT NOT NULL CHECK (tipo IN ('riego', 'abono', 'sitio', 'trasplante', 'poda', 'nota')),
  fecha       TEXT NOT NULL,
  nota        TEXT NOT NULL DEFAULT '',
  sitio       TEXT,
  anotado     TEXT NOT NULL,
  FOREIGN KEY (usuario_id, planta_id) REFERENCES plantas(usuario_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS cuidados_planta ON cuidados(usuario_id, planta_id, fecha);

CREATE TABLE IF NOT EXISTS estados_matera (
  clave         TEXT PRIMARY KEY,
  usuario_id    TEXT NOT NULL,
  planta_id     TEXT NOT NULL,
  sesion_token  TEXT REFERENCES sesiones(token) ON DELETE CASCADE,  -- solo cuentas demo
  sim           TEXT NOT NULL,          -- estado de la simulación (JSON)
  actividad     TEXT NOT NULL,          -- bitácora (JSON)
  guardado      TEXT NOT NULL,
  FOREIGN KEY (usuario_id, planta_id) REFERENCES plantas(usuario_id, id) ON DELETE CASCADE
);

-- MATERAS FÍSICAS (ESP32), versión 3. El equipo las registra en Operación → Materas y
-- carga el código y la clave en el firmware. La matera envía sus lecturas a
-- POST /matera/lecturas y en la respuesta recibe las órdenes de riego.
CREATE TABLE IF NOT EXISTS dispositivos (
  codigo           TEXT PRIMARY KEY CHECK (codigo GLOB 'MT-[0-9][0-9][0-9][0-9]'),
  clave            TEXT NOT NULL,         -- sal:hash con scrypt
  nota             TEXT NOT NULL DEFAULT '',
  creado           TEXT NOT NULL,
  bomba            INTEGER NOT NULL DEFAULT 0 CHECK (bomba IN (0, 1)),  -- lo reporta la matera
  firmware         TEXT,
  ultima_conexion  TEXT,
  problemas        TEXT NOT NULL DEFAULT ''  -- los últimos avisados, para no repetirlos
);

CREATE TABLE IF NOT EXISTS lecturas (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo   TEXT NOT NULL REFERENCES dispositivos(codigo) ON DELETE CASCADE,
  fecha    TEXT NOT NULL,
  humedad  REAL CHECK (humedad IS NULL OR humedad BETWEEN 0 AND 100),  -- % de humedad del suelo
  ph       REAL CHECK (ph IS NULL OR ph BETWEEN 0 AND 14),
  luz      REAL CHECK (luz IS NULL OR luz >= 0)                       -- lux
);
CREATE INDEX IF NOT EXISTS lecturas_codigo ON lecturas(codigo, fecha);

CREATE TABLE IF NOT EXISTS ordenes_riego (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo      TEXT NOT NULL REFERENCES dispositivos(codigo) ON DELETE CASCADE,
  segundos    INTEGER NOT NULL CHECK (segundos BETWEEN 1 AND 30),
  usuario_id  TEXT REFERENCES usuarios(id) ON DELETE SET NULL,
  pedida      TEXT NOT NULL,
  entregada   TEXT                       -- cuando la matera la recibió
);
CREATE INDEX IF NOT EXISTS ordenes_riego_codigo ON ordenes_riego(codigo, entregada);

CREATE TABLE IF NOT EXISTS pedidos (
  id               TEXT PRIMARY KEY,
  usuario_id       TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creado           TEXT NOT NULL,
  estado           TEXT NOT NULL CHECK (estado IN
                     ('pagado', 'confirmado', 'preparacion', 'enviado', 'entregado', 'rechazado', 'cancelado')),
  subtotal         INTEGER NOT NULL CHECK (subtotal >= 0),
  ahorro           INTEGER NOT NULL DEFAULT 0,
  costo_envio      INTEGER NOT NULL CHECK (costo_envio >= 0),
  total            INTEGER NOT NULL CHECK (total >= 0),
  envio_nombre     TEXT NOT NULL,
  envio_telefono   TEXT NOT NULL,
  envio_ciudad     TEXT NOT NULL,
  envio_direccion  TEXT NOT NULL,
  envio_notas      TEXT NOT NULL DEFAULT '',
  comprador_tipo_doc   TEXT CHECK (comprador_tipo_doc IN ('CC', 'CE', 'NIT', 'PA')),  -- versión 2
  comprador_documento  TEXT,
  comprador_correo     TEXT
);
CREATE INDEX IF NOT EXISTS pedidos_usuario ON pedidos(usuario_id, creado);
CREATE INDEX IF NOT EXISTS pedidos_estado ON pedidos(estado);

CREATE TABLE IF NOT EXISTS lineas_pedido (
  pedido_id        TEXT NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id      TEXT NOT NULL,
  nombre           TEXT NOT NULL,
  cantidad         INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario  INTEGER NOT NULL,
  precio_lista     INTEGER NOT NULL,
  subtotal         INTEGER NOT NULL,
  PRIMARY KEY (pedido_id, producto_id)
);

CREATE TABLE IF NOT EXISTS pagos (
  referencia  TEXT PRIMARY KEY,
  pedido_id   TEXT NOT NULL UNIQUE REFERENCES pedidos(id) ON DELETE CASCADE,
  metodo      TEXT NOT NULL CHECK (metodo IN ('tarjeta', 'pse', 'nequi')),
  aprobado    INTEGER NOT NULL CHECK (aprobado IN (0, 1)),
  motivo      TEXT,
  marca       TEXT,                     -- tarjeta: solo marca y últimos 4 dígitos
  ultimos4    TEXT,
  banco       TEXT,
  celular     TEXT,                     -- Nequi, enmascarado
  monto       INTEGER NOT NULL,
  fecha       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reembolsos (
  referencia  TEXT PRIMARY KEY,
  pedido_id   TEXT NOT NULL UNIQUE REFERENCES pedidos(id) ON DELETE CASCADE,
  monto       INTEGER NOT NULL,
  fecha       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS eventos_pedido (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id       TEXT NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  estado          TEXT NOT NULL,
  fecha           TEXT NOT NULL,
  por             TEXT NOT NULL CHECK (por IN ('sistema', 'equipo', 'cliente')),
  responsable     TEXT,                 -- nombre de quien lo hizo, si fue el equipo
  transportadora  TEXT,
  guia            TEXT,
  nota            TEXT
);
CREATE INDEX IF NOT EXISTS eventos_pedido_pedido ON eventos_pedido(pedido_id, id);

CREATE TABLE IF NOT EXISTS avisos (
  id          TEXT PRIMARY KEY,
  usuario_id  TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  fecha       TEXT NOT NULL,
  titulo      TEXT NOT NULL,
  texto       TEXT NOT NULL,
  enlace      TEXT NOT NULL,
  leido       INTEGER NOT NULL DEFAULT 0 CHECK (leido IN (0, 1))
);
CREATE INDEX IF NOT EXISTS avisos_usuario ON avisos(usuario_id, fecha);
`;
