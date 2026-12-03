# Mati · Landing

Landing del proyecto **Mati**, una matera inteligente con sensores de humedad, pH y luz y una cara digital
estilo tamagotchi que muestra cómo está la planta.

Proyecto de la clase de **Emprendimiento**, Universidad Tecnológica de Pereira.

## Equipo

- Eider Alejandro Díaz Castañeda
- Miguel Ángel Arcila Gómez
- Juan Camilo Castro Montoya
- Diego Alejandro Giraldo A.

## Correr en local

```bash
npm install
npm run dev
```

Abre http://localhost:3000

## Estructura

```
app/
  layout.js      metadatos y fuentes (Bricolage Grotesque, Nunito Sans, JetBrains Mono)
  page.js        la landing completa, armada con los datos de lib/contenido.js
  registro/      crear cuenta
  ingresar/      iniciar sesión
  app/           /app: entrada a la app web (abre Mis plantas o el inicio de sesión)
  (app)/         la app web, con menú lateral (computador) o pestañas (celular)
    layout.js    el menú de la app; sin sesión muestra el header de la landing
    plantas/     Mis plantas: lista, agregar (nueva/), detalle con la matera ([id]/) y editar
    tienda/      catálogo con carrito (tienda/) y checkout con pago simulado (tienda/pagar)
    pedidos/     historial de pedidos y detalle de cada uno (requiere sesión)
  acciones.js    server actions: registrar, ingresar, demo, salir, pagar y cancelar
  globals.css    estilos de la landing y las cuentas
  demo.css       estilos de la pantalla de la planta
components/
  Cara.js        las cinco expresiones de la matera en SVG
  Matera.js      la matera del hero en SVG
  MateraDemo.js  estado, riego, alertas, ajustes, historial y panel de pruebas
lib/
  contenido.js   TEXTOS Y DATOS: cambia aquí, no en los componentes
  matera.js      reglas de la matera: perfil de la planta, cara, alertas y recomendaciones
  simulador.js   matera virtual que reemplaza a la ESP32 mientras no hay hardware
  tienda.js      precios, totales, cupos, validaciones y pasarela de pago simulada
  pedidos.js     guarda y consulta los pedidos (servidor)
  carrito.js     carrito del navegador
  plantas.js     reglas de Mis plantas: especies y validación
  materas.js     crea, edita y elimina plantas (servidor)
  estadoPlanta.js validación del estado de la matera y textos de la bitácora
  estados.js     guarda el estado de cada matera y su bitácora (servidor)
  cuidados.js    cuidados reales: tipos, fechas, validación y estado de la planta
test/
  matera.test.mjs  pruebas de los requerimientos funcionales (npm test)
  tienda.test.mjs  pruebas de la tienda y el pago simulado
  plantas.test.mjs pruebas de Mis plantas
  estadoPlanta.test.mjs pruebas del estado guardado y la bitácora
  cuidados.test.mjs pruebas de los cuidados reales y el estado de la planta
```

## Demo de la interfaz

Mientras no hay hardware, la matera es **simulada en el navegador**. Para probarla sin registrarse:

- Botón **Probar la demo** en la landing o en `/ingresar`, o
- Correo `demo@mati.cerebria.co` y contraseña `demo1234`.

La cuenta demo tiene a **Lulú**, un potus en la sala. En `/plantas` se ve:

- **Estado:** la cara tamagotchi, la humedad, el pH, la luz y el tanque, con su rango ideal.
- **Control a distancia:** regar ahora (con "Detener"), riego automático, umbral de humedad y agua por riego.
- **Alertas y recomendaciones:** falta de agua, exceso de agua, luz insuficiente, pH fuera de rango y tanque bajo.
- **Historial** de la humedad de las últimas 24 h, con los riegos marcados.
- **Panel de pruebas:** botones que provocan cada situación y una lista de los requerimientos ya comprobados.

El reloj va acelerado: 1 segundo equivale a 10 minutos, o a 1 hora en la velocidad rápida, y se puede pausar.
Cada visitante tiene su propia simulación, guardada en su navegador, así que nadie le cambia la planta a otro.

