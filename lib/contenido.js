// Todo el contenido de la landing en un solo lugar, para que el equipo
// pueda cambiar textos sin tocar los componentes.

export const equipo = [
  { iniciales: 'ED', nombre: 'Eider Alejandro Díaz Castañeda' },
  { iniciales: 'MA', nombre: 'Miguel Ángel Arcila Gómez' },
  { iniciales: 'JC', nombre: 'Juan Camilo Castro Montoya' },
  { iniciales: 'DG', nombre: 'Diego Alejandro Giraldo A.' }
];

export const problemas = [
  {
    titulo: 'Se riega de más',
    texto: 'La causa número uno de muerte en plantas de interior. Por fuera se ve igual que la sed.'
  },
  {
    titulo: 'Le falta luz',
    texto: 'Un rincón bonito para nosotros puede ser una cueva para ella.'
  },
  {
    titulo: 'El suelo se acidifica',
    texto: 'El pH cambia con el agua y el abono. Es invisible, y es lo que la enferma aunque la riegues bien.'
  }
];

export const sensores = [
  {
    clase: 's-water',
    etiqueta: 'Sensor 1',
    titulo: 'Humedad del suelo',
    texto: 'Sabe cuándo la tierra se secó de verdad, no cuando se ve seca por encima.'
  },
  {
    clase: 's-ph',
    etiqueta: 'Sensor 2',
    titulo: 'pH del suelo',
    texto: 'El dato que ninguna matera del mercado mide, y el que explica las hojas amarillas.',
    destacado: 'Lo que nadie mide'
  },
  {
    clase: 's-sun',
    etiqueta: 'Sensor 3',
    titulo: 'Luz recibida',
    texto: 'Cuenta las horas de buena luz del día y avisa si hay que moverla de sitio.'
  },
  {
    clase: 's-leaf',
    etiqueta: 'Y además',
    titulo: 'Riega sola',
    texto: 'Si la humedad baja del mínimo, la bomba se enciende unos segundos. También desde la app.'
  }
];

export const pasos = [
  {
    titulo: 'Enchufa la matera',
    texto: 'Cualquier cargador de celular sirve. La cara parpadea cuando está lista.'
  },
  {
    titulo: 'Dile cuál es tu planta',
    texto: 'Eliges la especie en la app y la matera toma sus rangos de humedad, pH y luz.'
  },
  {
    titulo: 'Ya está',
    texto: 'Mide sola cada diez minutos y te escribe al celular solo cuando hace falta.'
  }
];

// Comparación tomada de la matriz de competencia del proyecto.
export const competidores = ['Mati', 'Xiaomi Flower Care', 'Parrot Pot', 'Lua'];

export const comparacion = [
  { funcionalidad: 'Humedad del suelo', valores: [true, true, true, true] },
  { funcionalidad: 'pH del suelo', valores: [true, false, false, false], resaltar: true },
  { funcionalidad: 'Luz', valores: [true, true, true, true] },
  { funcionalidad: 'Cara que muestra el estado', valores: [true, false, false, true] },
  { funcionalidad: 'Alertas en el celular', valores: [true, true, true, false] },
  { funcionalidad: 'Historial y gráficas', valores: [true, true, true, false] },
  { funcionalidad: 'WiFi sin aparato extra', valores: [true, false, true, false] },
  { funcionalidad: 'Riego automático', valores: [true, false, true, false] }
];

export const modelo = [
  {
    titulo: 'Pago único · desde $139.000 COP',
    etiqueta: 'Dos versiones',
    texto: 'Mati Estándar ($139.000) mide humedad y luz y riega sola. Mati Premium ($180.000) suma la sonda de pH. Sin mensualidades.'
  },
  {
    titulo: 'Por piezas y módulos',
    etiqueta: 'Modular Lego',
    texto: '¿Ya tienes una matera bonita? Mati Sensor ($99.000) se pone en la tuya y te da la cara y las alertas, sin el riego.'
  },
  {
    titulo: 'Repuestos y accesorios',
    etiqueta: 'Ingreso recurrente',
    texto: 'La sonda de pH se desgasta con el uso: su repuesto calibrado cuesta $35.000 COP y dura alrededor de un año.'
  }
];

