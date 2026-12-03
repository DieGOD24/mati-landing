# Guía para Diego: base de datos y deploy en Coolify

Esta guía explica cómo desplegar en mati.cerebria.co la versión de la app que usa la base de datos **SQLite**
y las materas conectadas a la ESP32.

## Qué cambió

Hay dos commits en `main` que **todavía no están en producción**:

| Commit | Qué trae |
|---|---|
| `7cbb259` | La app guarda todo en una base de datos **SQLite** (`mati.db`), con transacciones. Antes guardaba en `usuarios.json`. La imagen de Docker pasa a **Node 24**. |
| `eedd61b` | Datos del comprador y comprobante de pago, menú propio para el admin, panel **Operación → Materas** y el punto de entrada para la ESP32 (`/matera/lecturas`). Agrega tablas nuevas a la base. |

No hay que crear ni migrar la base a mano:

- **Al arrancar por primera vez**, la app crea `mati.db` con todas sus tablas.
- **Si encuentra el `usuarios.json` anterior**, copia sus datos a la base: cuentas, contraseñas, plantas,
  cuidados, pedidos y avisos.
- **El JSON no se borra ni se modifica:** queda como respaldo.

La base de datos es un archivo dentro del contenedor, en la carpeta **`/app/data`**. Por eso esa carpeta
**tiene que ser un volumen persistente**. Si no lo es, cada deploy borra todas las cuentas y los pedidos.

---

## Paso 1. Revisar el volumen persistente

En Coolify, abre la app → **Persistent Storage** (o *Storages*):

- Debe existir un volumen montado en **`/app/data`** (*Destination Path* = `/app/data`).
- Si no existe, créalo: *Add* → *Volume* → nombre `mati-data`, ruta de destino `/app/data`.

> Si los datos de antes (`usuarios.json`) estaban en otra ruta, avísanos antes del deploy. La app solo
> busca el JSON en `/app/data/usuarios.json`.

## Paso 2. Respaldo (recomendado)

Antes del deploy, en la **Terminal** de la app en Coolify:

```sh
ls -la /app/data
cp /app/data/usuarios.json /app/data/usuarios.respaldo-$(date +%Y%m%d).json
```

Así quedan dos copias de los datos actuales.

## Paso 3. Variable de entorno del admin

En **Environment Variables**, agrega:

```
ADMIN_CORREOS=correo-de-la-cuenta-del-equipo@ejemplo.com
```

- Va el correo de la cuenta que usará el equipo. Si son varios, se separan con comas, sin espacios.
- Esa cuenta se crea normalmente en `/registro`, antes o después del deploy.
- Las cuentas que aparecen ahí ven el menú del equipo (**Pedidos, Materas y Avisos**) en lugar del de cliente.
- Las cuentas demo nunca son admin, aunque estén en la lista.
- Mientras esta variable no exista, la app usa como admin la cuenta **`admin@mail.com`** (ya registrada por
  el equipo). Cuando la agregues, manda la variable: si quieres conservar esa cuenta, inclúyela en la lista.

No hace falta ninguna otra variable: la carpeta de datos ya viene configurada en el Dockerfile
(`DATA_DIR=/app/data`).

## Paso 4. Deploy

Haz el deploy manual del último commit de `main` (`eedd61b` o posterior). El build tarda unos minutos,
porque cambia la imagen base a Node 24.

## Paso 5. Verificar

Primero, en la **Terminal** del contenedor:

```sh
ls -la /app/data
```

Deben aparecer `mati.db` (y a veces `mati.db-wal` y `mati.db-shm`, que son normales) junto al `usuarios.json`.

Después, en los **Logs** del primer arranque, debe salir una línea así:

```
[db] Datos importados de usuarios.json: {"usuarios":…,"plantas":…,"pedidos":…,"saltados":0}
```

- Lo importante es **`"saltados":0`**.
- Si sale otro número, la app sigue funcionando, pero copia las líneas `[db] No se pudo importar…` que
  aparecen antes y pásalas al grupo.
- Esta línea sale **una sola vez**. En los siguientes deploys ya no se importa nada, porque la base queda
  guardada en el volumen.

Por último, en el navegador:

| Revisar | Resultado esperado |
|---|---|
| `https://mati.cerebria.co/matera/lecturas` | Un JSON con `"ok": true` (es la ruta para la ESP32) |
| Entrar con una cuenta que ya existía | Entra con la misma contraseña y ve sus plantas y pedidos |
| Entrar con la cuenta de `ADMIN_CORREOS` | El menú muestra solo **Pedidos, Materas y Avisos** |
| Operación → **Materas** → *Registrar matera* | Muestra un código `MT-0001` y una clave |

---

## Si algo sale mal

- **La app no arranca:** revisa los logs. El error más probable es que `/app/data` no se pueda escribir.
  En ese caso, revisa el volumen del paso 1.
- **Volver a la versión anterior:** despliega el commit `7d0d14e`. Esa versión vuelve a leer `usuarios.json`,
  que sigue intacto. Lo que se haya creado después en SQLite (cuentas o pedidos nuevos) no aparecería en esa
  versión, pero tampoco se pierde: queda en `mati.db`.

## Respaldos de aquí en adelante

Toda la información queda en `/app/data/mati.db`. Para respaldarla:

- Usa el respaldo de volúmenes de Coolify, si lo tienen activado.
- O detén la app y copia `mati.db` (junto con `mati.db-wal` y `mati.db-shm` si existen).

## Nota sobre `/api`

En `next.config.mjs` hay una regla que reenvía `/api/*` al backend `api-mati`. La ESP32 **no usa** esa ruta:
envía sus datos a `/matera/lecturas`, que atiende esta misma app.

Si `api-mati` estaba pensado para la telemetría de la matera, avísanos, para no tener dos caminos para lo mismo.
