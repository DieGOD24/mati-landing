// Punto de entrada de la matera física (ESP32).
//
// POST /matera/lecturas
//   { "codigo": "MT-0001", "clave": "…", "humedad": 45.2, "ph": 6.3, "luz": 1800, "bomba": false, "firmware": "0.1.0" }
// Los sensores que la matera no tenga se omiten. "bomba" dice si puede regar sola.
//
// Respuesta 200: { "ok": true, "regar": 0, "cada": 30, "problemas": [] }
//   regar: segundos que debe encender la bomba (0 = nada que hacer)
//   cada:  segundos hasta la próxima lectura
// Errores: 400 (datos mal formados), 401 (código o clave), 429 (demasiado seguido).
import { recibirLectura } from '../../../lib/dispositivos';
import { CADA_SEGUNDOS, validarLectura } from '../../../lib/lecturas';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 2000;

export async function POST(request) {
  const texto = await request.text();
  if (texto.length > MAX_BYTES) return Response.json({ ok: false, error: 'La lectura es demasiado grande.' }, { status: 413 });

  let cuerpo;
  try {
    cuerpo = JSON.parse(texto);
  } catch {
    return Response.json({ ok: false, error: 'El cuerpo debe ser JSON.' }, { status: 400 });
  }

  const datos = validarLectura(cuerpo);
  if (datos.error) return Response.json({ ok: false, error: datos.error }, { status: 400 });

  const r = await recibirLectura(datos);
  if (r.error) return Response.json({ ok: false, error: r.error, cada: CADA_SEGUNDOS }, { status: r.estado });
  return Response.json(r.respuesta);
}

// Para revisar desde el navegador que la ruta existe.
export async function GET() {
  return Response.json({ ok: true, uso: 'POST con { codigo, clave, humedad, ph, luz, bomba }', cada: CADA_SEGUNDOS });
}
