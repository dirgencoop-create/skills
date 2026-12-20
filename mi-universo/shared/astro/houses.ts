/**
 * Ángulos (Ascendente, Medio Cielo) y casas astrológicas.
 *
 * Sistema por defecto: Placidus (el más difundido en la astrología occidental
 * hispanohablante). Se calcula por el método de semiarcos con iteración.
 * Placidus no está definido para latitudes polares (|φ| > 90° − ε), donde
 * algunos grados de la eclíptica nunca salen o nunca se ponen; en ese caso
 * se usa Casas Iguales desde el Ascendente y se informa.
 */
import { DEG, RAD, norm360 } from './zodiac';
import { localSiderealDegrees, trueObliquity } from './ephemeris';

export type HouseSystem = 'placidus' | 'equal';

export interface HouseResult {
  system: HouseSystem;
  /** cusps[0] = casa 1 (= Ascendente) … cusps[11] = casa 12 */
  cusps: number[];
  asc: number;
  mc: number;
  ramc: number;
  obliquity: number;
  /** Si se pidió Placidus y hubo que caer a casas iguales. */
  fallbackReason?: 'polar-latitude';
}

/** Longitud eclíptica del Medio Cielo. */
export function midheaven(ramc: number, eps: number): number {
  const r = ramc * DEG;
  const e = eps * DEG;
  return norm360(Math.atan2(Math.sin(r), Math.cos(r) * Math.cos(e)) * RAD);
}

/** Longitud eclíptica del Ascendente (punto de la eclíptica en el horizonte este). */
export function ascendant(ramc: number, eps: number, lat: number): number {
  const r = ramc * DEG;
  const e = eps * DEG;
  const f = lat * DEG;
  return norm360(
    Math.atan2(Math.cos(r), -(Math.sin(r) * Math.cos(e) + Math.tan(f) * Math.sin(e))) * RAD,
  );
}

/** Convierte ascensión recta de un punto de la eclíptica en longitud eclíptica. */
function raToEclipticLon(ra: number, eps: number): number {
  const a = ra * DEG;
  return norm360(Math.atan2(Math.sin(a), Math.cos(a) * Math.cos(eps * DEG)) * RAD);
}

function declinationOfLon(lon: number, eps: number): number {
  return Math.asin(Math.sin(eps * DEG) * Math.sin(lon * DEG)) * RAD;
}

/** Semiarco diurno (grados) de un punto con declinación dec a latitud lat; null si es circumpolar. */
function diurnalSemiArc(dec: number, lat: number): number | null {
  const x = -Math.tan(lat * DEG) * Math.tan(dec * DEG);
  if (x < -1 || x > 1) return null;
  return Math.acos(x) * RAD;
}

/**
 * Cúspide Placidus intermedia.
 * @param fraction fracción del semiarco (1/3 o 2/3)
 * @param above true para casas 11 y 12 (sobre el horizonte), false para 2 y 3
 */
function placidusCusp(ramc: number, eps: number, lat: number, fraction: number, above: boolean): number | null {
  // estimación inicial: casas iguales en ascensión recta
  let ra = above ? ramc + 90 * fraction : ramc + 180 - 90 * fraction;
  let lon = raToEclipticLon(ra, eps);
  for (let i = 0; i < 60; i++) {
    const dsa = diurnalSemiArc(declinationOfLon(lon, eps), lat);
    if (dsa === null) return null;
    const nextRa = above ? ramc + fraction * dsa : ramc + 180 - fraction * (180 - dsa);
    const nextLon = raToEclipticLon(nextRa, eps);
    const delta = Math.abs(((nextLon - lon + 540) % 360) - 180);
    lon = nextLon;
    ra = nextRa;
    if (delta < 1e-9) break;
  }
  return lon;
}

export function computeHouses(date: Date, lat: number, lng: number, system: HouseSystem = 'placidus'): HouseResult {
  const eps = trueObliquity(date);
  const ramc = localSiderealDegrees(date, lng);
  const mc = midheaven(ramc, eps);
  const asc = ascendant(ramc, eps, lat);

  const equal = (): number[] => Array.from({ length: 12 }, (_, i) => norm360(asc + 30 * i));

  if (system === 'equal') {
    return { system: 'equal', cusps: equal(), asc, mc, ramc, obliquity: eps };
  }

  const polar = Math.abs(lat) >= 90 - eps;
  const c11 = polar ? null : placidusCusp(ramc, eps, lat, 1 / 3, true);
  const c12 = polar ? null : placidusCusp(ramc, eps, lat, 2 / 3, true);
  const c2 = polar ? null : placidusCusp(ramc, eps, lat, 2 / 3, false);
  const c3 = polar ? null : placidusCusp(ramc, eps, lat, 1 / 3, false);

  if (c11 === null || c12 === null || c2 === null || c3 === null) {
    return { system: 'equal', cusps: equal(), asc, mc, ramc, obliquity: eps, fallbackReason: 'polar-latitude' };
  }

  const ic = norm360(mc + 180);
  const cusps = [
    asc, c2, c3, ic,
    norm360(c11 + 180), norm360(c12 + 180),
    norm360(asc + 180), norm360(c2 + 180), norm360(c3 + 180), mc,
    c11, c12,
  ];
  return { system: 'placidus', cusps, asc, mc, ramc, obliquity: eps };
}

/** Número de casa (1-12) en que cae una longitud. */
export function houseOf(lon: number, cusps: number[]): number {
  const l = norm360(lon);
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    const span = norm360(end - start);
    if (norm360(l - start) < span) return i + 1;
  }
  return 1; // inalcanzable con cúspides válidas
}
