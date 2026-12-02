# Guía para Juan Camilo: conectar la ESP32 con la app

Esta guía explica cómo hacer que la matera (ESP32 con sensores de humedad, pH y luz) envíe sus datos a la app.
Así la pantalla de la planta muestra los datos reales, con alertas y riego desde el celular.

## Cómo funciona

```
 ESP32 (matera)                                 App Mati (servidor)
 ─────────────                                  ───────────────────
 cada 30 s lee los sensores
   │
   ├── POST /matera/lecturas ─────────────────▶ revisa código y clave
   │   { codigo, clave, humedad, ph, luz }      guarda la lectura
   │                                            compara con la especie de la planta
   │                                            si hay un problema, envía un aviso al dueño
   │
   ◀── { ok, regar, cada, problemas } ──────────┘
   │
   └── si "regar" > 0, enciende la bomba esos segundos
```

- La ESP32 **siempre inicia** la comunicación: la app no se conecta a la placa.
- Por eso funciona con cualquier WiFi que tenga internet, sin configurar el router.
- Cuando el dueño toca **Regar ahora** en la app, la orden queda guardada y viaja en la respuesta a la
  siguiente lectura de la matera.

El código base ya está escrito en **`firmware/mati_esp32/mati_esp32.ino`**, en el repositorio.

---

## Paso 1. Preparar el Arduino IDE

1. **Placa ESP32:** en *Herramientas → Placa → Gestor de tarjetas*, busca **esp32** (de Espressif) e instálala.
2. **Librería:** en *Programa → Incluir librería → Gestionar librerías*, busca **ArduinoJson** (de Benoit
   Blanchon) e instala la **versión 7**.
3. **Seleccionar la placa:** en *Herramientas → Placa*, elige tu modelo (normalmente *ESP32 Dev Module*) y el
   puerto COM donde está conectada.

## Paso 2. Pedir el código y la clave de la matera

Cada matera tiene un **código** (por ejemplo `MT-0001`) y una **clave**. Se sacan de la app:

1. Alguien entra a la app con la **cuenta del equipo**.
2. Va a **Materas → Registrar matera** (la nota puede ser "Prototipo").
3. La app muestra dos líneas así; cópialas tal cual:

   ```cpp
   #define MATI_CODIGO "MT-0001"
   #define MATI_CLAVE "abcd2345efgh6789"
   ```

> La clave **solo se muestra una vez**. Si se pierde, en esa misma pantalla está el botón **Nueva clave**:
> genera otra y la anterior deja de servir.

## Paso 3. Configurar el firmware

Abre `mati_esp32.ino` y llena la sección **CONFIGURACIÓN**:

```cpp
#define WIFI_NOMBRE  "NombreDelWiFi"
#define WIFI_CLAVE   "contraseña-del-wifi"
#define MATI_CODIGO  "MT-0001"              // del paso 2
#define MATI_CLAVE   "abcd2345efgh6789"     // del paso 2
#define MATI_URL     "https://mati.cerebria.co/matera/lecturas"
```

> No subas al repositorio el archivo con el WiFi y la clave reales. Guarda tu copia fuera del repositorio,
> o borra esos datos antes de hacer commit.

### Pines

Con el WiFi encendido, la ESP32 **solo puede leer analógico en los pines ADC1: GPIO 32, 33, 34, 35, 36 y 39**.
Los pines ADC2 (como el 4, 12–15 y 25–27) dan lecturas en 0 o falsas mientras el WiFi está activo.

```cpp
#define PIN_HUMEDAD  34   // sensor capacitivo de humedad (salida analógica)
#define PIN_PH       35   // módulo de pH (salida PO)
#define PIN_LUZ      32   // fotorresistencia (LDR) en divisor de voltaje
```

Si hoy los sensores están en otros pines, muévelos a estos o cambia los números.

Si a la matera le falta algún sensor, pon `TIENE_PH` o `TIENE_LUZ` en `false`: la app solo mostrará los
indicadores que la matera envía.