Las reglas están en `lib/matera.js` y no dependen de la interfaz. Cuando llegue la ESP32, el firmware usa
las mismas reglas y sus lecturas reemplazan a `lib/simulador.js`.

```bash
npm test   # 24 pruebas de los requerimientos funcionales
```

Para cambiar un texto, un paso o una fila de la tabla de competencia, edita `lib/contenido.js`.

## Despliegue

El `Dockerfile` usa el build `standalone` de Next y expone el puerto **3000**.

En Coolify: crear una aplicación desde este repositorio, build pack **Dockerfile**, puerto expuesto `3000`
y el dominio deseado. La versión HTML estática anterior está desplegada en https://mati.cerebria.co

### Cuentas de la app

Los botones del llamado a la acción llevan a `/registro` e `/ingresar`, que crean la cuenta e inician
sesión. Al entrar se llega a `/plantas` (pantalla 4 de los mockups).

Todos los datos de la app (cuentas, plantas, cuidados, pedidos, pagos y avisos) se guardan en una
**base de datos SQLite**, en `data/mati.db`. Las contraseñas van cifradas con scrypt. En Coolify hay que
tener un **volumen persistente** montado en `/app/data`; sin él, la base se borra en cada despliegue.
Ver [Base de datos](#base-de-datos).

## Notas

Los datos de la tabla de comparación salen de la matriz de competencia del proyecto
(`Matriz-Competencias/Matriz_de_competencia-plantas_completa.xlsx`).

## Tienda (preventa)

La parte transaccional del PMV: en `/tienda` se eligen los productos, en `/tienda/pagar` se pagan
y en `/pedidos` se ve el historial. Precios, cupos de preventa y costo de envío están en
`lib/contenido.js` (`productos` y `tienda`).

| Producto | Precio | Preventa |
|---|---|---|
| Mati Premium (con sensor de pH) | $180.000 | $159.000 |
| Mati Estándar (sin pH) | $139.000 | $119.000 |
| Mati Sensor (para tu matera) | $99.000 | $85.000 |
| Repuesto sonda de pH | $35.000 | — |

- Para pagar hace falta una cuenta (sirve la demo). El servidor recalcula el total y revisa el cupo.
- Al pagar se piden los **datos del comprador**: tipo de documento (CC, CE, NIT o pasaporte), número y
  correo. El NIT se valida con el dígito de verificación de la DIAN (`lib/tienda.js`).
- Cada pedido tiene su **comprobante** en `/comprobante/<pedido>`, listo para imprimir o guardar en PDF
  desde el navegador. Lo ven el cliente dueño del pedido y el equipo. Aclara que el pago fue simulado y que
  no es una factura electrónica.
- Cada compra es una transacción de la base de datos: el pedido, sus líneas, el pago, el cupo y los
  avisos se guardan juntos, o no se guarda nada.

### Flujo del pedido y panel de operación

Cada pedido pagado pasa por **Pagado → Confirmado → En preparación → Enviado → Entregado**
(reglas en `lib/flujoPedido.js`). Cada cambio queda en el historial del pedido con la fecha y quién lo hizo.

- **El equipo** mueve los pedidos desde **`/admin`** (sección *Pedidos* de su menú): ve los pedidos por estado,
  los datos del cliente, y los confirma, los pasa a preparación, los envía (con transportadora y número
  de guía), los marca como entregados o los cancela con un motivo (el reembolso queda registrado).
- **El cliente** ve en `/pedidos` la línea de tiempo con las fechas reales y la guía de envío. Puede
  cancelar mientras el pedido no esté en preparación y confirmar cuando lo recibe.
- **Avisos** (`/avisos`): el cliente recibe un aviso dentro de la app con cada cambio de su pedido, y
  el equipo recibe uno con cada pedido nuevo, cancelación o entrega confirmada.

Las cuentas del equipo se definen con la variable de entorno **`ADMIN_CORREOS`** (correos separados por
comas). Esas personas se registran normalmente en `/registro`. Al entrar ven **solo el menú del equipo**
(*Pedidos*, *Materas* y *Avisos*): no tienen plantas ni compran, y si abren una página de cliente la app las
lleva a `/admin`.
En Coolify se agrega en *Environment Variables*; en local, en un archivo `.env.local`:

```
ADMIN_CORREOS=equipo@ejemplo.com,otra@ejemplo.com
```

Si el servidor **no tiene** `ADMIN_CORREOS`, la cuenta administradora es **`admin@mail.com`**
(`ADMIN_POR_DEFECTO` en `lib/roles.js`). El registro no verifica correos, así que esa cuenta debe
estar registrada por el equipo en el sitio. Si se define la variable, manda ella.

**La pasarela de pagos es simulada: no se cobra dinero.** Solo se guardan los últimos 4 dígitos de la tarjeta.

| Para probar | Datos |
|---|---|
| Pago aprobado | Tarjeta `4242 4242 4242 4242`, cualquier fecha futura y CVV de 3 dígitos |
| Pago rechazado | Tarjeta `4000 0000 0000 0002` |
| PSE o Nequi | Siempre se aprueban |

## App web

El enlace para entrar directo a la app es **`/app`**. Con sesión abre *Mis plantas*; sin sesión, el inicio
de sesión con las cuentas demo.

- **Mis plantas:** cada planta vive en una matera Mati. Se registra con nombre, especie, ubicación y el código
  de su matera (opcional mientras llega la matera). Se guardan en el servidor, hasta 12 por cuenta.
- **La pantalla de la planta siempre muestra la matera** (cara, humedad, pH, luz, riego, alertas e historial):
  - **Datos reales** cuando su matera (ESP32) ya envió lecturas. Ver *Matera física* abajo.
  - **Datos simulados** mientras la planta no tenga código o su matera no se haya conectado. Es la misma
    simulación de la demo, con panel de pruebas, guardada en la cuenta; sus alertas también llegan a *Avisos*.
    Cuando llega la primera lectura real, la pantalla cambia sola a los datos reales.
- **Bitácora de cuidados**, debajo de la matera: la persona anota lo que la matera no mide (abono, cambio de
  sitio, trasplante, poda o una nota) con la fecha real, y la app le recuerda el próximo abono según la especie
  (`lib/cuidados.js`). Los riegos hechos desde la app también quedan ahí.
- **Especies:** 12 especies de interior (potus, monstera, suculenta, ficus, lengua de suegra, helecho, orquídea,
  cactus, anturio, espatifilo, calathea y zamioculca), cada una con sus rangos y su frecuencia de riego y abono en
  `PERFILES` (`lib/matera.js`) y su ficha en `components/FichaBotanica.js`. Con **Otra especie** el usuario
  escribe qué planta es y cada cuántos días la riega. Los valores son de referencia general: conviene revisarlos.
- **Cuentas demo: vista previa con sensores.** Muestran la matera simulada para enseñar cómo funcionará la app
  con la matera conectada. Lo que sigue de esta lista aplica a esa vista previa.
- La planta de cada cuenta demo (Lulú, Panchito, Aura, Verde) está protegida: no se puede editar ni borrar,
  para que la presentación siempre funcione igual. Las cuentas demo sí pueden agregar plantas propias.
- **Todo lo que pasa en la matera se guarda en el servidor:** riegos, ajustes (riego automático, umbral,
  agua por riego), alertas vistas, el panel de pruebas y el historial. Las acciones se guardan al instante y
  el avance del reloj cada 15 s. Cada acción queda en la **bitácora de actividad** de la planta, con su fecha.
- Una cuenta real ve el mismo estado desde cualquier dispositivo. En las cuentas demo el estado es por
  sesión, para que dos personas que prueban la misma cuenta a la vez no se cambien la planta.
- El servidor valida el estado que manda el navegador (forma, rangos y tamaño) y pone los datos de la planta
  desde su propia base (`lib/estadoPlanta.js`).

### Matera física (ESP32)

1. El equipo registra la matera en **Operación → Materas** (`/admin/materas`). La app le da un **código**
   (MT-0001) y una **clave**; la clave se muestra una sola vez y se guarda cifrada.
2. El código y la clave se cargan en el firmware: `firmware/mati_esp32/mati_esp32.ino` (WiFi, pines y
   calibración de los sensores están al inicio del archivo).
3. La persona escribe el código al agregar o editar su planta. Una matera solo puede estar conectada a
   una planta (los códigos de ejemplo de las cuentas demo no cuentan).
4. Cada 30 s la ESP32 envía sus lecturas a **`POST /matera/lecturas`** (`app/matera/lecturas/route.js`):

   ```
   { "codigo": "MT-0001", "clave": "…", "humedad": 45.2, "ph": 6.3, "luz": 1800, "bomba": false, "firmware": "0.1.0" }
   → { "ok": true, "regar": 0, "cada": 30, "problemas": [] }
   ```

   El servidor valida los datos, guarda la lectura, compara con los rangos de la especie (`lib/lecturas.js`)
   y, si empieza un problema (sed, exceso de agua, pH o poca luz de día), le deja un aviso a la persona.
   Responde 401 si el código o la clave no coinciden y 429 si la matera envía más de una lectura cada 10 s.
5. La pantalla de la planta muestra la última lectura, la cara, la humedad de las últimas 24 h y los riegos,
   y se actualiza sola cada 10 s. **Regar ahora** deja una orden que la matera recibe en la respuesta de su
   siguiente lectura (`"regar": 5`) y el riego queda en los cuidados. Si la matera reporta que no tiene bomba,
   el botón dice **Ya la regué** y solo anota el riego.

Para probar sin la ESP32 se puede enviar una lectura a mano:

```
curl -X POST http://localhost:3000/matera/lecturas -H "Content-Type: application/json"   -d '{"codigo":"MT-0001","clave":"LA-CLAVE","humedad":25,"ph":6.2,"luz":2000,"bomba":true}'
```

## Base de datos

La app usa **SQLite** con el módulo `node:sqlite` que trae Node (la imagen de Docker usa Node 24), sin librerías extra ni un servidor
aparte. El archivo es `DATA_DIR/mati.db` (`/app/data/mati.db` en Coolify). El esquema completo, con sus
tablas, llaves foráneas y reglas, está en `lib/esquema.js`; la conexión y las transacciones, en `lib/db.js`.

| Tabla | Qué guarda | Se relaciona con |
|---|---|---|
| `usuarios` | Cuentas (correo único, contraseña cifrada) | — |
| `sesiones` | Sesiones abiertas (30 días) | usuarios |
| `plantas` | Plantas de cada cuenta | usuarios |
| `cuidados` | Riegos, abonos y demás cuidados anotados | plantas |
| `estados_matera` | Datos simulados de la matera (en la demo, uno por sesión) | plantas, sesiones |
| `dispositivos` | Materas físicas: código, clave cifrada, bomba, última conexión | plantas (por código) |
| `lecturas` | Lecturas de humedad, pH y luz de cada matera (última semana) | dispositivos |
| `ordenes_riego` | Riegos pedidos desde la app y cuándo los recibió la matera | dispositivos, usuarios |
| `pedidos` | Compras: totales, estado y datos de envío | usuarios |
| `lineas_pedido` | Productos de cada pedido | pedidos |
| `pagos` | Pago de cada pedido (referencia, método, resultado) | pedidos (1 a 1) |
| `reembolsos` | Reembolso de los pedidos cancelados | pedidos |
| `eventos_pedido` | Historial del flujo: cada cambio de estado, cuándo y quién | pedidos |
| `avisos` | Avisos dentro de la app | usuarios |

- **Transacciones:** cada operación que escribe usa `BEGIN IMMEDIATE … COMMIT`; si algo falla en medio,
  `ROLLBACK` deja todo como estaba (probado en `test/db.test.mjs`).
- **Integridad:** llaves foráneas activas (`PRAGMA foreign_keys = ON`), correos únicos y reglas `CHECK`
  para estados, métodos de pago y montos. Al borrar una planta se borran en cascada sus cuidados.
- **Datos anteriores:** la primera vez que arranca, si existe `data/usuarios.json` (el almacenamiento
  anterior), copia sus datos a la base y deja el JSON intacto como respaldo
  (probado en `test/importacion.test.mjs`).
- **Respaldo:** basta con copiar `mati.db` (con la app detenida, o con `sqlite3 mati.db ".backup copia.db"`).