// TIENDA: productos, precios y cupos de la preventa.
// Los precios están en pesos colombianos, sin puntos. El servidor siempre
// recalcula el total con estos valores; lo que mande el navegador no cuenta.
// precioPreventa: null = no tiene descuento. cupoPreventa: null = sin límite.
export const productos = [
  {
    id: 'mati-premium',
    nombre: 'Mati Premium',
    etiqueta: 'La más completa',
    resumen: 'La matera con los tres sensores, incluido el pH del suelo que ninguna otra mide.',
    precio: 180000,
    precioPreventa: 159000,
    cupoPreventa: 50,
    color: 'ph',
    destacado: true,
    incluye: [
      'Sensor de humedad del suelo',
      'Sensor de luz',
      'Sonda de pH del suelo',
      'Cara digital tamagotchi',
      'Riego automático con tanque',
      'App web con alertas e historial'
    ]
  },
  {
    id: 'mati-estandar',
    nombre: 'Mati Estándar',
    etiqueta: 'Humedad y riego',
    resumen: 'Todo lo necesario para que no se te vuelva a secar ni a ahogar una planta.',
    precio: 139000,
    precioPreventa: 119000,
    cupoPreventa: 50,
    color: 'water',
    incluye: [
      'Sensor de humedad del suelo',
      'Sensor de luz',
      'Cara digital tamagotchi',
      'Riego automático con tanque',
      'App web con alertas e historial'
    ],
    noIncluye: ['Sonda de pH']
  },
  {
    id: 'mati-sensor',
    nombre: 'Mati Sensor',
    etiqueta: 'Para tu propia matera',
    resumen: 'Se entierra en la matera que ya tienes y te muestra la cara y las alertas.',
    precio: 99000,
    precioPreventa: 85000,
    cupoPreventa: 30,
    color: 'leaf',
    incluye: ['Sensor de humedad del suelo', 'Sensor de luz', 'Cara digital tamagotchi', 'App web con alertas'],
    noIncluye: ['Riego automático', 'Sonda de pH']
  },
  {
    id: 'sonda-ph',
    nombre: 'Repuesto sonda de pH',
    etiqueta: 'Repuesto',
    resumen: 'Sonda calibrada de recambio para Mati Premium. Dura alrededor de 12 meses.',
    precio: 35000,
    precioPreventa: null,
    cupoPreventa: null,
    color: 'sun',
    incluye: ['Sonda de pH calibrada', 'Compatible solo con Mati Premium']
  }
];

export const tienda = {
  envio: 12000, // costo del envío nacional
  envioGratisDesde: 150000, // subtotal desde el cual el envío es gratis
  maxPorProducto: 5, // unidades máximas de un producto por pedido
  despacho: 'Los pedidos de preventa se despachan en febrero de 2027.',
  // Tarjetas para probar el pago simulado (no se cobra nada).
  tarjetasPrueba: {
    aprobada: '4242 4242 4242 4242',
    rechazada: '4000 0000 0000 0002'
  },
  bancosPse: ['Bancolombia', 'Banco de Bogotá', 'Davivienda', 'BBVA', 'Banco de Occidente', 'Nequi', 'Daviplata']
};

export const caras = [
  { id: 'sedienta', nombre: 'Sedienta', regla: 'Humedad bajo el mínimo' },
  { id: 'ahogada', nombre: 'Ahogada', regla: 'Demasiada agua' },
  { id: 'sueno', nombre: 'Con sueño', regla: 'Le faltó luz hoy' },
  { id: 'mareada', nombre: 'Mareada', regla: 'pH fuera de rango' },
  { id: 'feliz', nombre: 'Feliz', regla: 'Todo en su rango' }
];

// Llamado a la acción: lleva al registro y al ingreso de la app web,
// que viven en este mismo sitio (app/registro y app/ingresar).
export const app = {
  registro: '/registro',
  ingreso: '/ingresar'
};

