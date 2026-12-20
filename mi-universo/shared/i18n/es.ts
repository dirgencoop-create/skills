/**
 * Textos en español (rioplatense neutro). Interpretaciones originales,
 * escritas como invitaciones a la reflexión: no describen destinos ni
 * diagnósticos, y no presentan la astrología como ciencia.
 */
import type { SignId, PlanetId, ElementId, ModalityId, AspectId, QuarterId, PhaseName } from '../astro';

export const es = {
  signs: {
    aries: 'Aries', taurus: 'Tauro', gemini: 'Géminis', cancer: 'Cáncer', leo: 'Leo', virgo: 'Virgo',
    libra: 'Libra', scorpio: 'Escorpio', sagittarius: 'Sagitario', capricorn: 'Capricornio', aquarius: 'Acuario', pisces: 'Piscis',
  } as Record<SignId, string>,
  planets: {
    sun: 'Sol', moon: 'Luna', mercury: 'Mercurio', venus: 'Venus', mars: 'Marte',
    jupiter: 'Júpiter', saturn: 'Saturno', uranus: 'Urano', neptune: 'Neptuno', pluto: 'Plutón',
    asc: 'Ascendente', mc: 'Medio Cielo',
  } as Record<PlanetId | 'asc' | 'mc', string>,
  elements: { fire: 'Fuego', earth: 'Tierra', air: 'Aire', water: 'Agua' } as Record<ElementId, string>,
  modalities: { cardinal: 'Cardinal', fixed: 'Fija', mutable: 'Mutable' } as Record<ModalityId, string>,
  aspects: { conjunction: 'Conjunción', sextile: 'Sextil', square: 'Cuadratura', trine: 'Trígono', opposition: 'Oposición' } as Record<AspectId, string>,
  quarters: { new: 'Luna nueva', 'first-quarter': 'Cuarto creciente', full: 'Luna llena', 'last-quarter': 'Cuarto menguante' } as Record<QuarterId, string>,
  phases: {
    new: 'Luna nueva', 'waxing-crescent': 'Luna creciente', 'first-quarter': 'Cuarto creciente', 'waxing-gibbous': 'Gibosa creciente',
    full: 'Luna llena', 'waning-gibbous': 'Gibosa menguante', 'last-quarter': 'Cuarto menguante', 'waning-crescent': 'Luna menguante',
  } as Record<PhaseName, string>,

  /** Qué representa cada punto (marco simbólico). */
  planetMeaning: {
    sun: 'tu centro: aquello que te da vitalidad y sentido cuando lo expresás',
    moon: 'tu mundo emocional: qué necesitás para sentirte en casa y cómo te cuidás',
    asc: 'tu manera de empezar las cosas y la primera impresión que dejás',
    mc: 'la dirección que buscás darle a tu vida pública y a tu vocación',
    mercury: 'tu forma de pensar, aprender y poner en palabras lo que vivís',
    venus: 'cómo amás, qué te resulta bello y qué te da placer',
    mars: 'tu energía de acción: cómo deseás, decidís y defendés lo tuyo',
    jupiter: 'dónde tendés a crecer, confiar y abrir horizontes',
    saturn: 'dónde se te pide paciencia, estructura y compromiso a largo plazo',
    uranus: 'tu impulso de libertad y de hacer las cosas a tu manera',
    neptune: 'tu sensibilidad, tu imaginación y tu anhelo de trascendencia',
    pluto: 'tus procesos de transformación profunda',
  } as Record<PlanetId | 'asc' | 'mc', string>,

  /** Matiz de cada signo, para combinar con cualquier planeta. */
  signStyle: {
    aries: { how: 'con iniciativa, frontalidad y ganas de abrir camino', gift: 'coraje para empezar', care: 'la impaciencia cuando algo no sale de inmediato' },
    taurus: { how: 'con calma, constancia y una conexión fuerte con los sentidos', gift: 'sostener lo que vale la pena', care: 'aferrarte a lo conocido por miedo al cambio' },
    gemini: { how: 'con curiosidad, ligereza y necesidad de intercambio', gift: 'tender puentes entre ideas y personas', care: 'dispersarte entre demasiados intereses' },
    cancer: { how: 'desde la sensibilidad, la memoria y el deseo de cuidar', gift: 'crear refugio para vos y para otros', care: 'cerrarte cuando te sentís expuesta' },
    leo: { how: 'con calidez, creatividad y deseo de brillar con autenticidad', gift: 'inspirar con tu presencia', care: 'depender de la mirada ajena para valorarte' },
    virgo: { how: 'con atención al detalle, sentido práctico y vocación de servicio', gift: 'mejorar lo que tocás', care: 'la autoexigencia que no deja lugar al error' },
    libra: { how: 'buscando armonía, belleza y vínculos recíprocos', gift: 'mirar todas las partes de una situación', care: 'postergar tus deseos para evitar conflictos' },
    scorpio: { how: 'con intensidad, profundidad y una intuición aguda', gift: 'atravesar lo difícil y transformarlo', care: 'el control como forma de protección' },
    sagittarius: { how: 'con entusiasmo, apertura y búsqueda de sentido', gift: 'contagiar confianza y visión', care: 'prometer más de lo que el tiempo permite' },
    capricorn: { how: 'con responsabilidad, estrategia y mirada de largo plazo', gift: 'construir con solidez', care: 'olvidarte del disfrute en nombre del deber' },
    aquarius: { how: 'con originalidad, independencia y conciencia colectiva', gift: 'imaginar otras formas posibles', care: 'tomar distancia de tus propias emociones' },
    pisces: { how: 'con empatía, imaginación y una sensibilidad muy porosa', gift: 'comprender sin juzgar', care: 'diluir tus límites para no incomodar' },
  } as Record<SignId, { how: string; gift: string; care: string }>,

  /** Textos propios para los tres pilares. */
  sunText: {
    aries: 'Tu energía vital se enciende cuando tenés un desafío por delante. Te sienta bien empezar, proponer, moverte. Parte de tu camino puede ser aprender a sostener lo que iniciaste con la misma pasión del primer día.',
    taurus: 'Te expresás mejor cuando podés ir a tu ritmo y construir algo tangible. Valorás lo duradero: vínculos, rutinas y espacios que te den paz. Tu desafío amable: permitir que lo nuevo también tenga lugar.',
    gemini: 'Tu vitalidad se nutre de preguntas, conversaciones y aprendizajes. Te sienta bien la variedad. Una invitación posible: elegir algunos temas para profundizar sin perder tu frescura.',
    cancer: 'Tu centro está en los afectos y en la capacidad de cuidar. Te sentís plena cuando hay un clima de confianza. Una invitación: darte a vos misma el mismo cuidado que ofrecés.',
    leo: 'Brillás cuando te expresás con autenticidad y generosidad. La creatividad y el juego son parte de tu bienestar. Una invitación: reconocer tu valor también en los días sin aplausos.',
    virgo: 'Te realiza aportar orden, claridad y utilidad. Tenés un ojo fino para lo que puede mejorar. Una invitación: celebrar lo logrado antes de pasar a lo que falta.',
    libra: 'Te sentís en tu centro cuando hay equilibrio y belleza a tu alrededor. Los vínculos son un espejo importante para vos. Una invitación: escuchar tu propio deseo con la misma atención que el de los demás.',
    scorpio: 'Tu energía es intensa y va a lo profundo. No te conforman las superficies. Una invitación: confiar en que mostrarte vulnerable también puede ser una forma de fortaleza.',
    sagittarius: 'Te da vida explorar: lugares, ideas, filosofías. Necesitás sentir que lo que hacés tiene sentido. Una invitación: bajar tus grandes visiones a pasos concretos.',
    capricorn: 'Te realiza construir con constancia y ver crecer lo que sembraste. Tenés una ambición serena. Una invitación: incluir el descanso y el disfrute en tus planes.',
    aquarius: 'Tu vitalidad aparece cuando podés ser vos sin moldes. Te mueven las ideas que mejoran lo común. Una invitación: permitirte también la cercanía emocional.',
    pisces: 'Tu centro es sensible, imaginativo y compasivo. Percibís lo que otros no dicen. Una invitación: cuidar tus límites para que tu sensibilidad sea un recurso y no un desgaste.',
  } as Record<SignId, string>,
  moonText: {
    aries: 'Emocionalmente reaccionás rápido y con sinceridad. Necesitás espacio para moverte y decir lo que sentís. Te ayuda descargar la energía en el cuerpo.',
    taurus: 'Te calma lo estable: una rutina, un abrazo, una comida rica. Necesitás seguridad para abrirte. El contacto con la naturaleza suele ser un buen refugio.',
    gemini: 'Procesás lo que sentís hablándolo o escribiéndolo. Necesitás estímulo y conversación. Un diario puede ser un gran aliado para ordenar emociones.',
    cancer: 'Sentís todo con intensidad y memoria. Necesitás un hogar, físico o afectivo, donde estar a salvo. Cuidarte es tan importante como cuidar.',
    leo: 'Necesitás sentirte vista y querida con calidez. Te nutre crear, jugar y ser celebrada. Reconocerte a vos misma también te sostiene.',
    virgo: 'Te tranquiliza que las cosas tengan orden y sentido. Cuando algo te preocupa, buscás resolverlo. Una invitación: permitir emociones que no necesitan solución.',
    libra: 'Te sentís bien en climas armónicos y vínculos amables. Necesitás compañía y reciprocidad. Te ayuda nombrar lo que te molesta antes de que se acumule.',
    scorpio: 'Tus emociones son profundas y no siempre visibles. Necesitás confianza para mostrarte. Los procesos de cierre y renacimiento te son familiares.',
    sagittarius: 'Te nutre el optimismo, el movimiento y los horizontes nuevos. Necesitás libertad. Darle sentido a lo que vivís te ayuda a atravesarlo.',
    capricorn: 'Tendés a contener lo que sentís para seguir adelante. Necesitás sentirte capaz y sostenida. Una invitación: pedir ayuda también es una forma de responsabilidad.',
    aquarius: 'Necesitás espacio propio y vínculos que respeten tu independencia. A veces observás tus emociones desde cierta distancia. Compartir con tu comunidad te nutre.',
    pisces: 'Sos muy permeable a los climas emocionales. Necesitás momentos de retiro, arte o silencio para reencontrarte. Tu intuición es una guía valiosa.',
  } as Record<SignId, string>,
  ascText: {
    aries: 'Te acercás a la vida con decisión y energía. Los demás suelen percibirte directa y valiente.',
    taurus: 'Transmitís calma y presencia. Te tomás tu tiempo para entrar en confianza.',
    gemini: 'Llegás con curiosidad y conversación. Te perciben ágil, simpática y despierta.',
    cancer: 'Te mostrás cálida y atenta, aunque al principio puedas ser reservada.',
    leo: 'Tu presencia se nota. Transmitís calidez y una seguridad que invita.',
    virgo: 'Te acercás con prudencia y observación. Te perciben atenta, prolija y confiable.',
    libra: 'Tu modo es amable y diplomático. Cuidás las formas y la estética.',
    scorpio: 'Transmitís magnetismo e intensidad. Observás mucho antes de mostrarte.',
    sagittarius: 'Llegás con entusiasmo y apertura. Te perciben espontánea y optimista.',
    capricorn: 'Te mostrás seria y capaz. Inspirás confianza y respeto desde el primer contacto.',
    aquarius: 'Tu estilo es original y libre. Te perciben distinta, amistosa e independiente.',
    pisces: 'Tu presencia es suave y sensible. Te perciben empática, soñadora y receptiva.',
  } as Record<SignId, string>,

  houseMeaning: [
    'identidad y manera de presentarte',
    'recursos, dinero y lo que valorás',
    'comunicación, aprendizajes y entorno cercano',
    'hogar, raíces y familia',
    'creatividad, placer y romance',
    'rutinas, trabajo diario y salud cotidiana',
    'pareja y vínculos de a dos',
    'intimidad, procesos profundos y recursos compartidos',
    'viajes, estudios superiores y búsqueda de sentido',
    'vocación, metas y vida pública',
    'amistades, grupos y proyectos a futuro',
    'mundo interior, descanso y lo que sucede en silencio',
  ],

  aspectMeaning: {
    conjunction: 'se funden y actúan juntas, potenciándose',
    sextile: 'colaboran con facilidad cuando les das una oportunidad',
    square: 'generan una tensión creativa que te invita a crecer',
    trine: 'fluyen con naturalidad y armonía',
    opposition: 'se miran de frente y te piden integrar dos polos',
  } as Record<AspectId, string>,

  elementText: {
    fire: 'Predomina el Fuego: entusiasmo, iniciativa y necesidad de sentir pasión por lo que hacés.',
    earth: 'Predomina la Tierra: sentido práctico, constancia y gusto por lo concreto.',
    air: 'Predomina el Aire: ideas, vínculos y necesidad de intercambio.',
    water: 'Predomina el Agua: sensibilidad, intuición y profundidad emocional.',
  } as Record<ElementId, string>,
  modalityText: {
    cardinal: 'Modalidad Cardinal: te sale naturalmente iniciar y proponer.',
    fixed: 'Modalidad Fija: tu fortaleza está en sostener y profundizar.',
    mutable: 'Modalidad Mutable: te adaptás y fluís con los cambios.',
  } as Record<ModalityId, string>,

  /** Reflexiones simbólicas de cada fase lunar. */
  quarterReflection: {
    new: { theme: 'Sembrar intenciones', text: 'Simbólicamente, un tiempo para empezar desde lo pequeño. ¿Qué te gustaría que creciera en este ciclo?', prompts: ['¿Qué intención quiero sembrar?', '¿Qué primer paso pequeño puedo dar esta semana?'] },
    'first-quarter': { theme: 'Tomar acción', text: 'La luz crece: una imagen para avanzar aunque no todo esté claro. ¿Qué decisión estás postergando?', prompts: ['¿Qué obstáculo apareció y qué aprendo de él?', '¿Qué acción concreta me acerca a mi intención?'] },
    full: { theme: 'Celebrar y ver con claridad', text: 'Todo se ilumina: una invitación a reconocer lo que lograste y lo que sentís.', prompts: ['¿Qué quiero celebrar?', '¿Qué se volvió evidente para mí?'] },
    'last-quarter': { theme: 'Soltar y ordenar', text: 'La luz mengua: una imagen para cerrar, depurar y descansar antes de un nuevo comienzo.', prompts: ['¿Qué necesito soltar?', '¿Qué aprendí en este ciclo?'] },
  } as Record<QuarterId, { theme: string; text: string; prompts: string[] }>,

  disclaimer: 'MI UNIVERSO usa la astrología como lenguaje simbólico para la reflexión personal. No es una ciencia ni reemplaza el consejo profesional médico, psicológico, legal o financiero.',

  warnings: {
    'nonexistent-local-time': 'La hora indicada no existió en esa zona (fue el momento del cambio de horario). Usamos la hora válida inmediatamente posterior. Revisá tu partida de nacimiento.',
    'ambiguous-local-time': 'Esa hora ocurrió dos veces ese día por un cambio de horario. Usamos la primera; si sabés que fue la segunda, avisanos.',
    'polar-latitude-equal-houses': 'En latitudes polares el sistema Placidus no está definido: usamos Casas Iguales desde el Ascendente.',
    'moon-sign-uncertain': 'Sin la hora exacta, la Luna puede estar en uno de dos signos: ese día cambió de signo.',
  } as Record<string, string>,
  unavailable: {
    asc: 'Ascendente', mc: 'Medio Cielo', houses: 'Casas astrológicas', 'moon-aspects': 'Aspectos de la Luna',
  } as Record<string, string>,
};

export type Locale = typeof es;
