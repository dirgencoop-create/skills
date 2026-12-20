/**
 * Constantes del zodíaco tropical y utilidades angulares.
 * Las claves (ids) son estables e independientes del idioma: los textos
 * visibles viven en shared/i18n para poder sumar inglés y portugués.
 */
export const SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const;
export type SignId = (typeof SIGNS)[number];

export type ElementId = 'fire' | 'earth' | 'air' | 'water';
export type ModalityId = 'cardinal' | 'fixed' | 'mutable';

export const SIGN_ELEMENT: Record<SignId, ElementId> = {
  aries: 'fire', leo: 'fire', sagittarius: 'fire',
  taurus: 'earth', virgo: 'earth', capricorn: 'earth',
  gemini: 'air', libra: 'air', aquarius: 'air',
  cancer: 'water', scorpio: 'water', pisces: 'water',
};

export const SIGN_MODALITY: Record<SignId, ModalityId> = {
  aries: 'cardinal', cancer: 'cardinal', libra: 'cardinal', capricorn: 'cardinal',
  taurus: 'fixed', leo: 'fixed', scorpio: 'fixed', aquarius: 'fixed',
  gemini: 'mutable', virgo: 'mutable', sagittarius: 'mutable', pisces: 'mutable',
};

/** Glifos con selector de variación de texto (U+FE0E) para evitar emojis. */
export const SIGN_GLYPH: Record<SignId, string> = {
  aries: '♈\uFE0E', taurus: '♉\uFE0E', gemini: '♊\uFE0E', cancer: '♋\uFE0E',
  leo: '♌\uFE0E', virgo: '♍\uFE0E', libra: '♎\uFE0E', scorpio: '♏\uFE0E',
  sagittarius: '♐\uFE0E', capricorn: '♑\uFE0E', aquarius: '♒\uFE0E', pisces: '♓\uFE0E',
};

export const PLANETS = [
  'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto',
] as const;
export type PlanetId = (typeof PLANETS)[number];
export type PointId = PlanetId | 'asc' | 'mc';

export const PLANET_GLYPH: Record<PointId, string> = {
  sun: '☉\uFE0E', moon: '☽\uFE0E', mercury: '☿\uFE0E', venus: '♀\uFE0E', mars: '♂\uFE0E',
  jupiter: '♃\uFE0E', saturn: '♄\uFE0E', uranus: '♅\uFE0E', neptune: '♆\uFE0E', pluto: '♇\uFE0E',
  asc: 'AC', mc: 'MC',
};

/** Normaliza un ángulo a [0, 360). */
export function norm360(deg: number): number {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

/** Diferencia angular con signo en (-180, 180]. */
export function angleDiff(a: number, b: number): number {
  let d = norm360(a - b);
  if (d > 180) d -= 360;
  return d;
}

export function signOf(lon: number): SignId {
  return SIGNS[Math.floor(norm360(lon) / 30) % 12];
}

export function degreeInSign(lon: number): number {
  return norm360(lon) % 30;
}

/** Formatea grados dentro del signo como 12°34′. */
export function formatDegree(lon: number): string {
  const d = degreeInSign(lon);
  let deg = Math.floor(d);
  let min = Math.round((d - deg) * 60);
  if (min === 60) { deg += 1; min = 0; }
  return `${deg}°${String(min).padStart(2, '0')}′`;
}

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;
