/**
 * Fases lunares (momentos exactos) y signo zodiacal de la Luna.
 * Fuente: astronomy-engine — búsqueda numérica de la elongación Sol-Luna
 * (0°, 90°, 180°, 270°), con precisión de segundos a pocos minutos.
 */
import * as A from 'astronomy-engine';
import { eclipticLongitude } from './ephemeris';
import { signOf, degreeInSign, type SignId } from './zodiac';

export type QuarterId = 'new' | 'first-quarter' | 'full' | 'last-quarter';
export type PhaseName =
  | 'new' | 'waxing-crescent' | 'first-quarter' | 'waxing-gibbous'
  | 'full' | 'waning-gibbous' | 'last-quarter' | 'waning-crescent';

const QUARTERS: QuarterId[] = ['new', 'first-quarter', 'full', 'last-quarter'];

export interface LunarEvent {
  quarter: QuarterId;
  time: string; // ISO UTC
  moonSign: SignId;
  moonDegree: number;
}

export function lunarPhasesBetween(start: Date, end: Date): LunarEvent[] {
  if (end.getTime() <= start.getTime()) return [];
  if (end.getTime() - start.getTime() > 1000 * 86400 * 400) throw new Error('Rango demasiado amplio (máx. 400 días).');
  const out: LunarEvent[] = [];
  let mq = A.SearchMoonQuarter(A.MakeTime(start));
  while (mq.time.date.getTime() <= end.getTime()) {
    const lon = eclipticLongitude('moon', mq.time.date);
    out.push({ quarter: QUARTERS[mq.quarter], time: mq.time.date.toISOString(), moonSign: signOf(lon), moonDegree: degreeInSign(lon) });
    mq = A.NextMoonQuarter(mq);
  }
  return out;
}

export interface MoonNow {
  phase: PhaseName;
  /** Elongación Sol-Luna en grados (0 = nueva, 180 = llena). */
  angle: number;
  /** Fracción iluminada 0..1 */
  illumination: number;
  sign: SignId;
  degree: number;
  next: LunarEvent;
}

export function phaseNameFromAngle(angle: number): PhaseName {
  // Las fases principales ocupan una ventana de ±~6° (aprox. medio día) alrededor del instante exacto.
  const a = ((angle % 360) + 360) % 360;
  const w = 6;
  if (a < w || a >= 360 - w) return 'new';
  if (Math.abs(a - 90) < w) return 'first-quarter';
  if (Math.abs(a - 180) < w) return 'full';
  if (Math.abs(a - 270) < w) return 'last-quarter';
  if (a < 90) return 'waxing-crescent';
  if (a < 180) return 'waxing-gibbous';
  if (a < 270) return 'waning-gibbous';
  return 'waning-crescent';
}

export function moonNow(date: Date = new Date()): MoonNow {
  const t = A.MakeTime(date);
  const angle = A.MoonPhase(t);
  const illum = A.Illumination(A.Body.Moon, t).phase_fraction;
  const lon = eclipticLongitude('moon', date);
  const nextQ = A.SearchMoonQuarter(t);
  const nextLon = eclipticLongitude('moon', nextQ.time.date);
  return {
    phase: phaseNameFromAngle(angle),
    angle,
    illumination: illum,
    sign: signOf(lon),
    degree: degreeInSign(lon),
    next: { quarter: QUARTERS[nextQ.quarter], time: nextQ.time.date.toISOString(), moonSign: signOf(nextLon), moonDegree: degreeInSign(nextLon) },
  };
}
