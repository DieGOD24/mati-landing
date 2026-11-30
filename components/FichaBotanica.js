'use client';

import { useState } from 'react';

const FICHAS = {
  potus: {
    nombre: 'Potus',
    cientifico: 'Epipremnum aureum',
    dificultad: 'Principiante · Muy resistente',
    icono: '🌿',
    origen: 'Islas Salomón (selvas tropicales)',
    frecuenciaRiego: 'Cada 7–10 días en interiores; dejar secar 1/3 del sustrato.',
    luzConsejo: 'Prefiere luz indirecta media. Tolera poca luz, pero crece más lento.',
    sueloConsejo: 'Sustrato aireado con perlita. Muy sensible al encharcamiento prolongado.',
    secretoMati: 'Si sus hojas pierden brillo o bajan la punta, la humedad cayó del 35% y Mati te avisará antes de que se arruguen.'
  },
  suculenta: {
    nombre: 'Suculenta',
    cientifico: 'Echeveria elegans',
    dificultad: 'Fácil · Cuidado con el exceso de agua',
    icono: '🌵',
    origen: 'Zonas semidesérticas de México',
    frecuenciaRiego: 'Cada 14–20 días. Riego por inmersión o dosificado en raíces.',
    luzConsejo: 'Mínimo 5 horas de luz brillante directa o filtrada al día para mantener su color y forma compacta.',
    sueloConsejo: 'Sustrato mineral poroso (pomina, arena gruesa y turba).',
    secretoMati: 'El 80% de las suculentas mueren por hongos en la raíz debido a riegos frecuentes. Mati solo riega cuando el sensor marca sequía real.'
  },
  monstera: {
    nombre: 'Monstera Deliciosa',
    cientifico: 'Monstera deliciosa',
    dificultad: 'Intermedio · Exigente en balance de nutrientes',
    icono: '🪴',
    origen: 'Bosques tropicales húmedos de América Central',
    frecuenciaRiego: 'Cada 6–8 días. Ama la pulverización de hojas y raíces aéreas.',
    luzConsejo: 'Luz brillante tamizada por cortinas. El sol directo puede quemar sus grandes hojas.',
    sueloConsejo: 'Sustrato tropical rico en humus. El pH debe mantenerse entre 5.8 y 6.5 para fijar magnesio.',
    secretoMati: 'La clorosis (hojas amarillas por bordes) casi siempre es por pH inadecuado, no por falta de agua. El sensor de pH de Mati previene este daño irreversible.'
  },
  ficus: {
    nombre: 'Ficus Benjamina',
    cientifico: 'Ficus benjamina',
    dificultad: 'Intermedio · Odia los cambios bruscos',
    icono: '🌳',
    origen: 'Sur y sureste de Asia y Australia',
    frecuenciaRiego: 'Riego regular moderado. Evitar dejar agua estancada en el plato.',
    luzConsejo: 'Mucha luz indirecta y posición estable. Si se cambia de sitio con frecuencia, tira hojas por estrés.',
    sueloConsejo: 'Tierra fértil con buen drenaje y pH cercano a neutro (6.0–7.0).',
    secretoMati: 'En oficinas y locales, el aire acondicionado reseca el ambiente. Mati monitorea los lux diarios para certificar que el local le da la luz necesaria.'
  },
  lengua: {
    nombre: 'Lengua de suegra',
    cientifico: 'Dracaena trifasciata',
    dificultad: 'Principiante · Casi indestructible',
    icono: '🌿',
    origen: 'África occidental tropical',
    frecuenciaRiego: 'Cada 14–21 días. Dejar secar el sustrato por completo entre riegos; en clima frío, aún menos.',
    luzConsejo: 'Tolera poca luz, pero crece mejor con luz indirecta brillante. Aguanta algo de sol directo.',
    sueloConsejo: 'Sustrato para cactus o mezcla con arena gruesa. pH entre 6.0 y 7.5.',
    secretoMati: 'Casi siempre muere por exceso de agua, no por falta. Mati avisa cuando la riegas antes de tiempo.'
  },
  helecho: {
    nombre: 'Helecho de Boston',
    cientifico: 'Nephrolepis exaltata',
    dificultad: 'Intermedio · Le gusta la humedad constante',
    icono: '🌿',
    origen: 'Regiones tropicales de América',
    frecuenciaRiego: 'Cada 3–5 días. La tierra debe estar siempre algo húmeda, nunca encharcada.',
    luzConsejo: 'Luz indirecta media. El sol directo quema sus frondas.',
    sueloConsejo: 'Sustrato rico en materia orgánica que retenga humedad. pH ligeramente ácido (5.5–6.5).',
    secretoMati: 'Si sus puntas se ponen marrones, el ambiente está seco o se saltó un riego. Mati te recuerda regarlo seguido.'
  },
  orquidea: {
    nombre: 'Orquídea mariposa',
    cientifico: 'Phalaenopsis spp.',
    dificultad: 'Intermedio · Riego por inmersión',
    icono: '🌸',
    origen: 'Sudeste asiático',
    frecuenciaRiego: 'Cada 7–10 días, sumergiendo la maceta unos minutos y dejando escurrir bien.',
    luzConsejo: 'Luz indirecta brillante, por ejemplo cerca de una ventana con cortina.',
    sueloConsejo: 'Corteza de pino o musgo, nunca tierra común. pH entre 5.5 y 6.5. Abono suave cada 3 semanas.',
    secretoMati: 'Las raíces plateadas piden agua; las verdes ya tienen suficiente. Mati lleva el control de los riegos por ti.'
  },
  cactus: {
    nombre: 'Cactus',
    cientifico: 'Cactaceae',
    dificultad: 'Principiante · Necesita mucha luz',
    icono: '🌵',
    origen: 'Zonas áridas de América',
    frecuenciaRiego: 'Cada 21–30 días. Riego profundo y luego dejar secar del todo.',
    luzConsejo: 'Mínimo 6 horas de luz brillante al día, idealmente con algo de sol directo.',
    sueloConsejo: 'Sustrato mineral muy drenante (arena gruesa, piedra pómez). pH entre 6.0 y 7.5.',
    secretoMati: 'Un cactus estirado y pálido está pidiendo luz. Si se pone blando, tiene demasiada agua: Mati te avisa antes.'
  },
  anturio: {
    nombre: 'Anturio',
    cientifico: 'Anthurium andraeanum',
    dificultad: 'Intermedio · Nativo de Colombia',
    icono: '🌺',
    origen: 'Bosques húmedos de Colombia y Ecuador',
    frecuenciaRiego: 'Cada 5–7 días, cuando los primeros 2–3 cm de tierra estén secos.',
    luzConsejo: 'Luz indirecta brillante. Con poca luz deja de florecer.',
    sueloConsejo: 'Sustrato aireado con corteza y materia orgánica. pH ligeramente ácido (5.5–6.5).',
    secretoMati: 'Para que siga dando flores necesita riego y abono constantes. Mati te recuerda ambos.'
  },
  espatifilo: {
    nombre: 'Espatifilo (cuna de Moisés)',
    cientifico: 'Spathiphyllum wallisii',
    dificultad: 'Principiante · Avisa cuando tiene sed',
    icono: '🤍',
    origen: 'Selvas tropicales de Colombia y Venezuela',
    frecuenciaRiego: 'Cada 5–7 días. Si sus hojas se caen, tiene sed; se recupera rápido al regarla.',
    luzConsejo: 'Tolera poca luz, pero florece más con luz indirecta media.',
    sueloConsejo: 'Sustrato universal con buen drenaje. pH entre 5.8 y 6.5.',
    secretoMati: 'No esperes a que se desmaye para regarla: Mati te avisa antes de que las hojas se caigan.'
  },
  calathea: {
    nombre: 'Calathea',
    cientifico: 'Goeppertia spp.',
    dificultad: 'Avanzado · Sensible al agua y al ambiente',
    icono: '🍃',
    origen: 'Selvas tropicales de Sudamérica',
    frecuenciaRiego: 'Cada 5–7 días, con agua reposada o de lluvia. La tierra húmeda, nunca encharcada.',
    luzConsejo: 'Luz indirecta suave. El sol directo decolora sus hojas.',
    sueloConsejo: 'Sustrato rico en materia orgánica que retenga humedad. pH entre 5.8 y 6.5.',
    secretoMati: 'Sus hojas se enrollan cuando le falta agua. Llevar el registro de riegos evita los altibajos que la estresan.'
  },
  zamioculca: {
    nombre: 'Zamioculca',
    cientifico: 'Zamioculcas zamiifolia',
    dificultad: 'Principiante · Guarda agua en sus raíces',
    icono: '🌿',
    origen: 'África oriental',
    frecuenciaRiego: 'Cada 14–21 días. Sus rizomas almacenan agua: mejor quedarse corto que pasarse.',
    luzConsejo: 'Tolera poca luz; crece mejor con luz indirecta media o brillante.',
    sueloConsejo: 'Sustrato drenante, como para suculentas. pH entre 6.0 y 7.0.',
    secretoMati: 'Las hojas amarillas casi siempre son por exceso de agua. Mati te avisa si la riegas muy seguido.'
  }
};

