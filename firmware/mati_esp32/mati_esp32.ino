// Mati · firmware de la matera (ESP32)
//
// Cada CADA_MS lee los sensores y los envía a la app:
//   POST https://mati.cerebria.co/matera/lecturas
//   { "codigo": "MT-0001", "clave": "…", "humedad": 45.2, "ph": 6.3, "luz": 1800, "bomba": false, "firmware": "0.1.0" }
// La app responde { "ok": true, "regar": 0, "cada": 30, "problemas": [] }.
// Si "regar" es mayor que 0, la matera enciende la bomba esos segundos (si tiene).
//
// Antes de cargarlo:
// 1. En la app, con la cuenta del equipo: Operación → Materas → Registrar matera.
//    Copia el código y la clave que aparecen (la clave solo se muestra una vez).
// 2. Llena la sección CONFIGURACIÓN de abajo (WiFi, código, clave y pines).
// 3. Calibra los sensores (ver cada función leer…()).
// 4. Librería necesaria: ArduinoJson (Benoit Blanchon), versión 7, desde el gestor de librerías.
//
// Importante: con el WiFi encendido, la ESP32 solo puede leer analógico en los
// pines ADC1 (GPIO 32, 33, 34, 35, 36 y 39). Los pines ADC2 no funcionan.

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// ───────── CONFIGURACIÓN ─────────
#define WIFI_NOMBRE  "MiWiFi"
#define WIFI_CLAVE   "contraseña-del-wifi"
#define MATI_CODIGO  "MT-0001"            // lo da la app al registrar la matera
#define MATI_CLAVE   "pega-aqui-la-clave"  // lo da la app al registrar la matera
#define MATI_URL     "https://mati.cerebria.co/matera/lecturas"  // en local: "http://IP-DEL-PC:3000/matera/lecturas"
#define FIRMWARE     "0.1.0"

#define PIN_HUMEDAD  34   // sensor capacitivo de humedad de suelo (salida analógica)
#define PIN_PH       35   // módulo de pH (salida analógica PO)
#define PIN_LUZ      32   // fotorresistencia (LDR) en divisor de voltaje

#define TIENE_PH     true
#define TIENE_LUZ    true
#define TIENE_BOMBA  false  // ponlo en true cuando conecten la bomba con el relé
#define PIN_BOMBA    26     // salida al módulo relé o al MOSFET de la bomba

// Calibración de humedad: lectura cruda con el sensor al aire (seco) y dentro de un vaso de agua (mojado).
#define HUMEDAD_SECO    3000
#define HUMEDAD_MOJADO  1300

// Calibración de pH: dos puntos medidos con soluciones de referencia (voltios → pH).
#define PH_V1  2.50   // voltaje en solución de pH 7
#define PH_1   7.00
#define PH_V2  3.05   // voltaje en solución de pH 4
#define PH_2   4.00
// ─────────────────────────────────

unsigned long cadaMs = 30000;  // la app puede cambiarlo en la respuesta ("cada")
unsigned long ultimoEnvio = 0;

int promedioAnalogico(int pin, int muestras = 20) {
  long suma = 0;
  for (int i = 0; i < muestras; i++) {
    suma += analogRead(pin);
    delay(5);
  }
  return suma / muestras;
}

// Humedad del suelo en % (0 = seco, 100 = agua).
float leerHumedad() {
  int crudo = promedioAnalogico(PIN_HUMEDAD);
  float pct = 100.0 * (HUMEDAD_SECO - crudo) / (HUMEDAD_SECO - HUMEDAD_MOJADO);
  return constrain(pct, 0, 100);
}

// pH con una recta entre los dos puntos de calibración.
float leerPh() {
  float voltios = promedioAnalogico(PIN_PH) * 3.3 / 4095.0;
  float pendiente = (PH_2 - PH_1) / (PH_V2 - PH_V1);
  return constrain(PH_1 + (voltios - PH_V1) * pendiente, 0, 14);
}

// Luz aproximada en lux con una LDR (no es un luxómetro: sirve para saber si hay poca o buena luz).
// Si usan un sensor BH1750, reemplacen esta función por la lectura del sensor.
float leerLuz() {
  int crudo = promedioAnalogico(PIN_LUZ);
  return map(crudo, 0, 4095, 0, 12000);  // ajustar con una app de luxómetro del celular
}

void regar(int segundos) {
  if (!TIENE_BOMBA || segundos <= 0) return;
  Serial.printf("Regando %d s\n", segundos);
  digitalWrite(PIN_BOMBA, HIGH);
  delay(segundos * 1000UL);
  digitalWrite(PIN_BOMBA, LOW);
}

void conectarWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.print("Conectando al WiFi");
  WiFi.begin(WIFI_NOMBRE, WIFI_CLAVE);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(WiFi.status() == WL_CONNECTED ? " listo" : " sin conexión");
}

void enviarLectura() {
  JsonDocument lectura;
  lectura["codigo"] = MATI_CODIGO;
  lectura["clave"] = MATI_CLAVE;
  lectura["humedad"] = leerHumedad();
  if (TIENE_PH) lectura["ph"] = leerPh();
  if (TIENE_LUZ) lectura["luz"] = leerLuz();
  lectura["bomba"] = TIENE_BOMBA;
  lectura["firmware"] = FIRMWARE;

  String cuerpo;
  serializeJson(lectura, cuerpo);
  Serial.println("Enviando: " + cuerpo);

  // https para el sitio real; http para probar contra el computador en la misma red.
  WiFiClientSecure seguro;
  WiFiClient simple;
  seguro.setInsecure();  // prototipo: no valida el certificado del servidor
  bool esHttps = String(MATI_URL).startsWith("https");
  HTTPClient http;
  http.setTimeout(10000);
  if (esHttps) http.begin(seguro, MATI_URL);
  else http.begin(simple, MATI_URL);
  http.addHeader("Content-Type", "application/json");
  int estado = http.POST(cuerpo);
  String respuesta = http.getString();
  http.end();
  Serial.printf("Respuesta %d: %s\n", estado, respuesta.c_str());

  // -1: no llegó al servidor (URL, WiFi o firewall) · 400: datos mal formados
  // 401: código o clave incorrectos · 429: envías muy seguido
  if (estado != 200) return;
  JsonDocument r;
  if (deserializeJson(r, respuesta)) return;
  if (r["cada"].is<int>()) cadaMs = max(10, r["cada"].as<int>()) * 1000UL;
  regar(r["regar"] | 0);
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  pinMode(PIN_BOMBA, OUTPUT);
  digitalWrite(PIN_BOMBA, LOW);
  conectarWiFi();
}

void loop() {
  if (millis() - ultimoEnvio >= cadaMs || ultimoEnvio == 0) {
    ultimoEnvio = millis();
    conectarWiFi();
    if (WiFi.status() == WL_CONNECTED) enviarLectura();
  }
  // Aquí puede seguir el código de la pantalla OLED (la cara), sin usar delay() largos.
  delay(50);
}
