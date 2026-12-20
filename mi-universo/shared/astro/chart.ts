/**
 * Cálculo completo de la carta natal.
 *
 * Con hora conocida: planetas, Ascendente, Medio Cielo, casas y aspectos.
 * Con hora desconocida: NO se calculan Ascendente, Medio Cielo ni casas.
 * Las posiciones se toman al mediodía local y se marca cualquier planeta que
 * pudo haber cambiado de signo durante ese día (sobre todo la Luna, que avanza
 * ~13° por día). Los aspectos de la Luna se omiten porque su orbe es incierto.
 */
import { localToUtc, type LocalDateTime, type TimeWarning } from './time';
import { eclipticLongitude, dailySpeed } from './ephemeris';
import { computeHouses, houseOf, type HouseSystem } from './houses';
import { findAspects, type Aspect } from './aspects';
import {
  PLANETS, SIGNS, SIGN_ELEMENT, SIGN_MODALITY, signOf, degreeInSign,
  type PlanetId, type PointId, type SignId, type ElementId, type ModalityId,
} from './zodiac';

export interface BirthInput {
  year: number;
  month: number;
  day: number;
  /** null si la hora es desconocida */
  hour: number | null;
  minute: number | null;
  latitude: number;
  longitude: number;
  timezone: string;
  houseSystem?: HouseSystem;
}

export interface PlanetPosition {
  id: PlanetId;
  lon: number;
  sign: SignId;
  degree: number;
  retrograde: boolean;
  speed: number;
  house: number | null;
  /** Si la hora es desconocida y el planeta cambió de signo ese día: los dos signos posibles. */
  possibleSigns?: [SignId, SignId];
}

export interface Balance {
  elements: Record<ElementId, number>;
  modalities: Record<ModalityId, number>;
  dominantElement: ElementId;
  dominantModality: ModalityId;
}

export interface NatalChart {
  version: 1;
  timeKnown: boolean;
  utc: string;
  offsetMinutes: number;
  timezone: string;
  isDst: boolean;
  warnings: (TimeWarning | 'polar-latitude-equal-houses' | 'moon-sign-uncertain')[];
  planets: PlanetPosition[];
  angles: { asc: number; mc: number; ascSign: SignId; mcSign: SignId } | null;
  houses: { system: HouseSystem; cusps: number[] } | null;
  aspects: Aspect[];
  balance: Balance;
  /** Elementos que no pudieron calcularse y por qué. */
  unavailable: ('asc' | 'mc' | 'houses' | 'moon-aspects')[];
}

const WEIGHTS: Partial<Record<PointId, number>> = { sun: 3, moon: 3, asc: 3, mercury: 1, venus: 1, mars: 1, jupiter: 1, saturn: 1 };

function computeBalance(points: { id: PointId; sign: SignId }[]): Balance {
  const elements: Record<ElementId, number> = { fire: 0, earth: 0, air: 0, water: 0 };
  const modalities: Record<ModalityId, number> = { cardinal: 0, fixed: 0, mutable: 0 };
  for (const p of points) {
    const w = WEIGHTS[p.id] ?? 0; // planetas transpersonales no pesan en el balance personal
    elements[SIGN_ELEMENT[p.sign]] += w;
    modalities[SIGN_MODALITY[p.sign]] += w;
  }
  const top = <K extends string>(r: Record<K, number>) =>
    (Object.keys(r) as K[]).reduce((a, b) => (r[b] > r[a] ? b : a));
  return { elements, modalities, dominantElement: top(elements), dominantModality: top(modalities) };
}

export function validateBirthInput(b: BirthInput): void {
  if (!Number.isInteger(b.year) || b.year < 1800 || b.year > 2100) throw new Error('Año fuera de rango (1800–2100).');
  if (b.latitude < -90 || b.latitude > 90 || b.longitude < -180 || b.longitude > 180) throw new Error('Coordenadas inválidas.');
  if ((b.hour === null) !== (b.minute === null)) throw new Error('Hora incompleta.');
  if (b.hour !== null && (b.hour < 0 || b.hour > 23 || b.minute! < 0 || b.minute! > 59)) throw new Error('Hora inválida.');
}

export function computeNatalChart(input: BirthInput): NatalChart {
  validateBirthInput(input);
  const timeKnown = input.hour !== null && input.minute !== null;
  const local: LocalDateTime = {
    year: input.year, month: input.month, day: input.day,
    hour: timeKnown ? input.hour! : 12, minute: timeKnown ? input.minute! : 0,
  };
  const conv = localToUtc(local, input.timezone);
  const date = conv.utc;
  const warnings: NatalChart['warnings'] = [...conv.warnings];
  const unavailable: NatalChart['unavailable'] = [];

  let houses: NatalChart['houses'] = null;
  let angles: NatalChart['angles'] = null;
  if (timeKnown) {
    const h = computeHouses(date, input.latitude, input.longitude, input.houseSystem ?? 'placidus');
    if (h.fallbackReason) warnings.push('polar-latitude-equal-houses');
    houses = { system: h.system, cusps: h.cusps };
    angles = { asc: h.asc, mc: h.mc, ascSign: signOf(h.asc), mcSign: signOf(h.mc) };
  } else {
    unavailable.push('asc', 'mc', 'houses', 'moon-aspects');
  }

  // Para hora desconocida: extremos del día civil local.
  let dayStart: Date | null = null;
  let dayEnd: Date | null = null;
  if (!timeKnown) {
    dayStart = localToUtc({ ...local, hour: 0, minute: 0 }, input.timezone).utc;
    dayEnd = localToUtc({ ...local, hour: 23, minute: 59 }, input.timezone).utc;
  }

  const planets: PlanetPosition[] = PLANETS.map((id) => {
    const lon = eclipticLongitude(id, date);
    const speed = dailySpeed(id, date);
    const pos: PlanetPosition = {
      id, lon, sign: signOf(lon), degree: degreeInSign(lon),
      retrograde: id !== 'sun' && id !== 'moon' && speed < 0,
      speed,
      house: houses ? houseOf(lon, houses.cusps) : null,
    };
    if (!timeKnown && dayStart && dayEnd) {
      const s1 = signOf(eclipticLongitude(id, dayStart));
      const s2 = signOf(eclipticLongitude(id, dayEnd));
      if (s1 !== s2) {
        pos.possibleSigns = [s1, s2];
        if (id === 'moon') warnings.push('moon-sign-uncertain');
      }
    }
    return pos;
  });

  const aspectPoints: { id: PointId; lon: number }[] = planets
    .filter((p) => timeKnown || p.id !== 'moon')
    .map((p) => ({ id: p.id, lon: p.lon }));
  if (angles) aspectPoints.push({ id: 'asc', lon: angles.asc }, { id: 'mc', lon: angles.mc });

  const balancePoints: { id: PointId; sign: SignId }[] = planets
    .filter((p) => !p.possibleSigns)
    .map((p) => ({ id: p.id, sign: p.sign }));
  if (angles) balancePoints.push({ id: 'asc', sign: angles.ascSign });

  return {
    version: 1,
    timeKnown,
    utc: date.toISOString(),
    offsetMinutes: conv.offsetMinutes,
    timezone: conv.zone,
    isDst: conv.isDst,
    warnings,
    planets,
    angles,
    houses,
    aspects: findAspects(aspectPoints),
    balance: computeBalance(balancePoints),
    unavailable,
  };
}

export { SIGNS };