// Cuentas demo preparadas para diferentes perfiles de consumidor según el análisis NED.
export const CUENTAS_DEMO = [
  {
    tipo: 'viajero',
    rol: 'Profesional Urbano / Viajero',
    icono: '✈️',
    nombre: 'Carlos Méndez',
    correo: 'viajero@mati.cerebria.co',
    contrasena: 'viajero123',
    planta: 'Lulú (Potus en Sala)',
    historia: 'Pasa semanas fuera de casa por trabajo. La matera riega sola y le avisa si el tanque necesita agua.',
    destacado: 'Riego autónomo y monitoreo a distancia',
    matera: {
      id: 'lulu-viajero',
      nombre: 'Lulú',
      especie: 'potus',
      ubicacion: 'Sala',
      codigo: 'MT-0042',
      escenario: 'viajero'
    }
  },
  {
    tipo: 'familia',
    rol: 'Familia con Niños',
    icono: '👨‍👩‍👧',
    nombre: 'Familia Gómez',
    correo: 'familia@mati.cerebria.co',
    contrasena: 'familia123',
    planta: 'Panchito (Suculenta en cuarto infantil)',
    historia: 'Sus hijos aprenden la responsabilidad de cuidar una planta gracias a las expresiones tamagotchi y la racha de días felices.',
    destacado: 'Vínculo emocional, gamificación y carita Tamagotchi',
    matera: {
      id: 'panchito-familia',
      nombre: 'Panchito',
      especie: 'suculenta',
      ubicacion: 'Habitación niños',
      codigo: 'MT-0105',
      escenario: 'familia'
    }
  },
  {
    tipo: 'botanica',
    rol: 'Plant Lover / Coleccionista',
    icono: '🔬',
    nombre: 'Valentina Rivas',
    correo: 'botanica@mati.cerebria.co',
    contrasena: 'botanica123',
    planta: 'Aura (Monstera en Estudio)',
    historia: 'Monstera con suelo acidificado (pH 5.2). La app muestra la alerta de pH que ninguna otra matera tiene y guía la corrección.',
    destacado: 'Medición de pH única en el mercado',
    matera: {
      id: 'aura-botanica',
      nombre: 'Aura',
      especie: 'monstera',
      ubicacion: 'Estudio con ventanal',
      codigo: 'MT-0089',
      escenario: 'botanica'
    }
  },
  {
    tipo: 'negocio',
    rol: 'Oficina / Café Local',
    icono: '☕',
    nombre: 'Café Macondo',
    correo: 'negocio@mati.cerebria.co',
    contrasena: 'negocio123',
    planta: 'Verde (Ficus en Recepción)',
    historia: 'Espacio comercial sin jardinero dedicado. Evita el típico encharcamiento por riegos dobles descoordinados.',
    destacado: 'Prevención de encharcamiento y bajo mantenimiento',
    matera: {
      id: 'verde-negocio',
      nombre: 'Verde',
      especie: 'ficus',
      ubicacion: 'Recepción',
      codigo: 'MT-0012',
      escenario: 'negocio'
    }
  }
];

// Cuenta pública predeterminada (compatible con enlaces anteriores)
export const DEMO = {
  correo: 'demo@mati.cerebria.co',
  contrasena: 'demo1234',
  nombre: 'Visitante'
};

export const llamado = {
  etiqueta: 'Pruébala ya',
  titulo: 'Tu planta está a una cuenta de empezar a hablar',
  texto:
    'Crea tu cuenta en la app web de Mati, conecta tu matera y elige qué planta vive en ella. Desde ahí ves su carita, el historial de humedad, pH y luz, y recibes los avisos cuando necesite algo.',
  pasos: ['Crea tu cuenta', 'Agrega tu matera', 'Elige tu planta'],
  nota: 'Gratis. Solo pedimos nombre, correo y contraseña.',
  demo: '¿Solo quieres mirar? Entra a la cuenta demo, con una matera simulada lista para probar.'
};

// Redes sociales: sección "Encuéntranos" y footer.
// Si cambia la cuenta, hay que regenerar también public/instagram-qr.svg.
export const redes = {
  instagram: {
    usuario: '@mati_matera',
    url: 'https://www.instagram.com/mati_matera/'
  }
};