export default function FichaBotanica({ especie = 'potus' }) {
  const [abierta, setAbierta] = useState(false);
  const ficha = FICHAS[especie];
  // "Otra especie" no tiene ficha: no sabemos qué planta es.
  if (!ficha) return null;

  return (
    <div className="ficha-botanica-card">
      <div className="ficha-header" onClick={() => setAbierta(!abierta)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setAbierta(!abierta)}>
        <div className="ficha-title-block">
          <span className="ficha-icono">{ficha.icono}</span>
          <div>
            <span className="eyebrow">Ficha de Cuidado Botánico</span>
            <h3>{ficha.nombre} <small>({ficha.cientifico})</small></h3>
          </div>
        </div>
        <div className="ficha-action">
          <span className="ficha-badge">{ficha.dificultad}</span>
          <span className="ficha-chevron">{abierta ? '▲ Ocultar' : '▼ Ver guía'}</span>
        </div>
      </div>

      {abierta && (
        <div className="ficha-body">
          <div className="ficha-grid">
            <div className="ficha-item">
              <span className="ficha-label">💧 Frecuencia de Riego</span>
              <p>{ficha.frecuenciaRiego}</p>
            </div>
            <div className="ficha-item">
              <span className="ficha-label">☀️ Requerimiento de Luz</span>
              <p>{ficha.luzConsejo}</p>
            </div>
            <div className="ficha-item">
              <span className="ficha-label">🧪 Calidad del Suelo y pH</span>
              <p>{ficha.sueloConsejo}</p>
            </div>
            <div className="ficha-item ficha-destacado">
              <span className="ficha-label">🌱 Cómo la protege Mati</span>
              <p>{ficha.secretoMati}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
