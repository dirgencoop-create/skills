/**
 * Posiciones planetarias geocéntricas aparentes en el zodíaco tropical.
 *
 * Fuente: astronomy-engine (MIT, https://github.com/cosinekitty/astronomy),
 * basado en VSOP87 / NOVAS, con precisión del orden de ±1 minuto de arco
 * frente a JPL Horizons — muy por debajo del margen relevante en astrología
 * natal. Las longitudes están referidas a la eclíptica verdadera de la fecha
 * (equinoccio de la fecha), que es la referencia del zodíaco tropical.
 */
import * as A from 'astronomy-engine';
import { norm360, angleDiff, type PlanetId, RAD } from './zodiac';

const BODY: Record<PlanetId, A.Body> = {
  sun: A.Body.Sun,
  moon: A.Body.Moon,
  mercury: A.Body.Mercury,
  venus: A.Body.Venus,
  mars: A.Body.Mars,
  jupiter: A.Body.Jupiter,
  saturn: A.Body.Saturn,
  uranus: A.Body.Uranus,
  neptune: A.Body.Neptune,
  pluto: A.Body.Pluto,
};

/** Longitud eclíptica geocéntrica aparente (grados, eclíptica verdadera de la fecha). */
export function eclipticLongitude(planet: PlanetId, date: Date): number {
  const t = A.MakeTime(date);
  if (planet === 'sun') return norm360(A.SunPosition(t).elon);
  if (planet === 'moon') return norm360(A.EclipticGeoMoon(t).lon);
  const vec = A.GeoVector(BODY[planet], t, true);
  return norm360(A.Ecliptic(vec).elon);
}

/** Velocidad aparente en grados/día (negativa = retrógrado). */
export function dailySpeed(planet: PlanetId, date: Date): number {
  const half = 12 * 3600 * 1000;
  const a = eclipticLongitude(planet, new Date(date.getTime() - half));
  const b = eclipticLongitude(planet, new Date(date.getTime() + half));
  return angleDiff(b, a);
}

/** Oblicuidad verdadera de la eclíptica (grados). */
export function trueObliquity(date: Date): number {
  const r = A.Rotation_EQD_ECT(A.MakeTime(date)).rot;
  return Math.atan2(Math.abs(r[1][2]), r[1][1]) * RAD;
}

/** Tiempo sidéreo local aparente expresado en grados (= RAMC). */
export function localSiderealDegrees(date: Date, longitude: number): number {
  const gast = A.SiderealTime(A.MakeTime(date)); // horas
  return norm360(gast * 15 + longitude);
}

/** Altura y acimut de un punto de la eclíptica (lon) para un observador. Útil para validar. */
export function horizonOfEclipticPoint(lon: number, date: Date, lat: number, lng: number) {
  const t = A.MakeTime(date);
  // vector en eclíptica verdadera de la fecha → ecuatorial de la fecha
  const v = new A.Vector(Math.cos(lon / RAD), Math.sin(lon / RAD), 0, t);
  const eqd = A.RotateVector(A.Rotation_ECT_EQD(t), v);
  const sph = A.SphereFromVector(eqd);
  const hor = A.Horizon(t, new A.Observer(lat, lng, 0), sph.lon / 15, sph.lat, undefined);
  return { altitude: hor.altitude, azimuth: hor.azimuth };
}