## Paso 4. Calibrar los sensores

La app compara los valores con los rangos ideales de cada especie, así que tienen que venir en las unidades
correctas: humedad en **%**, pH de **0 a 14** y luz en **lux**.

### Humedad (%)

1. Con el sensor **al aire** (seco), mira en el Monitor Serie la lectura cruda de `analogRead(PIN_HUMEDAD)` y
   anótala en `HUMEDAD_SECO` (suele estar cerca de 3000).
2. Con el sensor **metido en un vaso de agua** hasta la línea, anota la lectura en `HUMEDAD_MOJADO` (cerca de 1300).

La función `leerHumedad()` convierte cualquier lectura a un porcentaje entre esos dos puntos.

### pH (0 a 14)

Necesitas dos soluciones de referencia (las de calibración que vienen con el módulo, o pH 7 y pH 4):

1. Pon la sonda en la solución **pH 7** y anota el voltaje en `PH_V1`.
   - El voltaje es `analogRead(PIN_PH) * 3.3 / 4095`.
2. Enjuaga la sonda, ponla en **pH 4** y anota el voltaje en `PH_V2`.

Si el módulo tiene un potenciómetro, ajústalo primero para que en pH 7 el voltaje quede cerca de 2,5 V.

### Luz (lux)

Una LDR no mide lux exactos, pero sirve para distinguir poca luz de buena luz. Para aproximarla:

1. Abre una app de luxómetro en el celular y ponla junto a la LDR.
2. Cambia el último número de `map(crudo, 0, 4095, 0, 12000)` hasta que el valor se parezca al del celular.

Como referencia, una sala con luz indirecta tiene entre 1.000 y 10.000 lux.

Si consiguen un sensor **BH1750** (I2C), da lux reales: basta con reemplazar la función `leerLuz()`.

## Paso 5. Bomba de riego (cuando la tengan)

Hoy la manguera no tiene bomba, así que el firmware viene con `TIENE_BOMBA false`. En ese caso la app muestra
el botón **"Ya la regué"** en lugar de **"Regar ahora"**.

Para que la matera riegue sola:

1. **Bomba:** una mini bomba sumergible de 3–5 V, dentro de un recipiente con agua y conectada a la manguera.
2. **Control:**
   - Un **módulo relé** de 1 canal, o un **MOSFET de nivel lógico** (por ejemplo IRLZ44N) con un **diodo** en
     paralelo con la bomba.
   - El pin de la ESP32 va al relé o al MOSFET. **Nunca conectes la bomba directo al pin.**
3. **Alimentación:** la bomba se alimenta aparte (5 V), con la tierra (GND) en común con la ESP32.
4. **Firmware:** pon `TIENE_BOMBA true` y el pin en `PIN_BOMBA` (por defecto, el 26).

Desde ese momento, **Regar ahora** en la app hace que la matera encienda la bomba 5 segundos.

## Paso 6. Unir con tu código actual (pantalla OLED)

El firmware base solo se encarga de leer, enviar y regar. Para juntarlo con tu código de la pantalla:

- **Copia** las funciones `conectarWiFi()`, `enviarLectura()`, `regar()` y las `leer…()`, y los `#include`
  de arriba.
- **En `setup()`** llama a `conectarWiFi()`.
- **En `loop()`** usa el mismo bloque con `millis()` para enviar cada `cadaMs`, sin `delay()` largos, para que
  la pantalla siga animando.
- **Cara en la pantalla:** la respuesta trae `"problemas"`, la misma lista con la que la app decide la cara de
  la planta. Para que la OLED muestre la misma cara que la app:

| `problemas` contiene | Cara |
|---|---|
| `"exceso"` | Ahogada |
| `"sed"` | Sedienta |
| `"ph"` | Mareada |
| `"luz"` | Con sueño |
| nada (`[]`) | Feliz |

Si viene más de uno, gana el primero de la tabla. Se lee igual que `regar` en `enviarLectura()`:
`r["problemas"]` es un arreglo de textos.

## Paso 7. Probar

### Contra el sitio real

1. Carga el firmware y abre el **Monitor Serie a 115200 baudios**.
2. Debes ver algo así cada 30 s:

   ```
   Conectando al WiFi.... listo
   Enviando: {"codigo":"MT-0001","clave":"…","humedad":42.5,"ph":6.3,"luz":1850,"bomba":false,"firmware":"0.1.0"}
   Respuesta 200: {"ok":true,"regar":0,"cada":30,"problemas":[]}
   ```

3. En la app, con una **cuenta de cliente**, crea o edita una planta y escribe el código de la matera
   (`MT-0001`).
4. La pantalla de la planta pasa sola de "datos simulados" a **"Matera en línea"**, con tus lecturas.
5. Seca el sensor o sácalo de la tierra: en la siguiente lectura la planta dice **"Tengo sed"** y llega un aviso.

### En local, contra el computador de alguien del grupo

Sirve para probar antes de que esté el deploy:

1. **Encontrar la IP:** en ese computador, `ipconfig` en la terminal; busca la *Dirección IPv4*, por ejemplo
   `192.168.1.50`.
2. **Levantar la app** para que se vea en la red: `npx next dev -H 0.0.0.0`.
3. **En el firmware:** `#define MATI_URL "http://192.168.1.50:3000/matera/lecturas"`. Es `http`, no `https`;
   el firmware elige solo el tipo de conexión.
4. **Misma red:** la ESP32 y el computador deben estar en el mismo WiFi.
5. **Registrar la matera** en esa app local (la base local es otra, así que el código y la clave son
   distintos a los del sitio real).
6. **Firewall:** si Windows pregunta, permite el acceso a Node.js en redes privadas.

### Qué significa cada respuesta

| En el Monitor Serie | Qué pasa | Qué hacer |
|---|---|---|
| `Respuesta 200` | Todo bien | — |
| `Respuesta -1` | No llegó al servidor | Revisa el WiFi, la URL, y en local la IP y el firewall |
| `Respuesta 400` | Datos mal formados | Algún valor fuera de rango: humedad de 0 a 100, pH de 0 a 14, luz de 0 en adelante. Suele ser la calibración. |
| `Respuesta 401` | Código o clave incorrectos | Copia de nuevo las dos líneas del paso 2, o genera una **Nueva clave** |
| `Respuesta 429` | Envía demasiado seguido | Máximo una lectura cada 10 s; usa el valor `cada` de la respuesta |

Puedes probar la ruta sin la placa con `curl`, desde Git Bash:

```sh
curl -X POST https://mati.cerebria.co/matera/lecturas -H "Content-Type: application/json" \
  -d '{"codigo":"MT-0001","clave":"TU-CLAVE","humedad":35,"ph":6.2,"luz":2000,"bomba":false}'
```

---

## Referencia: el mensaje que envía la matera

`POST /matera/lecturas` con `Content-Type: application/json`:

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `codigo` | texto | sí | Código de la matera, `MT-` y 4 números |
| `clave` | texto | sí | La clave que dio la app |
| `humedad` | número 0–100 | al menos un sensor | Humedad del suelo en % |
| `ph` | número 0–14 | | pH del suelo |
| `luz` | número ≥ 0 | | Luz en lux |
| `bomba` | true/false | no | Si la matera puede regar sola |
| `firmware` | texto | no | Versión del firmware, para verla en el panel del equipo |

Respuesta:

| Campo | Descripción |
|---|---|
| `ok` | `true` si se guardó |
| `regar` | Segundos que debe encender la bomba (0 = nada) |
| `cada` | Segundos hasta la próxima lectura (hoy, 30) |
| `problemas` | Lo que le pasa a la planta: `sed`, `exceso`, `ph`, `luz` |

Los rangos ideales de cada especie están en `lib/matera.js` (`PERFILES`) y la validación, en `lib/lecturas.js`.
